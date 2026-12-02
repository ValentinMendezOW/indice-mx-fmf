# /// script
# requires-python = ">=3.9"
# dependencies = ["lxml==6.0.2"]
# ///
"""Rebuild player-match observations from public league referee sheets.

Run: uv run liga/twins/prepare_club.py --cache-dir /tmp/fmf-twins-club
The fixture manifest fixes the two regular-season windows. A local HTML cache
avoids refetching and allows a byte-identical rebuild from archived sheets.
Only competition facts and source URLs are exported, never photographs.
"""
import argparse
import hashlib
import json
import re
import time
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

from lxml import html

ROOT = Path(__file__).resolve().parent
# Fingerprint the normalized facts, so unrelated HTML or site branding changes
# do not invalidate a build of the published December 2 snapshot.
SNAPSHOT_SHA256 = "6f2730c6a73a1474589837d5758e2a758f513699457c5192354876e872ac3d16"
MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
ROLES = {"Portero": "GK", "Defensa": "DF", "Medio": "MF", "Delantero": "FW"}
SQUADS = {
    "chivas": {
        "name": "Guadalajara", "competition": "Liga MX", "matchesExpected": 17,
        "sourceUrl": "https://www.chivasdecorazon.com.mx/es/estadisticas/tabla_general/Apertura-2026",
        "rosterUrl": "https://www.chivasdecorazon.com.mx/es/jugadores/lista",
    },
    "tapatio": {
        "name": "Tapatío", "competition": "Liga de Expansión MX", "matchesExpected": 15,
        "sourceUrl": "https://www.tapatiofc.mx/es/estadisticas/tabla_general/Expansin-Apertura-26",
        "rosterUrl": "https://www.tapatiofc.mx/es/jugadores/lista",
    },
}


def clean(node):
    return " ".join(node.text_content().split())


def cached(url, cache, filename):
    path = cache / filename
    if not path.exists():
        for attempt in range(3):
            try:
                with urlopen(Request(url, headers={"User-Agent": "Indice MX football research"}), timeout=30) as response:
                    page = response.read()
                document = html.fromstring(page.decode("utf-8"))
                if not document.xpath('//body'):
                    raise ValueError(f"No page body at {url}")
                path.write_bytes(page)
                break
            except (OSError, ValueError):
                if attempt == 2:
                    raise
                time.sleep(1 + attempt)
    return html.fromstring(path.read_text(encoding="utf-8"))


def report_groups(document, section):
    header = document.get_element_by_id(section + "_infa")
    selector = './/div[@class="alineacionesS"]' if section == "goles" else 'following-sibling::div[@class="alineacionesS"][1]'
    grid = header.xpath(selector)[0]
    teams = {}
    for side in grid.xpath('./div[contains(@class,"alineacionMin")]'):
        name = side.xpath('.//a[contains(@href,"/cancha/club/")]/@title')[0].strip()
        rows = './/ul[contains(@class,"lista-posiciones")]/li'
        teams[name] = side.xpath(rows + '/div[@class="row"]' if section == "cambios" else rows)
    if len(teams) != 2:
        raise ValueError(f"Expected two teams in report section {section}")
    return teams


def player_key(row):
    names = row.xpath('.//h3[@class="nombre"]/a[contains(@href,"/cancha/jugador/")]')
    if not names:
        return None
    link = names[0]
    return re.search(r"/jugador/(\d+)", link.get("href"))[1]


def minute(row):
    clock = clean(row.xpath('.//div[contains(@class,"minutoGol")]/span')[0])
    match = re.fullmatch(r"(\d+)(?:\s*\+\s*\d+)?[’']?", clock)
    if not match:
        raise ValueError(f"Unexpected event minute {clock}")
    return min(int(match[1]), 90)


