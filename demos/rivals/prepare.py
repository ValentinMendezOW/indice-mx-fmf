"""Rebuild the offline snapshot with Python 3. Pass a local copy of the pinned CSV if desired."""
import csv
import hashlib
import io
import json
import math
import sys
import urllib.request
from collections import Counter, defaultdict
from itertools import groupby
from pathlib import Path

REVISION = "ca84241bb3eed854a1956a2fab442fe4daad40dd"
REPO = "https://github.com/martj42/international_results"
CSV_URL = f"https://raw.githubusercontent.com/martj42/international_results/{REVISION}/results.csv"
EXPECTED_SHA256 = "c1773d3e75629ceaa8215f09173f00a9053c04ecfb6bd1beb0b76080b1528dfb"
TRAIN_START = "2000-01-01"
TEST_START = "2018-01-01"
CUTOFF = "2026-11-17"
HOST_ADVANTAGE = 65
UPDATE_RATE = 20
TEAMS = {
    "England": ["Inglaterra", "ENG"],
    "Argentina": ["Argentina", "ARG"],
    "Brazil": ["Brasil", "BRA"],
    "Canada": ["Canadá", "CAN"],
    "Ecuador": ["Ecuador", "ECU"],
    "United States": ["Estados Unidos", "USA"],
    "Germany": ["Alemania", "GER"],
    "South Africa": ["Sudáfrica", "RSA"],
}
COMPETITIONS = {
    "Friendly": "Amistoso", "FIFA World Cup": "Copa Mundial",
    "FIFA World Cup qualification": "Eliminatoria mundialista",
    "Gold Cup": "Copa Oro", "CONCACAF Championship": "Campeonato de Concacaf",
    "CONCACAF Nations League": "Liga de Naciones de Concacaf",
    "FIFA Confederations Cup": "Copa Confederaciones", "Confederations Cup": "Copa Confederaciones",
    "U.S. Cup": "Copa de EE. UU.", "USA Cup": "Copa de EE. UU.",
    "Pan American Championship": "Campeonato Panamericano",
    "CONCACAF Championship qualification": "Clasificación al Campeonato de Concacaf",
    "NAFC Championship": "Campeonato de Norteamérica (NAFC)",
    "NAFU Championship": "Campeonato de Norteamérica (NAFU)",
}
CITIES = {"Mexico City": "Ciudad de México", "Moscow": "Moscú", "Ekaterinburg": "Ekaterimburgo", "London": "Londres"}

def probabilities(gap, slope, draw_intercept):
    win, draw, loss = math.exp(slope * gap / 100), math.exp(draw_intercept), math.exp(-slope * gap / 100)
    total = win + draw + loss
    return win / total, draw / total, loss / total

def fit(samples):
    """Maximum-likelihood fit of symmetric three-class logits to the training period."""
    slope, intercept = 0.5, -0.4
    for _ in range(30):
        grad_s = grad_i = hss = hsi = hii = 0.0
        for gap, outcome in samples:
            x = gap / 100
            p_win, p_draw, p_loss = probabilities(gap, slope, intercept)
            mean_s = x * (p_win - p_loss)
            observed_s = (1 - outcome) * x  # outcome 0, 1, 2 means win, draw, loss
            grad_s += mean_s - observed_s
            grad_i += p_draw - int(outcome == 1)
            hss += x*x*(p_win + p_loss) - mean_s*mean_s
            hsi -= mean_s*p_draw
            hii += p_draw*(1-p_draw)
        determinant = hss*hii - hsi*hsi
        step_s = (hii*grad_s - hsi*grad_i) / determinant
        step_i = (hss*grad_i - hsi*grad_s) / determinant
        slope -= step_s
        intercept -= step_i
        if max(abs(step_s), abs(step_i)) < 1e-10:
            break
    return slope, intercept

def brier(probs, label):
    return sum((p - (i == label))**2 for i, p in enumerate(probs))

