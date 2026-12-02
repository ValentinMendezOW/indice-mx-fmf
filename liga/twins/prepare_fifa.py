"""Normalize individual match facts from Mexico's five FIFA World Cup 2026 reports.

Run python3 liga/twins/prepare_fifa.py. Requires Poppler pdftotext on PATH.
Raw reports are fetched from FIFA and verified against pinned SHA-256 inputs.
Minutes use the full-time reports, including stoppage time. Passing network
edges are the directed player-to-player counts, independent of distribution
tables. An unused or unlisted player has no physical maximum for that match.
"""
import argparse
from collections import Counter, defaultdict
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.request

TECH = "https://www.fifatrainingcentre.com/media/native/tournaments/fifa-world-cup/2026/"
FULL = "https://fdp.fifa.org/assetspublic/ce281/"
INPUTS = [
    (1, 12452, "PMSR-M01%20MEX%20V%20RSA.pdf", "Sudáfrica", "South Africa",
     "0f56ac3c6c8b5b9cd0ce3f2ff1bd45def775401e126706c4f2b5db3257c4fbf7",
     "f8086f18fac9bd82d84faedbcbf98c5a38a952886c985118732769c9afc3bbad"),
    (28, 12451, "PMSR-M28-MEX-V-KOR.pdf", "Corea del Sur", "South Korea",
     "40e5663887806285da56121cd2e97a45e7c7094933bec0fcf925e9ac5cb684bc",
     "950b40c8f958eadebc447a86e8b2c4c6d5097e1d9a44e57354fe74a9b0862b58"),
    (53, 12453, "PMSR-M53-CZE-V-MEX.pdf", "Chequia", "Czechia",
     "d5580faa39e2c591d30600206bdf7be3bb655bcadcdfa93d3c9f535fe4c8b7c9",
     "78c046e4d5a9e2a73ab45dfabb255a0aeec347f1f3ad3bab797204e03af00fec"),
    (79, 12529, "PMSR-M79-MEX-V-ECU.pdf", "Ecuador", "Ecuador",
     "1563547368929f4e56c351b3d006e14ded81b226c2bed9563128602eb4278d01",
     "b799a659fdd62a8e989eb22cd039866a81284e28e95df589cf38d788808a4c7d"),
    (92, 12540, "PMSR-M92-MEX-V-ENG.pdf", "Inglaterra", "England",
     "7c4f96f154cb3f7ca659e5a88e02a85fd4a6afbacfcfb3e2f9b2bcd61276e33a",
     "2e5a10e3455f8a5989b424eed593491cac93dae8bb3b11442ae15233a7c90636"),
]
# Restore accents omitted from Latin-letter FIFA tables. The source number,
# surname, first name and tournament position are verified for every match.
NAMES = [
    "Raúl Rangel", "Jorge Sánchez", "César Montes", "Edson Álvarez", "Johan Vásquez",
    "Erik Lira", "Luis Romo", "Álvaro Fidalgo", "Raúl Jiménez", "Alexis Vega",
    "Santiago Giménez", "Carlos Acevedo", "Guillermo Ochoa", "Armando González",
    "Israel Reyes", "Julián Quiñones", "Orbelín Pineda", "Obed Vargas", "Gilberto Mora",
    "Mateo Chávez", "César Huerta", "Guillermo Martínez", "Jesús Gallardo",
    "Luis Chávez", "Roberto Alvarado", "Brian Gutiérrez",
]
METRICS = ("passes", "completed", "shots", "goals", "breaks", "pressures", "sprints", "distance")
TABLES = {"distribution": "In Possession - Distributions", "physical": "Physical Data",
          "network": "Passing Networks", "defensive": "Out of Possession"}


def pdf_text(directory, stem, url, digest):
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / (stem + ".pdf")
    if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        with tempfile.NamedTemporaryFile(dir=directory, delete=False) as f:
            temp = Path(f.name)
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "FMF-research/1.0"})
            with urllib.request.urlopen(request, timeout=45) as response:
                temp.write_bytes(response.read())
            if hashlib.sha256(temp.read_bytes()).hexdigest() != digest:
                raise ValueError(f"FIFA report changed for {stem}: verify revised facts before rebuilding")
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)
    return subprocess.check_output(["pdftotext", "-layout", str(path), "-"]).decode().split("\f")


