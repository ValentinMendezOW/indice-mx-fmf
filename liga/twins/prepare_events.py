"""Build the 2018 Mexico event panel and independent World Cup role baselines.

python3 liga/twins/prepare_events.py [--cache-dir PATH]
The script needs standard Python only. Raw Figshare downloads are cached / verified.
Counts include stoppage-time events, denominators use regulation minutes. Roles
are the published Wyscout player classification, not each match's tactical role.
"""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import urllib.request
import zipfile

MEXICO = 15473
SOURCE = {
    "title": "Wyscout, Pappalardo & Massucco (2019)",
    "url": "https://doi.org/10.6084/m9.figshare.c.4415000.v5",
    "paper": "https://www.nature.com/articles/s41597-019-0247-7",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "squadUrl": "https://datencenter.dfb.de/en/competitions/fifa-world-cup/seasons/2018-in-russia/teams/mexico",
    "reportUrl": "https://img.fifa.com/image/upload/evdvpfdkueqrdlbbrrus.pdf#page=133",
}
FILES = {
    "events.zip": (14464685, "877e015b716ffdeea18f04418e3f24fed307ed03c37ff305cabe1f47c4822a45"),
    "matches.zip": (14464622, "c8f92bb7533e5c127e043cee764c991b5c25b4f5e70a65be931baae0b1765ce9"),
    "players.json": (15073721, "877a111cb1005b73df5645e9338bd74fb4b496bace2fbc545a72abb3b73efa2e"),
}
# Display names and shirt numbers matched to DFB's 2018 squad register.
SQUAD = {
    112542: (1, "José de Jesús Corona"), 112777: (2, "Hugo Ayala"),
    255387: (3, "Carlos Salcedo"), 59003: (4, "Rafael Márquez"),
    284267: (5, "Érick Gutiérrez"), 3349: (6, "Jonathan dos Santos"),
    112366: (7, "Miguel Layún"), 112253: (8, "Marco Fabián"),
    112392: (9, "Raúl Jiménez"), 8297: (10, "Giovani dos Santos"),
    3685: (11, "Carlos Vela"), 112813: (12, "Alfredo Talavera"),
    25816: (13, "Guillermo Ochoa"), 7941: (14, "Javier Hernández"),
    3795: (15, "Héctor Moreno"), 112459: (16, "Héctor Herrera"),
    112522: (17, "Jesús Manuel Corona"), 3384: (18, "Andrés Guardado"),
    112710: (19, "Oribe Peralta"), 112556: (20, "Javier Aquino"),
    448210: (21, "Edson Álvarez"), 295156: (22, "Hirving Lozano"),
    336178: (23, "Jesús Gallardo"),
}
OPPONENTS = {
    3148: ("Alemania", "Germany"), 14855: ("Corea del Sur", "South Korea"),
    7047: ("Suecia", "Sweden"), 6380: ("Brasil", "Brazil"),
}
ROLES = {"GKP": "GK", "DEF": "DF", "MID": "MF", "FWD": "FW"}
METRICS = ("actions", "passes", "completed", "progressive", "shots", "goals",
           "duels", "duelsWon", "saveAttempts", "saves")


def digest(path):
    with path.open("rb") as stream:
        h = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            h.update(chunk)
        return h.hexdigest()


def source_file(directory, name):
    ref, expected = FILES[name]
    path = directory / ("fmf_tactics_" + name)
    if path.exists() and digest(path) == expected:
        return path
    directory.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stream:
        staging = Path(stream.name)
    try:
        urllib.request.urlretrieve(f"https://ndownloader.figshare.com/files/{ref}", staging)
        if digest(staging) != expected:
            raise ValueError(f"Unexpected Figshare checksum for {name}")
        os.replace(staging, path)
    finally:
        staging.unlink(missing_ok=True)
    return path


def world_cup(cache, entity):
    with zipfile.ZipFile(source_file(cache, entity + ".zip")) as z:
        with z.open(entity + "_World_Cup.json") as f:
            return json.load(f)


