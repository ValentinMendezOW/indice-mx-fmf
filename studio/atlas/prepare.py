"""Build the offline Mexican national team's travel atlas. Requires GDAL and Pillow.

The optional argument is a download cache directory. Only the derived three maps
and match records are embedded in data.js. Raw third-party files stay in cache.
"""
import base64
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

from PIL import Image, ImageDraw

CACHE = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / "fmf_atlas"
CACHE.mkdir(parents=True, exist_ok=True)
RESULT_REV = "ca84241bb3eed854a1956a2fab442fe4daad40dd"
MAP_REV = "ca96624a56bd078437bca8184e78163e5039ad19"
RESULTS = f"https://raw.githubusercontent.com/martj42/international_results/{RESULT_REV}/results.csv"
VECTOR = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{MAP_REV}/geojson"
TERRAIN = "https://naturalearth.s3.amazonaws.com/10m_raster/HYP_LR_SR_W.zip"
W, H = 960, 500

# Exact Natural Earth city matches, with location checks for duplicate names.
# The 2026 archive labels the stadium municipality Zapopan. FIFA describes the
# host city as Guadalajara. That metropolitan centre anchors the distance.
CITY_META = {
    "Moscow": ("Moscú", "Moscow", 37.6, "Luzhnikí"),
    "Rostov-on-Don": ("Rostov del Don", "Rostov", 39.71, "Rostov Arena"),
    "Ekaterinburg": ("Ekaterimburgo", "Yekaterinburg", 60.6, "Ekaterinburg Arena"),
    "Samara": ("Samara", "Samara", 50.15, "Samara Arena"),
    "Natal": ("Natal", "Natal", -35.24, "Arena das Dunas"),
    "Fortaleza": ("Fortaleza", "Fortaleza", -38.58, "Castelão"),
    "Recife": ("Recife", "Recife", -34.91, "Arena Pernambuco"),
    "Zapopan": ("Guadalajara", "Guadalajara", -103.33, "Estadio Guadalajara (Zapopan)"),
    "Mexico City": ("Ciudad de México", "Mexico City", -99.13, "Estadio Ciudad de México"),
}
TEAMS = {
    "Germany": ("Alemania", "ALE"), "South Korea": ("Rep. de Corea", "COR"),
    "Sweden": ("Suecia", "SUE"), "Brazil": ("Brasil", "BRA"),
    "Cameroon": ("Camerún", "CAM"), "Croatia": ("Croacia", "CRO"),
    "Netherlands": ("Países Bajos", "PBA"), "South Africa": ("Sudáfrica", "RSA"),
    "Czech Republic": ("Chequia", "CHE"), "Ecuador": ("Ecuador", "ECU"),
    "England": ("Inglaterra", "ING"),
}
# Viewpoint, vertical extent in degrees, and scale bar length.
CAMPAIGNS = {
    "2018": ("Rusia", (49, 52.65, 15.3), 500, "https://img.fifa.com/image/upload/evdvpfdkueqrdlbbrrus.pdf"),
    "2014": ("Brasil", (-36.9, -5.82, 6.85), 200, "https://www.fifa.com/en/watch/6mf7AG8GWsMzTCiWZzNEfI"),
    "2026": ("México", (-101.28, 20.15, 4.7), 100, "https://www.fifa.com/en/articles/match-schedule-fixtures-results-teams-stadiums"),
}
VECTOR_FILES = {
    "places": "ne_10m_populated_places_simple",
    "borders": "ne_50m_admin_0_boundary_lines_land", "rivers": "ne_50m_rivers_lake_centerlines",
    "coast": "ne_50m_coastline",
}
def download(name, url):
    path = CACHE / name
    if not path.is_file():
        tmp = path.with_suffix(path.suffix + ".partial")
        subprocess.run(["curl", "--fail", "--location", "--silent", "--show-error",
                        "--retry", "2", url, "--output", str(tmp)], check=True)
        tmp.replace(path)
    return path

def load_geo(path):
    return json.loads(path.read_text())["features"]

