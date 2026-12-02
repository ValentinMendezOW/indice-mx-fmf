/* Run with node liga/twins/audit_graph.cjs using the production cohorts and model. */
'use strict';
const assert = require('node:assert/strict');
global.window = global;
for (const file of ['fifa', 'events', 'club', 'model', 'graph-model']) require('./' + file + '.js');
const graph = window.FMFTwinGraphModel;
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-9, a+' differs from '+b);
const sum = (items, fn) => items.reduce((n,item) => n + fn(item), 0);
const isAppearance = row => row.status === 'sub' || row.status === 'starter';

for (const pool of ['fifa', 'events', 'chivas', 'tapatio']) {
  const roster = graph.roster(pool);
  const first = roster.find(p => p.role === 'MF' && p.minutes > 0);
  const suggested = graph.suggest(pool, first.id, 3);
  assert.equal(suggested.length, 3);
  const candidates = suggested.map(p => p.id);
  const metric = graph.metrics(pool, first.id)[0].id;
  const request = {pool, anchor:first.id, candidates, metric, minute:52, draws:1000, seed:935};
  const found = graph.compare(request);
  assert.ok(found.ok);
  assert.deepEqual(found.options.map(o => o.player.id), candidates);
  const seconds = [{player:candidates[0], minute:52}, {player:candidates[1], minute:71}];
  const plan = graph.rotation({...request, stages:seconds});
  assert.ok(plan.ok, JSON.stringify(plan));
  assert.deepEqual(plan.baseline, found.baseline);
  assert.deepEqual(plan.stages.map(s => s.minutes), [52,19,19]);
  close(sum(plan.stages, s => s.minutes*s.rate/90), plan.rotation.mean);
  close(plan.estimateDelta.mean, plan.rotation.mean - plan.baseline.mean);
  close(plan.delta.mean, plan.estimateDelta.mean);
  close(plan.trace.at(-1).rotation, plan.rotation.mean);
  close(sum(plan.distribution, b => b.baseline), 1);
  close(sum(plan.distribution, b => b.rotation), 1);
  assert.deepEqual(plan, graph.rotation({...request, stages:seconds}));
  const firstChange = plan.trace.find(t => t.minute === 52);
  close(firstChange.rotation, firstChange.baseline);
  const at71 = plan.trace.find(t => t.minute === 71);
  close(at71.rotation, (52*plan.stages[0].rate + 19*plan.stages[1].rate)/90);

  // A last-minute third player has zero exposure. The full paired stochastic result
  // must then coincide with the original two-player simulation, not merely its mean.
  const inactive = graph.rotation({...request, stages:[seconds[0],{...seconds[1],minute:90}]});
  const expected = found.options[0].projection;
  assert.deepEqual(inactive.distribution, expected.distribution);
  for (const key of ['baseline','rotation','delta','estimateDelta']) assert.deepEqual(inactive[key], expected[key]);
  const reversed = graph.compare({...request, candidates:[...candidates].reverse(), minute:77});
  assert.deepEqual(reversed.baseline, found.baseline);
  assert.deepEqual(graph.compare({...request, candidates:[]}).baseline, found.baseline);

  // Validate every rendered edge from the original ledger, including the indicator direction.
  for (const {player,relation,projection} of found.options) {
    assert.deepEqual(projection.baseline, found.baseline);
    const shared = first.matches.filter(a => isAppearance(a)
      && player.matches.some(b => String(b.id)===String(a.id) && isAppearance(b)));
    assert.equal(relation.shared, shared.length);
    assert.deepEqual(relation.matches.map(r => String(r.id)).sort(), shared.map(r => String(r.id)).sort());
    if (pool === 'fifa') {
      const attributed = p => p.links.find(([id]) => String(id)===String(p===first?player.id:first.id))?.[1] ?? 0;
      assert.equal(relation.forward, attributed(first)); assert.equal(relation.reverse, attributed(player));
    }
  }
  for (const edge of found.edges) {
    assert.ok(edge.matches.length>0 && edge.value>0 && !String(edge.from).includes('/'));
    assert.notEqual(edge.from,edge.to);
    assert.ok(edge.matches.every(m => m.url.startsWith('https://') && m.date && m.opponent.en));
    if (pool === 'fifa') {
      assert.ok(edge.directed); assert.equal(edge.value,sum(edge.matches,m=>m.value));
    } else {
      assert.equal(edge.directed,false); assert.equal(edge.value,edge.matches.length);
    }
  }
  const kickoff = graph.rotation({...request, stages:[{...seconds[0],minute:0},seconds[1]]});
  assert.deepEqual(kickoff.baseline,plan.baseline); assert.equal(kickoff.stages[0].minutes,0);
  assert.ok(!graph.compare({...request,candidates:[first.id]}).ok);
  assert.ok(!graph.rotation({...request,stages:[seconds[1],seconds[0]]}).ok);
  assert.ok(!graph.rotation({...request,stages:[seconds[0],{...seconds[0],minute:80}]}).ok);
  assert.ok(!graph.rotation({...request,stages:[seconds[0],{...seconds[1],minute:101}]}).ok);
  const gk = roster.find(p => p.role==='GK');
  assert.equal(graph.compare({...request, candidates:[gk.id]}).ok,false);
  assert.equal(graph.rotation({...request, stages:[{player:gk.id,minute:52},seconds[1]]}).reason,'role');
  console.log(pool, roster.length+' players, '+found.edges.length+' verified links; paired and joint scenarios passed.');
}

