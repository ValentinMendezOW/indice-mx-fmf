/* Run with: node liga/performance/validate.cjs
   Each cohort uses a common denominator. Load the OpenFootball CC0 archive and
   attributed CC BY-SA 4.0 regular-season tables. Frozen checkpoints retain no
   target outcomes. Online comparators score the entire date before updating
   with that date’s results. Only grouped model evaluations are written. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
global.window=global;
require('../data/matches.js');
require('./model.js');
require('../data/holdout.js');
const historical=LIGA_DATA, external=LIGA_HOLDOUT;
const combined={...historical,matches:[...historical.matches,...external.matches]};
const games=combined.matches.filter(m=>m.stage==='regular' && !m.awarded && Number.isInteger(m.gh) && Number.isInteger(m.ga))
  .sort((a,b)=>a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
const scenario=(target,training,source,label,attribution=null)=>({target,training,source,label,attribution});
const priorEnd=historical.matches.filter(r=>r.tournament==='A2024').map(r=>r.date).sort().at(-1);
const prior={...historical,matches:historical.matches.filter(r=>r.date<=priorEnd)};
const historicalFit=LigaPerformanceModel.get(prior), externalFit=LigaPerformanceModel.get(historical);
const online=LigaPerformanceModel.get(combined);
const studies=[scenario('C2025',historicalFit,historical.source.url,'Clausura 2025'),
  ...external.sources.map(src=>scenario(src.id,externalFit,src.url,src.label,src.attribution))];
// Elo probabilities use the Davidson three-way extension. K, home advantage,
// and draw weight are fixed in advance. Only club ratings learn from results.
const K=20, homeAdvantage=60, drawWeight=.75;
const ratings=new Map(), eloPred=new Map();
function rating(id){return ratings.get(id)??1500;}
function predict(home,away){
  const ratio=10**((rating(home)+homeAdvantage-rating(away))/400);
  const draw=drawWeight*Math.sqrt(ratio), sum=ratio+draw+1;
  return [ratio/sum,draw/sum,1/sum];
}
for(let i=0;i<games.length;){
  let j=i;while(j<games.length && games[j].date===games[i].date)j++;
  const inc=new Map();
  for(const m of games.slice(i,j)){
    const p=predict(m.home,m.away);
    const actual=m.gh>m.ga?1:m.gh===m.ga?.5:0;
    const change=K*(actual-p[0]-.5*p[1]);
    inc.set(m.home,(inc.get(m.home)||0)+change);inc.set(m.away,(inc.get(m.away)||0)-change);
    eloPred.set(m.id,p);
  }
  for(const [id,d] of inc)ratings.set(id,rating(id)+d);
  i=j;
}
const names=['frozen','online','elo','baseline'];
function group(){
  return {n:0,from:null,to:null,brier:Object.fromEntries(names.map(k=>[k,0])),head:{frozen:0,online:0,equal:0},
    reliability:Object.fromEntries(names.map(k=>[k,Array.from({length:3},()=>Array.from({length:10},()=>[0,0,0]))]))};
}
function loss(p,y){return p.reduce((sum,v,i)=>sum+(v-Number(i===y))**2,0);}
function evaluate(study){
const {target,training:trained,source,label,attribution}=study;
const scopes={}, tested=games.filter(g=>g.tournament===target);
assert.equal(tested.length,153);
assert.ok(tested.every(g=>g.date>trained.frozen.cutoff));
assert.equal(new Set(tested.map(g=>g.id)).size,153);
assert.deepEqual([...new Set(tested.map(g=>g.round))].sort((a,b)=>a-b),Array.from({length:17},(_,i)=>i+1));
for(const m of tested){
  const idx=m.gh>m.ga?0:m.gh===m.ga?1:2;
  const probs={frozen:trained.frozen.predict(m.home,m.away),online:online.predictions.get(m.id).probs,
    elo:eloPred.get(m.id),baseline:trained.frozen.baseline};
  for(const p of Object.values(probs))assert.ok(p?.length===3 && Math.abs(p.reduce((a,b)=>a+b,0)-1)<1e-8);
  const losses=Object.fromEntries(names.map(k=>[k,loss(probs[k],idx)]));
  for(const key of ['all',m.round<=8?'early':'late']){
    const g=scopes[key]??=group();g.n++;
    g.from=!g.from||m.date<g.from?m.date:g.from;g.to=!g.to||m.date>g.to?m.date:g.to;
    g.head[losses.frozen<losses.online?'frozen':losses.frozen>losses.online?'online':'equal']++;
    for(const name of names){
      g.brier[name]+=losses[name];
      probs[name].forEach((v,i)=>{
        const b=g.reliability[name][i][Math.min(9,Math.floor(v*10))];b[0]++;b[1]+=v;b[2]+=Number(i===idx);
      });
    }
  }
}
for(const g of Object.values(scopes)){
  for(const name of names){
    g.brier[name]=+(g.brier[name]/g.n).toFixed(8);
    for(const outcome of g.reliability[name]){
      assert.equal(outcome.reduce((n,b)=>n+b[0],0),g.n);
      for(const b of outcome)b[1]=+b[1].toFixed(8);
    }
  }
  assert.equal(Object.values(g.head).reduce((a,b)=>a+b,0),g.n);
}
const result={source,cut:trained.frozen.cutoff,trainingN:trained.n,label, tournament:target, scopes,
  elo:{K,homeAdvantage,drawWeight}};
if(attribution)Object.assign(result,{sourceLabel:attribution,license:external.license,
  note:'Las 17 jornadas provienen de las tablas de los colaboradores de Wikipedia en español, enlazadas a los informes de Liga MX. La referencia congelada conserva el mismo ajuste de abril de 2025 en los tres torneos posteriores.'});
return result;
}
const results=studies.map(evaluate);
const future=results.slice(1);
const pooled={...future[0],tournament:'external',label:'Tres torneos posteriores',scopes:{},
  attributionSources:external.sources, note:'Las 51 jornadas provienen de los tres torneos posteriores a abril de 2025. El Poisson congelado conserva ese único ajuste. Los comparadores actualizados ya conocen los resultados de las fechas anteriores.'};
for(const name of ['all','early','late']){
  const trio=future.map(r=>r.scopes[name]), g=group();
  for(const t of trio){
    g.n+=t.n;g.from=!g.from||t.from<g.from?t.from:g.from;g.to=!g.to||t.to>g.to?t.to:g.to;
    for(const k of ['frozen','online','equal'])g.head[k]+=t.head[k];
    for(const model of names){
      g.brier[model]+=t.n*t.brier[model];
      for(let i=0;i<3;i++)for(let j=0;j<10;j++)for(let v=0;v<3;v++)g.reliability[model][i][j][v]+=t.reliability[model][i][j][v];
    }
  }
  for(const model of names)g.brier[model]=+(g.brier[model]/g.n).toFixed(8);
  pooled.scopes[name]=g;
}
const artifact={...results[0],external:[...future,pooled]};
fs.writeFileSync(path.join(__dirname,'validation-data.js'),'window.LIGA_FORWARD='+JSON.stringify(artifact)+';\n');
for(const r of [...results,pooled])console.log(r.label, r.trainingN,r.cut,r.scopes.all.n,r.scopes.all.from,r.scopes.all.to,r.scopes.all.brier,r.scopes.all.head);
