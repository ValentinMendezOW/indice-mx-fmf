/* Run with node liga/twins/audit_model.cjs after generating all three data snapshots. */
'use strict';
const assert = require('node:assert/strict');
global.window = global;
require('./events.js');
require('./fifa.js');
require('./club.js');
require('./model.js');

const model = window.FMFTwinModel;
function close(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}
function assertProjection(options) {
  const result = model.simulate(options);
  assert.ok(result.ok, JSON.stringify(result));
  for (const path of ['baseline', 'rotation', 'delta', 'estimateDelta']) {
    const {mean, p10, p50, p90} = result[path];
    assert.ok([mean, p10, p50, p90].every(Number.isFinite));
    assert.ok(p10 <= p50 && p50 <= p90);
  }
  for (const plan of ['baseline', 'rotation']) {
    const mass = result.distribution.reduce((sum, bin) => sum + bin[plan], 0);
    close(mass, 1);
    const expected = result[plan].mean;
    const sampledMean = result.distribution.reduce((sum, bin) => sum + bin.value * bin[plan], 0);
    const variance = result.distribution.reduce((sum, bin) => sum + (bin.value - sampledMean) ** 2 * bin[plan], 0);
    close(sampledMean, expected, 6 * Math.sqrt(variance / result.draws) + 0.02);
  }
  const rotation = (result.rates.a * result.minute + result.rates.b * (90 - result.minute)) / 90;
  close(result.rotation.mean, rotation);
  close(result.delta.mean, rotation - result.baseline.mean);
  close(result.trace.at(-1).rotation, rotation);
  return result;
}
for (const [dataset, data] of [['fifa', window.FMFTwinFifa], ['events', window.FMFTwinEvents], ['club', window.FMF_TWIN_CLUB]]) {
  for (const squad of dataset === 'club' ? Object.keys(data.squads) : [undefined]) {
    const roster = data.players.filter(player => !squad || player.squad === squad);
    const active = roster.filter(player => player.role !== 'GK' && player.minutes > 0);
    const starter = active.find(player => player.starts > 0);
    const reserve = active.find(player => player.id !== starter.id && player.subApps > 0) || active.find(p => p.id !== starter.id);
    const scope = {dataset, a: starter.id, b: reserve.id, draws: 3000, seed: 174, minute: 58};
    const metric = model.metrics(dataset, starter.role)[0].id;
    const base = assertProjection({...scope, metric});
    assert.deepEqual(model.simulate({...scope, metric}), base, 'seed reproducibility');
    for (const minute of [0, 45, 90]) {
      const shift = assertProjection({...scope, metric, minute});
      assert.deepEqual(shift.baseline, base.baseline, 'unchanged starter baseline');
      if (minute === 90) {
        assert.deepEqual(shift.rotation, shift.baseline);
        assert.deepEqual(shift.delta, {mean: 0, p10: 0, p50: 0, p90: 0});
      }
    }
    const identity = assertProjection({...scope, metric, b: starter.id});
    assert.deepEqual(identity.baseline, identity.rotation);
    assert.deepEqual(identity.delta, {mean: 0, p10: 0, p50: 0, p90: 0});
    assert.deepEqual(identity.estimateDelta, identity.delta);
    for (const {id} of model.metrics(dataset, starter.role)) assertProjection({...scope, metric: id});
    const keeper = roster.find(player => player.role === 'GK' && player.minutes > 0);
    assert.equal(model.simulate({...scope, metric, b: keeper.id}).reason, 'role');
    const benchKeeper = roster.find(player => player.role === 'GK' && player.minutes === 0);
    if (benchKeeper) {
      const result = assertProjection({...scope, a: keeper.id, b: benchKeeper.id, metric: model.metrics(dataset, 'GK')[0].id});
      assert.equal(result.priorOnly.b, true);
      assert.equal(result.coveredMinutes.b, 0);
    }
    const ag = model.aggregate({dataset, squad});
    close(ag.minutes, roster.reduce((sum, player) => sum + player.minutes, 0));
    for (const key of ['goals', ...(dataset === 'events' ? ['passes', 'progressive', 'duels', 'saves'] : dataset === 'fifa' ? ['passes', 'breaks', 'sprints'] : ['apps', 'starts'])]) {
      const observed = roster.reduce((sum, p) => sum + (dataset === 'club' ? p[key] : p.stats[key]), 0);
      close(ag.stats[key], observed);
    }
    const validation = model.validation(dataset, squad);
    assert.equal(validation.matches, data.matches.filter(match => !squad || match.squad === squad).length);
    assert.ok(validation.appearances >= validation.matches * 10);
    for (const row of validation.rows) {
      const predictions = validation.predictions.filter(p => p.metric === row.metric);
      assert.equal(row.n, predictions.length);
      assert.ok(row.n && row.mae >= 0 && row.baselineMae >= 0 && row.coverage80 >= 0 && row.coverage80 <= 1);
      close(row.mae, predictions.reduce((n, p) => n + Math.abs(p.observed - p.estimate), 0) / row.n);
    }
    console.log(dataset, squad || 'Mexico', ag.players, 'players,', ag.minutes, 'minutes,', validation.matches, 'held-out matches,', validation.appearances, 'appearances.');
  }
}
const club = window.FMF_TWIN_CLUB, chivas = club.players.find(p => p.squad === 'chivas'), tapatio = club.players.find(p => p.squad === 'tapatio');
assert.equal(model.simulate({dataset: 'club', a: chivas.id, b: tapatio.id, metric: 'goals'}).reason, 'squad');
assert.equal(model.simulate({dataset: 'unknown'}).reason, 'dataset');
const mock = {id: 'missing', role: chivas.role, squad: 'chivas', minutes: null, goals: null};
window.FMF_TWIN_CLUB = {...club, players: [...club.players, mock]};
assert.equal(model.simulate({dataset: 'club', a: chivas.id, b: mock.id, metric: 'goals'}).reason, 'coverage');
window.FMF_TWIN_CLUB = club;

// Perturb an entire held-out match. Its point predictions, reference predictions,
// and intervals must be identical even though the scored outcomes change.
const original = window.FMFTwinFifa;
const changed = structuredClone(original), heldId = changed.matches[0].id;
for (const player of changed.players) {
  for (const row of player.matches) {
    if (row.id !== heldId || row.minutes <= 0) continue;
    row.stats.passes += 20;
    row.stats.completed += 20;
  }
}
window.FMFTwinFifa = changed;
const newFold = model.validation('fifa').predictions.filter(p => p.match === heldId && p.metric === 'completed');
window.FMFTwinFifa = original;
const oldFold = model.validation('fifa').predictions.filter(p => p.match === heldId && p.metric === 'completed');
assert.ok(oldFold.length > 0);
assert.deepEqual(newFold.map(({observed, ...p}) => p), oldFold.map(({observed, ...p}) => p));
oldFold.forEach((p, i) => assert.equal(newFold[i].observed, p.observed + 20));
console.log('Seed, probability mass, exposure, identity, missingness, scope isolation and holdout leakage checks passed.');
