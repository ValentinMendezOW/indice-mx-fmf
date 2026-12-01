"""Extract three out-of-period Liga MX regular seasons from pinned Wikipedia revisions.

Requires beautifulsoup4. Run python3 liga/data/prepare_holdout.py [--cache path].
Each input is cached as its revision id followed by .html. See README for attribution.
"""

import argparse
from collections import Counter
from datetime import date
import json
from pathlib import Path
import re
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from bs4 import BeautifulSoup

DEST = Path(__file__).resolve().parent
REVISIONS = {"A2025": 175210291, "C2026": 175234542, "A2026": 176537513}
ALIASES = {
    "América": "ame",
    "Atlas": "atl",
    "Atlante": "ate",
    "Atlético de San Luis": "asl",
    "Cruz Azul": "caz",
    "Guadalajara": "gdl",
    "Juárez": "jua",
    "León": "leo",
    "Mazatlán": "maz",
    "Monterrey": "mty",
    "Necaxa": "nec",
    "Pachuca": "pac",
    "Puebla": "pue",
    "Pumas UNAM": "pum",
    "Querétaro": "qro",
    "Santos Laguna": "san",
    "Tigres UANL": "tig",
    "Tijuana": "tij",
    "Toluca": "tol",
}
MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
LICENSE = {
    "name": "CC BY-SA 4.0",
    "url": "https://creativecommons.org/licenses/by-sa/4.0/",
}


def load_revision(url, revision, cache):
    path = cache / f"{revision}.html" if cache else None
    if path and path.is_file():
        return path.read_bytes()
    request = Request(
        url, headers={"User-Agent": "LigaMX-Research/1.0 (football research)"}
    )
    with urlopen(request, timeout=20) as response:
        raw = response.read()
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
    return raw


def grid_rows(table):
    # Date, stadium and kickoff cells sometimes span several matches of the same jornada.
    occupied = {}
    for rowno, tr in enumerate(table.select("tr")[2:]):
        col = 0
        for td in tr.find_all("td", recursive=False):
            while (rowno, col) in occupied:
                col += 1
            width = int(td.get("colspan", 1))
            for h in range(int(td.get("rowspan", 1))):
                for w in range(width):
                    occupied[rowno + h, col + w] = td
            col += width
        yield [occupied[rowno, i] for i in range(7)]


def extract(tournament, raw):
    soup = BeautifulSoup(raw, "html.parser")
    matches = []
    for table in soup.select("table.wikitable"):
        header = table.find("tr")
        if not header:
            continue
        title = re.fullmatch(r"Jornada (\d+)", header.get_text(strip=True))
        if not title:
            continue
        round_no = int(title[1])
        year = int(tournament[1:])
        for h, score, a, stadium, day, _kickoff, attendance in grid_rows(table):
            home = ALIASES[h.get_text(" ", strip=True)]
            away = ALIASES[a.get_text(" ", strip=True)]
            ft = re.search(r"(\d+)\s*[–—-]\s*(\d+)", score.get_text(" ", strip=True))
            cmpdate = re.search(r"(\d{1,2}) de (\w+)", day.get_text(" ", strip=True))
            if not ft or not cmpdate:
                raise ValueError(
                    (tournament, round_no, home, away, score.get_text(), day.get_text())
                )
            mdate = date(year, MONTHS.index(cmpdate[2]) + 1, int(cmpdate[1]))
            result = {
                "id": f"{tournament}-{mdate:%m%d}-{home}-{away}",
                "tournament": tournament,
                "date": mdate.isoformat(),
                "stage": "regular",
                "round": round_no,
                "home": home,
                "away": away,
                "gh": int(ft[1]),
                "ga": int(ft[2]),
            }
            raw_attendance = re.sub(
                r"\s*\[[^]]+\]", "", attendance.get_text(" ", strip=True)
            )
            cleaned = re.sub(r"[\s,\u00a0\u202f]", "", raw_attendance)
            result["attendance"] = int(cleaned) if cleaned.isdigit() else None
            venue = re.sub(r"\s*\[[^]]+\]", "", stadium.get_text(" ", strip=True))
            result["venue"] = venue.replace("Olimpico", "Olímpico").strip() or None
            if result["attendance"] is None:
                print(
                    "Attendance not numeric",
                    tournament,
                    round_no,
                    home,
                    away,
                    repr(raw_attendance),
                )
            anchor = score.find("a", href=True)
            if anchor and urlparse(anchor["href"]).hostname in (
                "ligamx.net",
                "www.ligamx.net",
            ):
                result["report"] = anchor["href"]
            matches.append(result)
    assert Counter(r["round"] for r in matches) == {i: 9 for i in range(1, 18)}, (
        tournament
    )
    assert len({frozenset((r["home"], r["away"])) for r in matches}) == 153, tournament
    assert len({r["id"] for r in matches}) == 153, tournament
    assert all("2025-05-25" < r["date"] <= "2026-11-30" for r in matches), tournament
    return matches


def club_record(matches, club):
    scores = [
        (r["gh"], r["ga"]) if r["home"] == club else (r["ga"], r["gh"])
        for r in matches
        if club in (r["home"], r["away"])
    ]
    w = sum(h > a for h, a in scores)
    d = sum(h == a for h, a in scores)
    return (
        len(scores),
        w,
        d,
        len(scores) - w - d,
        sum(h for h, _ in scores),
        sum(a for _, a in scores),
        3 * w + d,
    )


def build(cache):
    records = []
    sources = []
    for tournament, revision in REVISIONS.items():
        half = "Apertura" if tournament[0] == "A" else "Clausura"
        label = f"{half} {tournament[1:]}"
        url = f"https://es.wikipedia.org/w/index.php?title=Torneo_{half}_{tournament[1:]}_(M%C3%A9xico)&oldid={revision}"
        rows = extract(tournament, load_revision(url, revision, cache))
        records.extend(rows)
        sources.append(
            {
                "id": tournament,
                "label": label,
                "url": url,
                "revision": revision,
                "attribution": "Colaboradores de Wikipedia en español",
            }
        )
        club = {"A2025": "tol", "C2026": "pum", "A2026": "gdl"}[tournament]
        rec = club_record(rows, club)
        print(
            tournament,
            len(rows),
            min(r["date"] for r in rows),
            max(r["date"] for r in rows),
            club,
            rec,
            "report links",
            sum("report" in r for r in rows),
        )
        expected = {
            "A2025": (17, 11, 4, 2, 43, 18, 37),
            "C2026": (17, 10, 6, 1, 34, 17, 36),
            "A2026": (17, 9, 6, 2, 27, 15, 33),
        }
        assert rec == expected[tournament], rec
    records.sort(key=lambda m: (m["date"], m["id"]))
    dataset = {
        "matches": records,
        "sources": sources,
        "license": LICENSE,
        "adaptation": "Se extrajeron la fecha, los clubes, la jornada y el marcador de las tablas. Se normalizaron las claves de equipo, el estadio y la asistencia reportada. Se excluyó la liguilla.",
    }
    (DEST / "holdout.js").write_text(
        "window.LIGA_HOLDOUT="
        + json.dumps(dataset, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    build(parser.parse_args().cache)