// These two source counts make a reversed passing edge detectable even when both teams total alike.
const vsKorea = graph.compare({pool:'fifa',anchor:4,candidates:[5],metric:'breaks'}).options[0].relation;
const sheet = vsKorea.matches.find(m => m.id===28);
assert.deepEqual([sheet.forward, sheet.reverse], [17,20]);
assert.match(sheet.url, /PMSR-M28-MEX-V-KOR\.pdf#page=\d+$/);
const reserveKeeper = graph.roster('fifa').find(p => p.role==='GK' && p.minutes===0);
const keepers = graph.candidates('fifa', reserveKeeper.id);
const reserve = graph.rotation({pool:'fifa', anchor:reserveKeeper.id, metric:'completed',
  stages:keepers.slice(0,2).map((p,i)=>({player:p.id,minute:30+i*30}))});
assert.ok(reserve.ok); assert.equal(reserve.stages[0].priorOnly,true);
assert.equal(graph.compare({pool:'fifa',anchor:reserveKeeper.id,candidates:keepers.map(p=>p.id)}).edges.some(e=>e.from===reserveKeeper.id||e.to===reserveKeeper.id),false);

const development = graph.roster('tapatio').find(p=>p.leagueId==='155016');
const senior = graph.roster('chivas').find(p=>p.leagueId===development.leagueId);
assert.equal(graph.compare({pool:'tapatio',anchor:development.id,candidates:[senior.id]}).ok,false);
console.log('FIFA matrix orientation, sparse priors, cross-competition boundaries and point-in-time schedules verified.');

// The full roster explorer includes all observed ties even when a substitution is tactically incompatible.
const keeperToField = graph.observed('fifa', 1, 5);
assert.ok(keeperToField.forward > 0);
assert.equal(graph.observed('fifa', 5, 1).reverse, keeperToField.forward);
assert.equal(graph.compare({pool:'fifa',anchor:1,candidates:[5]}).reason,'candidate');
assert.equal(graph.observed('fifa', 1, 1), null);
assert.equal(graph.observed('chivas', senior.id, development.id), null);
let matrixTotal = 0;
for (const a of graph.roster('fifa')) for (const b of graph.roster('fifa')) {
  if (a !== b) matrixTotal += graph.observed('fifa', a.id, b.id).forward;
}
assert.equal(matrixTotal, window.FMFTwinFifa.networkPasses);
console.log('Full-roster observed links reconcile all '+matrixTotal+' attributed passes, including goalkeeper connections.');
