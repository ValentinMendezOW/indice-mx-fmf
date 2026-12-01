window.LigaModules ||= {};
window.LigaModules.race = window.IndiceDemoRenderer(function (tr) {
  "use strict";

  const reclasificacion = {
    direct: 4,
    last: 12,
    middle: tr("Reclasificación", "Qualifying playoff"),
    url: "https://fmf.mx/docs/reglamentos/75.pdf#page=11",
  };
  const playIn23 = {
    direct: 6,
    last: 10,
    middle: "Play-in",
    url: "https://fmf.mx/docs/reglamentos/100.pdf#page=11",
  };
  const playIn24 = {
    direct: 6,
    last: 10,
    middle: "Play-in",
    url: "https://fmf.mx/docs/reglamentos/435.pdf#page=11",
  };
  const seasonRules = {
    A2022: reclasificacion,
    C2023: reclasificacion,
    A2023: playIn23,
    C2024: playIn23,
    A2024: playIn24,
    C2025: playIn24,
    A2025: {
      ...playIn24,
      url: "https://fmf.mx/docs/reglamentos/483.pdf#page=10",
    },
    C2026: {
      direct: 8,
      last: 8,
      middle: null,
      url: "https://fmf.mx/docs/reglamentos/483.pdf#page=10",
    },
    A2026: {
      direct: 8,
      last: 8,
      middle: null,
      equalAway: true,
      url: "https://fmf.mx/docs/reglamentos/507.pdf#page=15",
    },
  };
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const sign = (n) => (n > 0 ? "+" + n : String(n));
  const date = (d) =>
    new Date(d.slice(0, 10) + "T12:00:00Z")
      .toLocaleDateString(tr("es-MX", "en-US"), {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      })
      .replace(".", "");
  const status = (rank, rules) =>
    rules
      ? rank <= rules.direct
        ? tr("Directo", "Direct qualification")
        : rank <= rules.last
          ? rules.middle
          : tr("Fuera", "Out")
      : tr("Puesto ", "Rank ") + rank;

  function rankTable(stats, awayRounds) {
    const rows = [...stats.values()].map((row) => ({
      ...row,
      awayRankGF: row.awayGF,
    }));
    if (awayRounds) {
      const groups = new Map();
      for (const row of rows) {
        const key = [row.pts, row.gd, row.gf].join("/");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(row);
      }
      for (const group of groups.values()) {
        if (
          group.length < 2 ||
          group.every((r) => r.awayPlayed === group[0].awayPlayed)
        )
          continue;
        const reference = awayRounds.get(group[0].id);
        const round = reference.findLastIndex(([count], j) =>
          group.every((r) => awayRounds.get(r.id)[j][0] === count),
        );
        for (const row of group)
          row.awayRankGF = awayRounds.get(row.id)[round][1];
      }
    }
    rows.sort(
      (a, b) =>
        b.pts - a.pts ||
        b.gd - a.gd ||
        b.gf - a.gf ||
        b.awayRankGF - a.awayRankGF ||
        a.id.localeCompare(b.id),
    );
    rows.forEach((row, i) => {
      row.rank = i + 1;
      row.tied = [rows[i - 1], rows[i + 1]].some(
        (other) =>
          other &&
          other.pts === row.pts &&
          other.gd === row.gd &&
          other.gf === row.gf &&
          other.awayRankGF === row.awayRankGF,
      );
    });
    return { rows, by: new Map(rows.map((row) => [row.id, row])) };
  }

  function timeline(teams, gamesByRound, rules, altered) {
    const awayRounds = rules?.equalAway
      ? new Map(teams.map((id) => [id, [[0, 0]]]))
      : null;
    const stats = new Map(
      teams.map((id) => [
        id,
        {
          id,
          pts: 0,
          gf: 0,
          ga: 0,
          gd: 0,
          awayGF: 0,
          awayPlayed: 0,
          played: 0,
          wins: 0,
          draws: 0,
          losses: 0,
        },
      ]),
    );
    const tables = [rankTable(stats, awayRounds)];
    for (const games of gamesByRound.slice(1)) {
      for (const match of games) {
        const [gh, ga] =
          altered && match.id === altered.matchId
            ? altered.score
            : [match.gh, match.ga];
        for (const [id, gf, against, away] of [
          [match.home, gh, ga, false],
          [match.away, ga, gh, true],
        ]) {
          const team = stats.get(id);
          team.played++;
          team.gf += gf;
          team.ga += against;
          team.gd += gf - against;
          team.awayGF += away ? gf : 0;
          team.awayPlayed += away ? 1 : 0;
          if (gf > against) {
            team.pts += 3;
            team.wins++;
          } else if (gf === against) {
            team.pts++;
            team.draws++;
          } else team.losses++;
        }
      }
      if (awayRounds)
        for (const team of stats.values())
          awayRounds.get(team.id).push([team.awayPlayed, team.awayGF]);
      tables.push(rankTable(stats, awayRounds));
    }
    return tables;
  }

  function moves(base, alternate, rules) {
    return alternate.rows
      .map((row) => {
        const original = base.by.get(row.id);
        return {
          id: row.id,
          from: original.rank,
          to: row.rank,
          oldPts: original.pts,
          pts: row.pts,
          category:
            rules && status(original.rank, rules) !== status(row.rank, rules),
        };
      })
      .filter((row) => row.to !== row.from);
  }

  function normalizedRound(match) {
    return Number(match.round);
  }
  function season(data, id) {
    const games = data.matches.filter(
      (m) =>
        m.tournament === id &&
        m.stage === "regular" &&
        Number.isInteger(m.gh) &&
        Number.isInteger(m.ga) &&
        normalizedRound(m) > 0,
    );
    const rounds = Math.max(...games.map(normalizedRound));
    const teams = [...new Set(games.flatMap((m) => [m.home, m.away]))];
    const byRound = Array.from({ length: rounds + 1 }, () => []);
    for (const game of games) byRound[normalizedRound(game)].push(game);
    byRound.forEach((arr) =>
      arr.sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          String(a.id).localeCompare(String(b.id)),
      ),
    );
    return {
      id,
      teams,
      byRound,
      rounds,
      games,
      base: timeline(teams, byRound, seasonRules[id]),
      rules: seasonRules[id] || null,
    };
  }

  function sensitivity(comp, round) {
    const tests = [];
    for (const game of comp.byRound[round]) {
      for (const side of [0, 1]) {
        const score = [game.gh, game.ga];
        score[side]++;
        const tables = timeline(comp.teams, comp.byRound, comp.rules, {
          matchId: game.id,
          score,
        });
        const shifts = moves(comp.base[round], tables[round], comp.rules);
        const boundary = shifts.filter((s) => s.category);
        tests.push({
          game,
          score,
          side,
          shifts: boundary,
          changes: shifts,
          importance:
            boundary.reduce(
              (n, s) =>
                n +
                (s.from <= comp.rules.direct || s.to <= comp.rules.direct
                  ? 6
                  : 4),
              0,
            ) *
              100 +
            shifts.length * 2,
        });
      }
    }
    return tests.sort((a, b) => b.importance - a.importance);
  }

  function path(points) {
    if (!points.length) return "";
    let d = "M" + points[0][0].toFixed(1) + " " + points[0][1].toFixed(1);
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x, y] = points[i],
        mid = (x0 + x) / 2;
      d +=
        "C" +
        mid.toFixed(1) +
        " " +
        y0.toFixed(1) +
        " " +
        mid.toFixed(1) +
        " " +
        y.toFixed(1) +
        " " +
        x.toFixed(1) +
        " " +
        y.toFixed(1);
    }
    return d;
  }

  function mount(root, _arg, previous) {
    const data = window.LIGA_EXPLORER || window.LIGA_DATA;
    const tournamentSource = () =>
      data.sourceByTournament?.[comp.id] || data.source;
    const defaultPlot = { w: 850, h: 398, l: 39, r: 715, t: 21, b: 365 };
    const compactPlot = { w: 448, h: 393, l: 26, r: 371, t: 22, b: 360 };
    let plot = root.clientWidth < 680 ? compactPlot : defaultPlot;
    const py = (rank, n) => plot.t + ((rank - 1) / (n - 1)) * (plot.b - plot.t);
    const px = (round, last) =>
      plot.l + ((round - 1) / (last - 1)) * (plot.r - plot.l);
    if (!data?.matches?.length) {
      root.innerHTML = `<p>${tr("No se cargó el archivo de partidos.", "Match archive unavailable.")}</p>`;
      return () => {};
    }
    const listed = data.tournaments
      .filter(
        (t) =>
          t.complete &&
          data.matches.some(
            (m) =>
              m.tournament === t.id &&
              m.stage === "regular" &&
              normalizedRound(m) > 0,
          ),
      )
      .sort(
        (a, b) =>
          b.year - a.year ||
          Number(b.id.startsWith("A")) - Number(a.id.startsWith("A")),
      );
    const clubName = (id) => data.clubs[id]?.name || id;
    const clubShort = (id) => data.clubs[id]?.short || clubName(id);
    const displayName = (id) =>
      ({
        asl: "Atl. San Luis",
        pum: "Pumas",
        tig: "Tigres",
        jag: "Jaguares",
        udg: "Leones Negros",
        tec: "Tecos",
      })[id] || clubName(id);
    const clubColor = (id) => {
      const hex = data.clubs[id]?.color || "#007c74";
      if (!/^#[\da-f]{6}$/i.test(hex)) return "#166e70";
      let color = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      if (
        color.reduce((total, n, i) => total + n * [0.23, 0.62, 0.15][i], 0) >
        161
      )
        color = color.map((n) => Math.round(n * 0.65));
      return "#" + color.map((n) => n.toString(16).padStart(2, "0")).join("");
    };
    let comp,
      round,
      focus,
      comparison,
      chosen,
      score,
      cases,
      alternate,
      playTimer = null,
      hover = null;
    const cache = new Map();
    const key = (c, j) => c.id + "/" + j;
    function scan() {
      const id = key(comp, round);
      if (!cache.has(id)) cache.set(id, sensitivity(comp, round));
      cases = cache.get(id);
    }
    function historical() {
      return !alternate;
    }
    function table() {
      return (alternate || comp.base)[round];
    }
    function streakClub(test) {
      if (!test) return comp.base[round].rows[0].id;
      const scoring = test.side === 0 ? test.game.home : test.game.away;
      return (
        test.shifts.find((s) => s.id === scoring)?.id ||
        test.shifts.find((s) => s.to < s.from)?.id ||
        scoring
      );
    }
    function pickTourney(id) {
      comp = season(data, id);
      round = comp.rounds;
      comparison = null;
      scan();
      const test = cases[0];
      chosen = test?.game || comp.games.at(-1);
      focus = streakClub(test);
      score = [chosen.gh, chosen.ga];
      alternate = null;
      hover = null;
    }
    function setRound(j) {
      round = clamp(Number(j), 1, comp.rounds);
      if (!alternate) {
        scan();
        chosen =
          comp.byRound[round].find(
            (m) => m.home === focus || m.away === focus,
          ) ||
          cases[0]?.game ||
          comp.games[0];
        score = [chosen.gh, chosen.ga];
      } else scan();
      hover = null;
      render();
    }
    function selectFocus(id) {
      focus = id;
      if (comparison === id) comparison = null;
      if (!alternate) {
        const game = comp.byRound[round].find(
          (g) => g.home === id || g.away === id,
        );
        if (game) {
          chosen = game;
          score = [game.gh, game.ga];
        }
      }
      hover = null;
      render();
    }
    function changeGame(match) {
      chosen = match;
      score = [match.gh, match.ga];
      alternate = null;
      hover = null;
      if (round < normalizedRound(match)) round = normalizedRound(match);
      scan();
      render();
    }
    function switchScore(gh, ga) {
      score = [clamp(gh, 0, 20), clamp(ga, 0, 20)];
      alternate =
        score[0] === chosen.gh && score[1] === chosen.ga
          ? null
          : timeline(comp.teams, comp.byRound, comp.rules, {
              matchId: chosen.id,
              score,
            });
      if (round < normalizedRound(chosen)) {
        round = normalizedRound(chosen);
        scan();
      }
      hover = null;
      render();
    }
    function caseMarkup(c, index) {
      const important =
        c.shifts.find((s) => s.to < s.from) ||
        c.changes.find((s) => s.to < s.from);
      return (
        '<button type="button" class="lr-case" data-case="' +
        index +
        '"><span><b>' +
        escape(displayName(c.game.home)) +
        " " +
        c.game.gh +
        "–" +
        c.game.ga +
        " " +
        escape(displayName(c.game.away)) +
        "</b><small>" +
        escape(
          important
            ? clubName(important.id) +
                " · " +
                important.from +
                tr(".º → ", " → ") +
                important.to +
                tr(".º", "")
            : tr("Sin cambio de puesto", "Rank unchanged"),
        ) +
        "</small></span><em>" +
        c.score.join("–") +
        ' <span aria-hidden="true">↗</span></em></button>'
      );
    }
    function compareClubs() {
      if (comparison && comparison !== focus) return [focus, comparison];
      const shifts =
        cases?.find((c) => c.shifts.some((s) => s.id === focus))?.shifts || [];
      const neighbor =
        comp.base[round].rows[
          Math.min(
            comp.teams.length - 1,
            Math.max(
              0,
              comp.base[round].by.get(focus).rank -
                (comp.base[round].by.get(focus).rank === 1 ? 0 : 2),
            ),
          )
        ];
      return [
        ...new Set([focus, ...shifts.map((s) => s.id), neighbor.id]),
      ].slice(0, 2);
    }
    function chart() {
      const teams = comp.teams,
        totals = table(),
        n = teams.length,
        curX = px(round, comp.rounds);
      const touched = alternate
        ? moves(comp.base[round], alternate[round], comp.rules)
            .filter((m) => m.category)
            .map((m) => m.id)
        : [];
      const emphasized = new Set([...compareClubs(), ...touched.slice(0, 4)]);
      function curve(id, tables, to) {
        return path(
          Array.from({ length: to }, (_, i) => [
            px(i + 1, comp.rounds),
            py(tables[i + 1].by.get(id).rank, n),
          ]),
        );
      }
      const boundaries = comp.rules
        ? [
            { end: comp.rules.direct, fill: "#e1eeea", stroke: "#6d9e90" },
            ...(comp.rules.middle
              ? [{ end: comp.rules.last, fill: "#f7edd5", stroke: "#bca36d" }]
              : []),
          ]
        : [];
      const bg = boundaries
        .map((band, i) => {
          const y = i ? py(boundaries[i - 1].end + 0.5, n) : 8;
          return (
            '<rect x="' +
            plot.l +
            '" y="' +
            y +
            '" width="' +
            (plot.r - plot.l) +
            '" height="' +
            (py(band.end + 0.5, n) - y) +
            '" fill="' +
            band.fill +
            '"/>'
          );
        })
        .join("");
      const labelX = plot.r + 8;
      const endX = plot.w - 8;
      let svg = bg + '<g class="lr-grid">';
      for (let j = 1; j <= comp.rounds; j++)
        svg +=
          '<path d="M' +
          px(j, comp.rounds) +
          " 12V" +
          (plot.b + 7) +
          '" /><text x="' +
          px(j, comp.rounds) +
          '" y="388" text-anchor="middle">' +
          j +
          "</text>";
      for (let i = 1; i <= n; i++)
        svg +=
          '<text x="' +
          (plot.l - 11) +
          '" y="' +
          (py(i, n) + 3.6) +
          '" text-anchor="end">' +
          i +
          "</text>";
      svg += "</g>";
      svg += boundaries
        .map(
          (band) =>
            '<path d="M' +
            plot.l +
            " " +
            py(band.end + 0.5, n) +
            "H" +
            plot.r +
            '" stroke="' +
            band.stroke +
            '" stroke-width="1" stroke-dasharray="3 5"/>',
        )
        .join("");
      for (const id of teams) {
        const visible = emphasized.has(id);
        svg +=
          '<path data-track="' +
          escape(id) +
          '" d="' +
          curve(id, comp.base, comp.rounds) +
          '" fill="none" stroke="' +
          clubColor(id) +
          '" stroke-width="' +
          (visible ? "2.3" : "1.2") +
          '" opacity="' +
          (visible ? ".36" : ".29") +
          '" />';
      }
      if (alternate) {
        const start = Math.max(1, normalizedRound(chosen) - 1);
        for (const id of teams) {
          if (emphasized.has(id) || round < start) continue;
          const points = Array.from({ length: round - start + 1 }, (_, i) => {
            const j = start + i;
            return [px(j, comp.rounds), py(alternate[j].by.get(id).rank, n)];
          });
          if (
            points.some(
              (p, i) => p[1] !== py(comp.base[start + i].by.get(id).rank, n),
            )
          )
            svg +=
              '<path d="' +
              path(points) +
              '" stroke="#903f40" stroke-width="1.1" opacity=".45" stroke-dasharray="3 4" fill="none"/>';
        }
      }
      for (const id of emphasized) {
        svg +=
          '<path d="' +
          curve(id, comp.base, round) +
          '" fill="none" stroke="' +
          clubColor(id) +
          '" stroke-width="' +
          (id === focus ? 3.6 : 2.3) +
          '" stroke-linecap="round" />';
        if (alternate) {
          const change = normalizedRound(chosen);
          const points = Array.from(
            { length: round - Math.max(1, change - 1) + 1 },
            (_, i) => {
              const j = i + Math.max(1, change - 1);
              return [px(j, comp.rounds), py(alternate[j].by.get(id).rank, n)];
            },
          );
          if (points.length)
            svg +=
              '<path d="' +
              path(points) +
              '" stroke="#903f40" stroke-width="3" stroke-dasharray="4 4" fill="none" stroke-linecap="round"/>';
        }
      }
      svg +=
        '<path d="M' +
        curX +
        " 6V" +
        (plot.b + 8) +
        '" stroke="#2d5555" opacity=".45" stroke-width="1"/>';
      for (const row of totals.rows) {
        const y = py(row.rank, n),
          hot = emphasized.has(row.id),
          col = hot ? clubColor(row.id) : "#637975";
        svg +=
          '<circle data-node="' +
          escape(row.id) +
          '" cx="' +
          curX +
          '" cy="' +
          y +
          '" r="' +
          (row.id === focus ? 5 : hot ? 3.7 : 2.2) +
          '" fill="' +
          col +
          '" ' +
          (hot ? 'stroke="#fff" stroke-width="1.5"' : "") +
          "/>";
        svg +=
          '<g data-label="' +
          escape(row.id) +
          '" class="lr-label ' +
          (row.id === focus ? "lr-label-selected" : "") +
          '" tabindex="0" role="button" aria-label="Seguir a ' +
          escape(clubName(row.id)) +
          '"><title>' +
          escape(clubName(row.id)) +
          ", " +
          row.rank +
          tr(".º, ", ", ") +
          row.pts +
          ` ${tr("puntos", "points")}</title><rect x="` +
          (labelX - 2) +
          '" y="' +
          (y - 8) +
          '" width="' +
          (plot.w - labelX) +
          '" height="17" rx="2" fill="' +
          (row.id === focus ? "#d6e9e1" : "transparent") +
          '"/><path d="M' +
          (labelX + 3) +
          " " +
          (y - 4) +
          'v8" stroke="' +
          clubColor(row.id) +
          '" stroke-width="3"/><text x="' +
          (labelX + 10) +
          '" y="' +
          (y + 3.9) +
          '" fill="' +
          (hot ? "#162e30" : "#425854") +
          '">' +
          escape(
            plot === compactPlot ? clubShort(row.id) : displayName(row.id),
          ) +
          '</text><text x="' +
          endX +
          '" y="' +
          (y + 3.9) +
          '" text-anchor="end" fill="' +
          (hot ? "#162e30" : "#70817b") +
          '">' +
          row.pts +
          "</text></g>";
      }
      return (
        svg +
        '<g class="lr-hovermark" style="pointer-events:none;display:none"><path class="lr-hoverpath" fill="none" stroke-width="2.4"/><line class="lr-hoververt" y1="8" y2="' +
        (plot.b + 5) +
        '" stroke="#345950" stroke-dasharray="2 3"/><circle r="5" stroke="#fff" stroke-width="1.6"/></g>'
      );
    }
    function render() {
      const t = table(),
        row = t.by.get(focus) || t.rows[0],
        baseRow = comp.base[round].by.get(focus),
        d = alternate ? moves(comp.base[round], t, comp.rules) : [];
      const cuts = d.filter((s) => s.category),
        shift = baseRow.rank - row.rank;
      const near = cases.filter((c) => c.shifts.length),
        selectedCases = (
          near.length ? near : cases.filter((c) => c.changes.length)
        ).slice(0, 3);
      const optionList = (arr) =>
        arr
          .map(
            (m) =>
              '<option value="' +
              escape(m.id) +
              '" ' +
              (m.id === chosen.id ? "selected" : "") +
              ">" +
              escape(clubShort(m.home)) +
              " " +
              m.gh +
              "–" +
              m.ga +
              " " +
              escape(clubShort(m.away)) +
              "</option>",
          )
          .join("");
      const available = comp.byRound
        .map((arr, j) =>
          arr.length
            ? '<optgroup label="Jornada ' +
              j +
              '">' +
              optionList(arr) +
              "</optgroup>"
            : "",
        )
        .join("");
      const tags = comp.rules
        ? '<span class="lr-zone"><i></i>1–' +
          comp.rules.direct +
          ` ${tr("directo", "direct")}</span>` +
          (comp.rules.middle
            ? '<span class="lr-zone lr-zone-play"><i></i>' +
              (comp.rules.direct + 1) +
              "–" +
              comp.rules.last +
              " " +
              comp.rules.middle.toLowerCase() +
              "</span>"
            : "")
        : `<span>${tr("Posición por resultados", "Standings by result")}</span>`;
      const clubTags = compareClubs()
        .map(
          (id) =>
            '<span class="lr-linekey" style="--club:' +
            clubColor(id) +
            '"><i></i>' +
            escape(displayName(id)) +
            "</span>",
        )
        .join("");
      const compare = compareClubs()
        .map((id) => t.by.get(id))
        .sort((a, b) => a.rank - b.rank);
      const [front, back] = compare;
      let explanation = "";
      if (front && back && front.pts === back.pts) {
        const criterion =
          front.gd !== back.gd
            ? tr("diferencia de goles", "goal difference")
            : front.gf !== back.gf
              ? tr("goles a favor", "goals scored")
              : front.awayRankGF !== back.awayRankGF
                ? tr("goles de visita", "away goals")
                : null;
        explanation = criterion
          ? "<p>" +
            escape(displayName(front.id)) +
            tr(" queda arriba por ", " ranks higher on ") +
            criterion +
            ".</p>"
          : `<p>${tr("Igualdad en los cuatro criterios del modelo.", "Tied on all four model criteria.")}</p>`;
      }
      const duel =
        '<div class="lr-duel"><h4>' +
        (explanation ? tr("El desempate", "Tiebreaker") : tr("Comparación", "Comparison")) +
        ` <small>${tr("J", "MD")}` +
        round +
        `</small></h4><table><thead><tr><th>Club</th><th>Pts</th><th>${tr("Dif.", "GD")}</th><th>GF</th></tr></thead><tbody>` +
        compare
          .map(
            (r) =>
              "<tr><td>" +
              escape(displayName(r.id)) +
              "</td><td>" +
              r.pts +
              "</td><td>" +
              sign(r.gd) +
              "</td><td>" +
              r.gf +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table>" +
        explanation +
        "</div>";
      const nextCase =
          selectedCases.find((c) => c.game.id === chosen.id) ||
          selectedCases[0],
        testRise = nextCase?.shifts.find((s) => s.to < s.from),
        testFall = nextCase?.shifts.find((s) => s.to > s.from);
      const impactExample =
        nextCase && testRise && testFall
          ? `<div class="lr-whatif"><p>${tr("Con el", "With a")} <b>` +
            nextCase.score.join("–") +
            `</b> ${tr("en", "in")} ` +
            escape(displayName(nextCase.game.home)) +
            "–" +
            escape(displayName(nextCase.game.away)) +
            ", " +
            escape(displayName(testRise.id)) +
            ` ${tr("pasa a", "moves to")} <b>` +
            status(testRise.to, comp.rules).toLowerCase() +
            `</b> ${tr("y", "and")} ` +
            escape(displayName(testFall.id)) +
            tr(" queda ", " finishes ") +
            (status(testFall.to, comp.rules) === tr("Fuera", "Out")
              ? tr("fuera.", "outside.")
              : tr("en ", "in ") + status(testFall.to, comp.rules).toLowerCase() + ".") +
            '</p><button type="button" data-case="' +
            cases.indexOf(nextCase) +
            `">${tr("Probar el", "Try the")} ` +
            nextCase.score.join("–") +
            ' <span aria-hidden="true">→</span></button></div>'
          : "";
      const markup =
        '<section class="lr-module">' +
        `<div class="lr-filters"><label>${tr("Torneo", "Tournament")} <select data-select="tourney">` +
        listed
          .map(
            (s) =>
              '<option value="' +
              escape(s.id) +
              '" ' +
              (s.id === comp.id ? "selected" : "") +
              ">" +
              escape(s.label) +
              "</option>",
          )
          .join("") +
        `</select></label><label>${tr("Seguir club", "Track a club")} <select data-select="focus">` +
        comp.teams
          .slice()
          .sort((a, b) => clubName(a).localeCompare(clubName(b), tr("es", "en")))
          .map(
            (id) =>
              '<option value="' +
              escape(id) +
              '" ' +
              (id === focus ? "selected" : "") +
              ">" +
              escape(clubName(id)) +
              "</option>",
          )
          .join("") +
        `</select></label><label>${tr("Comparar con", "Compare with")} <select data-select="compare"><option value="" ` +
        (!comparison ? "selected" : "") +
        `>${tr("Automático", "Automatic")}</option>` +
        comp.teams
          .filter((id) => id !== focus)
          .sort((a, b) => clubName(a).localeCompare(clubName(b), tr("es", "en")))
          .map(
            (id) =>
              '<option value="' +
              escape(id) +
              '" ' +
              (id === comparison ? "selected" : "") +
              ">" +
              escape(clubName(id)) +
              "</option>",
          )
          .join("") +
        '</select></label><span class="lr-metadata">' +
        comp.games.length +
        ` ${tr("partidos de fase regular", "regular-season matches")}</span></div>` +
        `<div class="lr-main"><div class="lr-figure"><div class="lr-fig-head"><div><h2>${tr("Posición por jornada", "Rank by matchday")}</h2><div class="lr-key">` +
        tags +
        (alternate
          ? `<span class="lr-zone lr-zone-sim"><i></i>${tr("Escenario", "Scenario")}</span>`
          : "") +
        '</div></div><div class="lr-spot"><span style="--club:' +
        clubColor(focus) +
        '">' +
        escape(clubShort(focus)) +
        "</span><b>" +
        row.rank +
        tr(".º</b><small>", "</b><small>") +
        row.pts +
        " pts" +
        (shift
          ? ", " +
            sign(shift) +
            " " +
            (Math.abs(shift) === 1 ? tr("puesto", "place") : tr("puestos", "places"))
          : "") +
        "</small></div></div>" +
        '<div class="lr-chart-legend">' +
        clubTags +
        '<small>Pts.</small></div><div class="lr-svgbox"><svg data-chart viewBox="0 0 ' +
        plot.w +
        " " +
        plot.h +
        `" aria-label="${tr("Posición de los clubes por jornada, de primero a último", "Club positions by matchday, from first to last")}" role="group">` +
        chart() +
        '</svg><div class="lr-tooltip" hidden></div></div>' +
        '<div class="lr-transport"><button type="button" data-play aria-label="' +
        (playTimer ? tr("Pausar recorrido", "Pause playback") : tr("Reproducir jornadas", "Play matchdays")) +
        '">' +
        (playTimer ? "Ⅱ" : "▶") +
        `</button><div class="lr-round"><b>${tr("J", "MD")}` +
        round +
        "</b><span> / " +
        comp.rounds +
        '</span></div><input type="range" data-round min="1" max="' +
        comp.rounds +
        '" value="' +
        round +
        tr("\" aria-label=\"Jornada de análisis\" style=\"--progress:", "\" aria-label=\"Analysis matchday\" style=\"--progress:") +
        (100 * (round - 1)) / (comp.rounds - 1) +
        `%"><button type="button" class="lr-next" data-step="-1" aria-label="${tr("Jornada anterior", "Previous matchday")}" ` +
        (round === 1 ? "disabled" : "") +
        `>‹</button><button type="button" class="lr-next" data-step="1" aria-label="${tr("Jornada siguiente", "Next matchday")}" ` +
        (round === comp.rounds ? "disabled" : "") +
        ">›</button></div></div>" +
        `<aside class="lr-scenario"><header><h3>${tr("Cambiar un marcador", "Change a score")}</h3><p>${tr("Recalcula la tabla conservando los demás resultados.", "Recalculate the standings while keeping every other result fixed.")}</p></header>` +
        `<label class="lr-matchpick">${tr("Partido", "Match")} <select data-select="match">` +
        available +
        "</select></label>" +
        `<div class="lr-matchdate">${tr("J", "MD")}` +
        normalizedRound(chosen) +
        " · " +
        date(chosen.date) +
        " <span>" +
        (!alternate ? tr("Registrado", "Recorded") : tr("Simulado", "Simulated")) +
        "</span></div>" +
        '<div class="lr-score">' +
        [chosen.home, chosen.away]
          .map(
            (id, side) =>
              '<div><span class="lr-team" style="--club:' +
              clubColor(id) +
              '">' +
              escape(displayName(id)) +
              "</span><b>" +
              score[side] +
              '</b><div class="lr-goals"><button type="button" data-goal="' +
              side +
              ',-1" aria-label="' + tr("Quitar un gol a ", "Subtract one goal from ") +
              escape(clubName(id)) +
              '" ' +
              (score[side] === 0 ? "disabled" : "") +
              '>−</button><button type="button" data-goal="' +
              side +
              ',1" aria-label="' + tr("Añadir un gol a ", "Add one goal to ") +
              escape(clubName(id)) +
              '" ' +
              (score[side] === 20 ? "disabled" : "") +
              ">+</button></div></div>",
          )
          .join("<i>–</i>") +
        "</div>" +
        (alternate
          ? `<div class="lr-observed">${tr("Registrado", "Recorded")} <b>` +
            chosen.gh +
            "–" +
            chosen.ga +
            `</b><button type="button" data-reset>${tr("Restablecer", "Reset")}</button></div>`
          : `<div class="lr-observed">${tr("Marcador registrado", "Recorded score")} <b>` +
            chosen.gh +
            "–" +
            chosen.ga +
            "</b></div>") +
        '<div class="lr-impact">' +
        (alternate
          ? `<h4>${tr("Impacto en la J", "Impact on matchday")}` +
            round +
            "</h4>" +
            (cuts.length
              ? cuts
                  .map(
                    (s) =>
                      '<div class="lr-switch"><b>' +
                      escape(clubShort(s.id)) +
                      "</b><span>" +
                      status(s.from, comp.rules) +
                      " → <strong>" +
                      status(s.to, comp.rules) +
                      "</strong></span></div>",
                  )
                  .join("")
              : d.length
                ? "<p>" +
                  d.length +
                  tr(" clubes cambian de posición.", " clubs change position.") +
                  (comp.rules
                    ? tr(" Se mantienen los grupos de clasificación.", " Qualification groups stay the same.")
                    : "") +
                  "</p>"
                : round < normalizedRound(chosen)
                  ? `<p>${tr("Este marcador se modifica en la J", "This score changes on matchday")}` +
                    normalizedRound(chosen) +
                    ".</p>"
                  : `<p>${tr("Se conserva el orden de la tabla.", "The standings stay in the same order.")}</p>`)
          : "<h4>" +
            (comp.rules
              ? near.length
              : cases.filter((c) => c.changes.length).length) +
            tr(" de ", " of ") +
            cases.length +
            tr(" pruebas ", " tests ") +
            (comp.rules ? tr("mueven el corte", "shift the cutoff") : tr("cambian puestos", "change positions")) +
            "</h4><p>" +
            (comp.rules
              ? tr("Añade un gol a cada lado de los partidos de esta jornada, uno por vez.", "Add one goal to each team in this matchday’s fixtures, one team at a time.")
              : tr("En este torneo se muestran movimientos de posición sin umbral reglamentario.", "This tournament shows changes in rank without a regulatory cutoff.")) +
            "</p>" +
            impactExample) +
        "</div>" +
        "</aside></div>" +
        '<div class="lr-lower">' +
        (selectedCases.length
          ? '<div class="lr-examples"><h4>' +
            (near.length
              ? tr("Goles que cambian la zona", "Goals that change qualification")
              : tr("Marcadores sensibles", "Sensitive scorelines")) +
            ` <small>${tr("J", "MD")}` +
            round +
            "</small></h4><div>" +
            selectedCases.map((c) => caseMarkup(c, cases.indexOf(c))).join("") +
            "</div></div>"
          : "") +
        duel +
        "</div>" +
        `<details class="lr-method"><summary>${tr("Ver tabla, datos y criterios", "View standings, data and criteria")}</summary><p>${tr("Reconstrucción deportiva por número de jornada, incluidos partidos reprogramados en su jornada asignada. Se ordena por puntos, diferencia de goles, goles a favor y goles de visita. Un asterisco señala igualdad en los cuatro criterios, resuelta por clave alfabética del club en esta vista. Los fallos administrativos, los criterios de desempate posteriores y las condiciones de elegibilidad requieren verificación oficial.", "The model reconstructs sporting results by matchday, including rescheduled matches in their original round. Teams are ordered by points, goal difference, goals scored and away goals. An asterisk indicates a tie on all four criteria; this view orders those teams alphabetically by club ID. Administrative decisions, additional tiebreakers and eligibility require official confirmation.")} ` +
        (comp.rules
          ? tr("Las franjas siguen el reglamento de competencia de la temporada.", "The qualification bands follow that season’s competition rules.")
          : tr("La vista histórica usa una tabla general. Los formatos de clasificación variaron por temporada.", "Historical tournaments use an overall table. Qualification formats varied by season.")) +
        (comp.rules?.equalAway
          ? tr(" En el Apertura 2026, los goles de visita de clubes empatados se comparan hasta la última jornada con el mismo número de visitas (artículo 25).", " For Apertura 2026, tied clubs’ away goals are compared through the last round in which they had played the same number of away matches (Article 25).")
          : "") +
        (comp.id === "C2019"
          ? tr(" En el Clausura 2019, el total deportivo de Veracruz se muestra antes de la sanción administrativa.", " Clausura 2019 shows Veracruz’s points before the administrative sanction.")
          : "") +
        '</p><p><a href="' +
        escape(tournamentSource().url) +
        `" target="_blank" rel="noopener">${tr("Partidos ·", "Matches ·")} ` +
        escape(tournamentSource().name.replace("Colaboradores de Wikipedia en español", tr("Colaboradores de Wikipedia en español", "Contributors to Spanish Wikipedia"))) +
        "</a>" +
        (comp.rules
          ? ' · <a href="' +
            escape(comp.rules.url) +
            `" target="_blank" rel="noopener">${tr("Reglamento de competencia", "Competition rules")}</a>`
          : "") +
        (comp.id === "C2025"
          ? ` · <a href="https://www.chivasdecorazon.com.mx/es/estadisticas/tabla_general/Clausura-2025" target="_blank" rel="noopener">${tr("Tabla final publicada por Guadalajara", "Final standings published by Guadalajara")}</a> · <a href="https://pumas.mx/noticias/3020/pumas-disputar%C3%A1-el-play-in-del-cl25" target="_blank" rel="noopener">${tr("Desempate documentado por Pumas", "Tiebreak documented by Pumas")}</a>`
          : "") +
        `</p><div class="lr-tabwrap"><table><thead><tr><th>${tr("Lugar", "Rank")}</th><th>Club</th><th>${tr("PJ", "MP")}</th><th>${tr("G", "W")}</th><th>${tr("E", "D")}</th><th>${tr("P", "L")}</th><th>GF</th><th>${tr("GC", "GA")}</th><th>${tr("Dif.", "GD")}</th><th>Pts.</th></tr></thead><tbody>` +
        t.rows
          .map(
            (r) =>
              "<tr><td>" +
              r.rank +
              (r.tied ? "*" : "") +
              "</td><td>" +
              escape(clubName(r.id)) +
              "</td><td>" +
              r.played +
              "</td><td>" +
              r.wins +
              "</td><td>" +
              r.draws +
              "</td><td>" +
              r.losses +
              "</td><td>" +
              r.gf +
              "</td><td>" +
              r.ga +
              "</td><td>" +
              sign(r.gd) +
              "</td><td>" +
              r.pts +
              "</td></tr>",
          )
          .join("") +
        "</tbody></table></div></details></section>";
      const live = root.querySelector(".lr-module");
      if (!live) {
        root.innerHTML = markup;
        return;
      }
      const draft = document.createElement("template");
      draft.innerHTML = markup;
      const next = draft.content.firstElementChild;
      const motion = !window.matchMedia("(prefers-reduced-motion: reduce)")
        .matches;
      const oldNodes = new Map(
        [...live.querySelectorAll("[data-node]")].map((n) => [
          n.dataset.node,
          [Number(n.getAttribute("cx")), Number(n.getAttribute("cy"))],
        ]),
      );
      const open = live.querySelector(".lr-method")?.open;
      const activeGoal = live.contains(document.activeElement)
        ? document.activeElement.getAttribute("data-goal")
        : null;
      for (const selector of [
        ".lr-filters",
        ".lr-fig-head",
        ".lr-chart-legend",
        ".lr-svgbox",
        ".lr-scenario",
        ".lr-lower",
        ".lr-method",
      ]) {
        live.querySelector(selector).replaceWith(next.querySelector(selector));
      }
      live.querySelector(".lr-method").open = !!open;
      if (activeGoal) {
        const nextGoal = live.querySelector('[data-goal="' + activeGoal + '"]');
        if (!nextGoal.disabled) nextGoal.focus({ preventScroll: true });
      }
      const transport = live.querySelector(".lr-transport");
      const nextTransport = next.querySelector(".lr-transport");
      transport.querySelector(".lr-round").innerHTML =
        nextTransport.querySelector(".lr-round").innerHTML;
      for (const attr of ["min", "max", "value", "style"]) {
        transport
          .querySelector("[data-round]")
          .setAttribute(
            attr,
            nextTransport.querySelector("[data-round]").getAttribute(attr),
          );
      }
      transport.querySelector("[data-round]").value = round;
      for (const [i, btn] of [
        ...transport.querySelectorAll("button"),
      ].entries()) {
        const copy = nextTransport.querySelectorAll("button")[i];
        btn.innerHTML = copy.innerHTML;
        btn.disabled = copy.disabled;
        btn.setAttribute("aria-label", copy.getAttribute("aria-label"));
      }
      if (motion) {
        for (const node of live.querySelectorAll("[data-node]")) {
          const was = oldNodes.get(node.dataset.node);
          if (!was) continue;
          const dx = was[0] - Number(node.getAttribute("cx")),
            dy = was[1] - Number(node.getAttribute("cy"));
          if (!dx && !dy) continue;
          const timing = { duration: 240, easing: "cubic-bezier(.2,.7,.3,1)" };
          node.animate(
            [
              { transform: "translate(" + dx + "px," + dy + "px)" },
              { transform: "translate(0,0)" },
            ],
            timing,
          );
          if (dy)
            live
              .querySelector(
                '[data-label="' + CSS.escape(node.dataset.node) + '"]',
              )
              .animate(
                [
                  { transform: "translateY(" + dy + "px)" },
                  { transform: "translateY(0)" },
                ],
                timing,
              );
        }
      }
    }

    function stop() {
      if (playTimer !== null) clearInterval(playTimer);
      playTimer = null;
    }
    function coords(evt, svg) {
      const p = svg.createSVGPoint();
      p.x = evt.clientX;
      p.y = evt.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    function locate(evt) {
      const svg = evt.target.closest("[data-chart]");
      if (!svg || evt.target.closest("[data-label]")) return null;
      const p = coords(evt, svg);
      if (
        p.x < plot.l - 4 ||
        p.x > plot.r + 8 ||
        p.y < plot.t - 9 ||
        p.y > plot.b + 9
      )
        return null;
      const j = clamp(
        Math.round(((p.x - plot.l) / (plot.r - plot.l)) * (comp.rounds - 1)) +
          1,
        1,
        comp.rounds,
      );
      const r = clamp(
        Math.round(
          ((p.y - plot.t) / (plot.b - plot.t)) * (comp.teams.length - 1),
        ) + 1,
        1,
        comp.teams.length,
      );
      return { svg, j, r, id: (alternate || comp.base)[j].rows[r - 1].id };
    }
    function track(evt) {
      const tip = root.querySelector(".lr-tooltip");
      if (!tip) return;
      const at = locate(evt);
      if (!at) {
        onLeave();
        return;
      }
      if (hover?.j === at.j && hover?.id === at.id) return;
      hover = at;
      const row = (alternate || comp.base)[at.j].by.get(at.id);
      const game = comp.byRound[at.j].find(
        (g) => g.home === at.id || g.away === at.id,
      );
      const value =
        game?.id === chosen.id && alternate ? score : [game?.gh, game?.ga];
      tip.innerHTML =
        "<strong>" +
        escape(clubName(at.id)) +
        " · " +
        row.rank +
        `${tr('.º','')}</strong><span>${tr("J", "MD")}` +
        at.j +
        " · " +
        row.pts +
        ` ${tr("puntos", "points")}</span>` +
        (game
          ? "<small>" +
            escape(clubShort(game.home)) +
            " " +
            value.join("–") +
            " " +
            escape(clubShort(game.away)) +
            "</small>"
          : "");
      tip.hidden = false;
      const marker = at.svg.querySelector(".lr-hovermark"),
        series = alternate || comp.base;
      marker.style.display = "";
      const x = px(at.j, comp.rounds),
        y = py(row.rank, comp.teams.length);
      marker
        .querySelector("path")
        .setAttribute(
          "d",
          path(
            series
              .slice(1)
              .map((t, i) => [
                px(i + 1, comp.rounds),
                py(t.by.get(at.id).rank, comp.teams.length),
              ]),
          ),
        );
      marker.querySelector("path").setAttribute("stroke", clubColor(at.id));
      marker.querySelector("circle").setAttribute("cx", x);
      marker.querySelector("circle").setAttribute("cy", y);
      marker.querySelector("circle").setAttribute("fill", clubColor(at.id));
      marker.querySelector("line").setAttribute("x1", x);
      marker.querySelector("line").setAttribute("x2", x);
      const box = root.querySelector(".lr-svgbox").getBoundingClientRect();
      tip.style.left =
        clamp(evt.clientX - box.left + 11, 2, box.width - tip.offsetWidth - 4) +
        "px";
      tip.style.top =
        clamp(
          evt.clientY - box.top + 10,
          2,
          box.height - tip.offsetHeight - 3,
        ) + "px";
    }
    function onClick(e) {
      const button = e.target.closest("button,[data-label]");
      if (button && root.contains(button)) {
        if (button.hasAttribute("data-play")) {
          if (playTimer) {
            stop();
            render();
          } else {
            if (round >= comp.rounds) setRound(1);
            playTimer = setInterval(() => {
              if (round === comp.rounds) {
                stop();
                render();
              } else setRound(round + 1);
            }, 720);
            render();
          }
          return;
        }
        stop();
        if (button.dataset.label) {
          selectFocus(button.dataset.label);
          return;
        }
        if (button.dataset.step) {
          setRound(round + Number(button.dataset.step));
          return;
        }
        if (button.hasAttribute("data-reset")) {
          switchScore(chosen.gh, chosen.ga);
          return;
        }
        if (button.dataset.goal) {
          const [i, diff] = button.dataset.goal.split(",").map(Number);
          const v = score.slice();
          v[i] += diff;
          switchScore(...v);
          return;
        }
        if (button.dataset.case !== undefined) {
          const test = cases[Number(button.dataset.case)];
          chosen = test.game;
          focus = streakClub(test);
          comparison = null;
          switchScore(...test.score);
          return;
        }
      }
      const at = locate(e);
      if (at) {
        stop();
        focus = at.id;
        if (focus === comparison) comparison = null;
        setRound(at.j);
      }
    }
    function onInput(e) {
      if (e.target.matches("[data-round]")) {
        stop();
        setRound(Number(e.target.value));
        const newRange = root.querySelector("[data-round]");
        newRange.focus({ preventScroll: true });
      }
    }
    function onChange(e) {
      const control = e.target.dataset.select;
      if (!control) return;
      stop();
      if (control === "tourney") {
        pickTourney(e.target.value);
        render();
      }
      if (control === "focus") selectFocus(e.target.value);
      if (control === "compare") {
        comparison = e.target.value || null;
        render();
      }
      if (control === "match") {
        const game = comp.games.find((m) => String(m.id) === e.target.value);
        if (game) changeGame(game);
      }
      root
        .querySelector('[data-select="' + control + '"]')
        ?.focus({ preventScroll: true });
    }
    function onKey(e) {
      if (
        (e.key === "Enter" || e.key === " ") &&
        e.target.matches("[data-label]")
      ) {
        e.preventDefault();
        stop();
        selectFocus(e.target.dataset.label);
        root
          .querySelector('[data-label="' + CSS.escape(focus) + '"]')
          ?.focus({ preventScroll: true });
      }
    }
    function onLeave() {
      const tip = root.querySelector(".lr-tooltip");
      if (tip) tip.hidden = true;
      const mark = root.querySelector(".lr-hovermark");
      if (mark) mark.style.display = "none";
      hover = null;
    }
    pickTourney(previous?.tour || listed.find((t) => t.id === "C2025")?.id || listed[0].id);
    if (previous) {
      round = previous.round;
      focus = previous.focus;
      comparison = previous.comparison;
      chosen = comp.games.find(game => game.id === previous.match) || chosen;
      score = previous.score;
      alternate = score[0] === chosen.gh && score[1] === chosen.ga ? null :
        timeline(comp.teams, comp.byRound, comp.rules, {matchId:chosen.id, score});
      scan();
    }
    root.demoScenario = () => ({tour:comp.id, round, focus, comparison, match:chosen.id, score:[...score]});
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onChange);
    root.addEventListener("pointermove", track);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("keydown", onKey);
    render();
    const observer = new ResizeObserver(() => {
      const next = root.clientWidth < 680 ? compactPlot : defaultPlot;
      if (next !== plot) {
        plot = next;
        render();
      }
    });
    observer.observe(root);
    root.ligaEvidence = () => ({
      title:
        tr("Carrera a la liguilla · ", "Playoff race · ") +
        (data.tournaments.find((t) => t.id === comp.id)?.label || comp.id) +
        tr(" · J", " · MD") +
        round,
      observation:
        clubName(focus) +
        tr(" ocupa el lugar ", " ranks ") +
        table().by.get(focus).rank +
        tr(" con ", " with ") +
        table().by.get(focus).pts +
        tr(" puntos. ", " points. ") +
        (historical()
          ? tr("Reconstrucción del torneo observado.", "Reconstructed standings from recorded results.")
          : tr("Al sustituir ", "Replacing ") +
            chosen.gh +
            "–" +
            chosen.ga +
            tr(" por ", " with ") +
            score.join("–") +
            tr(" en ", " in ") +
            clubName(chosen.home) +
            " vs. " +
            clubName(chosen.away) +
            ", " +
            (comp.rules
              ? moves(comp.base[round], table(), comp.rules).filter(
                  (s) => s.category,
                ).length + tr(" clubes cambian de zona", " clubs change qualification group")
              : moves(comp.base[round], table(), false).length +
                tr(" clubes cambian de posición", " clubs change position")) +
            tr(" en este corte.", " at this cutoff.")),
      method:
        tr("Tabla reconstruida por jornada y marcador. Puntos, diferencia, goles a favor, goles de visita. El ejercicio conserva los demás partidos.", "Standings rebuilt by matchday and scoreline using points, goal difference, goals scored and away goals. Every other fixture is held fixed."),
      url: tournamentSource().url,
    });
    return () => {
      stop();
      observer.disconnect();
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
      root.removeEventListener("change", onChange);
      root.removeEventListener("pointermove", track);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("keydown", onKey);
      delete root.ligaEvidence;
    };
  }
  return mount;
});