def appearance_rows(formation):
    """Return appearances and nominal minutes, including listed but unused players."""
    rows = {p["playerId"]: {"status": "starter", "minutes": 90} for p in formation["lineup"]}
    assert len(rows) == 11
    for p in formation["bench"]:
        assert p["playerId"] not in rows
        rows[p["playerId"]] = {"status": "unused", "minutes": 0}
    for sub in formation["substitutions"]:
        # Provider stamps the first minute of the second half as 46.
        # FIFA explicitly labels Mexico's 46' Brazil change as half-time.
        minute = 45 if sub["minute"] == 46 else min(90, sub["minute"])
        outgoing, incoming = rows[sub["playerOut"]], rows[sub["playerIn"]]
        assert incoming["status"] == "unused" and outgoing["status"] in ("starter", "sub")
        outgoing["minutes"] -= 90 - minute
        incoming.update(status="sub", minutes=90 - minute)
    assert sum(row["minutes"] for row in rows.values()) == 11 * 90
    assert min(row["minutes"] for row in rows.values()) >= 0
    return rows


def classified(event):
    kind, subtype = event["eventId"], event["subEventId"]
    tags = {t["id"] for t in event["tags"]}
    a = event["positions"][0] if event["positions"] else None
    b = event["positions"][1] if len(event["positions"]) == 2 else None
    counts = Counter(actions=1)
    if kind == 8:
        category, outcome = "pass", int(1801 in tags)
        counts.update(passes=1, completed=outcome,
                      progressive=int(bool(outcome and a and b and b["x"] - a["x"] >= 10)))
    elif kind == 1:
        category, outcome = "duel", int(703 in tags)
        counts.update(duels=1, duelsWon=outcome)
    elif subtype in (100, 33, 35):
        category, outcome = "shot", int(101 in tags)
        counts.update(shots=1, goals=outcome)
    elif kind == 9:
        category, outcome = "save", int(1801 in tags)
        counts.update(saveAttempts=1, saves=outcome)
    elif subtype == 70:
        category, outcome = "carry", int(1801 in tags)
    else:
        category, outcome = ("restart" if kind == 3 else "other"), None
    if (kind in (4, 9) or subtype == 34) and a and (a["x"], a["y"]) in ((0, 0), (100, 100)):
        a = None  # Provider's categorical placeholder, not a recorded location.
    if category not in ("pass", "carry"):
        b = None  # In particular, shot endpoints are provider-coded placeholders.
    return counts, a, b, category, outcome


def complete_counts(counts):
    return {metric: counts[metric] for metric in METRICS}


def event_row(event, a, b, kind, outcome):
    return [event["id"], {"1H": 1, "2H": 2}[event["matchPeriod"]],
            round(event["eventSec"], 3), a and a["x"], a and a["y"],
            b and b["x"], b and b["y"], kind, outcome]


def has_dismissal(match):
    for team in match["teamsData"].values():
        f = team["formation"]
        for member in f["lineup"] + f["bench"]:
            if member["redCards"] not in ("0", 0, "null", None):
                return True
    return False