def build_report(pair, cache):
    squad, url = pair
    report_id = url.split("/")[5]
    doc = cached(url, cache, report_id + ".html")
    clubs = [clean(x) for x in doc.xpath('//p[@class="club"]')]
    ours = SQUADS[squad]["name"]
    home = clubs.index(ours) == 0
    header = doc.xpath('//div[contains(@class,"jornadaInfo")]')[0]
    score = [int(x) for x in clean(header.xpath('./span[@class="score"]')[0]).split("-")]
    round_no = int(re.search(r"\d+", clean(header.xpath('./span[@class="ind"]')[0]))[0])
    calendar = clean(doc.xpath('//span[@class="ico ico-calendario"]/parent::*')[0]).lower()
    day, month, year = re.search(r"(\d+) de (\w+) de (\d{4})", calendar).groups()
    date = f"{year}-{MONTHS.index(month)+1:02}-{int(day):02}"
    final = any(label in clean(header) for label in ("Marcador Final", "Marcador Oficial"))
    # Jornada 8 retained a live-status label. The club recorded the final result
    # and the 96th-minute goal in its match report, with both line-ups.
    dorados_report = "https://www.tapatiofc.mx/es/noticias/41442/Tapato-cae-en-su-visita-a-Dorados"
    verified_dorados = report_id == "155962" and clubs == ["Dorados", "Tapatío"] and score == [3, 1]
    if not date.startswith("2026-") or not (final or verified_dorados):
        raise ValueError(f"Incomplete fixture or outside the 2026 edition: {url}")
    if not home:
        score.reverse()
    fixture = {"id": report_id, "squad": squad, "round": round_no, "date": date,
               "opponent": clubs[1 if home else 0], "score": "–".join(map(str, score)),
               "home": home, "url": url}
    if verified_dorados:
        fixture["confirmationUrl"] = dorados_report
    records = {}
    for section, status in [("titulares", "starter"), ("suplentes", "unused")]:
        side = report_groups(doc, section)[ours]
        if section == "titulares" and len(side) != 11:
            raise ValueError(f"Expected 11 starters: {url}")
        for row in side:
            key = player_key(row)
            name_link = row.xpath('.//h3[@class="nombre"]/a')[0]
            role = clean(row.xpath('.//span[@class="posicion"]')[0]).split()[0]
            number = int(re.search(r"\d+", clean(row.xpath('.//strong[@class="numero"]')[0]))[0])
            assert key and key not in records
            records[key] = {"name": clean(name_link), "role": ROLES[role], "number": number,
                            "sourceUrl": "https://www.ligamx.net" + quote(name_link.get("href"), safe="/%"),
                            "status": status, "entry": 0 if status == "starter" else None,
                            "exit": 90, "goals": 0, "dismissed": False}
    entries, exits = [], []
    for row in report_groups(doc, "cambios")[ours]:
        p = records[player_key(row)]
        action = clean(row.xpath('.//p[@class="icoArb"]')[0])
        at = minute(row)
        if action == "Entra":
            assert p["entry"] is None, (url, p, action)
            p.update(status="sub", entry=at)
            entries.append(at)
        elif action == "Sale":
            assert p["exit"] == 90, (url, p, action)
            p["exit"] = at
            exits.append(at)
        else:
            raise ValueError(f"Unsupported substitution {action!r}: {url}")
    if sorted(entries) != sorted(exits):
        raise ValueError(f"Unpaired substitution minutes at {url}: {entries}, {exits}")
    lost = 0
    for row in report_groups(doc, "tarj")[ours]:
        key = player_key(row)
        card = row.xpath('.//div[contains(@class,"infoArb")]//img/@alt')[0]
        if key not in records or "Roja" not in card:
            continue
        p, at = records[key], minute(row)
        if p["entry"] is not None and p["entry"] <= at < p["exit"]:
            assert p["exit"] == 90, (url, p, card)
            p.update(exit=at, dismissed=True)
            lost += 90-at
    attributed = defaultdict(int)
    for team, rows in report_groups(doc, "goles").items():
        for row in rows:
            owner = team
            own_goal = row.xpath('.//div[@class="disp-cell"]')[0].text.strip() == "A"
            if own_goal:
                owner = next(club for club in clubs if club != team)
            elif team == ours:
                p = records[player_key(row)]
                assert p["status"] != "unused", (url, clean(row))
                p["goals"] += 1
            attributed[owner] += 1
    assert [attributed[ours], attributed[fixture["opponent"]]] == score, (url, score, dict(attributed))
    for p in records.values():
        start, end = p.pop("entry"), p.pop("exit")
        p["minutes"] = 0 if start is None else end - start
        assert 0 <= p["minutes"] <= 90, (url, p)
    assert sum(p["minutes"] for p in records.values()) == 990 - lost, url
    return fixture, records


