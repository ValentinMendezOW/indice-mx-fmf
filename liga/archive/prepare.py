"""Prepare city-level venue geography from the Kaggle archive, GeoNames MX and Natural Earth.

Run: python3 prepare.py FIXTURES_ZIP GEONAMES_MX_ZIP COUNTRIES_GEOJSON STATE_LINES_ZIP
Requires ogr2ogr. Countries: nvkelso/natural-earth-vector v5.1.2 ne_50m_admin_0_countries.
State lines: Natural Earth ne_10m_admin_1_states_provinces_lines.zip. City positions are
GeoNames populated-place points; metro areas use the point of the named central city.
"""
import argparse
import csv
import hashlib
import io
import json
import subprocess
import tempfile
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path

# GeoNames identifiers, display names, and literal source aliases after accent normalization.
PLACES = {
    '3530597': ('Ciudad de México', ['D.F.', 'Mexico City', 'Ciudad de México (D.F.)']),
    '4005539': ('Guadalajara', ['Guadalajara','Zapopan']),
    '3995465': ('Monterrey', ['Monterrey','Guadalupe','San Nicolás de los Garza']),
    '3521081': ('Puebla', ['Puebla']),
    '3522210': ('Pachuca', ['Pachuca de Soto']),
    '4019233': ('Aguascalientes', ['Aguascalientes']),
    '3981609': ('Tijuana', ['Tijuana']),
    '3981254': ('Torreón', ['Torreón']),
    '3991164': ('Querétaro', ['Santiago de Querétaro']),
    '3515302': ('Toluca', ['Toluca de Lerdo','Toluca']),
    '3985606': ('San Luis Potosí', ['San Luis Potosí']),
    '4013708': ('Ciudad Juárez', ['Ciudad Juárez']),
    '3998655': ('León', ['León de los Aldamas','Leon']),
    '3996322': ('Mazatlán', ['Mazatlán']),
    '3995402': ('Morelia', ['Morelia']),
    '3514783': ('Veracruz', ['Veracruz']),
    '3515001': ('Tuxtla Gutiérrez', ['Tuxtla Gutierrez']),
}

def norm(value):
    return ''.join(c for c in unicodedata.normalize('NFD',value.casefold()) if unicodedata.category(c)!='Mn')

def svg_path(geometry):
    typ, coords = geometry['type'], geometry['coordinates']
    rings = []
    if typ == 'Polygon':
        rings = coords
    elif typ == 'MultiPolygon':
        rings = [r for polygon in coords for r in polygon]
    elif typ == 'LineString':
        rings = [coords]
    elif typ == 'MultiLineString':
        rings = coords
    else:
        raise ValueError(typ)
    def project(point):
        return f'{(point[0]+119)*18.1:.1f},{(34-point[1])*20.15:.1f}'
    return ''.join('M'+'L'.join(map(project,r))+('Z' if 'Polygon' in typ else '') for r in rings if len(r)>=2)

def make_layer(path, work, name, where, tolerance):
    out = work / (name+'.json')
    subprocess.run(['ogr2ogr','-f','GeoJSON',str(out),str(path),'-where',where,'-clipsrc','-119.5','13.8','-84.8','34.3','-simplify',str(tolerance),'-lco','COORDINATE_PRECISION=4'],check=True)
    return ''.join(svg_path(f['geometry']) for f in json.loads(out.read_text())['features'])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ['fixtures','gazetteer','countries','states']:
        parser.add_argument(key,type=Path)
    args = parser.parse_args()
    with zipfile.ZipFile(args.fixtures) as archive:
        data = archive.read('2016-2024_liga_mx.csv')
    assert hashlib.sha256(data).hexdigest()=='3c26c4c39c5d87c25d48471c49d6f4a659d506a30b7fe02012bdeaf98ad5fe58'
    fixtures = list(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))))
    aliases = {norm(alias):key for key,(_,names) in PLACES.items() for alias in names}
    venues, counts = {}, Counter()
    inferred = 0
    for row in fixtures:
        venue, city = row['venue_name'], row['venue_city']
        if city:
            key = aliases[norm(city)]
        else:
            keys = {v for k,v in aliases.items() if norm(venue).endswith('('+k+')')}
            if len(keys)!=1:
                raise ValueError(f'Ambiguous or unlocated venue: {venue}')
            key = keys.pop()
            inferred += 1
        if venue in venues and venues[venue]!=key:
            raise ValueError(f'Venue alias occurs in multiple cities: {venue}')
        venues[venue] = key
        counts[key] += 1
    with zipfile.ZipFile(args.gazetteer) as archive, archive.open('MX.txt') as raw:
        points = {r[0]: {'name':PLACES[r[0]][0],'lon':float(r[5]),'lat':float(r[4])} for r in csv.reader(io.TextIOWrapper(raw,encoding='utf-8'),delimiter='\t') if r[0] in PLACES and r[6]=='P'}
    assert counts.keys()==points.keys()==PLACES.keys()
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        mexico = make_layer(args.countries,work,'mx',"ADM0_A3='MEX'",.023)
        neighbors = make_layer(args.countries,work,'near',"ADM0_A3 in ('USA','GTM','BLZ','HND','SLV','CUB')",.035)
        states = make_layer('/vsizip/'+str(args.states.resolve()),work,'state',"ADM0_A3='MEX'",.025)
        assert all((mexico,neighbors,states))
    geo={'points':points,'venues':dict(sorted(venues.items())),'mx':mexico,'near':neighbors,'states':states,'fixtures':len(fixtures),'fromLabel':inferred}
    Path(__file__).with_name('data.js').write_text('window.LIGA_ARCHIVE_GEOGRAPHY='+json.dumps(geo,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    print(len(venues),'source venue labels;',len(points),'city groups;',len(fixtures),'fixtures;',inferred,'from venue label.')
    print({points[k]['name']:v for k,v in counts.most_common()})
if __name__=='__main__':
    main()
