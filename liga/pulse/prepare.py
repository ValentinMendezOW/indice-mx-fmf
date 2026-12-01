"""Join the two CC0 Kaggle releases by fixture ID and audit usable game states."""
import argparse
import csv
import datetime
import hashlib
import io
import json
import unicodedata
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from zoneinfo import ZoneInfo

FIXTURES = '35e5bac364ef72d5963a001d4cfc0f8952c1336d9781d8f5bb29bfac77f6969b'
EVENTS = '6a40d2377fa783e6092353dd59c1308cb08a00837d3bf4d2fe0f4e27c4451e9c'
CLUBS = {'U.N.A.M. - Pumas':'Pumas UNAM','Club America':'América','Guadalajara Chivas':'Guadalajara','FC Juarez':'FC Juárez','Club Queretaro':'Querétaro','Club Tijuana':'Tijuana','Atletico San Luis':'Atlético de San Luis','Atlético San Luis':'Atlético de San Luis','Leon':'León','Monarcas':'Monarcas Morelia','Lobos Buap':'Lobos BUAP'}
def club(s):
    return CLUBS.get(s,s)
def read(path, member, sha):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != sha:
        raise ValueError(f'Unexpected archive revision at {path}')
    with zipfile.ZipFile(path) as z, z.open(member) as data:
        return list(csv.DictReader(io.TextIOWrapper(data,encoding='utf-8-sig')))
def n(raw):
    return int(float(raw)) if raw else None
def main():
    p=argparse.ArgumentParser()
    p.add_argument('fixtures_zip')
    p.add_argument('events_zip')
    args=p.parse_args()
    fixtures=read(args.fixtures_zip,'2016-2024_liga_mx.csv',FIXTURES)
    events=read(args.events_zip,'events_2016-2022_liga_mx.csv',EVENTS)
    assert len({r['id'] for r in fixtures})==len(fixtures)
    by_id=defaultdict(list)
    for ev in events:
        by_id[ev['fixture_id']].append(ev)
    assert set(by_id)<=set(r['id'] for r in fixtures)
    people={'':0}
    details={}
    def code(d,k):
        return d.setdefault(k,len(d))
    out=[]
    audits=Counter()
    categories=Counter()
    for row in sorted(fixtures,key=lambda r:(r['date'],int(r['id']))):
        uid=row['id']
        home,away=map(club,(row['home_team'],row['away_team']))
        htf=[n(row[k+'_goals_half_time']) for k in ('home','away')]
        ft=[n(row[k+'_goals_fulltime']) for k in ('home','away')]
        final=[n(row[k+'_goals']) for k in ('home','away')]
        side_goals=[0,0]
        half_goals=[0,0]
        timeline=[]
        unknown=False
        for ev in sorted(by_id.get(uid,[]),key=lambda e:(int(e['time_elapsed']),n(e['time_extra']) or 0)):
            name=club(ev['team_name'])
            side=0 if name==home else 1 if name==away else -1
            unknown |= (side<0)
            detail=ev['event_detail']
            kind={'Card':'card','subst':'sub','Var':'var','Goal':'goal'}.get(ev['event_type'],'other')
            if kind=='goal' and detail not in ('Normal Goal','Penalty','Own Goal'):kind='miss'
            if kind=='card' and detail=='Red Card':kind='red'
            minute=int(ev['time_elapsed'])
            if kind=='goal' and side>=0 and minute<=90:
                side_goals[side]+=1
                if minute<=45: half_goals[side]+=1
            categories[kind]+=1
            timeline.append([minute,n(ev['time_extra']) or 0,side,kind,code(people,ev['player_name']),code(people,ev['assist_name']),code(details,detail)])
        cut,roundid=row['round'].split(' - ',1)
        season=int(row['season'])+(1 if cut=='Clausura' else 0)
        day=datetime.datetime.fromisoformat(row['date']).astimezone(ZoneInfo('America/Mexico_City')).date().isoformat()
        status=('unplayed' if None in final else 'award' if uid in {'652861','816403'} else 'post' if not roundid.isdigit() else 'missing' if not timeline else 'team' if unknown else 'score' if side_goals!=ft or final!=ft else 'half' if half_goals!=htf else 'ok')
        audits[status]+=1
        out.append(dict(id=int(uid),day=day,cut=cut,year=season,round=roundid,h=home,a=away,ft=final,ht=htf,v=row['venue_name'],ref=row['referee'],events=timeline,status=status))
    eligible=[r for r in out if r['status']=='ok']
    report=dict(fixtures=len(out),events=len(events),withEvents=len(by_id),eligible=len(eligible),audit=audits,categories=categories,firstDay=out[0]['day'],lastDay=out[-1]['day'],eventFirst=min(r['day'] for r in out if r['events']),eventLast=max(r['day'] for r in out if r['events']),eligibleLast=max(r['day'] for r in eligible),regular=sum(r['round'].isdigit() for r in out))
    data=dict(meta=report,people=list(people),details=list(details),rows=out)
    path=Path(__file__).with_name('data.js')
    path.write_text('window.PULSE_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