def generate(raw):
    if hashlib.sha256(raw).hexdigest() != EXPECTED_SHA256:
        raise ValueError("The input CSV differs from the verified snapshot.")
    rows = [r for r in csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
            if r["date"] <= CUTOFF and r["home_score"].isdigit() and r["away_score"].isdigit()]
    ratings = defaultdict(lambda: 1500.0)
    training, mexico_test = [], []
    mexico_prior = Counter()
    archive = defaultdict(list)
    replays = defaultdict(list)
    for day, matches in groupby(sorted(rows, key=lambda r: r["date"]), key=lambda r: r["date"]):
        # All matches on the same date use start-of-day ratings, even without kick-off times.
        daily_changes = Counter()
        for match in matches:
            home, away = match["home_team"], match["away_team"]
            hg, ag = int(match["home_score"]), int(match["away_score"])
            label = 0 if hg > ag else 2 if hg < ag else 1
            neutral = match["neutral"].upper() == "TRUE"
            gap = ratings[home] - ratings[away] + (0 if neutral else HOST_ADVANTAGE)
            expected = 1 / (1 + 10 ** (-gap/400))
            change = UPDATE_RATE * (1 - label/2 - expected)
            daily_changes[home] += change
            daily_changes[away] -= change
            if TRAIN_START <= day < TEST_START:
                training.append((gap, label))
            if "Mexico" not in (home, away):
                continue
            mx_home = home == "Mexico"
            rival = away if mx_home else home
            mx_label = label if mx_home else 2 - label
            if TRAIN_START <= day < TEST_START:
                mexico_prior[mx_label] += 1
            if day >= TEST_START:
                mexico_test.append((gap if mx_home else -gap, mx_label))
            if rival not in TEAMS:
                continue
            entry = {
                "date": day, "city": CITIES.get(match["city"], match["city"]),
                "competition": COMPETITIONS.get(match["tournament"], match["tournament"]),
                "goals": [hg, ag] if mx_home else [ag, hg],
            }
            archive[rival].append(entry)
            if day >= TEST_START:
                replays[rival].append({
                    **entry, "ratings": [round(ratings["Mexico"], 6), round(ratings[rival], 6)],
                    "venue": 0 if neutral else (1 if mx_home else -1),
                })
        for team, delta in daily_changes.items():
            ratings[team] += delta
    slope, draw_intercept = fit(training)
    outcomes = [i for _, i in mexico_test]
    predictions = [probabilities(d, slope, draw_intercept) for d, _ in mexico_test]
    baseline = [mexico_prior[i]/sum(mexico_prior.values()) for i in range(3)]
    return {
        "source": f"{REPO}/blob/{REVISION}/results.csv", "license": f"{REPO}/blob/{REVISION}/LICENSE",
        "cutoff": CUTOFF, "worldMatches": len(rows), "teams": TEAMS, "archive": archive,
        "replays": replays, "advantage": HOST_ADVANTAGE, "slope": slope, "drawIntercept": draw_intercept,
        "trainingCount": len(training), "baselineCount": sum(mexico_prior.values()), "baseline": baseline,
        "evaluation": {
            "count": len(outcomes),
            "brier": sum(brier(p, y) for p, y in zip(predictions, outcomes))/len(outcomes),
            "baselineBrier": sum(brier(baseline, y) for y in outcomes)/len(outcomes),
        },
    }

if __name__ == "__main__":
    if len(sys.argv) > 1:
        csv_bytes = Path(sys.argv[1]).read_bytes()
    else:
        with urllib.request.urlopen(CSV_URL) as response:
            csv_bytes = response.read()
    data = generate(csv_bytes)
    output = Path(__file__).with_name("data.js")
    output.write_text("// Derived from Mart Jürisoo's international_results (CC0). Rebuild with prepare.py.\n"
                      + "window.FMFRivalsData = " + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
                      + ";\n", encoding="utf-8")
    print(f"{data['worldMatches']:,} matches; {data['trainingCount']:,} training examples; {data['evaluation']}")
