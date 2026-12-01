/* Sequential Poisson score model. Every fixture on a date is priced before any
   score on that date updates the team or league parameters. No external runtime. */
(function () {
  "use strict";
  const DAY = 86400000;
  const RATE = 0.035;
  const HALF_LIFE = 180;
  const TEST_START = "2021-01-01";
  const SEED = { home: 1.35, away: 1.10, games: 30 };
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  function poisson(rate) {
    const masses = [Math.exp(-rate)];
    for (let k = 1; k < 40; k++) {
      masses.push(masses[k - 1] * rate / k);
      if (k > rate && masses[k] < 1e-12) break;
    }
    return masses;
  }
  function outcomes(homeRate, awayRate) {
    const home = poisson(homeRate), away = poisson(awayRate);
    let win = 0, draw = 0, lose = 0;
    for (let h = 0; h < home.length; h++) {
      for (let a = 0; a < away.length; a++) {
        const p = home[h] * away[a];
        if (h > a) win += p;
        else if (h === a) draw += p;
        else lose += p;
      }
    }
    const total = win + draw + lose;
    return [win / total, draw / total, lose / total];
  }
  function rates(home, away, homeMean, awayMean) {
    return [
      clamp(homeMean * Math.exp(home.a + away.d), 0.25, 5.0),
      clamp(awayMean * Math.exp(away.a + home.d), 0.25, 5.0)
    ];
  }
  function brier(probs, result) {
    return probs.reduce((sum, p, i) => sum + (p - Number(i === result)) ** 2, 0);
  }
  function fit(dataset) {
    const ratings = new Map(), predictions = new Map(), teamGames = new Map();
    const games = dataset.matches.filter(g => g.stage === "regular" && !g.awarded && Number.isInteger(g.gh) && Number.isInteger(g.ga) && g.date)
      .slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
    const test = { start: TEST_START, n: 0, model: 0, baseline: 0, end: null };
    let totalHome = SEED.home * SEED.games, totalAway = SEED.away * SEED.games, weight = SEED.games, lastDay = null;
    function team(id, day) {
      const r = ratings.get(id) || { a: 0, d: 0, last: day };
      const factor = 0.5 ** ((day - r.last) / HALF_LIFE);
      return { a: r.a * factor, d: r.d * factor, last: day };
    }
    for (let i = 0; i < games.length;) {
      const date = games[i].date, day = Date.parse(date) / DAY;
      let j = i;
      while (j < games.length && games[j].date === date) j++;
      if (lastDay !== null) {
        const decay = 0.5 ** ((day - lastDay) / 365);
        totalHome *= decay; totalAway *= decay; weight *= decay;
      }
      const homeMean = totalHome / weight, awayMean = totalAway / weight;
      const base = outcomes(homeMean, awayMean);
      const increments = new Map();
      function update(id, attack, defense) {
        const d = increments.get(id) || { a: 0, d: 0 };
        d.a += RATE * attack; d.d += RATE * defense; increments.set(id, d);
      }
      for (let k = i; k < j; k++) {
        const match = games[k];
        const home = team(match.home, day), away = team(match.away, day);
        const [h,a] = rates(home, away, homeMean, awayMean);
        const probs = outcomes(h, a);
        const outcome = match.gh > match.ga ? 0 : match.gh < match.ga ? 2 : 1;
        const pred = { h, a, probs, base, outcome };
        predictions.set(match.id, pred);
        for (const isHome of [true, false]) {
          const id = isHome ? match.home : match.away, key = match.tournament + "|" + id;
          if (!teamGames.has(key)) teamGames.set(key, []);
          const win = probs[isHome ? 0 : 2], draw = probs[1], loss = probs[isHome ? 2 : 0];
          teamGames.get(key).push({
            match, id, opp: isHome ? match.away : match.home, venue: isHome ? "Local" : "Visita",
            goalsFor: isHome ? match.gh : match.ga, goalsAgainst: isHome ? match.ga : match.gh,
            lambdaFor: isHome ? h : a, lambdaAgainst: isHome ? a : h,
            win, draw, loss, expected: 3 * win + draw,
            points: outcome === 1 ? 1 : outcome === (isHome ? 0 : 2) ? 3 : 0
          });
        }
        if (date >= TEST_START) {
          test.n++; test.model += brier(probs, outcome); test.baseline += brier(base, outcome); test.end = date;
        }
        update(match.home, match.gh - h, match.ga - a);
        update(match.away, match.ga - a, match.gh - h);
        totalHome += match.gh; totalAway += match.ga; weight++;
      }
      for (const [id, inc] of increments) {
        const rating = team(id, day);
        rating.a = clamp(rating.a + inc.a, -1, 1);
        rating.d = clamp(rating.d + inc.d, -1, 1);
        ratings.set(id, rating);
      }
      lastDay = day; i = j;
    }
    if (test.n) { test.model /= test.n; test.baseline /= test.n; }
    // Hold the club effects and venue means at the last training day. Later CSV
    // outcomes are never passed to this estimator. A forecast has no side effects.
    const homeMean = totalHome / weight, awayMean = totalAway / weight;
    const frozen = {
      cutoff: games.at(-1).date,
      baseline: outcomes(homeMean, awayMean),
      predict(homeID, awayID) {
        const [h,a] = rates(team(homeID,lastDay), team(awayID,lastDay), homeMean, awayMean);
        return outcomes(h,a);
      }
    };
    return { predictions, teamGames, test, n: games.length, frozen };
  }
  function quantile(mass, q) {
    let cdf = 0;
    for (let i = 0; i < mass.length; i++) { cdf += mass[i]; if (cdf + 1e-12 >= q) return i; }
    return mass.length - 1;
  }
  function journey(matches) {
    let mass = [1], observed = 0, expected = 0;
    return matches.map(g => {
      const next = new Array(mass.length + 3).fill(0);
      mass.forEach((p, k) => { next[k] += p * g.loss; next[k + 1] += p * g.draw; next[k + 3] += p * g.win; });
      mass = next; observed += g.points; expected += g.expected;
      return { g, observed, expected, lo: quantile(mass, 0.1), hi: quantile(mass, 0.9) };
    });
  }
  let cached = null, input = null;
  window.LigaPerformanceModel = {
    get(data) {
      if (input !== data) { cached = fit(data); input = data; }
      return cached;
    },
    journey, RATE, HALF_LIFE, TEST_START
  };
})();
