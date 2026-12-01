/* Exhaustive six-fixture allocation for one Liga Femenil club at a time. */
(() => {
  "use strict";
  const kmFormat = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
  const plotFormat = new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 1,
  });
  const metric = (km) => kmFormat.format(km);
  const objectives = {
    total: {
      title: "Recorrido conjunto",
      rank: (c) => [c.own + c.guests, Math.max(c.own, c.guests), c.own],
    },
    own: { title: "Viajes del club", rank: (c) => [c.own, c.guests] },
    balance: {
      title: "Repartir la carga",
      rank: (c) => [Math.max(c.own, c.guests), c.own + c.guests, c.own],
    },
    league: {
      title: "Recorrido de toda la liga",
      rank: (c) => [c.leagueCost, c.own + c.guests, c.own],
    },
  };
  const icons = {
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    unlock:
      '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.3-2.2"/>',
    run: '<path d="m7 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
    reset: '<path d="M3.5 9h5V4M4.6 8.3a8 8 0 1 1-.3 6.7"/>',
    tune: '<path d="M3 7h10m4 0h4M3 17h3m4 0h11"/><circle cx="15" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    pin: '<path d="M7 3h10m-2 0v6l3 4H6l3-4V3m3 10v8"/>',
  };
  const icon = (key, size = 16) =>
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    icons[key] +
    "</svg>";
  function distance(a, b) {
    const r = (x) => (x * Math.PI) / 180;
    const h =
      Math.sin(r(b.lat - a.lat) / 2) ** 2 +
      Math.cos(r(a.lat)) *
        Math.cos(r(b.lat)) *
        Math.sin(r(b.lon - a.lon) / 2) ** 2;
    return 2 * 6371.0088 * 2 * Math.asin(Math.sqrt(h)); // Round trip.
  }
  function enumerate(club, blocks, teams, cities) {
    const distanceTo = Object.fromEntries(
      Object.entries(teams).map(([id, t]) => [
        id,
        distance(cities[club.geo], cities[t.geo]),
      ]),
    );
    let candidates = [{ rows: [], own: 0, guests: 0, key: "" }];
    for (const block of blocks) {
      const next = [];
      for (const c of candidates) {
        for (const home of block) {
          for (const away of block) {
            if (home === away) continue;
            next.push({
              rows: [...c.rows, [home, away]],
              own: c.own + distanceTo[away],
              guests: c.guests + distanceTo[home],
              key: c.key + home + "-" + away + "/",
            });
          }
        }
      }
      candidates = next;
    }
    return candidates;
  }
  function compareRank(a, b) {
    for (let i = 0; i < a.length; i++) {
      if (Math.abs(a[i] - b[i]) > 0.00001) return a[i] - b[i];
    }
    return 0;
  }
  function best(pool, objective) {
    const rank = objectives[objective].rank;
    return [...pool].sort(
      (a, b) => compareRank(rank(a), rank(b)) || a.key.localeCompare(b.key),
    )[0];
  }
  function frontier(pool) {
    const sorted = [...pool].sort(
      (a, b) => a.own - b.own || a.guests - b.guests,
    );
    let floor = Infinity;
    return sorted.filter((c) => {
      if (c.guests >= floor - 0.00001) return false;
      floor = c.guests;
      return true;
    });
  }
  // Each group-A block × group-B block is a 3-by-3 tile. The two disjoint
  // permutations assign exactly one home and one away game per row and column.
  const permutations = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  function leagueTiles(blocks, groupB, teams, cities) {
    return blocks.flatMap((blockA, indexA) =>
      groupB.map((blockB) => {
        const choices = [];
        for (const hosts of permutations) {
          for (const visitors of permutations) {
            if (hosts.some((column, row) => column === visitors[row])) continue;
            const matches = [];
            for (let row = 0; row < 3; row++) {
              const a = blockA[row];
              for (const [column, homeA] of [
                [hosts[row], true],
                [visitors[row], false],
              ]) {
                const b = blockB[column];
                matches.push({
                  a,
                  b: b.id,
                  homeA,
                  km: distance(cities[teams[a].geo], cities[b.geo]),
                });
              }
            }
            choices.push({
              matches,
              cost: matches.reduce((sum, m) => sum + m.km, 0),
            });
          }
        }
        return {
          indexA,
          blockB,
          choices: choices.sort((a, b) => a.cost - b.cost),
        };
      }),
    );
  }
  function extendToLeague(tiles, clubId, six) {
    const matches = [];
    let floor = 0,
      cost = 0,
      completions = 1;
    for (const tile of tiles) {
      floor += tile.choices[0].cost;
      const [hosts, visits] = six.rows[tile.indexA];
      const pool = tile.blockB.some((t) => t.id === clubId)
        ? tile.choices.filter((c) =>
            c.matches
              .filter((m) => m.b === clubId)
              .every((m) => m.a === (m.homeA ? visits : hosts)),
          )
        : tile.choices;
      // Every legal focal fixture pair has two complete extensions in its tile.
      if (!pool.length) throw Error("Asignación intergrupal sin extensión");
      completions *= pool.length;
      cost += pool[0].cost;
      matches.push(...pool[0].matches);
    }
    return { matches, floor, cost, completions };
  }
  function mount(root) {
    const { clubs, teams, cities, blocks, groupB, sources } =
      window.CompetitionData;
    const tiles = leagueTiles(blocks, groupB, teams, cities);
    let leagueOpen = false,
      leagueResult = null,
      inspected = null;
    let clubId = "chivas",
      objective = "total",
      reference,
      current,
      candidates,
      allowed,
      mode = "Apertura 2026";
    let locks = {},
      selectedIndex = -1;
    let visualTimer = null;
    const motionOff = matchMedia("(prefers-reduced-motion: reduce)");
    root.innerHTML = `<section class="cs-shell" aria-label="Simulador de calendario intergrupal">
      <div class="cs-controls">
        <label class="cs-filter"><span>Club</span><select data-cs-club>${Object.entries(
          clubs,
        )
          .map(([key, c]) => `<option value="${key}">${c.name}</option>`)
          .join("")}</select></label>
        <label class="cs-filter cs-objective"><span>Objetivo</span><select data-cs-objective>${Object.entries(
          objectives,
        )
          .map(([key, o]) => `<option value="${key}">${o.title}</option>`)
          .join("")}</select></label>
        <button type="button" class="cs-run" data-cs-run>${icon("run", 18)} Optimizar cruces</button>
        <button type="button" class="cs-league-action" data-cs-league-toggle aria-expanded="false">${icon("tune")} Completar liga</button>
        <button type="button" class="cs-reset" data-cs-reset>${icon("reset")} <span>Restablecer</span></button>
      </div>
      <div class="cs-workspace">
        <section class="cs-chart-panel">
          <div class="cs-panel-title"><div><span class="cs-caption">Distribución de viajes</span><h2>Frontera de alternativas</h2></div><div class="cs-count"><strong data-cs-count></strong><span>viables</span></div></div>
          <div data-cs-plot class="cs-plot"></div>
          <div class="cs-legend"><span><i class="cs-ring"></i> Calendario publicado</span><span><i class="cs-dot"></i> Selección</span><span><i class="cs-frontier"></i> Frontera eficiente</span></div>
          <label class="cs-explore"><span>Explorar combinaciones</span><input data-cs-explore type="range" min="0" max="215" step="1"><output data-cs-position></output></label>
        </section>
        <section class="cs-draw">
          <div class="cs-panel-title"><div><span class="cs-caption">Seis partidos intergrupales</span><h2 data-cs-drawtitle></h2></div><span data-cs-mode class="cs-mode"></span></div>
          <div class="cs-match-grid" data-cs-matches></div>
          <div class="cs-pin-note" data-cs-pin-note></div>
          <div class="cs-decision" data-cs-decision></div>
        </section>
      </div>
      <div class="cs-summary" data-cs-summary aria-live="polite"></div>
      <section class="cs-league" data-cs-league hidden aria-label="Cuadro intergrupal completo" tabindex="-1"></section>
      <details class="cs-method"><summary>Método y fuentes</summary><div data-cs-method></div></details>
    </section>`;
    const find = (q) => root.querySelector(q);
    const $ = (key) => find("[data-cs-" + key + "]");
    function setClub() {
      locks = {};
      inspected = null;
      candidates = enumerate(clubs[clubId], blocks, teams, cities);
      const officialKey = clubs[clubId].reference
        .map(([h, a]) => h + "-" + a + "/")
        .join("");
      for (const c of candidates)
        c.leagueCost = extendToLeague(tiles, clubId, c).cost;
      reference = candidates.find((c) => c.key === officialKey);
      if (!reference) throw Error("Calendario de referencia incompatible");
      current = reference;
      mode = "Apertura 2026";
      selectedIndex = -1;
      update(false);
    }
    function plot(previous, animate) {
      const w = 580,
        h = 290,
        left = 66,
        top = 23,
        right = 25,
        bottom = 51;
      const max = Math.max(...candidates.map((c) => Math.max(c.own, c.guests)));
      const min = Math.min(...candidates.map((c) => Math.min(c.own, c.guests)));
      const step = Math.max(500, Math.ceil((max - min) / 4 / 500) * 500);
      const low = Math.floor(min / step) * step;
      const high = Math.ceil(max / step) * step;
      const x = (n) =>
        +(left + ((w - left - right) * (n - low)) / (high - low)).toFixed(2);
      const y = (n) =>
        +(h - bottom - ((h - top - bottom) * (n - low)) / (high - low)).toFixed(
          2,
        );
      const ticks = [];
      for (let n = low; n <= high; n += step) {
        const short = n === 0 ? "0" : plotFormat.format(n / 1000) + "k";
        ticks.push(
          `<path d="M${x(n)} ${top}V${h - bottom} M${left} ${y(n)}H${w - right}" class="cs-grid"/><text x="${x(n)}" y="${h - bottom + 16}" text-anchor="middle">${short}</text><text x="${left - 9}" y="${y(n) + 4}" text-anchor="end">${short}</text>`,
        );
      }
      const front = frontier(allowed);
      const allowedKeys = new Set(allowed.map((c) => c.key));
      const mark = (c, attr) => `cx="${x(c.own)}" cy="${y(c.guests)}" ${attr}`;
      const travelPath =
        previous && animate && !motionOff.matches
          ? `<path class="cs-repath" d="M${x(previous.own)} ${y(previous.guests)} L${x(current.own)} ${y(current.guests)}"/>`
          : "";
      $("plot").innerHTML =
        `<svg viewBox="0 0 ${w} ${h}" aria-label="Combinaciones por kilómetros del club y kilómetros de los visitantes">
        <g class="cs-grid-ticks">${ticks.join("")}</g>
        <text x="${(w + left - right) / 2}" y="${h - 4}" text-anchor="middle" class="cs-axis">Kilómetros del club</text>
        <text transform="translate(15 ${(h + top - bottom) / 2}) rotate(-90)" text-anchor="middle" class="cs-axis">Kilómetros de los visitantes</text>
        <path class="cs-curve" d="${front.map((c, i) => (i ? "L" : "M") + x(c.own) + " " + y(c.guests)).join(" ")}"/>
        <g>${candidates.map((c, i) => `<circle ${mark(c, 'r="3.1"')} class="${allowedKeys.has(c.key) ? "cs-point" : "cs-muted-point"}" ${allowedKeys.has(c.key) ? 'data-cs-point="' + i + '"' : ""}><title>${metric(c.own)} km del club y ${metric(c.guests)} km de visitantes</title></circle>`).join("")}</g>
        ${travelPath}
        <circle ${mark(reference, 'r="9.2"')} class="cs-reference" />
        <g class="cs-current"><circle ${mark(current, 'r="11"')} class="cs-halo"/><circle ${mark(current, 'r="5.7"')} class="cs-center"/></g>
        </svg>`;
    }
    function fixture(id, block, side) {
      const t = teams[id],
        key = block + "-" + side,
        isLocked = locks[key] === id;
      return `<button type="button" class="cs-fixture ${side ? "cs-away" : "cs-home"} ${isLocked ? "cs-locked" : ""}" data-cs-lock="${key}" aria-pressed="${isLocked}" aria-label="${isLocked ? "Liberar" : "Fijar"} ${t.name} como rival ${side ? "de visita" : "en casa"}"><span class="cs-colors" style="--kit1:${t.colors[0]};--kit2:${t.colors[1]}"></span><span class="cs-clubname"><strong>${t.name}</strong><small>${cities[t.geo].name}</small></span><span class="cs-lockicon">${icon(isLocked ? "lock" : "unlock", 14)}</span></button>`;
    }
    function draw() {
      $("drawtitle").textContent = clubs[clubId].name;
      $("mode").textContent = mode;
      $("matches").innerHTML =
        `<div class="cs-grid-label"><span>Bloque</span><span>Recibe a</span><span>Visita a</span></div>` +
        current.rows
          .map(
            ([home, away], i) =>
              `<div class="cs-match-row" style="--row:${i}"><span class="cs-block">${["I", "II", "III"][i]}</span>${fixture(home, i, 0)}${fixture(away, i, 1)}</div>`,
          )
          .join("");
      const fixed = Object.keys(locks).length;
      $("pin-note").innerHTML =
        icon("pin", 14) +
        "<span>" +
        (fixed
          ? fixed +
            (fixed === 1 ? " cruce fijo." : " cruces fijos.") +
            " La optimización conserva esta selección."
          : "Fija un cruce para conservar su rival y localía.") +
        "</span>";
      const least = best(allowed, "total");
      const floor = best(candidates, "total");
      const total = (c) => c.own + c.guests;
      const changed = (c) =>
        c.rows.reduce(
          (n, r, b) =>
            n +
            (r[0] !== reference.rows[b][0]) +
            (r[1] !== reference.rows[b][1]),
          0,
        );
      const extra = Math.round(total(least) - total(floor));
      let label, message;
      if (fixed && extra > 0) {
        label = "Costo de la restricción";
        message =
          "Con " +
          (fixed === 1 ? "este cruce fijo" : "estos cruces fijos") +
          ", el mínimo conjunto sube " +
          metric(extra) +
          " km.";
      } else if (current.key === reference.key) {
        label = "Oportunidad de ajuste";
        const saving = Math.round(total(reference) - total(least));
        message =
          saving > 0
            ? "Cambiar " +
              changed(least) +
              " de los seis cruces permitiría recortar " +
              metric(saving) +
              " km conjuntos."
            : "El calendario publicado alcanza el menor recorrido conjunto con las restricciones actuales.";
      } else {
        label = "Impacto en el calendario";
        const savings = Math.round(total(reference) - total(current));
        message =
          changed(current) +
          " de los seis cruces cambian respecto al Apertura." +
          (savings
            ? " El recorrido conjunto " +
              (savings > 0 ? "baja " : "sube ") +
              metric(Math.abs(savings)) +
              " km."
            : " El recorrido conjunto coincide con el publicado.");
      }
      $("decision").innerHTML =
        "<span>" + label + "</span><p>" + message + "</p>";
    }
    function summary() {
      const compare = (title, val, baseline) => {
        const diff = Math.round(val - baseline);
        const caption =
          diff === 0
            ? "igual al calendario publicado"
            : (diff < 0 ? "−" : "+") +
              metric(Math.abs(diff)) +
              " km frente al publicado";
        return `<div class="cs-stat"><span>${title}</span><div><strong>${metric(val)}</strong><b> km</b></div><small class="${diff < 0 ? "cs-less" : diff > 0 ? "cs-more" : ""}">${caption}</small></div>`;
      };
      $("summary").innerHTML =
        compare(
          "Traslados de " + clubs[clubId].short,
          current.own,
          reference.own,
        ) +
        compare(
          "Traslados de los tres visitantes",
          current.guests,
          reference.guests,
        ) +
        compare(
          "Recorrido conjunto",
          current.own + current.guests,
          reference.own + reference.guests,
        );
    }
    function inspectLeagueCell(a, b) {
      const teamB = groupB.flat().find((t) => t.id === b);
      const fixture = leagueResult.matches.find((m) => m.a === a && m.b === b);
      const text = fixture
        ? (fixture.homeA ? teams[a].name : teamB.name) +
          " recibe a " +
          (fixture.homeA ? teamB.name : teams[a].name) +
          ", con " +
          metric(fixture.km) +
          " km de ida y vuelta para el visitante."
        : teams[a].name +
          " y " +
          teamB.name +
          " quedan sin cruce en este escenario del Apertura.";
      $("league-note").innerText = text;
      for (const cell of root.querySelectorAll("[data-cs-cell]")) {
        cell.setAttribute(
          "aria-pressed",
          String(cell.dataset.csCell === a + "|" + b),
        );
      }
      inspected = [a, b];
    }
    function drawLeague(animate = false) {
      const panel = $("league");
      panel.hidden = !leagueOpen;
      $("league-toggle").setAttribute("aria-expanded", String(leagueOpen));
      $("league-toggle").innerHTML =
        icon("tune") + " " + (leagueOpen ? "Ocultar liga" : "Completar liga");
      if (!leagueOpen) {
        leagueResult = null;
        return;
      }
      leagueResult = extendToLeague(tiles, clubId, current);
      const columns = groupB.flat(),
        rows = blocks.flat();
      const difference = Math.round(leagueResult.cost - leagueResult.floor);
      const benchmark = extendToLeague(tiles, clubId, reference).cost;
      const delta = Math.round(leagueResult.cost - benchmark);
      const deltaText =
        (delta > 0 ? "+" : delta < 0 ? "−" : "") +
        metric(Math.abs(delta)) +
        " km";
      const localDelta = Math.round(
        current.own + current.guests - reference.own - reference.guests,
      );
      const scopeInsight =
        localDelta < 0 && delta > 0
          ? "Estos seis cruces ahorran " +
            metric(-localDelta) +
            " km entre sus visitantes y " +
            clubs[clubId].short +
            ", pero trasladan carga al resto de la liga."
          : "La referencia completa los otros 48 partidos al menor costo mientras conserva los seis cruces publicados de " +
            clubs[clubId].short +
            ".";
      panel.innerHTML = `<div class="cs-league-head"><div><span class="cs-caption">Se conservan los seis cruces de ${clubs[clubId].short}</span><h2>Cuadro intergrupal completo</h2></div><div class="cs-league-total"><strong>${metric(leagueResult.cost)} <small>km</small></strong><span>Recorrido conjunto estimado</span></div></div>
      <div class="cs-league-body"><div class="cs-league-tablewrap"><table class="cs-matrix ${animate && !motionOff.matches ? "cs-appear" : ""}" aria-label="Matriz de seis cruces por club. Filas grupo A y columnas grupo B."><thead><tr><th scope="col">Grupo A / B</th>${columns.map((b) => `<th class="${b.id === clubId ? "cs-focal" : ""}" scope="col" title="${b.name}">${b.code}</th>`).join("")}</tr></thead><tbody>
        ${rows
          .map(
            (a, i) =>
              `<tr style="--i:${i}"><th scope="row">${teams[a].name}</th>${columns
                .map((b) => {
                  const m = leagueResult.matches.find(
                    (f) => f.a === a && f.b === b.id,
                  );
                  const state = m
                    ? m.homeA
                      ? "A recibe"
                      : "B recibe"
                    : "Sin cruce";
                  return `<td class="${b.id === clubId ? "cs-focal" : ""}"><button type="button" aria-pressed="false" class="cs-cell ${m ? (m.homeA ? "cs-a-host" : "cs-b-host") : "cs-no-game"}" data-cs-cell="${a}|${b.id}" title="${teams[a].name} y ${b.name}, ${state}" aria-label="${teams[a].name} y ${b.name}, ${state}">${m ? (m.homeA ? "A" : "B") : "–"}</button></td>`;
                })
                .join("")}</tr>`,
          )
          .join(
            "",
          )}</tbody></table><div class="cs-matrix-legend"><span><b>A</b> Local el grupo A</span><span><b>B</b> Local el grupo B</span><span><b>–</b> Sin cruce</span></div></div>
        <div class="cs-league-info"><div class="cs-league-kpis"><span><strong>18</strong> clubes</span><span><strong>54</strong> partidos</span></div><dl><dt>Por club</dt><dd>3 en casa y 3 de visita</dd><dt>Por bloque opuesto</dt><dd>2 rivales distintos</dd><dt>Distancia adicional por conservar los seis cruces</dt><dd>${difference > 0 ? "+" : ""}${metric(difference)} km</dd></dl><div class="cs-global-delta"><strong>${deltaText}</strong><span>frente a completar la liga con los seis cruces publicados</span></div><p>${scopeInsight}</p></div></div>
        <div class="cs-league-note" data-cs-league-note aria-live="polite"></div><div class="cs-league-tools"><button class="cs-league-action" type="button" data-cs-global-best>${icon("tune")} Minimizar toda la liga</button><button class="cs-league-action" type="button" data-cs-export>Descargar 54 cruces (.csv)</button></div>`;
      const initial = inspected || [current.rows[0][0], clubId];
      inspectLeagueCell(initial[0], initial[1]);
    }
    function exportLeague() {
      if (!leagueResult) return;
      const rows = [
        [
          "local",
          "visitante",
          "bloque_grupo_A",
          "bloque_grupo_B",
          "distancia_geodesica_ida_vuelta_km",
        ],
      ];
      for (const match of leagueResult.matches) {
        const teamA = teams[match.a];
        const blockA = blocks.findIndex((b) => b.includes(match.a));
        const blockB = groupB.findIndex((b) => b.some((t) => t.id === match.b));
        const teamB = groupB[blockB].find((t) => t.id === match.b);
        rows.push([
          match.homeA ? teamA.name : teamB.name,
          match.homeA ? teamB.name : teamA.name,
          blockA + 1,
          blockB + 1,
          match.km.toFixed(1),
        ]);
      }
      const csv =
        rows
          .map((row) =>
            row
              .map((v) => '"' + String(v).replaceAll('"', '""') + '"')
              .join(","),
          )
          .join("\r\n") + "\r\n";
      const a = document.createElement("a");
      a.href =
        "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv);
      a.download =
        "Liga-Femenil-escenario-intergrupal-" + clubs[clubId].short + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    function update(animate = false, previous = null) {
      allowed = candidates
        .filter((c) =>
          Object.entries(locks).every(([key, id]) => {
            const [block, side] = key.split("-");
            return c.rows[+block][+side] === id;
          }),
        )
        .sort(
          (a, b) =>
            a.own - b.own || a.guests - b.guests || a.key.localeCompare(b.key),
        );
      selectedIndex = allowed.findIndex((c) => c.key === current.key);
      $("count").textContent = allowed.length;
      $("explore").max = allowed.length - 1;
      $("explore").disabled = allowed.length === 1;
      $("explore").value = selectedIndex;
      $("explore").setAttribute(
        "aria-valuetext",
        metric(current.own) +
          " kilómetros del club y " +
          metric(current.guests) +
          " de los visitantes",
      );
      $("position").textContent = selectedIndex + 1 + " / " + allowed.length;
      plot(previous, animate);
      draw();
      summary();
      drawLeague(animate);
      if (animate && !motionOff.matches) {
        const board = $("matches");
        board.classList.remove("cs-resolved");
        void board.offsetWidth;
        board.classList.add("cs-resolved");
        clearTimeout(visualTimer);
        visualTimer = setTimeout(
          () => board.classList.remove("cs-resolved"),
          550,
        );
      }
      $("method").innerHTML =
        `<p>Cada combinación asigna a ${clubs[clubId].short} dos rivales distintos en cada uno de los tres bloques del grupo A. Recibe a uno y visita al otro. Hay seis pares ordenados por bloque y 6³ = 216 asignaciones antes de fijar cruces.</p><p>Se suman viajes redondos entre centros de ciudades con distancia de gran círculo. Los viajes de los visitantes suman los de los tres rivales que llegan a la sede del club. El objetivo de reparto minimiza la mayor de esas dos cargas. La frontera recoge las opciones en que reducir un recorrido exige aumentar el otro. Se analiza una asignación del Apertura. El cuadro de liga integra los nueve pares de bloques. Para cada par se prueban las 12 asignaciones que respetan las localías en ambas direcciones. Como el costo conjunto es la suma de costos independientes, elegir el mínimo viable por par da el mínimo global para este objetivo. La fecha, la disponibilidad de estadio y los cruces que deban completarse en el Clausura requieren otro paso de programación.</p><p class="cs-sources"><a href="${sources.rules}" target="_blank" rel="noopener">Reglamento de la FMF (art. 23, p. 13)</a><a href="${clubs[clubId].source}" target="_blank" rel="noopener">Calendario de ${clubs[clubId].short}</a><a href="${sources.format}" target="_blank" rel="noopener">Presentación de la Liga</a><a href="${sources.groups}" target="_blank" rel="noopener">Integración de grupos</a><a href="${sources.coordinates}" target="_blank" rel="noopener">GeoNames (CC BY 4.0)</a></p>`;
    }
    function select(candidate, label, animate) {
      const previous = current;
      current = candidate;
      mode = label;
      update(animate, previous);
    }
    function onClick(e) {
      const button = e.target.closest(
        "[data-cs-run],[data-cs-reset],[data-cs-lock],[data-cs-point],[data-cs-league-toggle],[data-cs-cell],[data-cs-global-best],[data-cs-export]",
      );
      if (!button || !root.contains(button)) return;
      if (button.hasAttribute("data-cs-export")) return exportLeague();
      if (button.hasAttribute("data-cs-global-best")) {
        objective = "league";
        $("objective").value = objective;
        select(best(allowed, objective), "Optimizado para liga", true);
        $("global-best").focus({ preventScroll: true });
      } else if (button.hasAttribute("data-cs-league-toggle")) {
        leagueOpen = !leagueOpen;
        drawLeague(true);
        if (leagueOpen) {
          $("league").focus({ preventScroll: true });
          $("league").scrollIntoView({
            behavior: motionOff.matches ? "instant" : "smooth",
            block: "start",
          });
        }
      } else if (button.hasAttribute("data-cs-cell")) {
        inspectLeagueCell(...button.dataset.csCell.split("|"));
      } else if (button.hasAttribute("data-cs-run"))
        select(best(allowed, objective), "Optimizado", true);
      else if (button.hasAttribute("data-cs-reset")) {
        locks = {};
        objective = "total";
        $("objective").value = objective;
        select(reference, "Apertura 2026", true);
      } else if (button.hasAttribute("data-cs-lock")) {
        const key = button.dataset.csLock,
          [block, side] = key.split("-");
        if (locks[key]) delete locks[key];
        else locks[key] = current.rows[+block][+side];
        update();
        find('[data-cs-lock="' + key + '"]').focus({ preventScroll: true });
      } else select(candidates[+button.dataset.csPoint], "Alternativa", true);
    }
    function onChange(e) {
      if (e.target === $("club")) {
        clubId = e.target.value;
        setClub();
      }
      if (e.target === $("objective")) {
        objective = e.target.value;
        if (objective === "league") leagueOpen = true;
        select(
          best(allowed, objective),
          objective === "league" ? "Optimizado para liga" : "Optimizado",
          true,
        );
      }
    }
    function onInput(e) {
      if (e.target === $("explore"))
        select(allowed[+e.target.value], "Alternativa", false);
    }
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
    root.studioEvidence = () => ({
      title: "Cruces intergrupales de " + clubs[clubId].short + ", " + mode,
      observation:
        `En ${current.rows.length * 2} cruces, ${clubs[clubId].short} recorrería ${metric(current.own)} km y sus tres visitantes ${metric(current.guests)} km. El total estimado es ${metric(current.own + current.guests)} km, frente a ${metric(reference.own + reference.guests)} km en el calendario publicado. ${allowed.length} asignaciones cumplen las restricciones activas. Recibe a ${current.rows.map((r) => teams[r[0]].name).join(", ")} y visita a ${current.rows.map((r) => teams[r[1]].name).join(", ")}.` +
        (leagueResult
          ? ` El cuadro completo conserva los seis cruces y asigna 54 partidos a 18 clubes con ${metric(leagueResult.cost)} km estimados en total, ${metric(leagueResult.cost - leagueResult.floor)} km adicionales frente al mínimo sin fijar los seis cruces. El mínimo conservando los cruces publicados de ${clubs[clubId].short} es ${metric(reference.leagueCost)} km.`
          : ""),
      method: leagueResult
        ? "Cuadro de liga con seis cruces del club seleccionados y 48 adicionales de costo mínimo. Para cada uno de nueve pares de bloques se enumeran 12 asignaciones de localía recíproca. Art. 23 FMF. Costos geodésicos redondos entre ciudades GeoNames. Asignación sin fechas, disponibilidad de estadios ni itinerarios efectivos."
        : "Enumeración exhaustiva de un local y un visitante distintos por bloque del grupo A (art. 23 FMF). Distancia geodésica de ida y vuelta entre ciudades GeoNames. Referencia del Apertura 2026. Escenario de un club.",
      url: clubs[clubId].source,
    });
    setClub();
    return () => {
      clearTimeout(visualTimer);
      root.removeEventListener("click", onClick);
      root.removeEventListener("change", onChange);
      root.removeEventListener("input", onInput);
      delete root.studioEvidence;
    };
  }
  window.StudioModules = window.StudioModules || {};
  window.StudioModules.competition = mount;
})();
