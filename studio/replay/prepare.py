"""Extract four 2018 World Cup sequences and fit a five-league expected-threat grid.

Run with Python 3. Only the Figshare source download and cache require a network.
"""
import collections
import hashlib
import json
import re
import tempfile
import urllib.request
import zipfile
from pathlib import Path

FILES = {"events.zip": (14464685, "7c20e8647e7eda58d7838a0c7b1ec6ab"),
         "players.json": (15073721, "f28ddf6326281efeda6488b2169f5609")}
LEAGUES = ["England", "France", "Germany", "Italy", "Spain"]
COLS, ROWS = 16, 12
CLIPS = [
    ("lozano", 2057984, "1H", 15473, 258948584, 258948598,
     "Lozano rompe por la izquierda", "Alemania", "GER", "MEX", "1–0", "17 jun 2018", "Grupo F",
     "Tras el duelo de Herrera, Hernández participa dos veces. En la segunda intervención cambia el ángulo del ataque con el pase que recibe Lozano.", "Gol"),
    ("hernandez", 2057987, "2H", 15473, 259958047, 259958054,
     "Lozano cambia de papel", "Corea del Sur", "KOR", "MEX", "2–1", "23 jun 2018", "Grupo F",
     "Herrera gana el duelo en campo propio. Lozano acelera, supera otro duelo y filtra el pase para que Hernández defina desde el área.", "Gol"),
    ("gallardo", 2058006, "2H", 15473, 261386694, 261386704,
     "La salida de Gallardo", "Brasil", "BRA", "MEX", "0–2", "2 jul 2018", "Octavos",
     "Layún encuentra a Gallardo con un pase largo desde su propio tercio. Gallardo conduce en diagonal y remata desde fuera del área.", "Fuera"),
    ("neymar", 2058006, "2H", 6380, 261386452, 261386462,
     "La pared que libera a Willian", "Brasil", "BRA", "BRA", "0–2", "2 jul 2018", "Octavos",
     "Neymar recibe por la izquierda, conduce hacia el centro y devuelve el balón al carril de Willian. El centro posterior encuentra a Neymar frente al arco.", "Gol")
]
FULL = {"H. Herrera":"Héctor Herrera","H. Moreno":"Héctor Moreno","J. Hernández":"Javier Hernández",
        "A. Guardado":"Andrés Guardado","H. Lozano":"Hirving Lozano","C. Vela":"Carlos Vela",
        "M. Layún":"Miguel Layún","J. Gallardo":"Jesús Gallardo","R. Márquez":"Rafael Márquez"}
TYPES = {"Simple pass":("pass","Pase"),"High pass":("pass","Pase largo"),
         "Smart pass":("pass","Pase filtrado"),"Cross":("pass","Centro"),
         "Ground defending duel":("duel","Duelo defensivo"),"Ground attacking duel":("duel","Duelo ofensivo"),
         "Acceleration":("carry","Conducción"),"Shot":("shot","Remate")}

def source(filename):
    file_id, digest = FILES[filename]
    path = Path(tempfile.gettempdir()) / f"fmf_tactics_{filename}"
    def valid():
        if not path.exists():
            return False
        h = hashlib.md5()
        with path.open("rb") as f:
            for chunk in iter(lambda: f.read(1024*1024), b""):
                h.update(chunk)
        return h.hexdigest() == digest
    if not valid():
        urllib.request.urlretrieve(f"https://ndownloader.figshare.com/files/{file_id}", path)
    if not valid():
        raise ValueError(f"Unexpected file checksum: {filename}")
    return path

def events(stream):
    # The source is an ASCII-escaped array. Stream objects without retaining an entire league.
    decoder = json.JSONDecoder()
    buffer = ""
    while True:
        buffer = buffer.lstrip(" \t\r\n,[")
        if buffer.startswith("]"):
            return
        try:
            event, end = decoder.raw_decode(buffer)
        except json.JSONDecodeError:
            more = stream.read(65536)
            if not more:
                raise ValueError("Incomplete event stream")
            buffer += more.decode("ascii")
            continue
        yield event
        buffer = buffer[end:]

