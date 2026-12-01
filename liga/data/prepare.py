"""Build the match archive from 15 pinned CC0 OpenFootball season files.

Run python3 liga/data/prepare.py [--cache /path/to/raw-season-files].
Raw cache file names are the first season year, e.g. 2024.txt.
"""

import argparse
import concurrent.futures
import datetime as dt
import json
from pathlib import Path
import re
import urllib.request

DEST = Path(__file__).resolve().parent
REV = "779121b5fadcdafa20430444c88dac6ce20afe81"
TREE = f"https://github.com/openfootball/world/tree/{REV}/north-america/mexico"
SOURCE = {
    "name": "OpenFootball",
    "url": TREE,
    "license": "CC0 1.0",
    "licenseUrl": f"https://github.com/openfootball/world/blob/{REV}/LICENSE.md",
    "revision": REV,
}
CLUBS = [
    ("Atlante", "ate", "Atlante", "ATE", "#3667bd"),
    ("Atlas Guadalajara", "atl", "Atlas", "ATL", "#db5554"),
    ("Atlético San Luis", "asl", "Atlético de San Luis", "ASL", "#db5169"),
    ("CD Veracruz", "ver", "Veracruz", "VER", "#cf495c"),
    ("CF América", "ame", "América", "AME", "#e2bf43"),
    ("CF Monterrey", "mty", "Monterrey", "MTY", "#6389c8"),
    ("CF Pachuca", "pac", "Pachuca", "PAC", "#5498d5"),
    ("Chiapas FC", "chp", "Chiapas FC", "CHP", "#d68248"),
    ("Club León", "leo", "León", "LEO", "#49a675"),
    ("Club Necaxa", "nec", "Necaxa", "NEC", "#e15667"),
    ("Club San Luis", "slu", "San Luis FC", "SLU", "#c9a352"),
    ("Club Tijuana", "tij", "Tijuana", "TIJ", "#d34c60"),
    ("Cruz Azul", "caz", "Cruz Azul", "CAZ", "#4f97eb"),
    ("Deportivo Guadalajara", "gdl", "Guadalajara", "GDL", "#e86971"),
    ("Deportivo Toluca", "tol", "Toluca", "TOL", "#ed5c5c"),
    ("Dorados de Sinaloa", "dor", "Dorados", "DOR", "#daac4b"),
    ("Estudiantes Tecos", "tec", "Estudiantes Tecos", "TEC", "#be874e"),
    ("FC Juárez", "jua", "FC Juárez", "JUA", "#66ab6b"),
    ("Gallos Blancos", "qro", "Querétaro", "QRO", "#4f8dcc"),
    ("Jaguares Chiapas", "jag", "Jaguares de Chiapas", "JAG", "#cb9357"),
    ("Leones Negros", "udg", "Leones Negros UdeG", "UDG", "#c89d45"),
    ("Lobos BUAP", "lob", "Lobos BUAP", "LOB", "#b77e9f"),
    ("Mazatlán FC", "maz", "Mazatlán", "MAZ", "#ae80d0"),
    ("Monarcas Morelia", "mor", "Morelia", "MOR", "#d6ad4f"),
    ("Puebla FC", "pue", "Puebla", "PUE", "#5bb3d4"),
    ("Pumas UNAM", "pum", "Pumas UNAM", "PUM", "#cfab71"),
    ("Santos Laguna", "san", "Santos Laguna", "SAN", "#49b28b"),
    ("UANL Tigres", "tig", "Tigres UANL", "TIG", "#e3b749"),
]
CLUB_ID = {source: club for source, club, *_ in CLUBS}
DATE = re.compile(
    r"^\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun) ([A-Z][a-z]{2}) (\d{1,2})(?: (\d{4}))?\s*$"
)
GAME = re.compile(r"^\s*(?:(\d\d:\d\d)\s+)?(.*?)\s+v\s+(.*?)\s+(\d.*|\[cancelled\])$")
PAIR = re.compile(r"(\d+)-(\d+)")


def get_year(year, cache):
    name = f"{year}-{(year + 1) % 100:02}_mx1.txt"
    path = cache / f"{year}.txt" if cache else None
    if path and path.exists():
        return path.read_text(encoding="utf-8")
    raw = urllib.request.urlopen(
        f"https://raw.githubusercontent.com/openfootball/world/{REV}/north-america/mexico/{name}",
        timeout=25,
    ).read()
    if path:
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(raw)
    return raw.decode("utf-8")


def parse_score(raw):
    full = [tuple(map(int, match)) for match in PAIR.findall(raw)]
    if "pen." in raw or "a.e.t." in raw:
        # Football.TXT lists tiebreaks before the parenthesised 90- and 45-minute scores.
        if "(" not in raw:
            raise ValueError(raw)
        regulation = [
            tuple(map(int, match)) for match in PAIR.findall(raw.split("(", 1)[1])
        ]
        ft = regulation[0]
        ht = (
            regulation[1]
            if len(regulation) > 1
            else (ft if ft == (0, 0) else (None, None))
        )
    else:
        ft = full[0]
        ht = full[1] if len(full) > 1 else (ft if ft == (0, 0) else (None, None))
    return ft, ht


