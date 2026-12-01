"""Reconcile OpenFootball and the pinned Kaggle 2016-24 Liga MX match CSV.

Run after prepare.py, supplying the downloaded fixture zip as the only argument.
Both sources remain independent; matches.js is never modified by this check.
"""

import argparse
from collections import defaultdict
import csv
from datetime import date, datetime
from hashlib import sha256
import io
import json
from pathlib import Path
import zipfile

DEST = Path(__file__).resolve().parent
FILE = "2016-2024_liga_mx.csv"
DIGEST = "3c26c4c39c5d87c25d48471c49d6f4a659d506a30b7fe02012bdeaf98ad5fe58"
SOURCE = "https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022"
ALIASES = {
    "Atlas": "atl",
    "Atletico San Luis": "asl",
    "Atlético San Luis": "asl",
    "Club America": "ame",
    "Club Queretaro": "qro",
    "Club Tijuana": "tij",
    "Cruz Azul": "caz",
    "FC Juarez": "jua",
    "Guadalajara Chivas": "gdl",
    "Jaguares de Chiapas": "chp",
    "Leon": "leo",
    "León": "leo",
    "Lobos Buap": "lob",
    "Mazatlán": "maz",
    "Monarcas": "mor",
    "Monterrey": "mty",
    "Necaxa": "nec",
    "Pachuca": "pac",
    "Puebla": "pue",
    "Santos Laguna": "san",
    "Tigres UANL": "tig",
    "Toluca": "tol",
    "U.N.A.M. - Pumas": "pum",
    "Veracruz": "ver",
}


def reconcile(archive):
    with zipfile.ZipFile(archive) as zip_file:
        raw = zip_file.read(FILE)
    digest = sha256(raw).hexdigest()
    if digest != DIGEST:
        raise ValueError("The supplied fixture CSV differs from the pinned snapshot")
    rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8-sig"))))
    assert len({row["id"] for row in rows}) == len(rows)
    dataset = (
        (DEST / "matches.js")
        .read_text(encoding="utf-8")
        .removeprefix("window.LIGA_DATA = ")
        .removesuffix(";\n")
    )
    by_pair = defaultdict(list)
    for match in json.loads(dataset)["matches"]:
        key = (match["tournament"], match["stage"], match["home"], match["away"])
        by_pair[key].append(match)
    skipped = 0
    unlinked, linked, mismatch, round_errors, ht_errors = [], set(), [], [], []
    for row in rows:
        if not row["home_goals_fulltime"] or not row["away_goals_fulltime"]:
            skipped += 1
            continue
        half, phase = row["round"].split(" - ")
        year = int(row["season"]) + int(half == "Clausura")
        stage = "regular" if phase.isdigit() else "playoff"
        key = (
            f"{half[0]}{year}",
            stage,
            ALIASES[row["home_team"]],
            ALIASES[row["away_team"]],
        )
        utc_day = datetime.fromisoformat(row["date"]).date()
        # The UTC date in Kaggle can fall one calendar day after the local match date.
        candidates = [
            m
            for m in by_pair[key]
            if abs((utc_day - date.fromisoformat(m["date"])).days) <= 1
        ]
        if len(candidates) != 1:
            unlinked.append(row["id"])
            continue
        match = candidates[0]
        if match["id"] in linked:
            raise ValueError(("duplicate join", match["id"]))
        linked.add(match["id"])
        if stage == "regular" and match["round"] != int(phase):
            round_errors.append(row["id"])
        kaggle_ft = [
            int(float(row[f"{side}_goals_fulltime"])) for side in ("home", "away")
        ]
        if kaggle_ft != [match["gh"], match["ga"]]:
            mismatch.append(
                {
                    "id": row["id"],
                    "match": match["id"],
                    "archive": [match["gh"], match["ga"]],
                    "kaggle": kaggle_ft,
                }
            )
        ht = [row[f"{side}_goals_half_time"] for side in ("home", "away")]
        if (
            all(ht)
            and match["htH"] is not None
            and list(map(lambda v: int(float(v)), ht)) != [match["htH"], match["htA"]]
        ):
            ht_errors.append(row["id"])
    audit = {
        "source": SOURCE,
        "file": FILE,
        "sha256": digest,
        "rows": len(rows),
        "scored": len(rows) - skipped,
        "missingResult": skipped,
        "linked": len(linked),
        "unlinked": unlinked,
        "scoreAgreement": len(linked) - len(mismatch),
        "scoreDisagreements": mismatch,
        "regularRoundDisagreements": round_errors,
        "halfTimeDisagreements": ht_errors,
    }
    (DEST / "audit.js").write_text(
        "window.LIGA_AUDIT = "
        + json.dumps(audit, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(json.dumps(audit, ensure_ascii=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    reconcile(parser.parse_args().archive)