def zone(pos):
    col = min(COLS-1, int(pos["x"] / 100 * COLS))
    row = min(ROWS-1, int(pos["y"] / 100 * ROWS))
    return row * COLS + col

def model(archive):
    n = COLS * ROWS
    attempts = [0] * n
    goals = [0] * n
    transitions = [collections.Counter() for _ in range(n)]
    matches = set()
    counts = collections.Counter()
    for league in LEAGUES:
        with archive.open(f"events_{league}.json") as stream:
            for event in events(stream):
                pos = event["positions"]
                if not pos:
                    continue
                origin = zone(pos[0])
                tags = {t["id"] for t in event["tags"]}
                if event["subEventName"] == "Shot":
                    attempts[origin] += 1
                    goals[origin] += 101 in tags
                    counts["shots"] += 1
                elif (event["eventName"] == "Pass" or event["subEventName"] == "Acceleration") and len(pos) == 2:
                    attempts[origin] += 1
                    counts["moves"] += 1
                    if 1801 in tags:
                        transitions[origin][zone(pos[1])] += 1
                        counts["completed"] += 1
                else:
                    continue
                matches.add(event["matchId"])
    value = [0.] * n
    for iteration in range(300):
        updated = [(goals[i] + sum(c * value[j] for j, c in transitions[i].items()))/max(1,attempts[i])
                   for i in range(n)]
        residual = max(abs(a-b) for a,b in zip(value,updated))
        value = updated
        if residual < 1e-10:
            break
    assert residual < 1e-10 and all(0 <= v <= 1 for v in value)
    return dict(cols=COLS, rows=ROWS, values=[round(v,8) for v in value], actions=sum(attempts),
                matches=len(matches), goals=sum(goals), **counts, iterations=iteration+1)

def clips(archive):
    players = json.loads(source("players.json").read_text())
    names = {}
    for player in players:
        short = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m[1],16)), player["shortName"])
        names[player["wyId"]] = FULL.get(short, short)
    with archive.open("events_World_Cup.json") as stream:
        all_events = list(events(stream))
    indexed = {e["id"]:e for e in all_events}
    result = []
    for key, match, period, team, first, last, title, opponent, opponent_code, attack, score, date, stage, reading, outcome in CLIPS:
        start = indexed[first]["eventSec"]
        stop = indexed[last]["eventSec"]
        selected = []
        for event in all_events:
            if (event["matchId"], event["matchPeriod"], event["teamId"]) != (match, period, team):
                continue
            if not start <= event["eventSec"] <= stop:
                continue
            kind,label = TYPES[event["subEventName"]]
            pos = event["positions"]
            # Shot endpoint placeholders in Wyscout are not physical destinations.
            end = None if kind == "shot" or len(pos)<2 else [pos[1]["x"],pos[1]["y"]]
            selected.append(dict(id=event["id"], t=round(event["eventSec"]-start,3), player=names[event["playerId"]],
                                 kind=kind, label=label, start=[pos[0]["x"],pos[0]["y"]], end=end,
                                 goal=any(tag["id"]==101 for tag in event["tags"])))
        selected.sort(key=lambda e:e["t"])
        assert selected[0]["id"]==first and selected[-1]["id"]==last
        result.append(dict(id=key, title=title, opponent=opponent, opponentCode=opponent_code,
                           attacking=attack, score=score, date=date, stage=stage, reading=reading, result=outcome,
                           clock=round(start + (2700 if period=="2H" else 0),3),
                           duration=round(stop-start,3),events=selected))
    return result

def main():
    with zipfile.ZipFile(source("events.zip")) as archive:
        result = {"model":model(archive), "clips":clips(archive)}
    target = Path(__file__).with_name("data.js")
    target.write_text("// Wyscout, Pappalardo & Massucco. CC BY 4.0. Transformations in prepare.py.\nwindow.FMFReplay = "
                      + json.dumps(result,ensure_ascii=False,separators=(",",":"))+";\n")
    print({k:v for k,v in result["model"].items() if k!="values"})
    for c in result["clips"]:
        print(c["id"],c["duration"],len(c["events"]),[e["player"] for e in c["events"]])

if __name__ == "__main__":
    main()
