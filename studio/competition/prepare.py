"""Rebuild the competition inputs from the GeoNames gazetteer and cited fixture lists.

Run with python3 prepare.py [path/to/MX.zip]. The curated fixture pairs preserve
the official schedule in each club's cited Apertura 2026 publication. The first
opponent in each pair visits the focal club, the second hosts it.
"""
import csv
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

SOURCES = {
    "rules": "https://fmf.mx/docs/reglamentos/532.pdf#page=13",
    "format": "https://www.youtube.com/watch?v=WA2MCFp17xA",
    "groups": "https://pumas.mx/noticias/3609/pumas-con-la-ilusi%C3%B3n-intacta-en-una-renovada-liga-femenil",
    "coordinates": "https://www.geonames.org/export/",
    "gazetteer": "https://download.geonames.org/export/dump/MX.zip",
}
BLOCKS = [["tig", "mty", "tol"], ["caz", "jua", "leo"], ["qro", "atl", "san"]]
CLUBS = {
    "chivas": {
        "name": "Chivas Femenil", "short": "Chivas", "geo": "3979770",
        "source": "https://www.chivasfemenil.mx/es/noticias/41133/Este-ser-el-camino-de-Chivas-Femenil-para-el-AP26",
        "reference": [["mty", "tol"], ["jua", "caz"], ["qro", "atl"]],
    },
    "america": {
        "name": "América Femenil", "short": "América", "geo": "3530597",
        "source": "https://www.clubamerica.com.mx/calendario-femenil",
        "reference": [["tig", "mty"], ["caz", "leo"], ["atl", "san"]],
    },
    "atlas": {
        "name": "Atlas Femenil", "short": "Atlas", "geo": "4005539",
        "source": "https://www.atlasfc.com.mx/post/comienza-un-nuevo-camino-junto-a-las-rojinegras",
        "reference": [["tig", "tol"], ["leo", "caz"], ["atl", "qro"]],
    },
}
GROUP_B = [
    [("america","América","AME","3530597"),("chivas","Chivas","GDL","3979770"),("pachuca","Pachuca","PAC","3522210")],
    [("pumas","Pumas","UNAM","3530597"),("tijuana","Tijuana","TIJ","3981609"),("sanluis","Atlético de San Luis","ASL","3985606")],
    [("atlas","Atlas","ATS","4005539"),("puebla","Puebla","PUE","3521081"),("necaxa","Necaxa","NEC","4019233")],
]
TEAM_ROWS = [
    ("tig","Tigres","3985241","#f3c253","#304f93"),
    ("mty","Rayadas","4005492","#385c8d","#d7e5ed"),
    ("tol","Toluca","3515302","#de554f","#e5c3b7"),
    ("caz","Cruz Azul","3529947","#3d88ca","#f25251"),
    ("jua","FC Juárez","4013708","#83b65b","#a0464b"),
    ("leo","León","3998655","#408962","#dcd7a7"),
    ("qro","Querétaro","3991164","#4382b9","#394552"),
    ("atl","Atlante","3530597","#703d54","#5d84ae"),
    ("san","Santos","3981254","#559a7e","#d8e8e4"),
]
SPANISH_NAMES = {
    "3530597": "Ciudad de México", "3985241": "San Nicolás", "3991164": "Querétaro",
    "3998655": "León", "4005492": "Guadalupe, NL",
}

def main():
    archive = (Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else
               urllib.request.urlopen(SOURCES["gazetteer"], timeout=240).read())
    teams = {k: {"name": n, "geo": g, "colors": [c1,c2]} for k,n,g,c1,c2 in TEAM_ROWS}
    locations = {club["geo"] for club in CLUBS.values()} | {t["geo"] for t in teams.values()}
    locations.update(g for block in GROUP_B for _,_,_,g in block)
    cities = {}
    with zipfile.ZipFile(io.BytesIO(archive)) as package, package.open("MX.txt") as data:
        for row in csv.reader(io.TextIOWrapper(data, encoding="utf8"), delimiter="\t"):
            if row[0] in locations:
                cities[row[0]] = {"name": SPANISH_NAMES.get(row[0], row[1]), "lat": float(row[4]), "lon": float(row[5])}
    assert locations == set(cities)
    for club in CLUBS.values():
        for pair, block in zip(club["reference"], BLOCKS):
            assert len(set(pair)) == 2 and set(pair) <= set(block)
    payload = {"clubs": CLUBS, "blocks": BLOCKS, "groupB": [[{"id": k, "name": n, "code": c, "geo": g} for k,n,c,g in b] for b in GROUP_B], "teams": teams, "cities": cities, "sources": SOURCES}
    target = Path(__file__).with_name("data.js")
    target.write_text("// Fixture sources and GeoNames CC BY 4.0 attribution are in the data.\nwindow.CompetitionData = "
                      + json.dumps(payload, ensure_ascii=False, indent=2) + ";\n", encoding="utf8")

if __name__ == "__main__":
    main()