def sheet(pages, heading):
    found = [(i + 1, p) for i, p in enumerate(pages) if re.search(
        "^" + re.escape(heading) + r"\s{2,}Mexico\s*$", p, re.M)]
    if len(found) != 1:
        raise ValueError(f"Expected one Mexico sheet for {heading}, found {len(found)}")
    return found[0]


def names_in_lineup(cover):
    # Page 1 has two independently typeset columns; the second NAME header
    # begins at the x position of the away side's # column.
    header = next(line for line in cover.splitlines() if line.count("POS") == 2)
    split = header.rindex("#")
    country_line = next(l for l in cover.splitlines() if "MEXICO (MEX)" in l)
    mexico_left = country_line.index("MEXICO (MEX)") < split
    roster = {}
    for line in cover.splitlines():
        side = line[:split] if mexico_left else line[split:]
        m = re.match(r"\s*(\d+)\s+(GK|DF|MF|FW)\s+([A-Z]+)\s+([A-Za-z]+)\b", side)
        if m:
            number, role, family, given = m.groups()
            roster[int(number)] = (role, given, family)
    assert len(roster) >= 23
    return roster


def appearances(pages):
    page = next(p for p in pages if "AoG/OT" in p and "Mexico (MEX)" in p)
    mx = page.split("Mexico (MEX)", 1)[1].split("OWN GOALS", 1)[0]
    rows = {}
    status = "starter"
    for l in mx.splitlines():
        if "SUBSTITUTES" in l:
            status = "sub"
        m = re.match(r"\s*(\d+)\s+(GK|DF|MF|FW)\s+[A-Z]+\s+[A-Za-z]+\s+(\d+)\s+(\d+)\s+", l)
        if m:
            number, role, minutes, goals = m.groups()
            rows[int(number)] = (status, int(minutes), role, int(goals))
    assert sum(r[0] == "starter" for r in rows.values()) == 11
    return rows


def table_rows(page):
    rows = {}
    for line in page.splitlines():
        m = re.match(r"^\s*(\d+)\s+([A-Za-z]+)\s+([A-Z]+)\s+(\S.*)$", line)
        if m:
            number, given, family, tail = m.groups()
            rows[int(number)] = ((given, family), tail.split())
    assert len(rows) >= 11
    return rows


def directed_network(page):
    # Rows and columns name the same footballers, in the same order. The
    # printed main diagonal is blank. The table to its right describes top pairs.
    rows = table_rows(page)
    n = len(rows)
    links = {}
    for sender, (_, terms) in rows.items():
        numeric = terms[:n-1]
        assert len(numeric) == n - 1 and all(t.isdecimal() for t in numeric)
        receivers = [p for p in rows if p != sender]
        links[sender] = [[who, int(c)] for who, c in zip(receivers, numeric) if int(c)]
    return links


def empty_stats():
    return {**dict.fromkeys(METRICS, 0), "topSpeed": None}


def aggregated(rows):
    stats = {k: round(sum(row[k] for row in rows), 1) for k in METRICS}
    stats["topSpeed"] = max((row["topSpeed"] for row in rows if row["topSpeed"] is not None), default=None)
    return stats


def side_number(page, label, home, pair=False):
    line = next(l for l in page.splitlines() if label in l)
    part = line.split(label)[0 if home else 1].strip()
    if pair:
        return [int(i) for i in re.findall(r"\d+", part)]
    return float(part.split()[0])