def build(cache):
    people = {p["wyId"]: p for p in json.loads(source_file(cache, "players.json").read_text())}
    games = world_cup(cache, "matches")
    events = world_cup(cache, "events")
    mexico_matches = sorted((m for m in games if str(MEXICO) in m["teamsData"]),
                            key=lambda m: m["dateutc"])
    mexico_ids = {m["wyId"] for m in mexico_matches}
    dismissal_ids = {e["matchId"] for e in events if any(t["id"] in (1701, 1703) for t in e["tags"])}
    peers = [m for m in games if m["wyId"] not in mexico_ids and m["duration"] == "Regular"
             and m["wyId"] not in dismissal_ids and not has_dismissal(m)]
    peer_ids = {m["wyId"] for m in peers}
    peer_roles = {role: {"minutes": 0, "stats": Counter()} for role in ROLES.values()}
    peer_rows = {}
    for match in peers:
        for team in match["teamsData"].values():
            for player_id, appearance in appearance_rows(team["formation"]).items():
                if appearance["status"] == "unused":
                    continue
                role = ROLES[people[player_id]["role"]["code3"]]
                peer_rows[match["wyId"], player_id] = role
                peer_roles[role]["minutes"] += appearance["minutes"]
    counts = defaultdict(Counter)
    spatial = defaultdict(list)
    peer_unassigned = 0
    for event in events:
        match_id, player_id = event["matchId"], event["playerId"]
        if match_id in peer_ids:
            role = peer_rows.get((match_id, player_id))
            if not role:
                peer_unassigned += 1
                continue
            metrics, *_ = classified(event)
            peer_roles[role]["stats"].update(metrics)
        elif match_id in mexico_ids and event["teamId"] == MEXICO:
            assert player_id in SQUAD
            metrics, a, b, category, outcome = classified(event)
            counts[match_id, player_id].update(metrics)
            spatial[match_id, player_id].append(event_row(event, a, b, category, outcome))
    assert sum(v["minutes"] for v in peer_roles.values()) == len(peers) * 22 * 90
    for cohort in peer_roles.values():
        cohort["stats"] = complete_counts(cohort["stats"])
    matches, players = [], []
    appearances = {}
    for match in mexico_matches:
        mid = match["wyId"]
        team = match["teamsData"][str(MEXICO)]
        other = next(x for x in match["teamsData"].values() if x["teamId"] != MEXICO)
        appearances[mid] = appearance_rows(team["formation"])
        es, en = OPPONENTS[other["teamId"]]
        matches.append({"id": mid, "date": match["dateutc"][:10],
                        "opponent": {"es": es, "en": en}, "score": [team["score"], other["score"]]})
    assert set.union(*(set(rows) for rows in appearances.values())) == set(SQUAD)
    total = Counter()
    for pid, (shirt, name) in sorted(SQUAD.items(), key=lambda kv: kv[1][0]):
        person = people[pid]
        full = " ".join(s for s in (person["firstName"], person["middleName"], person["lastName"]) if s)
        full = re.sub(r"\\u([\da-fA-F]{4})", lambda m: chr(int(m[1], 16)), full)
        logs, player_counts = [], Counter()
        for match in matches:
            key = match["id"], pid
            info = appearances[match["id"]].get(pid, {"status": "notListed", "minutes": 0})
            ordered_events = sorted(spatial[key], key=lambda e: (e[1], e[2], e[0]))
            assert info["minutes"] or not ordered_events
            assert len(ordered_events) == counts[key]["actions"]
            logs.append({"id": key[0], **info, "stats": complete_counts(counts[key]), "events": ordered_events})
            player_counts.update(counts[key])
        total.update(player_counts)
        statuses = Counter(m["status"] for m in logs)
        players.append({"id": pid, "name": name, "fullName": full, "shirt": shirt,
                        "role": ROLES[person["role"]["code3"]], "minutes": sum(m["minutes"] for m in logs),
                        "starts": statuses["starter"], "subApps": statuses["sub"],
                        "unused": statuses["unused"], "stats": complete_counts(player_counts), "matches": logs})
    source_events = [e for e in events if e["matchId"] in mexico_ids and e["teamId"] == MEXICO]
    assert len(mexico_matches) == 4 and len(players) == 23
    assert sum(p["minutes"] for p in players) == 3960
    assert sum(p["starts"] for p in players) == 44 and sum(p["subApps"] for p in players) == 12
    assert total["actions"] == len(source_events) == len({e["id"] for e in source_events})
    assert total["goals"] == sum(m["score"][0] for m in matches)
    return {"source": SOURCE, "matches": matches, "players": players, "totals": complete_counts(total),
            "priorMatches": len(peers), "priorMatchIds": sorted(peer_ids), "rolePriors": peer_roles,
            "priorUnassignedEvents": peer_unassigned}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, default=Path(tempfile.gettempdir()))
    result = build(parser.parse_args().cache_dir)
    encoded = json.dumps(result, separators=(",", ":"), ensure_ascii=False)
    Path(__file__).with_name("events.js").write_text(
        "// Derived from Wyscout data published by Pappalardo and Massucco under CC BY 4.0.\n"
        "// Source, license and attribution are in FMFTwinEvents.source. Transformations: prepare_events.py.\n"
        "window.FMFTwinEvents = " + encoded + ";\n")
    print(len(result["players"]), "Mexico players,", result["priorMatches"], "independent reference matches")
    print(result["totals"])
