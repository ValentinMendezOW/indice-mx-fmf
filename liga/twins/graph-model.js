/* Observed links retain their match evidence. Scenario outputs always use one competition's
 * measured rates, even when a league ID also identifies the player in a development squad.
 */
(() => {
  'use strict';

  const same = (a, b) => String(a) === String(b);
  const isClub = pool => pool === 'chivas' || pool === 'tapatio';
  const dataset = pool => isClub(pool) ? 'club' : pool;
  const data = pool => ({
    fifa: window.FMFTwinFifa, events: window.FMFTwinEvents, club: window.FMF_TWIN_CLUB,
  })[dataset(pool)];
  function roster(pool) {
    const snapshot = data(pool);
    if (!snapshot || !['fifa', 'events', 'chivas', 'tapatio'].includes(pool)) return [];
    return isClub(pool) ? snapshot.players.filter(p => p.squad === pool) : snapshot.players;
  }
  function metrics(pool, anchor) {
    const player = roster(pool).find(p => same(p.id, anchor));
    return player ? window.FMFTwinModel.metrics(dataset(pool), player.role) : [];
  }
  function candidates(pool, anchor) {
    const players = roster(pool), first = players.find(p => same(p.id, anchor));
    if (!first) return [];
    return players.filter(p => !same(p.id, first.id) && (p.role === 'GK') === (first.role === 'GK'))
      .sort((a, b) => Number(b.role === first.role) - Number(a.role === first.role)
        || b.minutes - a.minutes || String(a.id).localeCompare(String(b.id)));
  }
  function suggest(pool, anchor, limit = 3) {
    const first = roster(pool).find(p => same(p.id, anchor));
    const eligible = candidates(pool, anchor);
    if (!first || !eligible.length || !Number.isInteger(limit) || limit < 1) return [];
    // Put a measured, same-position bench option in the initial comparison when available.
    const substitute = eligible.find(p => p.role === first.role && p.minutes > 0
      && p.matches.some(m => m.status === 'sub') && !p.starts)
      || eligible.find(p => p.role === first.role && p.matches.some(m => m.status === 'sub'));
    return (substitute ? [substitute, ...eligible.filter(p => p !== substitute)] : eligible).slice(0, limit);
  }
  const appeared = row => row?.status === 'starter' || row?.status === 'sub';
  function passCount(row, recipient) {
    return row?.links?.find(([id]) => same(id, recipient))?.[1] ?? 0;
  }
  function relationship(pool, a, b) {
    const snapshot = data(pool);
    const fixtures = isClub(pool) ? snapshot.squads[pool].matches : snapshot.matches;
    const matches = [];
    let forward = 0, reverse = 0;
    for (const fixture of fixtures) {
      const from = a.matches.find(row => same(row.id, fixture.id));
      const to = b.matches.find(row => same(row.id, fixture.id));
      if (!appeared(from) || !appeared(to)) continue;
      const sent = pool === 'fifa' ? passCount(from, b.id) : 0;
      const received = pool === 'fifa' ? passCount(to, a.id) : 0;
      forward += sent; reverse += received;
      const url = pool === 'fifa' ? fixture.url + '#page=' + fixture.pages.network
        : fixture.url || snapshot.source.url;
      const opponent = typeof fixture.opponent === 'string'
        ? {es:fixture.opponent, en:fixture.opponent} : fixture.opponent;
      matches.push({id:fixture.id, date:fixture.date, opponent, forward:sent, reverse:received, url});
    }
    const citation = pool === 'fifa' ? matches.find(m => m.forward + m.reverse > 0) || matches[0] : matches[0];
    return {
      kind:pool === 'fifa' ? 'passes' : 'appearances', forward, reverse, shared:matches.length,
      matches, sourceUrl:citation?.url || (isClub(pool) ? snapshot.squads[pool].sourceUrl : snapshot.source.url),
    };
  }
  // Relationship lookup is separate from substitution eligibility: keepers also pass to outfield players.
  const relationCache = new WeakMap();
  function observed(pool, from, to) {
    const players = roster(pool);
    const a = players.find(p => same(p.id, from?.id ?? from));
    const b = players.find(p => same(p.id, to?.id ?? to));
    if (!a || !b || a === b) return null;
    const snapshot = data(pool), key = JSON.stringify([a.id, b.id]);
    let byPool = relationCache.get(snapshot);
    if (!byPool) relationCache.set(snapshot, byPool = new Map());
    let cache = byPool.get(pool);
    if (!cache) byPool.set(pool, cache = new Map());
    if (!cache.has(key)) {
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      const relation = relationship(pool, a, b);
      const matches = relation.matches.map(m => Object.freeze({...m, opponent:Object.freeze({...m.opponent})}));
      cache.set(key, Object.freeze({...relation, matches:Object.freeze(matches)}));
    }
    return cache.get(key);
  }
  function observedEdges(relation, a, b) {
    if (relation.kind === 'appearances') {
      return relation.shared ? [{from:a.id, to:b.id, directed:false, kind:relation.kind, value:relation.shared, matches:relation.matches}] : [];
    }
    const edges = [];
    if (relation.forward) edges.push({
      from:a.id, to:b.id, directed:true, kind:relation.kind, value:relation.forward,
      matches:relation.matches.filter(m => m.forward).map(m => ({...m, value:m.forward})),
    });
    if (relation.reverse) edges.push({
      from:b.id, to:a.id, directed:true, kind:relation.kind, value:relation.reverse,
      matches:relation.matches.filter(m => m.reverse).map(m => ({...m, forward:m.reverse, reverse:m.forward, value:m.reverse})),
    });
    return edges;
  }
  const projectionCache = new WeakMap();
  function project(pool, a, b, minute, metric, seed, draws) {
    const snapshot = data(pool);
    let cache = projectionCache.get(snapshot);
    if (!cache) projectionCache.set(snapshot, cache = new Map());
    const key = JSON.stringify([pool, a.id, b.id, minute, metric, seed, draws]);
    if (!cache.has(key)) {
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      cache.set(key, window.FMFTwinModel.simulate({dataset:dataset(pool), a:a.id, b:b.id, minute, metric, seed, draws}));
    }
    return cache.get(key);
  }
  function compare({pool, anchor, candidates:ids = [], minute = 60, metric, seed = 42, draws = 4000} = {}) {
    const players = roster(pool);
    const first = players.find(p => same(p.id, anchor));
    if (!first) return {ok:false, reason:'anchor'};
    if (!Array.isArray(ids)) return {ok:false, reason:'candidate'};
    if (new Set([first.id, ...ids].map(String)).size !== ids.length + 1) return {ok:false, reason:'duplicate'};
    const eligible = candidates(pool, anchor);
    const selected = ids.map(id => eligible.find(p => same(p.id, id)));
    if (selected.some(p => !p)) return {ok:false, reason:'candidate'};
    metric ??= metrics(pool, first.id)[0]?.id;
    const options = [], edges = [];
    for (const player of selected) {
      const projection = project(pool, first, player, minute, metric, seed, draws);
      if (!projection.ok) return projection;
      const relation = observed(pool, first, player);
      options.push({player, projection, relation});
      edges.push(...observedEdges(relation, first, player));
    }
    // Also connect alternates to one another when the records identify their relationship.
    for (let i = 0; i < selected.length; i++) {
      for (const next of selected.slice(i + 1)) {
        edges.push(...observedEdges(observed(pool, selected[i], next), selected[i], next));
      }
    }
    const reference = options[0]?.projection || project(pool, first, first, minute, metric, seed, draws);
    if (!reference.ok) return reference;
    return {ok:true, pool, anchor:first, metric, minute, draws, seed, baseline:reference.baseline, options, edges};
  }
  function rotation({pool, anchor, stages, metric, seed = 42, draws = 4000} = {}) {
    const players = roster(pool);
    const first = players.find(p => same(p.id, anchor));
    if (!first) return {ok:false, reason:'anchor'};
    if (!Array.isArray(stages) || stages.some(s => !s || !players.some(p => same(p.id, s.player)))) return {ok:false, reason:'candidate'};
    metric ??= metrics(pool, first.id)[0]?.id;
    return window.FMFTwinModel.simulateRotation({dataset:dataset(pool), a:first.id, stages, metric, seed, draws});
  }
  window.FMFTwinGraphModel = {roster, metrics, candidates, suggest, observed, compare, rotation};
})();