def build(cache):
    matches, games_by_player, identities = [], defaultdict(list), {}
    for mid, ref, filename, es, en, technical_hash, official_hash in INPUTS:
        url, report = TECH + filename, FULL + f"r{ref}/pdf/FullTimeMatchReport-English.pdf"
        tech = pdf_text(cache, "m" + str(mid), url, technical_hash)
        full = pdf_text(cache, "ft" + str(mid), report, official_hash)
        cover = [l.strip() for l in tech[0].splitlines() if l.strip()]
        dt = datetime.strptime(cover[2], "%d %B %Y").date().isoformat()
        home = cover[0].startswith("Mexico ")
        score = list(map(int, re.search(r"(\d+)\s*-\s*(\d+)", cover[0]).groups()))
        if not home:
            score.reverse()
        roster, played = names_in_lineup(full[0]), appearances(full)
        for no, identity in roster.items():
            assert identities.setdefault(no, identity) == identity
        assert set(played) <= set(roster)
        tables = {key: sheet(tech, title) for key, title in TABLES.items()}
        pages = {key: n for key, (n, _) in tables.items()}
        network = directed_network(tables["network"][1])
        offense = table_rows(tables["distribution"][1])
        defence = table_rows(tables["defensive"][1])
        physical = table_rows(tables["physical"][1])
        assert set(played) == set(network) == set(offense) == set(defence) == set(physical)
        match_metrics = []
        for no in range(1, 27):
            logs = games_by_player[no]
            if no not in played:
                logs.append({"id": mid, "status": "unused" if no in roster else "notListed",
                             "minutes": 0, "stats": empty_stats(), "links": []})
                continue
            status, minutes, role, official_goals = played[no]
            assert role == roster[no][0] and minutes > 0
            identity = tuple(identities[no][1:])
            assert all(tab[no][0] == identity for tab in [offense, defence, physical])
            a, b, c = (tab[no][1] for tab in (offense, defence, physical))
            assert len(a) == 14 and len(b) == 14 and len(c) == 9
            stats = {"passes": int(a[0]), "completed": int(a[1]), "shots": int(a[12]), "goals": int(a[13]),
                     "breaks": int(a[7]), "pressures": int(b[3]), "sprints": int(float(c[7])),
                     "distance": float(c[0]), "topSpeed": float(c[8])}
            assert official_goals == stats["goals"] and stats["completed"] <= stats["passes"]
            logs.append({"id": mid, "status": status, "minutes": minutes, "stats": stats, "links": network[no]})
            match_metrics.append(stats)
        sums = aggregated(match_metrics)
        checks = tech[2]
        # Individual distribution totals and the independently printed team table.
        observed = side_number(checks, "Total Passes (Complete)", home, pair=True)
        assert observed == [sums["passes"], sums["completed"]]
        assert sums["goals"] == score[0]
        assert sums["breaks"] == side_number(checks, "Completed Line Breaks", home)
        assert sums["shots"] == side_number(checks, "Attempts at Goal (On Target)", home, pair=True)[0]
        assert sums["pressures"] == side_number(checks, "(Direct Pressures)", home, pair=True)[-1]
        assert abs(sums["distance"]/1000 - side_number(checks, "Total Distance Covered", home)) < 0.15
        edges = sum(count for links in network.values() for _, count in links)
        if mid == 28:
            # Independent check of direction and jersey mapping, visible as the
            # first two top pairs on FIFA's Mexico passing-network page.
            assert dict(network[5])[4] == 20 and dict(network[4])[5] == 17
        matches.append({"id": mid, "date": dt, "opponent": {"es": es, "en": en}, "score": score,
                        "url": url, "reportUrl": report, "pages": pages, "networkPasses": edges,
                        "stats": sums, "minutes": sum(p[1] for p in played.values())})
    assert set(identities) == set(range(1, 27))
    players = []
    for no in range(1, 27):
        logs = games_by_player[no]
        states = Counter(l["status"] for l in logs)
        links = Counter()
        for log in logs:
            links.update(dict(log["links"]))
        players.append({"id": no, "shirt": no, "name": NAMES[no-1], "fullName": NAMES[no-1],
                        "role": identities[no][0], "minutes": sum(l["minutes"] for l in logs),
                        "starts": states["starter"], "subApps": states["sub"], "unused": states["unused"],
                        "stats": aggregated([l["stats"] for l in logs]), "links": sorted(links.items()),
                        "matches": logs})
    total = aggregated([p["stats"] for p in players])
    assert total == aggregated([m["stats"] for m in matches])
    assert sum(p["minutes"] for p in players) == sum(m["minutes"] for m in matches)
    return {"source": {"title": "FIFA Training Centre / FIFA World Cup 2026", "url": matches[0]["url"],
                       "reportUrl": matches[0]["reportUrl"]},
            "matches": matches, "players": players, "totals": total,
            "networkPasses": sum(m["networkPasses"] for m in matches)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache-dir", type=Path, default=Path(tempfile.gettempdir())/"fmf-twin-fifa")
    data = build(parser.parse_args().cache_dir)
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    Path(__file__).with_name("fifa.js").write_text(
        "// Normalized match facts from FIFA's 2026 post-match and full-time reports. Sources are linked on every match.\n"
        "window.FMFTwinFifa = " + encoded + ";\n")
    print("FIFA cohort:", len(data["players"]), "players,", len(data["matches"]), "matches")
    print(data["totals"], "network passes", data["networkPasses"])