def make_map(year, setup, vectors, tif, src_size):
    lon, lat, span_y = setup
    span_x = (W / H) * span_y / math.cos(math.radians(lat))
    bounds = [lon-span_x/2, lat-span_y/2, lon+span_x/2, lat+span_y/2]
    left, bottom, right, top = bounds
    full_w, full_h = src_size
    # Explicit global plate-carrée pixel coordinates, independent of embedded GIS tags.
    px0 = round((left+180)/360*full_w)
    py0 = round((90-top)/180*full_h)
    px1 = round((right+180)/360*full_w)
    py1 = round((90-bottom)/180*full_h)
    clip = CACHE / f"crop-{year}.png"
    subprocess.run(["gdal_translate", "-q", "-srcwin", *map(str, (px0, py0, px1-px0, py1-py0)),
                    "-outsize", str(W), str(H), "-r", "bilinear", "-of", "PNG", str(tif), str(clip)], check=True)
    img = Image.open(clip).convert("RGB")
    out = []
    for r,g,b in img.getdata():
        # Separate terrain relief and ocean tint from the published shaded raster.
        lum = r*.32 + g*.53 + b*.15
        if b > r + 14 and b > g + 2:
            out.append(tuple(round(v) for v in (15+lum*.035, 31+lum*.06, 45+lum*.065)))
        else:
            z = (lum-142)*.48
            out.append(tuple(max(0,min(255,round(v+z))) for v in (44,63,65)))
    img.putdata(out)
    draw = ImageDraw.Draw(img, "RGBA")
    def project(p):
        return ((p[0]-left) / span_x*W, (top-p[1]) / span_y*H)
    for layer, color, width in (("rivers",(111,170,182,88),1), ("regions",(178,202,193,68),1),
                                ("borders",(220,229,207,130),1), ("coast",(178,213,216,115),1)):
        for feature in vectors[layer]:
            geom = feature["geometry"]
            if not geom or geom["type"] not in ("LineString", "MultiLineString"):
                continue
            lines = [geom["coordinates"]] if geom["type"] == "LineString" else geom["coordinates"]
            for line in lines:
                if any(left-1 < x < right+1 and bottom-1 < y < top+1 for x,y in line):
                    draw.line([project(p) for p in line], fill=color, width=width)
    encoded = io.BytesIO()
    img.save(encoded, "WEBP", quality=86, method=6)
    uri = "data:image/webp;base64,"+base64.b64encode(encoded.getvalue()).decode()
    return [round(x,6) for x in bounds], uri

def main():
    results = download("results.csv", RESULTS)
    if hashlib.sha256(results.read_bytes()).hexdigest() != "c1773d3e75629ceaa8215f09173f00a9053c04ecfb6bd1beb0b76080b1528dfb":
        raise ValueError("Pinned results fingerprint mismatch")
    vectors = {key: load_geo(download(key+".json", VECTOR+"/"+name+".geojson")) for key,name in VECTOR_FILES.items()}
    regions = download("regions.zip", "https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces_lines.zip")
    compact = CACHE / "regions-compact.json"
    compact.unlink(missing_ok=True)
    subprocess.run(["ogr2ogr", "-overwrite", "-f", "GeoJSON", str(compact), f"/vsizip/{regions.resolve()}",
                    "-select", "NE_ID", "-simplify", "0.012", "-lco", "COORDINATE_PRECISION=4"], check=True)
    vectors["regions"] = load_geo(compact)
    raster = download("relief.zip", TERRAIN)
    with zipfile.ZipFile(raster) as archive:
        name = next(n for n in archive.namelist() if n.lower().endswith(".tif"))
        tif = CACHE / name
        if not tif.is_file():
            archive.extract(name, CACHE)
    size = json.loads(subprocess.check_output(["gdalinfo","-json",str(tif)]))["size"]
    rows = sorted(csv.DictReader(results.read_text(encoding="utf-8-sig").splitlines()), key=lambda r:r["date"])
    campaigns = []
    for year,(name,setup,scale,source) in CAMPAIGNS.items():
        games = [r for r in rows if r["date"].startswith(year) and r["tournament"]=="FIFA World Cup"
                 and "Mexico" in [r["home_team"],r["away_team"]]]
        expected = 5 if year == "2026" else 4
        assert len(games) == expected
        cities, matches = {}, []
        for i, game in enumerate(games):
            code = game["city"]
            label, ne_name, near_lon, stadium = CITY_META[code]
            matches_by_name = [f for f in vectors["places"] if f["properties"]["name"] == ne_name]
            point = min(matches_by_name, key=lambda f:abs(f["geometry"]["coordinates"][0]-near_lon))
            coords = point["geometry"]["coordinates"]
            assert abs(coords[0] - near_lon) < .06
            cities[code] = {"name":label,"ll":coords,"stadium":stadium}
            home = game["home_team"] == "Mexico"
            rival, short = TEAMS[game["away_team" if home else "home_team"]]
            goals = [int(game["home_score"]),int(game["away_score"])]
            phase = "Fase de grupos" if i < 3 else ("Dieciseisavos" if year == "2026" and i==3 else "Octavos de final")
            matches.append({"date":game["date"],"city":code,"rival":rival,"short":short,"score":goals if home else goals[::-1],"phase":phase})
        bounds, terrain = make_map(year, setup, vectors, tif, size)
        campaigns.append(dict(year=year, name=name, cities=cities, games=matches, bounds=bounds,
                              terrain=terrain, scale=scale, source=source))
    doc = {"campaigns":campaigns, "results":f"https://github.com/martj42/international_results/blob/{RESULT_REV}/results.csv",
           "map":"https://www.naturalearthdata.com/downloads/10m-raster-data/10m-cross-blend-hypso/",
           "places":f"https://github.com/nvkelso/natural-earth-vector/blob/{MAP_REV}/geojson/ne_10m_populated_places_simple.geojson"}
    dest = Path(__file__).with_name("data.js")
    dest.write_text("// Rebuild with prepare.py; public domain cartography by Natural Earth.\nwindow.StudioAtlasData = "
                    +json.dumps(doc,ensure_ascii=False,separators=(",",":"))+";\n")
    print(f"{len(campaigns)} maps, {sum(len(c['games']) for c in campaigns)} fixtures, {dest.stat().st_size:,} bytes")

if __name__ == "__main__":
    main()