def parse_year(year, raw):
    output = []
    date = None
    for line in raw.splitlines():
        t = line.strip()
        if not t or t[0] in "#=":
            continue
        if t.startswith("▪"):
            half, phase = t[1:].strip().split(", ", 1)
            regular = "Playoffs" not in half
            half = half.split()[0]
            tour_year = year if half == "Apertura" else year + 1
            tid = half[0] + str(tour_year)
            round_num = int(phase.split()[-1]) if regular else None
            continue
        d = DATE.fullmatch(line)
        if d:
            dow, month, day, explicit = d.groups()
            month_num = dt.datetime.strptime(month, "%b").month
            y = int(explicit) if explicit else year + int(month_num <= 6)
            date = dt.date(y, month_num, int(day))
            assert date.strftime("%a") == dow, (line, date, year)
            continue
        m = GAME.fullmatch(line)
        if not m:
            raise ValueError((year, line))
        time, h, a, raw_score = m.groups()
        if raw_score == "[cancelled]":
            continue
        home, away = CLUB_ID[h], CLUB_ID[a]
        ft, ht = parse_score(raw_score)
        row = dict(
            id=f"{tid}-{date:%m%d}-{home}-{away}",
            tournament=tid,
            date=date.isoformat(),
            stage="regular" if regular else "playoff",
            round=round_num,
            home=home,
            away=away,
            gh=ft[0],
            ga=ft[1],
            htH=ht[0],
            htA=ht[1],
        )
        if not regular:
            row["phase"] = phase
        if "pen." in raw_score or "a.e.t." in raw_score:
            row["scoreDetail"] = raw_score
        if "[awarded]" in raw_score:
            row["awarded"] = True
        # The pinned archive duplicated the Morelia semifinal return leg and misplaced
        # the Puebla quarterfinal by one calendar day. See README.md for the reports.
        if row["id"] == "A2019-1208-mor-ame":
            row.update(
                id="A2019-1205-mor-ame",
                date="2019-12-05",
                gh=2,
                ga=0,
                htH=1,
                htA=0,
                correction="Kaggle 291777 + TV Azteca",
            )
        elif row["id"] == "C2022-0510-pue-ame":
            row.update(
                id="C2022-0511-pue-ame",
                date="2022-05-11",
                correction="Kaggle 861502 + Club América",
            )
        output.append(row)
    return output


def build(cache):
    years = list(range(2010, 2025))
    with concurrent.futures.ThreadPoolExecutor(max_workers=7) as pool:
        archives = list(pool.map(lambda y: get_year(y, cache), years))
    matches = sorted(
        [r for y, source in zip(years, archives) for r in parse_year(y, source)],
        key=lambda r: (r["date"], r["id"]),
    )
    tournaments = []
    for tid in dict.fromkeys(m["tournament"] for m in matches):
        tour = [m for m in matches if m["tournament"] == tid]
        regular = [m for m in tour if m["stage"] == "regular"]
        teams = set(k for m in regular for k in (m["home"], m["away"]))
        half = "Apertura" if tid[0] == "A" else "Clausura"
        year = int(tid[1:])
        expected = len(teams) * (len(teams) - 1) // 2
        complete = len(regular) == expected
        assert tid == "C2020" or complete, (tid, len(regular), expected)
        assert len({frozenset((r["home"], r["away"])) for r in regular}) == len(
            regular
        ), tid
        tournaments.append(
            {
                "id": tid,
                "label": f"{half} {year}",
                "year": year,
                "half": half,
                "complete": complete,
                "rounds": max(r["round"] for r in regular),
                "clubCount": len(teams),
                "regularCount": len(regular),
                "playoffCount": len(tour) - len(regular),
            }
        )
    assert len(matches) == 4987 and len({m["id"] for m in matches}) == len(matches)
    assert len(tournaments) == 30
    tol = [
        r
        for r in matches
        if r["tournament"] == "C2025"
        and r["stage"] == "regular"
        and "tol" in (r["home"], r["away"])
    ]
    scores = [
        (r["gh"], r["ga"]) if r["home"] == "tol" else (r["ga"], r["gh"]) for r in tol
    ]
    assert (
        len(scores),
        sum(h > a for h, a in scores),
        sum(h == a for h, a in scores),
        sum(h < a for h, a in scores),
        sum(h for h, a in scores),
    ) == (17, 11, 4, 2, 41)
    clubs = {
        club: {"name": name, "short": short, "color": color}
        for _, club, name, short, color in CLUBS
    }
    result = {
        "source": SOURCE,
        "clubs": clubs,
        "tournaments": tournaments,
        "matches": matches,
    }
    (DEST / "matches.js").write_text(
        "window.LIGA_DATA = "
        + json.dumps(result, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(
        "matches/tournaments/clubs",
        len(matches),
        len(tournaments),
        len(clubs),
        "regular",
        sum(r["stage"] == "regular" for r in matches),
        "halftime",
        sum(r["htH"] is not None for r in matches),
        "dates",
        matches[0]["date"],
        matches[-1]["date"],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    build(parser.parse_args().cache)
