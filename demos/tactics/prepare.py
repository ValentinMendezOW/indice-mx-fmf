"""Rebuild the offline shot sample and fitted model.

uv run --with numpy --with scipy python demos/tactics/prepare.py
The three CC BY 4.0 source downloads are cached in the system temp directory.
"""

import hashlib
import json
import math
import re
import tempfile
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from scipy.optimize import minimize
from scipy.special import expit


FILES = {
    "events.zip": (14464685, "7c20e8647e7eda58d7838a0c7b1ec6ab"),
    "matches.zip": (14464622, "51d80beb17480919f69a53a0152c2d71"),
    "players.json": (15073721, "f28ddf6326281efeda6488b2169f5609"),
}
LEAGUES = ["England", "France", "Germany", "Italy", "Spain"]
MEXICO = 15473
OPPONENTS = {
    3148: ("Alemania", "Grupo F"),
    14855: ("Corea del Sur", "Grupo F"),
    7047: ("Suecia", "Grupo F"),
    6380: ("Brasil", "Octavos de final"),
}
NAMES = {295156: "Hirving Lozano", 3685: "Carlos Vela", 7941: "Javier Hernández"}


def source(filename):
    file_id, digest = FILES[filename]
    path = Path(tempfile.gettempdir()) / f"fmf_tactics_{filename}"
    if not path.exists() or hashlib.md5(path.read_bytes()).hexdigest() != digest:
        urllib.request.urlretrieve(f"https://ndownloader.figshare.com/files/{file_id}", path)
    if hashlib.md5(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Figshare checksum mismatch for {filename}")
    return path


def shots(archive, competition):
    with archive.open(f"events_{competition}.json") as file:
        events = json.load(file)
    return [e for e in events if e["subEventId"] in (33, 35, 100)
            and e["matchPeriod"] in ("1H", "2H", "E1", "E2") and e["positions"]]


def features(event):
    # Nominal 105 x 68 m pitch and 7.32 m goal. Finite angle at the goal line.
    pos = event["positions"][0]
    depth, offset = (100 - pos["x"]) * 1.05, (50 - pos["y"]) * .68
    distance = math.hypot(depth, offset)
    angle = math.atan2(7.32 * depth, depth * depth + offset * offset - 3.66 ** 2)
    tags = {t["id"] for t in event["tags"]}
    return [1., distance, angle, int(403 in tags), int(event["subEventId"] == 33),
            int(event["subEventId"] == 35)]


def targets(events):
    return np.array([int({"id": 101} in e["tags"]) for e in events])


def fit(x, y):
    def objective(beta):
        logits = x @ beta
        loss = np.logaddexp(0, logits).sum() - logits @ y
        gradient = x.T @ (expit(logits) - y)
        return loss, gradient

    solution = minimize(objective, np.zeros(x.shape[1]), method="BFGS", jac=True,
                        options={"gtol": 1e-4})
    if not solution.success:
        raise ValueError(solution.message)
    return solution.x


def player_name(player):
    if player["wyId"] in NAMES:
        return NAMES[player["wyId"]]
    # The source encodes some Unicode characters a second time.
    return re.sub(r"\\+u([0-9a-fA-F]{4})", lambda m: chr(int(m[1], 16)), player["shortName"])


def summarize(event, names):
    tags = {t["id"] for t in event["tags"]}
    kind = {33: "Tiro libre", 35: "Penal", 100: "Remate"}[event["subEventId"]]
    contact = "Cabeza / cuerpo" if 403 in tags else "Zurda" if 401 in tags else "Derecha" if 402 in tags else ""
    minute = math.floor(event["eventSec"] / 60) + 1
    half = int(event["matchPeriod"][0])
    clock = f"{half * 45}+{minute-45}" if minute > 45 else str((half-1)*45 + minute)
    pos = event["positions"][0]
    return {"id": event["id"], "mex": event["teamId"] == MEXICO, "half": half,
            "clock": clock, "player": names[event["playerId"]], "x": pos["x"], "y": pos["y"],
            "kind": kind, "contact": contact, "goal": 101 in tags,
            "blocked": 2101 in tags, "counter": 1901 in tags}


def main():
    with zipfile.ZipFile(source("matches.zip")) as matches_file:
        matches = json.load(matches_file.open("matches_World_Cup.json"))
    with source("players.json").open(encoding="utf-8") as players_file:
        names = {p["wyId"]: player_name(p) for p in json.load(players_file)}
    mexico = sorted([m for m in matches if str(MEXICO) in m["teamsData"]], key=lambda m: m["dateutc"])
    mexico_ids = {m["wyId"] for m in mexico}
    with zipfile.ZipFile(source("events.zip")) as events_file:
        train_x, train_y = [], []
        train_matches = set()
        for league in LEAGUES:
            league_shots = shots(events_file, league)
            train_matches.update(e["matchId"] for e in league_shots)
            train_x.extend(features(e) for e in league_shots)
            train_y.extend(targets(league_shots))
        world = shots(events_file, "World_Cup")
    x = np.array(train_x)
    y = np.array(train_y)
    beta = fit(x, y)
    holdout = [e for e in world if e["matchId"] not in mexico_ids]
    observed = targets(holdout)
    predicted = expit(np.array([features(e) for e in holdout]) @ beta)
    data = {"model": {"beta": list(beta), "nTrain": len(y), "trainMatches": len(train_matches),
                      "nTest": len(holdout), "testMatches": len({e["matchId"] for e in holdout}),
                      "brier": np.mean((observed - predicted)**2),
                      "baselineBrier": np.mean((observed - np.mean(y))**2)}, "matches": []}
    for m in mexico:
        opponent = next(int(k) for k in m["teamsData"] if int(k) != MEXICO)
        rival, stage = OPPONENTS[opponent]
        sample = sorted([e for e in world if e["matchId"] == m["wyId"]],
                        key=lambda e: (e["matchPeriod"], e["eventSec"]))
        data["matches"].append({"id": m["wyId"], "rival": rival, "stage": stage,
                                "date": m["dateutc"][:10],
                                "score": [m["teamsData"][str(MEXICO)]["score"],
                                          m["teamsData"][str(opponent)]["score"]],
                                "shots": [summarize(e, names) for e in sample]})
        for team in (MEXICO, opponent):
            team_shots = [e for e in sample if e["teamId"] == team]
            xg = expit(np.array([features(e) for e in team_shots]) @ beta)
            print(rival, team, len(team_shots), round(xg.sum(), 3))
    path = Path(__file__).with_name("data.js")
    path.write_text("// Wyscout / Pappalardo & Massucco, CC BY 4.0. See prepare.py.\n"
                    + "window.FMFTacticsData = " + json.dumps(data, ensure_ascii=False,
                                                             separators=(",", ":")) + ";\n",
                    encoding="utf-8")
    print(data["model"])


if __name__ == "__main__":
    main()
