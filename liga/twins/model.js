/* Conditional on the selected players occupying one position for 90 minutes.
 * Counts use Gamma-Poisson exposure and graded actions use Beta-binomial conversion.
 * The predictive distribution includes both rate uncertainty and match variation.
 */
(() => {
  'use strict';

  const metricsById = {
    passes: ['Pases intentados', 'Pass attempts'],
    completed: ['Pases completados', 'Completed passes'],
    progressive: ['Pases progresivos completados', 'Completed progressive passes'],
    shots: ['Remates', 'Shots'],
    goals: ['Goles', 'Goals'],
    duels: ['Duelos disputados', 'Duels contested'],
    duelsWon: ['Duelos ganados', 'Duels won'],
    saves: ['Atajadas registradas', 'Recorded saves'],
    breaks: ['Rupturas de línea completadas', 'Completed line breaks'],
    pressures: ['Presiones directas', 'Direct pressures'],
    sprints: ['Sprints', 'Sprints'],
  };
  const priorities = {
    events: {
      GK: ['saves', 'completed', 'passes'],
      DF: ['duelsWon', 'progressive', 'completed', 'duels', 'passes', 'shots', 'goals'],
      MF: ['progressive', 'completed', 'duelsWon', 'passes', 'duels', 'shots', 'goals'],
      FW: ['shots', 'goals', 'progressive', 'completed', 'duelsWon', 'passes', 'duels'],
    },
    fifa: {
      GK: ['completed', 'passes', 'breaks'],
      DF: ['breaks', 'pressures', 'sprints', 'completed', 'passes', 'shots', 'goals'],
      MF: ['breaks', 'completed', 'pressures', 'sprints', 'passes', 'shots', 'goals'],
      FW: ['shots', 'goals', 'sprints', 'pressures', 'breaks', 'completed', 'passes'],
    },
  };
  function metrics(dataset, role) {
    const ids = dataset === 'club' ? ['goals'] : priorities[dataset]?.[role || 'MF'] || [];
    return ids.map(id => ({id, es: metricsById[id][0], en: metricsById[id][1]}));
  }
  const dataFor = name => ({events: window.FMFTwinEvents, fifa: window.FMFTwinFifa, club: window.FMF_TWIN_CLUB})[name];
  const known = value => Number.isFinite(value) && value >= 0;
  const same = (a, b) => String(a) === String(b);
  const PRIOR_MINUTES = 90;
  const PRIOR_ATTEMPTS = 20;
  // Club summaries contain goals and minutes but offer no verified shot denominator.
  function opportunity(dataset, metric) {
    if (dataset === 'club') return metric;
    return {completed: 'passes', progressive: 'passes', duelsWon: 'duels', saves: 'saveAttempts', goals: 'shots'}[metric] || metric;
  }
  function observedRows(dataset, player, omitMatch) {
    if (dataset === 'club' && !Array.isArray(player.matches)) return [{minutes: player.minutes, stats: player}];
    const rows = (player.matches || []).filter(row => omitMatch == null || !same(omitMatch, row.id));
    if (dataset !== 'club') return rows;
    return rows.map(row => ({
      ...row, stats: {goals: row.goals, starts: row.status === 'starter' ? 1 : 0, apps: ['starter', 'sub'].includes(row.status) ? 1 : 0},
    }));
  }
  function evidence(dataset, player, metric, omitMatch) {
    const base = opportunity(dataset, metric);
    const totals = {minutes: 0, opportunities: 0, successes: 0, observed: false};
    for (const row of observedRows(dataset, player, omitMatch)) {
      const attempts = row.stats?.[base], successes = row.stats?.[metric];
      if (!known(row.minutes) || !known(attempts) || !known(successes) || successes > attempts) continue;
      totals.observed = true;
      totals.minutes += row.minutes;
      totals.opportunities += attempts;
      totals.successes += successes;
    }
    return totals;
  }
  // Competition role averages exclude the player. If the role only has one active player,
  // their remaining matches give the benchmark, but their observations are used only once in fitting.
  function roleReference(dataset, data, player, metric, omitMatch, personal) {
    const external = data.rolePriors?.[player.role];
    if (external) {
      const opportunities = external.stats[opportunity(dataset, metric)], successes = external.stats[metric];
      if (external.minutes > 0 && known(opportunities) && known(successes) && successes <= opportunities)
        return {minutes: external.minutes, opportunities, successes, source: 'tournament'};
    }
    const group = {minutes: 0, opportunities: 0, successes: 0, source: 'role'};
    for (const peer of data.players) {
      if (same(peer.id, player.id) || peer.role !== player.role || peer.squad !== player.squad) continue;
      const sample = evidence(dataset, peer, metric, omitMatch);
      group.minutes += sample.minutes;
      group.opportunities += sample.opportunities;
      group.successes += sample.successes;
    }
    if (group.minutes > 0) return group;
    return personal.minutes > 0 ? {...personal, source: 'own-history'} : null;
  }
  function fit(dataset, data, player, metric, omitMatch) {
    const count = evidence(dataset, player, metric, omitMatch);
    if (dataset === 'club' && !count.observed) return null;
    const ref = roleReference(dataset, data, player, metric, omitMatch, count);
    if (!ref) return null;
    const graded = opportunity(dataset, metric) !== metric;
    const meanAttempts = (ref.opportunities + 0.5) / (ref.minutes / 90);
    const conversion = (ref.successes + 0.5) / (ref.opportunities + 1);
    const own = ref.source === 'own-history';
    const shape = count.opportunities + (own ? 0.5 : meanAttempts * PRIOR_MINUTES / 90);
    const exposure = (count.minutes + (own ? 0 : PRIOR_MINUTES)) / 90;
    const alpha = count.successes + (own ? 0.5 : conversion * PRIOR_ATTEMPTS);
    const beta = count.opportunities - count.successes + (own ? 0.5 : (1 - conversion) * PRIOR_ATTEMPTS);
    return {
      shape, exposure, alpha, beta, graded,
      mean: shape / exposure * (graded ? alpha / (alpha + beta) : 1),
      reference: meanAttempts * (graded ? conversion : 1),
      priorOnly: count.minutes === 0,
      minutes: count.minutes, source: ref.source,
    };
  }
  // Pool excess variance around each player's own exposure-adjusted rate.
  // The leverage factor corrects the Poisson residual variance for estimating this rate.
  // Club competitions remain separate throughout. A season summary alone supplies no residual series.
  const variationCache = new WeakMap();
  function extraVariance(dataset, data, metric, omitMatch, squad) {
    if (dataset === 'club' && !data.matches) return 0;
    let cache = variationCache.get(data);
    if (!cache) variationCache.set(data, cache = new Map());
    const key = metric + '/' + (omitMatch ?? '') + '/' + (squad ?? '');
    if (cache.has(key)) return cache.get(key);
    let residual = 0, weight = 0;
    for (const player of data.players) {
      if (dataset === 'club' && player.squad !== squad) continue;
      const rows = observedRows(dataset, player, omitMatch).filter(row => row.minutes > 0 && known(row.stats?.[metric]));
      if (rows.length < 2) continue;
      const minutes = rows.reduce((total, row) => total + row.minutes, 0);
      const count = rows.reduce((total, row) => total + row.stats[metric], 0);
      for (const row of rows) {
        const share = row.minutes / minutes, expected = count * share;
        residual += Math.pow(row.stats[metric] - expected, 2) - expected * (1 - share);
        weight += expected * expected * (1 - share);
      }
    }
    const variance = weight > 0 ? Math.max(0, residual / weight) : 0;
    cache.set(key, variance);
    return variance;
  }

  // Seeded 32-bit generator; uniforms are strictly inside (0,1) for logarithms.
  function generator(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let z = Math.imul(state ^ state >>> 15, state | 1);
      z ^= z + Math.imul(z ^ z >>> 7, z | 61);
      return (((z ^ z >>> 14) >>> 0) + 0.5) / 4294967296;
    };
  }
  function gamma(shape, random) {
    if (shape < 1) return gamma(shape + 1, random) * Math.pow(random(), 1 / shape);
    const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
      const initial = 1 + c * x;
      if (initial <= 0) continue;
      const v = initial ** 3, u = random();
      if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < x ** 2 / 2 + d * (1 - v + Math.log(v))) return d * v;
    }
  }
  function drawRate(model, random) {
    const rate = gamma(model.shape, random) / model.exposure;
    if (!model.graded) return rate;
    const won = gamma(model.alpha, random), lost = gamma(model.beta, random);
    const probability = won + lost > 0 ? won / (won + lost) : model.alpha / (model.alpha + model.beta);
    return rate * probability;
  }
  function drawTempo(variance, random) {
    return variance > 1e-8 ? gamma(1 / variance, random) * variance : 1;
  }
  const logFactorials = [0];
  function logFactorial(k) {
    // Rare rejected proposals can be very large; Stirling's correction is accurate
    // to floating-point precision here and bounds the lookup table.
    if (k > 512) return (k + 0.5) * Math.log(k) - k + 0.5 * Math.log(2 * Math.PI) + 1 / (12 * k) - 1 / (360 * k ** 3);
    for (let n = logFactorials.length; n <= k; n++) logFactorials.push(logFactorials[n - 1] + Math.log(n));
    return logFactorials[k];
  }
  function poisson(mean, random) {
    if (mean <= 0) return 0;
    if (mean < 30) {
      const cutoff = Math.exp(-mean);
      let product = 1, count = 0;
      do { count++; product *= random(); } while (product > cutoff);
      return count - 1;
    }
    // Hörmann's exact transformed-rejection sampler handles high action totals efficiently.
    const b = 0.931 + 2.53 * Math.sqrt(mean), a = -0.059 + 0.02483 * b;
    const inverseAlpha = 1.1239 + 1.1328 / (b - 3.4), vr = 0.9277 - 3.6224 / (b - 2);
    for (;;) {
      const u = random() - 0.5, v = random(), us = 0.5 - Math.abs(u);
      const k = Math.floor((2 * a / us + b) * u + mean + 0.43);
      if (k >= 0 && us >= 0.07 && v <= vr) return k;
      if (k < 0 || (us < 0.013 && v > us)) continue;
      if (Math.log(v * inverseAlpha / (a / us ** 2 + b)) <= -mean + k * Math.log(mean) - logFactorial(k)) return k;
    }
  }
  function summarize(values, mean) {
    values.sort((a, b) => a - b);
    const quantile = q => values[Math.floor((values.length - 1) * q)];
    return {mean, p10: quantile(.1), p50: quantile(.5), p90: quantile(.9)};
  }
  // One full-match process per player, sharing a single sampled fixture intensity.
  // Thinning by the scheduled time window keeps event counts from different stints disjoint.
  const streamSeeds = [
    [0x65D31A09, 0x460E785F, 0x368F10CD],
    [0xD8A4C257, 0xB912F043, 0xA73059ED],
    [0xC13FA9A9, 0x91E10DA5, 0x9E3779B9],
  ];
  function project(models, starts, variance, seed, draws) {
    const streams = models.map((_, i) => streamSeeds[i].map(salt => generator(seed ^ salt)));
    const tempoStream = generator(seed ^ 0x8954FABC);
    const ends = starts.map((_, i) => starts[i + 1] ?? 90);
    const lower = starts.map(m => m / 90), upper = ends.map(m => m / 90);
    const original = [], changed = [], difference = [], expectedDifference = [], counts = new Map();
    const hasChange = models.length > 1 && starts[1] < 90;
    for (let i = 0; i < draws; i++) {
      const rates = models.map((model, j) => drawRate(model, streams[j][0]));
      const tempo = drawTempo(variance, tempoStream);
      const baseline = poisson(rates[0] * tempo, streams[0][1]);
      let rotation = baseline, expectedChange = 0;
      if (hasChange) {
        rotation = 0;
        for (let j = 0; j < models.length; j++) {
          const span = upper[j] - lower[j];
          if (span === 0) continue;
          const fullMatch = j === 0 ? baseline : poisson(rates[j] * tempo, streams[j][1]);
          expectedChange += (rates[j] - rates[0]) * span;
          for (let n = 0; n < fullMatch; n++) {
            const when = streams[j][2]();
            if (when >= lower[j] && when < upper[j]) rotation++;
          }
        }
      }
      original.push(baseline); changed.push(rotation); difference.push(rotation - baseline);
      expectedDifference.push(expectedChange);
      if (!counts.has(baseline)) counts.set(baseline, [0, 0]);
      if (!counts.has(rotation)) counts.set(rotation, [0, 0]);
      counts.get(baseline)[0]++; counts.get(rotation)[1]++;
    }
    const baseMean = models[0].mean;
    const impact = models.reduce((sum, m, i) => sum + (m.mean - baseMean) * (upper[i] - lower[i]), 0);
    const trace = [...new Set([0, 15, 30, 45, 60, 75, 90, ...starts])].sort((a,b) => a-b).map(time => ({
      minute: time, baseline: baseMean * time / 90,
      rotation: models.reduce((sum, m, i) => sum + m.mean * Math.max(0, Math.min(time, ends[i]) - starts[i]), 0) / 90,
    }));
    const distribution = [...counts.entries()].sort((a,b) => a[0] - b[0])
      .map(([value, [v1, v2]]) => ({value, baseline: v1 / draws, rotation: v2 / draws}));
    return {
      draws, seed, distribution, trace,
      baseline: summarize(original, baseMean), rotation: summarize(changed, baseMean + impact),
      delta: summarize(difference, impact), estimateDelta: summarize(expectedDifference, impact),
    };
  }
  function simulateStints({dataset, a, entries, metric, seed, draws}) {
    const data = dataFor(dataset);
    if (!data?.players) return {ok: false, reason: 'dataset'};
    const ids = [a, ...entries.map(stage => stage.player)];
    const players = ids.map(id => data.players.find(player => same(player.id, id)));
    if (players.some(p => !p)) return {ok: false, reason: 'player'};
    const first = players[0];
    if (dataset === 'club' && players.some(p => p.squad !== first.squad)) return {ok: false, reason: 'squad'};
    if (players.some(p => (p.role === 'GK') !== (first.role === 'GK'))) return {ok: false, reason: 'role'};
    if (!metrics(dataset, first.role).some(candidate => candidate.id === metric)) return {ok: false, reason: 'metric'};
    if (!Number.isInteger(draws) || draws < 100 || draws > 20000 || !Number.isInteger(seed)) return {ok: false, reason: 'input'};
    const starts = [0, ...entries.map(stage => stage.minute)];
    if (starts.some(m => !Number.isFinite(m) || m < 0 || m > 90)) return {ok: false, reason: 'input'};
    const identical = players.length === 2 && same(first.id, players[1].id);
    const models = (identical ? [first] : players).map(player => fit(dataset, data, player, metric));
    if (models.some(m => !m)) return {ok: false, reason: dataset === 'club' ? 'coverage' : 'prior'};
    const variance = extraVariance(dataset, data, metric, null, first.squad);
    const output = project(models, identical ? [0] : starts, variance, seed, draws);
    if (identical && !output.trace.some(row => row.minute === starts[1])) {
      const mean = models[0].mean * starts[1] / 90;
      output.trace.push({minute: starts[1], baseline: mean, rotation: mean});
      output.trace.sort((a,b) => a.minute-b.minute);
    }
    const stages = players.map((p, i) => {
      const model = models[identical ? 0 : i];
      const start = starts[i], end = starts[i+1] ?? 90;
      return {
        id: p.id, start, end, minutes: end-start, rate: model.mean, priorOnly: model.priorOnly,
        observedMinutes: model.minutes, roleSource: model.source,
      };
    });
    const assumptions = {priorMinutes: PRIOR_MINUTES, priorAttempts: PRIOR_ATTEMPTS, extraVariance: variance};
    return {ok: true, metric, ...output, stages, assumptions};
  }
  function simulate({dataset, a, b, minute = 60, metric, seed = 42, draws = 4000} = {}) {
    const result = simulateStints({dataset, a, entries: [{player:b, minute}], metric, seed, draws});
    if (!result.ok) return result;
    const {stages: [first, second], assumptions, ...output} = result;
    return {
      ...output, minute, rates: {a:first.rate, b:second.rate},
      priorOnly: {a:first.priorOnly, b:second.priorOnly},
      coveredMinutes: {a:first.observedMinutes, b:second.observedMinutes},
      assumptions: {...assumptions, roleSource: {a:first.roleSource, b:second.roleSource}},
    };
  }
  function simulateRotation({dataset, a, stages, metric, seed = 42, draws = 4000} = {}) {
    if (!Array.isArray(stages) || stages.length !== 2 || stages.some(s => !s)) return {ok:false, reason:'stages'};
    if (!(stages[0].minute < stages[1].minute)) return {ok:false, reason:'order'};
    if (new Set([a, ...stages.map(s => s.player)].map(String)).size !== 3) return {ok:false, reason:'duplicate'};
    return simulateStints({dataset, a, entries:stages, metric, seed, draws});
  }
  function aggregate({dataset, role, squad} = {}) {
    const data = dataFor(dataset);
    const players = (data?.players || []).filter(p => (!role || p.role === role) && (!squad || p.squad === squad));
    const stats = {}, exposure = {}, per90 = {};
    const keys = dataset === 'club' ? ['goals', 'apps', 'starts'] : [...new Set(players.flatMap(p => Object.keys(p.stats || {})))];
    const minutes = players.reduce((total, p) => total + (known(p.minutes) ? p.minutes : 0), 0);
    for (const key of keys) {
      let count = 0, mins = 0, found = false;
      for (const player of players) {
        for (const row of observedRows(dataset, player)) {
          if (!known(row.minutes) || !known(row.stats?.[key])) continue;
          found = true;
          count = key === 'topSpeed' ? Math.max(count, row.stats[key]) : count + row.stats[key];
          mins += row.minutes;
        }
      }
      stats[key] = found ? count : null; exposure[key] = found ? mins : null;
      per90[key] = mins > 0 && !['apps', 'starts', 'topSpeed'].includes(key) ? count * 90 / mins : null;
    }
    return {players: players.length, observed: players.filter(p => p.minutes > 0).length, minutes, goals: stats.goals ?? null, stats, exposure, per90};
  }
  const validationCache = new WeakMap();
  function validation(dataset = 'events', squad) {
    const data = dataFor(dataset);
    if (!data?.matches) return {matches: 0, appearances: 0, rows: [], predictions: []};
    let cache = validationCache.get(data);
    if (!cache) validationCache.set(data, cache = new Map());
    if (cache.has(squad)) return cache.get(squad);
    const fixtures = data.matches.filter(match => !squad || match.squad === squad);
    const keys = dataset === 'club' ? ['goals'] : [...new Set(Object.values(priorities[dataset]).flat())];
    const scores = new Map(keys.map(metric => [metric, {metric, n: 0, mae: 0, baselineMae: 0, coverage80: 0}]));
    let appearances = 0;
    const predictions = [];
    // The official on-pitch duration is supplied to each holdout prediction, never its event counts.
    // Other fixtures can be later than the held-out one, so this is cross-validation, not a time forecast.
    for (const match of fixtures) {
      for (const player of data.players) {
        if (dataset === 'club' && player.squad !== match.squad) continue;
        const held = observedRows(dataset, player).find(row => same(row.id, match.id));
        if (!held || !known(held.minutes) || held.minutes <= 0) continue;
        appearances++;
        for (const {id: metric} of metrics(dataset, player.role)) {
          const outcome = held.stats?.[metric];
          if (!known(outcome)) continue;
          const model = fit(dataset, data, player, metric, match.id);
          if (!model) continue;
          const minutes = held.minutes / 90, variance = extraVariance(dataset, data, metric, match.id, player.squad);
          // Stable, order-independent seeds for each match-player-metric fold.
          const token = match.id + '/' + player.id + '/' + metric;
          const hash = [...token].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
          const random = generator(hash), simulations = [];
          for (let i=0; i<400; i++) simulations.push(poisson(drawRate(model, random) * drawTempo(variance, random) * minutes, random));
          const band = summarize(simulations, model.mean * minutes);
          const baseline = model.reference * minutes;
          predictions.push({match: match.id, player: player.id, minutes: held.minutes, metric, observed: outcome, estimate: band.mean, baseline, p10: band.p10, p90: band.p90});
          const score = scores.get(metric);
          score.n++;
          score.mae += Math.abs(outcome - band.mean);
          score.baselineMae += Math.abs(outcome - baseline);
          score.coverage80 += Number(outcome >= band.p10 && outcome <= band.p90);
        }
      }
    }
    const rows = [...scores.values()].filter(row => row.n > 0).map(row => ({
      metric: row.metric, n: row.n, mae: row.mae / row.n, baselineMae: row.baselineMae / row.n, coverage80: row.coverage80 / row.n,
    }));
    const result = {matches: fixtures.length, appearances, rows, predictions};
    cache.set(squad, result);
    return result;
  }
  window.FMFTwinModel = {metrics, simulate, simulateRotation, aggregate, validation};
})();
