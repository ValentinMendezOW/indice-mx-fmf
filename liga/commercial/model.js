/* A fixture-package backtest with separable attendance, a fixed slot count and
   limits on the number of activations at any one host club. All currency is MXN. */
(() => {
  'use strict';

  const defaults = Object.freeze({
    tournament: 'A2026', slots: 6, minHosts: 3, maxPerHost: 3,
    allowedHosts: null, excludedIds: []
  });
  const financeDefaults = Object.freeze({
    fee: 4000000, sharePct: 60, fixed: 300000, perFixture: 140000, rights: 500000
  });
  const priorWeight = 6;

  function chronological(a, b) {
    return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  }

  function scored(match) {
    return Number.isInteger(match.attendance) && match.attendance >= 0;
  }

  function pregameEstimates(calendar, target, tournament) {
    const empty = reason => ({
      available: false, reason, trainingCount: 0, trainingTournaments: [],
      cutoff: null, lastTrainingDate: null, priorWeight, projections: {}, hostProjections: {}
    });
    if (!tournament) return empty('Selecciona un solo torneo para fijar una fecha de corte.');
    if (target.length === 0) return empty('No hay jornadas publicadas para este torneo.');
    const opening = target.reduce((first, g) => first < g.date ? first : g.date, target[0].date);
    const lastDate = new Map();
    for (const g of calendar) {
      if (!lastDate.has(g.tournament) || lastDate.get(g.tournament) < g.date) {
        lastDate.set(g.tournament, g.date);
      }
    }
    const training = calendar.filter(g => lastDate.get(g.tournament) < opening && scored(g));
    if (!training.length) return empty('El archivo no contiene asistencias de torneos anteriores al inicio de este torneo.');
    const mean = training.reduce((n, g) => n + g.attendance, 0) / training.length;
    function accumulate(groups, id, x) {
      const value = groups.get(id) || { sum: 0, n: 0 };
      value.sum += x;
      value.n += 1;
      groups.set(id, value);
    }
    const hosts = new Map();
    for (const g of training) accumulate(hosts, g.home, g.attendance);
    function homeMean(id) {
      const group = hosts.get(id);
      return group ? (group.sum + priorWeight * mean) / (group.n + priorWeight) : mean;
    }
    const visitors = new Map();
    for (const g of training) accumulate(visitors, g.away, g.attendance - homeMean(g.home));
    const projections = {}, hostProjections = {};
    for (const g of target) {
      const residual = visitors.get(g.away);
      const correction = residual ? residual.sum / (residual.n + priorWeight) : 0;
      hostProjections[g.id] = homeMean(g.home);
      projections[g.id] = Math.max(0, hostProjections[g.id] + correction);
    }
    return {
      available: true, reason: '', trainingCount: training.length,
      trainingTournaments: [...new Set(training.slice().sort(chronological).map(g => g.tournament))],
      cutoff: opening, lastTrainingDate: training.reduce((last, g) => last > g.date ? last : g.date, training[0].date),
      priorWeight, projections, hostProjections
    };
  }

  function basket(fixtures, policy, projection) {
    const chronologicalList = fixtures.slice().sort(chronological);
    const hostCounts = {};
    let knownAttendance = 0, observedCount = 0;
    for (const g of chronologicalList) {
      hostCounts[g.home] = (hostCounts[g.home] || 0) + 1;
      if (scored(g)) {
        observedCount++;
        knownAttendance += g.attendance;
      }
    }
    const missingCount = chronologicalList.length - observedCount;
    return {
      policy, fixtures: chronologicalList, hostCounts, hostCount: Object.keys(hostCounts).length,
      knownAttendance, observedCount, missingCount,
      totalAttendance: missingCount ? null : knownAttendance,
      projectedAttendance: projection.available ? chronologicalList.reduce((n, g) => n +
        (policy === 'hostOnly' ? projection.hostProjections[g.id] : projection.projections[g.id]), 0) : null
    };
  }

  // Each host contributes at most its highest-scoring M fixtures. There is an
  // optimal basket containing the top fixture of each of the best H hosts:
  // if one is absent, replace a fixture at a lower-ranked host with it. This
  // preserves or increases diversity and cannot lower the objective. Once these
  // H fixtures are reserved, the highest remaining K-H fixtures are optimal.
  function select(pool, opts, policy, objective, forecasts) {
    const groups = new Map();
    const priority = (a, b) => objective(b) - objective(a) || chronological(a, b);
    for (const g of pool) {
      if (!groups.has(g.home)) groups.set(g.home, []);
      groups.get(g.home).push(g);
    }
    if (groups.size < opts.minHosts || opts.minHosts > opts.slots) return null;
    const capped = [...groups.values()].map(games => games.sort(priority).slice(0, opts.maxPerHost));
    const eligible = capped.flat().sort(priority);
    if (eligible.length < opts.slots) return null;
    const required = capped.map(games => games[0]).sort(priority).slice(0, opts.minHosts);
    const taken = new Set(required.map(g => g.id));
    const rest = eligible.filter(g => !taken.has(g.id)).slice(0, opts.slots - required.length);
    return basket([...required, ...rest], policy, forecasts);
  }

  function plan(options = {}, matches = window.LIGA_HOLDOUT.matches) {
    const opts = { ...defaults, ...options };
    if (opts.tournament === 'all' || opts.tournament === 'todos' || !opts.tournament) opts.tournament = '';
    const target = matches.filter(g => g.stage === 'regular' && (!opts.tournament || g.tournament === opts.tournament));
    const allowed = opts.allowedHosts == null ? null : new Set(opts.allowedHosts);
    const scoped = target.filter(g => !allowed || allowed.has(g.home));
    const excluded = new Set(opts.excludedIds || []);
    const scheduledPool = scoped.filter(g => !excluded.has(g.id)).slice().sort(chronological);
    const pool = scheduledPool.filter(scored);
    const forecastMeta = pregameEstimates(matches.filter(g => g.stage === 'regular'), target, opts.tournament);
    const result = {
      options: opts, scheduledPool, pool, scopeCount: scoped.length,
      missingAttendance: scoped.filter(g => !scored(g)).length,
      excludedCount: scoped.length - scheduledPool.length, forecastMeta,
      feasible: false, reason: '', best: null, preseason: null, hostOnly: null, baseline: null
    };
    if (![opts.slots, opts.minHosts, opts.maxPerHost].every(n => Number.isSafeInteger(n) && n > 0)) {
      result.reason = 'Las activaciones, el mínimo de clubes y el máximo por club deben ser enteros positivos.';
      return result;
    }
    if (opts.minHosts > opts.slots) {
      result.reason = 'El mínimo de clubes supera el número de activaciones.';
      return result;
    }
    const rank = new Map(scheduledPool.map((g, i) => [g.id, i]));
    result.baseline = select(scheduledPool, opts, 'baseline', g => -rank.get(g.id), forecastMeta);
    if (!result.baseline) {
      result.reason = 'No hay suficientes fechas o clubes elegibles con estos límites.';
      return result;
    }
    result.feasible = true;
    result.best = select(pool, opts, 'best', g => g.attendance, forecastMeta);
    if (forecastMeta.available) {
      result.preseason = select(scheduledPool, opts, 'preseason', g => forecastMeta.projections[g.id], forecastMeta);
      result.hostOnly = select(scheduledPool, opts, 'hostOnly', g => forecastMeta.hostProjections[g.id], forecastMeta);
    }
    return result;
  }

  function alternatives(result, current, oldId) {
    if (!current || !current.fixtures.some(g => g.id === oldId)) return [];
    const balance = current.fixtures.filter(g => g.id !== oldId);
    const ids = new Set(current.fixtures.map(g => g.id));
    const counts = new Map();
    for (const g of balance) counts.set(g.home, (counts.get(g.home) || 0) + 1);
    const pool = current.policy === 'best' ? result.pool : result.scheduledPool;
    const feasible = pool.filter(g => {
      const already = counts.get(g.home) || 0;
      return !ids.has(g.id) && already < result.options.maxPerHost &&
        counts.size + (already ? 0 : 1) >= result.options.minHosts;
    });
    if (current.policy === 'preseason' || current.policy === 'hostOnly') {
      const pred = current.policy === 'hostOnly' ? result.forecastMeta.hostProjections : result.forecastMeta.projections;
      feasible.sort((a, b) => pred[b.id] - pred[a.id] || chronological(a, b));
    } else if (current.policy === 'best') {
      feasible.sort((a, b) => b.attendance - a.attendance || chronological(a, b));
    } else {
      feasible.sort(chronological);
    }
    return feasible;
  }

  function swap(result, current, oldId, newId) {
    const replacement = alternatives(result, current, oldId).find(g => g.id === newId);
    if (!replacement) return null;
    return basket(current.fixtures.map(g => g.id === oldId ? replacement : g), current.policy, result.forecastMeta);
  }

  function finance(current, inputs = {}) {
    if (!current) return null;
    const values = { ...financeDefaults, ...inputs };
    if (!Object.values(values).every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0) || values.sharePct > 100) {
      throw new RangeError('Los importes deben ser finitos y no negativos. La participación debe estar entre 0 y 100%.');
    }
    const share = values.sharePct / 100;
    const operatorRevenue = values.fee * share;
    const variableCost = values.perFixture * current.fixtures.length;
    const totalCost = variableCost + values.fixed + values.rights;
    const contribution = operatorRevenue - totalCost;
    const breakEvenFee = totalCost === 0 ? 0 : share > 0 ? totalCost / share : null;
    const entries = current.totalAttendance;
    return {
      ...values, operatorRevenue, variableCost, totalCost, contribution,
      marginPct: operatorRevenue > 0 ? 100 * contribution / operatorRevenue : null,
      breakEvenFee,
      breakEvenCPM: breakEvenFee != null && entries > 0 ? 1000 * breakEvenFee / entries : null,
      feeCPM: entries > 0 ? 1000 * values.fee / entries : null,
      costPerThousand: entries > 0 ? 1000 * totalCost / entries : null,
      feePerThousandProjected: current.projectedAttendance > 0 ? 1000 * values.fee / current.projectedAttendance : null
    };
  }

  window.LigaCommercial = Object.freeze({ defaults, financeDefaults, plan, alternatives, swap, finance });
})();