def build(cache):
    manifest = json.loads((ROOT / "club_reports.json").read_text())
    pairs = [(squad, url) for squad, urls in manifest.items() for url in urls]
    with ThreadPoolExecutor(max_workers=4) as pool:
        reports = sorted(pool.map(lambda pair: build_report(pair, cache), pairs),
                         key=lambda pair: (pair[0]["squad"], pair[0]["date"]))
    fixtures = [fixture for fixture, _ in reports]
    by_player = defaultdict(list)
    for fixture, records in reports:
        for key, row in records.items():
            by_player[(fixture["squad"], key)].append((fixture["id"], row))
    squads = {}
    for key, metadata in SQUADS.items():
        matches = [f for f in fixtures if f["squad"] == key]
        assert {f["round"] for f in matches} == set(range(1, metadata["matchesExpected"]+1))
        squads[key] = {**metadata, "season": "Apertura 2026", "matches": matches}
    profiles = {}
    for (_, key), observations in by_player.items():
        profiles.setdefault(key, observations[-1][1]["sourceUrl"])

    def read_profile(item):
        key, url = item
        profile = cached(url, cache, "player-" + key + ".html")
        field = profile.xpath('//dt[contains(normalize-space(.),"Nacionalidad")]/following-sibling::dd[1]')
        value = clean(field[0]) if field else None
        names = profile.xpath('//div[@id="infoJugador"]//h1[@class="nombre"]')
        if not names:
            raise ValueError(f"No registration name on {url}")
        return key, {"fullName": clean(names[0]), "nationality": "México" if value == "Mexicano" else value}

    with ThreadPoolExecutor(max_workers=4) as pool:
        profiles_by_id = dict(pool.map(read_profile, profiles.items()))
    players = []
    for (squad, key), records in by_player.items():
        latest = records[-1][1]
        role_counts = Counter(row["role"] for _, row in records)
        chosen_role = max(reversed([row["role"] for _, row in records]), key=role_counts.get)
        matches = {mid: {k: row[k] for k in ("status", "minutes", "goals", "dismissed")}
                   for mid, row in records}
        timeline = [{"id": f["id"], **matches.get(f["id"], {"status": "notListed",
                     "minutes": 0, "goals": 0, "dismissed": False})} for f in squads[squad]["matches"]]
        player = {"id": squad + "-" + key, "leagueId": key, "squad": squad, "name": latest["name"],
                  "role": chosen_role, "number": latest["number"], "sourceUrl": latest["sourceUrl"],
                  **profiles_by_id[key], "apps": sum(r["status"] in ("starter","sub") for r in timeline),
                  "starts": sum(r["status"] == "starter" for r in timeline),
                  "unused": sum(r["status"] == "unused" for r in timeline),
                  "minutes": sum(r["minutes"] for r in timeline), "goals": sum(r["goals"] for r in timeline),
                  "matches": timeline}
        players.append(player)
    return {"asOf": "2026-12-02", "season": "Apertura 2026", "squads": squads, "matches": fixtures,
            "players": sorted(players, key=lambda p: (p["squad"], -p["minutes"], p["leagueId"]))}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, required=True)
    args = parser.parse_args()
    args.cache_dir.mkdir(parents=True, exist_ok=True)
    data = build(args.cache_dir)
    target = ROOT / "club.js"
    content = "window.FMF_TWIN_CLUB = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    if hashlib.sha256(content.encode("utf-8")).hexdigest() != SNAPSHOT_SHA256:
        raise ValueError("Published facts differ from the 2026-12-02 snapshot. Use the original source cache to reproduce it.")
    target.write_text(content, encoding="utf-8")
    for squad in SQUADS:
        rows = [p for p in data["players"] if p["squad"] == squad]
        print(squad, len(rows), "players;", sum(p["minutes"] for p in rows), "minutes;", sum(p["goals"] for p in rows), "goals")
