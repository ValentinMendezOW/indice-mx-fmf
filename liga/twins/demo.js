(() => {
  "use strict";
  const { esc, t } = window.FMFClient,
    V = window.FMFTwinVisuals,
    fmt = V.fmt,
    model = window.FMFTwinModel;
  const sources = {
    fifa: "https://www.fifatrainingcentre.com/en/fifa-world-cup-2026/tournament-page--fifa-world-cup-2026.php",
    events: "https://doi.org/10.6084/m9.figshare.c.4415000.v5",
  };
  const ids = ["fifa", "events", "chivas", "tapatio"];
  const dataset = (id) => (id === "chivas" || id === "tapatio" ? "club" : id);
  const data = (id) =>
    ({
      fifa: window.FMFTwinFifa,
      events: window.FMFTwinEvents,
      club: window.FMF_TWIN_CLUB,
    })[dataset(id)];
  const same = (a, b) => String(a) === String(b);
  const club = (id) => dataset(id) === "club";
  const roster = (id) =>
    data(id).players.filter((p) => !club(id) || p.squad === id);
  const fixtures = (id) =>
    club(id) ? data(id).squads[id].matches : data(id).matches;
  const label = (id) =>
    ({
      fifa: t("México, Mundial 2026", "Mexico, 2026 World Cup"),
      events: t("México, Mundial 2018", "Mexico, 2018 World Cup"),
      chivas: t("Guadalajara, Apertura 2026", "Guadalajara, Apertura 2026"),
      tapatio: t("Tapatío, Apertura 2026", "Tapatío, Apertura 2026"),
    })[id];
  const roleName = (r) =>
    ({
      GK: t("Portero", "Goalkeeper"),
      DF: t("Defensa", "Defender"),
      MF: t("Medio", "Midfielder"),
      FW: t("Delantero", "Forward"),
    })[r] || t("Sin posición publicada", "Position unavailable");
  const statusName = (s) =>
    ({
      starter: t("Titular", "Starter"),
      sub: t("Entró de cambio", "Came on"),
      unused: t("Suplente sin minutos", "Unused substitute"),
      notListed: t("Fuera de la lista", "Unlisted"),
    })[s] || "—";
  const tabName = (id) =>
    ({
      roster: t("Plantel y minutos", "Squad and minutes"),
      logs: t("Partido a partido", "Match log"),
      methods: t("Validación y fuentes", "Validation and sources"),
    })[id];
  const opt = (value, text, selected) =>
    `<option value="${esc(value)}" ${same(value, selected) ? "selected" : ""}>${esc(text)}</option>`;
  const link = (url, label) =>
    url
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
      : esc(label);
  const opponent = (m) =>
    typeof m.opponent === "string"
      ? m.opponent
      : t(m.opponent.es, m.opponent.en);
  const score = (m) =>
    Array.isArray(m.score) ? m.score.join("–") : m.score || "";
  const shirt = (p) => p.shirt ?? p.number;
  const subApps = (p) =>
    p.subApps ??
    (p.apps == null || p.starts == null ? null : p.apps - p.starts);
  const magnitude = (value) => {
    const n = Math.abs(value);
    if (n > 0 && n < 0.001) return "<" + fmt(0.001, 3);
    return fmt(n, n < 0.1 ? 3 : n < 1 ? 2 : 1);
  };
  const signed = (value) =>
    (value > 0 ? "+" : value < 0 ? "−" : "") + magnitude(value);
  const profileHash = (pool, id) =>
    "#gemelos/" + pool + ":" + encodeURIComponent(id);
  const graphHash = (pool, id) =>
    "#gemelos/red-" + pool + "-" + encodeURIComponent(id);
  const graphStates = new Map();
  let remembered = null;
  let requestedPair = null;
  let incomingGraphScenario = null;
  window.LigaModules.gemelos = (room, arg, options = {}) => {
    const route = String(arg || "");
    const [section, ...settings] = route.split("~");
    const graphRoute =
      /^red(?:-(fifa|events|chivas|tapatio)-([A-Za-z0-9_-]+))?$/.exec(section);
    const inGraph = Boolean(graphRoute);
    const [deepPool, deepId] = inGraph ? graphRoute.slice(1) : route.split(":");
    const pair =
      !inGraph &&
      requestedPair &&
      requestedPair.pool === deepPool &&
      same(requestedPair.starter, deepId)
        ? requestedPair
        : null;
    requestedPair = null;
    const previous =
      remembered &&
      (options.languageChange ||
        (deepPool === remembered.pool && same(deepId, remembered.a)))
        ? remembered
        : null;
    let s = previous
      ? { ...previous }
      : {
          pool: ids.includes(deepPool) ? deepPool : "fifa",
          a: deepId || null,
          b: null,
          minute: 60,
          metric: null,
          goal: null,
          match: "",
          incoming: false,
          event: 0,
          tab: "roster",
          filter: "all",
          query: "",
          sort: "minutes",
          visual: "distribution",
          expandedForecast: false,
          mobile: "observed",
        };
    if (pair)
      Object.assign(s, {
        b: pair.replacement,
        minute: pair.minute,
        metric: pair.metric,
        goal: null,
        mobile: "simulation",
        tab: "roster",
      });
    let sharedScenario = inGraph
      ? window.FMFTwinGraphLink.decode(deepPool, deepId, settings)
      : null;
    let keepScenarioInUrl = Boolean(sharedScenario);
    let graph = null;
    let timer = null,
      result = null,
      validationCache = new Map();
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const players = () => roster(s.pool);
    const matches = () => fixtures(s.pool);
    const A = () => players().find((p) => same(p.id, s.a));
    const B = () => players().find((p) => same(p.id, s.b));
    function choices(p) {
      return players()
        .filter((q) => (q.role === "GK") === (p.role === "GK"))
        .sort((a, b) => b.minutes - a.minutes);
    }
    function normalize() {
      const pool = players();
      const preferred = pool.find((p) =>
        s.pool === "fifa"
          ? shirt(p) === 4
          : s.pool === "events"
            ? /Lozano/.test(p.name)
            : false,
      );
      let a =
        A() ||
        preferred ||
        [...pool].sort(
          (x, y) => (y.goals || 0) - (x.goals || 0) || y.minutes - x.minutes,
        )[0];
      s.a = a.id;
      const alternatives = choices(a),
        current = alternatives.find((p) => same(p.id, s.b));
      const sample = alternatives.filter(
        (p) => !same(p.id, a.id) && p.role === a.role && p.minutes > 0,
      );
      s.b = (
        current ||
        sample.find((p) => p.starts === 0 && subApps(p) > 0) ||
        sample.find((p) => subApps(p) > 0) ||
        sample[0] ||
        alternatives.find((p) => !same(p.id, a.id)) ||
        a
      ).id;
      const metrics = model.metrics(dataset(s.pool), a.role);
      if (!metrics.some((m) => m.id === s.metric))
        s.metric = metrics[0]?.id || "goals";
      if (s.pool === "events" && !matches().some((m) => same(m.id, s.match)))
        s.match = (a.matches.find((m) => m.events.length) || a.matches[0]).id;
      if (s.match && !matches().some((m) => same(m.id, s.match))) s.match = "";
      remembered = { ...s };
    }
    const metricName = () => {
      const m = model
        .metrics(dataset(s.pool), A().role)
        .find((m) => m.id === s.metric);
      return m ? t(m.es, m.en) : s.metric;
    };
    const availableSources = () =>
      club(s.pool)
        ? [
            data(s.pool).squads[s.pool].sourceUrl,
            A().sourceUrl,
            ...matches().map((m) => m.url),
          ].filter(Boolean)
        : [
            sources[s.pool],
            ...matches().flatMap((m) => [m.url, m.reportUrl]),
          ].filter(Boolean);
    function shell() {
      const title = inGraph
        ? t("Red de jugadores", "Player network")
        : t("Gemelos digitales de jugadores", "Player digital twins");
      const icon = inGraph
        ? '<path d="m12 5-7 7 7 7m-7-7h15"/>'
        : '<path d="M6 12 18 5M6 12l12 7"/><circle cx="4" cy="12" r="2.4"/><circle cx="19" cy="4" r="2.4"/><circle cx="19" cy="20" r="2.4"/>';
      const viewLink = inGraph
        ? profileHash(s.pool, s.a)
        : graphHash(s.pool, s.a);
      const header = `<header class="tw-title tw-workspace-title"><div><h1>${title}</h1></div><div class="tw-title-actions"><label>${t("Plantel y competición", "Squad and competition")}<select data-pool>${ids.map((id) => opt(id, label(id), s.pool)).join("")}</select></label><a class="tw-view-link" href="${viewLink}" data-workspace-link><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${icon}</svg>${inGraph ? t("Volver al perfil", "Back to profile") : t("Explorar red de jugadores", "Explore player network")}</a></div></header>`;
      if (inGraph) {
        room.innerHTML = `<article class="tw">${header}<section class="tw-graph-host" data-graph-host></section></article>`;
        return;
      }
      room.innerHTML = `<article class="tw">${header}
        <div class="tw-mobile-views" role="group" aria-label="${t("Vista del jugador", "Player view")}"><button type="button" data-mobile="observed">${t("Perfil observado", "Observed profile")}</button><button type="button" data-mobile="simulation">${t("Simular relevo", "Simulate substitution")}</button></div><div class="tw-workbench" data-pane="${s.mobile}"><section class="tw-observed"><div data-identity></div><div data-viz></div></section><section class="tw-simulation" data-simulation></section></div>
        <section class="tw-register"><div class="tw-tabs" role="group" aria-label="${t("Registros y método", "Records and method")}">${["roster", "logs", "methods"].map((id) => `<button type="button" data-tab="${id}">${tabName(id)}</button>`).join("")}</div><div data-audit></div></section></article>`;
    }
    function mobilePane() {
      room.querySelector(".tw-workbench").dataset.pane = s.mobile;
      for (const button of room.querySelectorAll("[data-mobile]"))
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.mobile === s.mobile),
        );
    }
    function identity() {
      const p = A();
      const counterpart = club(s.pool)
        ? data(s.pool).players.find(
            (q) => q.squad !== s.pool && q.leagueId === p.leagueId,
          )
        : null;
      room.querySelector("[data-identity]").innerHTML =
        `<div class="tw-name"><div class="tw-shirt" aria-hidden="true">${esc(shirt(p) ?? "—")}</div><div><span class="tw-identity-role">${roleName(p.role)}${club(s.pool) && p.nationality ? ", " + esc(p.nationality === "México" ? t("México", "Mexico") : p.nationality) : ""}</span><h2 class="tw-identity-name" title="${esc(p.fullName || p.name)}">${esc(p.name)}</h2></div><button id="tw-active" type="button" data-a value="${esc(p.id)}" class="tw-choose-player" aria-haspopup="dialog" aria-expanded="false" aria-label="${t("Cambiar jugador observado", "Change observed player")}" title="${t("Cambiar jugador", "Change player")}">${window.FMFTwinPicker.icon("switch")}<span class="tw-picker-long">${t("Cambiar jugador", "Change player")}</span><span class="tw-picker-short">${t("Cambiar", "Change")}</span></button></div>
        <dl class="tw-profile-stats">${[
          [fmt(p.minutes), t("minutos", "minutes")],
          [fmt(p.starts), t("titularidades", "starts")],
          [fmt(subApps(p)), t("entradas de cambio", "sub appearances")],
        ]
          .map(([value, key]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`)
          .join(
            "",
          )}</dl>${club(s.pool) ? `<div class="tw-club-identity">${link(p.sourceUrl, p.fullName || p.name)}${counterpart ? `<button type="button" data-linked="${esc(counterpart.id)}" data-squad="${counterpart.squad}">${fmt(counterpart.minutes)} min ${t("con", "with")} ${counterpart.squad === "tapatio" ? "Tapatío" : "Guadalajara"}</button>` : ""}</div>` : ""}`;
    }
    const gameSelect = () =>
      `<select data-match aria-label="${t("Partido de la visualización", "Match shown")}">${s.pool === "events" ? "" : opt("", t("Todos los partidos", "All matches"), s.match)}${matches()
        .map((m) => opt(m.id, opponent(m) + " (" + score(m) + ")", s.match))
        .join("")}</select>`;
    const activeLog = () => A().matches?.find((m) => same(m.id, s.match));
    function paintEvent() {
      const ev = activeLog()?.events || [];
      const tmp = document.createElement("template");
      tmp.innerHTML = V.spatial(ev, s.event);
      const field = room.querySelector(".tw-field"),
        replay = room.querySelector(".tw-replay");
      if (!field || !replay) return;
      field.replaceChildren(
        ...tmp.content.querySelector(".tw-field").childNodes,
      );
      replay.querySelector("label>span").textContent =
        tmp.content.querySelector(".tw-replay label>span").textContent;
      replay.querySelector("b").textContent = s.event + 1 + "/" + ev.length;
      replay.querySelector("input").value = s.event;
      replay.querySelector("button").textContent = timer
        ? t("Pausar", "Pause")
        : t("Reproducir", "Play");
      replay
        .querySelector("button")
        .setAttribute("aria-pressed", String(!!timer));
    }
    function renderViz() {
      const p = A(),
        log = activeLog(),
        stats = s.match ? log?.stats : p.stats;
      const stage = room.querySelector("[data-viz]");
      let contents;
      if (s.pool === "fifa") {
        const selectedMatch = matches().find((m) => same(m.id, s.match));
        contents = `<div class="tw-viz-head"><h2>${t("Red de pases", "Passing network")}</h2>${gameSelect()}</div><div class="tw-directions">${[
          [false, t("Enviados", "Sent")],
          [true, t("Recibidos", "Received")],
        ]
          .map(
            ([d, name]) =>
              `<button type="button" data-direction="${d ? "in" : "out"}" aria-pressed="${s.incoming === d}">${name}</button>`,
          )
          .join(
            "",
          )}</div>${V.network(players(), p, s.match, s.incoming)}${selectedMatch ? `<div class="tw-field-source">${link(selectedMatch.url + "#page=" + selectedMatch.pages.network, t("Matriz original de FIFA", "Original FIFA pass matrix"))}</div>` : ""}
          <div class="tw-measures">${[
            [stats?.breaks, t("rupturas de línea", "line breaks")],
            [
              stats?.distance == null ? null : stats.distance / 1000,
              t("km recorridos", "km covered"),
            ],
            [stats?.topSpeed, t("km/h de velocidad máxima", "km/h top speed")],
          ]
            .map(([v, k]) => `<div><b>${fmt(v, 1)}</b><span>${k}</span></div>`)
            .join("")}</div>`;
      } else if (s.pool === "events") {
        const ev = log?.events || [];
        s.event = Math.max(0, Math.min(s.event, ev.length - 1));
        contents = `<div class="tw-viz-head"><h2>${t("Acciones en cancha", "Actions on the pitch")}</h2>${gameSelect()}</div>${V.spatial(ev, s.event)}<p class="tw-key">${t("Ataque hacia la derecha. Las flechas unen el origen y el destino registrados de una misma acción.", "Attack runs to the right. Arrows connect the recorded origin and destination of the same action.")}</p>`;
      } else {
        const match = matches().find((m) => same(m.id, s.match));
        contents = `<div class="tw-viz-head"><h2>${t("Minutos por partido", "Minutes by match")}</h2></div>${V.appearances(matches(), p.matches || [])}<div class="tw-match-detail">${match ? `${esc(opponent(match))} (${esc(score(match))})<br><b>${statusName(log?.status)}${log?.minutes != null ? ", " + fmt(log.minutes) + " min" : ""}</b> ${link(match.url, t("Cédula arbitral", "Referee report"))}` : t("Selecciona una barra para ver la participación en ese partido.", "Select a bar to inspect that match appearance.")}</div>`;
      }
      stage.innerHTML = contents;
      const play = stage.querySelector("[data-play]");
      if (play) {
        play.textContent = timer
          ? t("Pausar", "Pause")
          : t("Reproducir", "Play");
        play.setAttribute("aria-pressed", String(!!timer));
      }
    }
    function renderSim(recompute = true) {
      const a = A(),
        b = B(),
        ms = model.metrics(dataset(s.pool), a.role);
      if (recompute)
        result = model.simulate({
          dataset: dataset(s.pool),
          a: a.id,
          b: b.id,
          minute: s.minute,
          metric: s.metric,
          seed: 42,
          draws: 4000,
        });
      if (s.goal == null && result.ok)
        s.goal = Math.max(1, Math.round(result.baseline.mean));
      room.querySelector("[data-simulation]").innerHTML =
        `<div class="tw-sim-title"><h2>${t("Simular un relevo", "Simulate a substitution")}</h2><span>${t("90 minutos", "90 minutes")}</span></div>
        <div class="tw-inputs"><div class="tw-incoming-field"><label for="tw-incoming">${t("Entra de cambio", "Player coming on")}</label><button id="tw-incoming" type="button" data-b value="${esc(b.id)}" class="tw-incoming-player" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(t("Elegir relevo, ", "Choose replacement, ") + b.name)}"><span>${esc(b.name)}</span>${window.FMFTwinPicker.icon("chevron")}</button></div><label>${t("Indicador", "Metric")}<select data-metric>${ms.map((m) => opt(m.id, t(m.es, m.en), s.metric)).join("")}</select></label></div>
        <div class="tw-minute"><label for="tw-minute">${t("Minuto del cambio", "Substitution minute")}</label><output for="tw-minute">${s.minute}′</output><input type="range" min="0" max="90" step="1" id="tw-minute" data-minute value="${s.minute}" style="--split:${(s.minute / 90) * 100}%"></div>
        <div class="tw-intervals"></div><div class="tw-result"></div>`;
      paintEstimate();
    }
    function paintEstimate() {
      const host = room.querySelector(".tw-result");
      room.querySelector(".tw-intervals").innerHTML =
        `<span>${esc(A().name)} <b>${s.minute} min</b></span><span>${esc(B().name)} <b>${90 - s.minute} min</b></span>`;
      if (!result.ok) {
        host.innerHTML = `<p class="tw-notice">${t("La muestra disponible no permite estimar este relevo para el indicador elegido.", "The available records do not support an estimate for this substitution and metric.")}</p>`;
        return;
      }
      const r = result,
        prob = (key) =>
          100 *
          r.distribution
            .filter((d) => d.value >= s.goal)
            .reduce((sum, b) => sum + b[key], 0);
      host.innerHTML = `<div class="tw-forecast"><div class="tw-forecast-labels"><span>${esc(metricName())}</span><span>${t("Media", "Mean")}</span><span>${t("Rango del 80%", "80% range")}</span></div><div class="tw-forecast-line"><span>${t("Sin cambio", "No substitution")}</span><strong>${magnitude(r.baseline.mean)}</strong><span>${fmt(r.baseline.p10)}–${fmt(r.baseline.p90)}</span></div><div class="tw-forecast-line rotation"><span>${t("Con relevo", "With substitution")}</span><strong>${magnitude(r.rotation.mean)}</strong><span>${fmt(r.rotation.p10)}–${fmt(r.rotation.p90)}</span></div></div>
        <p class="tw-caption">${t("4,000 simulaciones del puesto que comparten ambos jugadores.", "4,000 simulations of the position shared by both players.")}</p>
        <div class="tw-chart-modes" role="group" aria-label="${t("Gráfica del escenario", "Scenario chart")}">${[
          ["distribution", t("Distribución", "Distribution")],
          ["trajectory", t("Acumulado", "Cumulative total")],
        ]
          .map(
            ([id, n]) =>
              `<button type="button" data-chart="${id}" aria-pressed="${s.visual === id}">${n}</button>`,
          )
          .join(
            "",
          )}</div><div class="tw-hist">${s.visual === "trajectory" ? V.trajectory(r) : V.histogram(r)}</div><details class="tw-forecast-detail" ${s.expandedForecast ? "open" : ""}><summary>${t("Probabilidad de alcanzar una meta", "Chance of reaching a target")}</summary><div class="tw-prob"><label>${t("Meta del puesto", "Target count")}<input data-goal type="number" min="1" max="9999" step="1" value="${s.goal}"></label><div><b data-probability>${fmt(prob("baseline"), 1)}% → ${fmt(prob("rotation"), 1)}%</b><span>${t("probabilidad de alcanzar la meta, sin cambio y con relevo", "chance of meeting the target, before and after")}</span></div></div>
        <p class="tw-effect">${t("Diferencia esperada", "Expected difference")} <b>${signed(r.estimateDelta.mean)}</b> (${t("intervalo del 80% para la diferencia media", "80% interval for the mean difference")} ${signed(r.estimateDelta.p10)} ${t("a", "to")} ${signed(r.estimateDelta.p90)}).</p></details>
        ${r.priorOnly.a || r.priorOnly.b ? `<p class="tw-notice">${esc([r.priorOnly.a ? A().name : null, r.priorOnly.b ? B().name : null].filter((v, i, arr) => v && arr.indexOf(v) === i).join(", "))}. ${t("Sin minutos observados. La estimación usa la referencia de su posición.", "No observed minutes. The estimate uses the position reference.")}</p>` : ""}`;
    }
    const filterNames = {
      all: ["Todo el plantel", "Whole squad"],
      started: ["Con titularidades", "With starts"],
      bench: ["Ingresaron de cambio", "Came on as substitute"],
      unused: ["Sin minutos", "No minutes"],
    };
    function listRows() {
      const normalizeText = (v) =>
        String(v)
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();
      return players()
        .filter(
          (p) =>
            (s.filter === "all" ||
              (s.filter === "started" && p.starts > 0) ||
              (s.filter === "bench" && subApps(p) > 0) ||
              (s.filter === "unused" && p.minutes === 0)) &&
            normalizeText(p.name).includes(normalizeText(s.query)),
        )
        .sort((a, b) =>
          s.sort === "name"
            ? a.name.localeCompare(b.name, "es")
            : s.sort === "goals"
              ? (b.stats?.goals ?? b.goals ?? 0) -
                  (a.stats?.goals ?? a.goals ?? 0) || b.minutes - a.minutes
              : b.minutes - a.minutes || a.name.localeCompare(b.name, "es"),
        );
    }
    function tableRows() {
      const rows = listRows();
      return rows.length
        ? rows
            .map(
              (p) =>
                `<tr class="${same(p.id, s.a) ? "tw-selected" : ""}"><th scope="row"><button type="button" data-target="${esc(p.id)}">${esc(p.name)}</button><small>${roleName(p.role)}</small></th><td>${fmt(p.starts)}</td><td>${fmt(subApps(p))}</td><td>${fmt(p.minutes)}</td><td>${fmt(p.stats?.goals ?? p.goals)}</td></tr>`,
            )
            .join("")
        : `<tr><td colspan="5">${t("Ningún jugador coincide con la búsqueda.", "No players match the search.")}</td></tr>`;
    }
    function sharedRoster() {
      if (!club(s.pool)) return "";
      const cousins = roster(s.pool === "chivas" ? "tapatio" : "chivas");
      const pairs = players()
        .map((p) => [p, cousins.find((q) => p.leagueId === q.leagueId)])
        .filter((pair) => pair[1])
        .sort(
          ([a, x], [b, y]) => b.minutes + y.minutes - a.minutes - x.minutes,
        );
      if (!pairs.length) return "";
      return `<details class="tw-pathway"><summary>${t("Jugadores registrados con ambos equipos", "Players listed for both teams")} (${pairs.length})</summary>
        <p>${t("La Liga identifica a estos jugadores con la misma ficha en ambas competiciones. Abre sus minutos para consultar el registro de ese equipo.", "The league assigns the same player ID in both competitions. Open a minute total to inspect that squad record.")}</p><div class="tw-table-wrap"><table><thead><tr><th>${t("Jugador", "Player")}</th><th>Guadalajara (min)</th><th>Tapatío (min)</th></tr></thead><tbody>${pairs.map(([a, b]) => `<tr><th>${esc(a.name)}</th>${(s.pool === "chivas" ? [a, b] : [b, a]).map((p) => `<td><button type="button" data-linked="${esc(p.id)}" data-squad="${p.squad}">${fmt(p.minutes)}</button></td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
    }
    function positionSummary() {
      const type = dataset(s.pool),
        metric =
          type === "club" ? "goals" : type === "fifa" ? "breaks" : "completed";
      const name =
        type === "club"
          ? t("goles", "goals")
          : type === "fifa"
            ? t("rupturas de línea", "line breaks")
            : t("pases completados", "completed passes");
      const groups = ["GK", "DF", "MF", "FW"]
        .map((role) => [
          role,
          model.aggregate({
            dataset: type,
            role,
            ...(club(s.pool) ? { squad: s.pool } : {}),
          }),
        ])
        .filter(([, g]) => g.players);
      return `<div class="tw-role-summary"><div><strong>${t("Por posición", "By position")}</strong><small>${name} / 90 min</small></div>${groups.map(([role, g]) => `<div><span>${roleName(role)}</span><b>${fmt(g.per90[metric], 2)}</b><small>${fmt(g.minutes)} min</small></div>`).join("")}</div>`;
    }
    function renderAudit() {
      for (const b of room.querySelectorAll("[data-tab]"))
        b.setAttribute("aria-pressed", String(b.dataset.tab === s.tab));
      const host = room.querySelector("[data-audit]"),
        p = A(),
        mList = matches();
      if (s.tab === "roster") {
        const agg = model.aggregate({
          dataset: dataset(s.pool),
          ...(club(s.pool) ? { squad: s.pool } : {}),
        });
        host.innerHTML = `<div class="tw-audit-head"><div><h2>${t("Participación del plantel", "Squad participation")}</h2><p>${fmt(agg.players)} ${t("jugadores en el registro", "players on record")}, ${fmt(agg.observed)} ${t("con minutos", "with minutes")}. ${fmt(agg.minutes)} ${t("minutos acumulados en", "combined minutes across")} ${mList.length} ${t("partidos", "matches")}.</p></div><button type="button" class="tw-export" data-export="roster">${t("Descargar plantel CSV", "Download squad CSV")}</button></div>
          ${positionSummary()}${sharedRoster()}<div class="tw-filters"><label>${t("Buscar jugador", "Find a player")}<input type="search" data-search value="${esc(s.query)}"></label><label>${t("Participación", "Participation")}<select data-filter>${Object.entries(
            filterNames,
          )
            .map(([key, n]) => opt(key, t(...n), s.filter))
            .join(
              "",
            )}</select></label><label>${t("Ordenar por", "Sort by")}<select data-sort>${[
            ["minutes", t("Minutos", "Minutes")],
            ["name", t("Nombre", "Name")],
            ["goals", t("Goles", "Goals")],
          ]
            .map(([k, n]) => opt(k, n, s.sort))
            .join("")}</select></label></div>
          <div class="tw-table-wrap"><table><thead><tr>${[t("Jugador", "Player"), t("Titular", "Starts"), t("Relevo", "Sub apps"), t("Minutos", "Minutes"), t("Goles", "Goals")].map((n) => `<th scope="col">${n}</th>`).join("")}</tr></thead><tbody data-rows>${tableRows()}</tbody></table></div>`;
      } else if (s.tab === "logs") {
        host.innerHTML = `<div class="tw-audit-head"><div><h2>${esc(p.name)}</h2><p>${t("Participación registrada en cada partido del corte.", "Recorded participation in each match of the sample.")}</p></div><button type="button" class="tw-export" data-export="logs">${t("Descargar partidos CSV", "Download match log CSV")}</button></div>
          <div class="tw-table-wrap"><table><thead><tr>${[t("Partido", "Match"), t("Participación", "Appearance"), t("Minutos", "Minutes"), t("Goles", "Goals"), ...(club(s.pool) ? [] : [t("Pases completos", "Passes completed"), s.pool === "fifa" ? t("Sprints", "Sprints") : t("Duelos", "Duels")]), t("Fuente", "Source")].map((n) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${mList
            .map((m) => {
              const row = p.matches.find((r) => same(r.id, m.id));
              return `<tr><th scope="row">${esc(opponent(m))} (${esc(score(m))})<small>${esc(m.date)}</small></th><td>${statusName(row?.status)}</td><td>${fmt(row?.minutes)}</td><td>${fmt(row?.stats?.goals ?? row?.goals)}</td>${club(s.pool) ? "" : `<td>${fmt(row?.stats?.completed)}</td><td>${fmt(row?.stats?.[s.pool === "fifa" ? "sprints" : "duels"])}</td>`}<td>${link(m.reportUrl || m.url || sources[s.pool], t("Ficha", "Report"))}</td></tr>`;
            })
            .join("")}</tbody></table></div>`;
      } else {
        const key = s.pool;
        if (!validationCache.has(key))
          validationCache.set(
            key,
            model.validation(
              dataset(s.pool),
              club(s.pool) ? s.pool : undefined,
            ),
          );
        const val = validationCache.get(key),
          allMetricNames = new Map(
            ["GK", "DF", "MF", "FW"].flatMap((r) =>
              model
                .metrics(dataset(s.pool), r)
                .map((m) => [m.id, t(m.es, m.en)]),
            ),
          );
        const methodology =
          s.pool === "fifa"
            ? t(
                "FIFA publica los minutos con tiempo añadido y los totales físicos y técnicos. La red suma los pases entre compañeros que FIFA identificó.",
                "FIFA publishes minutes including added time and physical and technical totals. The network sums passes FIFA attributed to individual teammates.",
              )
            : s.pool === "events"
              ? t(
                  "Wyscout registra eventos con coordenadas. Se usan 90 minutos reglamentarios por partido. Los pases progresivos completados avanzan al menos diez puntos porcentuales del largo del campo.",
                  "Wyscout records events with coordinates. Exposure uses 90 regulation minutes per match. Completed progressive passes advance at least ten percentage points of pitch length.",
                )
              : t(
                  "Las cédulas de Liga MX identifican titulares, cambios y goles. El plantel reúne a quienes figuraron en las cédulas del torneo regular. Los minutos se reconstruyen a partir de las entradas y salidas.",
                  "Liga MX match sheets document starters, substitutions and goals. The squad includes the players listed on regular-season match sheets. Minutes are reconstructed from entries and exits.",
                );
        host.innerHTML = `<div class="tw-audit-head"><div><h2>${t("Qué se puede inferir", "What the model can support")}</h2><p>${methodology}</p></div><button type="button" class="tw-export" data-export="scenario" ${result.ok ? "" : "disabled"}>${t("Descargar escenario JSON", "Download scenario JSON")}</button></div>
        <p>${t("Se simula un puesto durante 90 minutos. La tasa individual se ajusta hacia la referencia de su posición, con más peso personal cuando hay más minutos. En cada réplica se muestrean la tasa y los eventos. La intensidad del partido también varía cuando la muestra indica variación adicional. Se mantiene el contexto de la competición.", "One position is simulated over 90 minutes. Individual rates are adjusted toward a position reference, giving greater weight to the player as minutes accumulate. Each draw samples the rate and events. Match intensity also varies when the evidence shows additional variation. Competition context stays fixed.")}</p>
        <p>${t("La referencia equivale a 90 minutos por posición y, para tasas de acierto, a 20 oportunidades. La prueba excluye un partido a la vez; otros partidos del mismo torneo pueden ser posteriores.", "The reference contributes 90 minutes per position and, for success rates, 20 opportunities. The test withholds one fixture at a time. Other fixtures from the same competition may be later in time.")}</p>
        <p>${t("El cuerpo técnico puede usar las diferencias para elegir qué relevo revisar en video. El efecto real de cambiar la alineación, la condición física actual y el riesgo de lesión requieren otros datos.", "Coaches can use the differences to choose a substitution to review on video. The actual effect of changing a lineup, current fitness and injury risk require other evidence.")}</p>
        ${
          val.rows?.length
            ? `<h3>${t("Prueba con partidos excluidos", "Held-out match test")}</h3><p>${t("Cada partido se retira antes de estimar sus acciones, usando los minutos que realmente jugó cada futbolista. Un error medio absoluto menor indica una predicción más cercana. La cobertura mide cuántos resultados cayeron dentro del intervalo del 80%.", "Each match is withheld before predicting its actions, using the minutes each player actually played. Lower mean absolute error means a closer prediction. Coverage measures the share of results inside the 80% interval.")}</p>
          <div class="tw-table-wrap"><table><thead><tr>${[t("Indicador", "Metric"), t("Observaciones", "Observations"), t("Error del modelo", "Model error"), t("Error por posición", "Position baseline error"), t("Cobertura", "Coverage")].map((n) => `<th>${n}</th>`).join("")}</tr></thead><tbody>${val.rows.map((row) => `<tr><th>${esc(allMetricNames.get(row.metric) || row.metric)}</th><td>${fmt(row.n)}</td><td>${fmt(row.mae, 2)}</td><td>${fmt(row.baselineMae, 2)}</td><td>${fmt(row.coverage80 * 100, 1)}%</td></tr>`).join("")}</tbody></table></div><button class="tw-export tw-export-validation" type="button" data-export="validation">${t("Descargar predicciones de la prueba", "Download held-out predictions")}</button>`
            : ""
        }
        <h3>${t("Fuentes de este plantel", "Sources for this squad")}</h3><div class="tw-sources">${s.pool === "events" ? link(sources.events, "Wyscout, Pappalardo & Massucco (CC BY 4.0)") : club(s.pool) ? link(data(s.pool).squads[s.pool].sourceUrl, label(s.pool)) : link(sources.fifa, "FIFA Training Centre")}${s.pool === "events" ? link(data(s.pool).source.squadUrl, t("Lista del torneo", "Tournament squad")) : mList.map((m) => link(m.url, opponent(m) + " (" + m.date + ")")).join(" ")}</div>`;
      }
    }
    function exportFile(which) {
      const a = A(),
        e = availableSources();
      if (which === "scenario") {
        const payload = {
          competition: label(s.pool),
          sourceEdition: s.pool,
          starter: { id: a.id, name: a.name, minutes: a.minutes },
          replacement: { id: B().id, name: B().name, minutes: B().minutes },
          target: s.goal,
          simulation: result,
          sources: e,
        };
        window.LigaNav.download(
          "Indice-MX-" + s.pool + "-scenario.json",
          JSON.stringify(payload, null, 2),
          "application/json",
        );
        return;
      }
      let rows;
      if (which === "validation") {
        const keys = [
          "match",
          "player",
          "minutes",
          "metric",
          "observed",
          "estimate",
          "baseline",
          "p10",
          "p90",
        ];
        rows = [
          keys,
          ...validationCache
            .get(s.pool)
            .predictions.map((row) => keys.map((k) => row[k])),
        ];
      } else if (which === "logs") {
        const fields = club(s.pool) ? ["goals"] : Object.keys(a.stats);
        rows = [
          [
            "player",
            "date",
            "opponent",
            "score",
            "appearance",
            "minutes",
            ...fields,
            "source",
          ],
          ...matches().map((m) => {
            const r = a.matches.find((v) => same(v.id, m.id));
            return [
              a.name,
              m.date,
              opponent(m),
              score(m),
              r?.status,
              r?.minutes,
              ...fields.map((f) => (r?.stats || r)?.[f]),
              m.reportUrl || m.url || sources[s.pool],
            ];
          }),
        ];
      } else {
        const fields = club(s.pool)
          ? ["goals"]
          : Object.keys(players()[0].stats);
        rows = [
          [
            "competition",
            "player_id",
            "name",
            "position",
            "starts",
            "sub_appearances",
            "minutes",
            ...fields,
            "source",
          ],
          ...players().map((p) => [
            label(s.pool),
            p.id,
            p.name,
            p.role,
            p.starts,
            subApps(p),
            p.minutes,
            ...fields.map((f) => (p.stats || p)[f]),
            p.sourceUrl || e[0],
          ]),
        ];
      }
      const csv = rows
        .map((row) =>
          row
            .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
            .join(","),
        )
        .join("\r\n");
      window.LigaNav.download(
        "Indice-MX-" + s.pool + "-" + which + ".csv",
        "\uFEFF" + csv,
        "text/csv;charset=utf-8",
      );
    }
    function mountGraph() {
      const pool = s.pool;
      let state = sharedScenario || graphStates.get(graphHash(pool, s.a));
      sharedScenario = null;
      if (
        incomingGraphScenario &&
        pool === incomingGraphScenario.pool &&
        same(s.a, incomingGraphScenario.a)
      ) {
        const pick = incomingGraphScenario;
        const eligible = window.FMFTwinGraphModel.candidates(pool, s.a);
        if (eligible.some((p) => same(p.id, pick.b))) {
          const previousCandidates =
            state?.candidates ||
            window.FMFTwinGraphModel.suggest(pool, s.a, 3).map((p) => p.id);
          const candidates = [
            pick.b,
            ...previousCandidates.filter((id) => !same(id, pick.b)),
          ].slice(0, 4);
          const chain = Boolean(
            state?.chain &&
              same(state.selected, pick.b) &&
              state.minute === pick.minute,
          );
          state = {
            ...state,
            pool,
            anchor: s.a,
            candidates,
            selected: pick.b,
            minute: pick.minute,
            metric: pick.metric,
            chain,
          };
        } else if (state)
          state = { ...state, minute: pick.minute, metric: pick.metric };
      }
      incomingGraphScenario = null;
      room.dataset.sectionLabel = t("Red de jugadores", "Player network");
      graph = window.FMFTwinGraph.mount(
        room.querySelector("[data-graph-host]"),
        {
          pool,
          anchor: s.a,
          minute: s.minute,
          metric: s.metric,
          state,
          shareUrl: window.FMFTwinGraphLink.shareUrl,
          onAnchor(id) {
            s.a = id;
            room.querySelector("[data-workspace-link]").href = profileHash(
              pool,
              id,
            );
            bookmark();
          },
          onState(snapshot) {
            graphStates.set(graphHash(pool, snapshot.anchor), {
              ...snapshot,
              candidates: [...snapshot.candidates],
            });
            s.a = snapshot.anchor;
            s.b = snapshot.selected;
            s.minute = snapshot.minute;
            s.metric = snapshot.metric;
            remembered = { ...s };
            if (keepScenarioInUrl) bookmark();
          },
          onInspect(selection) {
            requestedPair = selection;
            location.hash = profileHash(selection.pool, selection.starter);
          },
        },
      );
    }
    function renderAll() {
      stop();
      if (graph) {
        graph();
        graph = null;
      }
      normalize();
      shell();
      if (inGraph) {
        mountGraph();
        return;
      }
      mobilePane();
      identity();
      renderViz();
      renderSim();
      renderAudit();
      remembered = { ...s };
    }
    function bookmark() {
      const state =
        inGraph && keepScenarioInUrl && graphStates.get(graphHash(s.pool, s.a));
      const hash = state
        ? window.FMFTwinGraphLink.encode(state)
        : (inGraph ? graphHash : profileHash)(s.pool, s.a);
      if (location.hash !== hash) {
        try {
          history.replaceState(history.state, "", hash);
        } catch {}
      }
    }
    function switchPlayer(id) {
      s.mobile = "observed";
      s.a = id;
      s.b = null;
      s.match = "";
      s.metric = null;
      s.goal = null;
      s.event = 0;
      renderAll();
      bookmark();
    }
    function onChange(e) {
      const el = e.target;
      if (el.matches("[data-goal]") && (!el.value || !el.validity.valid))
        paintEstimate();
      if (el.matches("[data-pool]")) {
        s = {
          ...s,
          pool: el.value,
          a: null,
          b: null,
          metric: null,
          match: "",
          goal: null,
          event: 0,
          filter: "all",
          query: "",
        };
        renderAll();
        bookmark();
      }
      if (el.matches("[data-a]")) {
        switchPlayer(el.value);
        room.querySelector("[data-a]")?.focus({ preventScroll: true });
      }
      if (el.matches("[data-b],[data-metric]")) {
        if (el.hasAttribute("data-b")) s.b = el.value;
        else {
          s.metric = el.value;
          s.goal = null;
        }
        renderSim();
        room
          .querySelector(
            el.hasAttribute("data-b") ? "[data-b]" : "[data-metric]",
          )
          .focus({ preventScroll: true });
      }
      if (el.matches("[data-match]")) {
        s.match = el.value;
        s.event = 0;
        stop();
        renderViz();
        room.querySelector("[data-match]")?.focus({ preventScroll: true });
      }
      if (el.matches("[data-sort],[data-filter]")) {
        s[el.hasAttribute("data-sort") ? "sort" : "filter"] = el.value;
        room.querySelector("[data-rows]").innerHTML = tableRows();
      }
      remembered = { ...s };
    }
    function onInput(e) {
      const el = e.target;
      if (el.matches("[data-minute]")) {
        s.minute = Number(el.value);
        el.style.setProperty("--split", (s.minute / 90) * 100 + "%");
        room.querySelector(".tw-minute output").textContent = s.minute + "′";
        result = model.simulate({
          dataset: dataset(s.pool),
          a: A().id,
          b: B().id,
          minute: s.minute,
          metric: s.metric,
          seed: 42,
          draws: 4000,
        });
        paintEstimate();
      }
      if (el.matches("[data-goal]") && (!el.value || !el.validity.valid)) {
        room.querySelector("[data-probability]").textContent = "—";
      }
      if (el.matches("[data-goal]") && el.value && el.validity.valid) {
        s.goal = Number(el.value);
        const prob = (key) =>
          100 *
          result.distribution.reduce(
            (sum, b) => sum + (b.value >= s.goal ? b[key] : 0),
            0,
          );
        room.querySelector("[data-probability]").textContent =
          fmt(prob("baseline"), 1) + "% → " + fmt(prob("rotation"), 1) + "%";
      }
      if (el.matches("[data-search]")) {
        s.query = el.value;
        room.querySelector("[data-rows]").innerHTML = tableRows();
      }
      if (el.matches("[data-event]")) {
        stop();
        s.event = Number(el.value);
        paintEvent();
      }
      remembered = { ...s };
    }
    function onClick(e) {
      if (
        !inGraph &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        !e.altKey &&
        e.target.closest("[data-workspace-link]")
      ) {
        incomingGraphScenario = {
          pool: s.pool,
          a: s.a,
          b: s.b,
          minute: s.minute,
          metric: s.metric,
        };
      }
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-a") || b.hasAttribute("data-b")) {
        const observed = b.hasAttribute("data-a");
        const playersToChoose = observed
          ? players()
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name, "es"))
          : choices(A());
        window.FMFTwinPicker.open({
          trigger: b,
          players: playersToChoose,
          selectedId: observed ? s.a : s.b,
          title: observed
            ? t("Elegir jugador", "Choose a player")
            : t("Elegir relevo", "Choose a replacement"),
          competition: label(s.pool),
          roleName,
          onSelect(id) {
            b.value = id;
            b.dispatchEvent(new Event("change", { bubbles: true }));
          },
        });
      } else if (b.hasAttribute("data-target")) {
        const fromTable = Boolean(b.closest("table"));
        switchPlayer(b.dataset.target);
        if (fromTable) {
          room.querySelector("#tw-active").focus({ preventScroll: true });
          room
            .querySelector(".tw-workbench")
            .scrollIntoView({ block: "start" });
        } else room.querySelector("#tw-active").focus({ preventScroll: true });
      } else if (b.hasAttribute("data-linked")) {
        s.pool = b.dataset.squad;
        s.tab = "logs";
        switchPlayer(b.dataset.linked);
        room.querySelector("#tw-active").focus({ preventScroll: true });
        room.querySelector(".tw-workbench").scrollIntoView({ block: "start" });
      } else if (b.hasAttribute("data-mobile")) {
        s.mobile = b.dataset.mobile;
        mobilePane();
      } else if (b.hasAttribute("data-chart")) {
        s.visual = b.dataset.chart;
        paintEstimate();
        room
          .querySelector(`[data-chart="${s.visual}"]`)
          .focus({ preventScroll: true });
      } else if (b.hasAttribute("data-direction")) {
        s.incoming = b.dataset.direction === "in";
        renderViz();
        room
          .querySelector(`[data-direction="${b.dataset.direction}"]`)
          ?.focus({ preventScroll: true });
      } else if (b.hasAttribute("data-log")) {
        s.match = b.dataset.log;
        renderViz();
        room
          .querySelector(`[data-log="${b.dataset.log}"]`)
          ?.focus({ preventScroll: true });
      } else if (b.hasAttribute("data-tab")) {
        s.tab = b.dataset.tab;
        renderAudit();
      } else if (b.hasAttribute("data-export")) exportFile(b.dataset.export);
      else if (b.hasAttribute("data-play")) {
        if (timer) stop();
        else {
          const last = activeLog().events.length - 1;
          if (s.event >= last) s.event = 0;
          timer = setInterval(() => {
            s.event = Math.min(last, s.event + 1);
            if (s.event >= last) stop();
            paintEvent();
          }, 700);
        }
        paintEvent();
      }
      remembered = { ...s };
    }
    renderAll();
    room.ligaEvidence = () =>
      inGraph
        ? graph?.finding()
        : {
            title: A().name + " / " + B().name,
            observation: result.ok
              ? `${metricName()} (${s.minute}′), ${t("sin cambio", "no substitution")} ${magnitude(result.baseline.mean)}, ${t("con relevo", "with substitution")} ${magnitude(result.rotation.mean)}.`
              : t("Muestra insuficiente.", "Insufficient sample."),
            method:
              label(s.pool) +
              ", " +
              t(
                "simulación condicional para un puesto durante 90 minutos.",
                "conditional simulation of one position for 90 minutes.",
              ),
            url: availableSources()[0],
          };
    function storeDisclosure(event) {
      if (
        event.target.matches?.(".tw-forecast-detail") &&
        room.contains(event.target)
      )
        s.expandedForecast = event.target.open;
    }
    room.addEventListener("toggle", storeDisclosure, true);
    room.addEventListener("change", onChange);
    room.addEventListener("input", onInput);
    room.addEventListener("click", onClick);
    return () => {
      window.FMFTwinPicker.dismiss();
      if (graph) {
        graph();
        graph = null;
      }
      stop();
      remembered = { ...s };
      room.removeEventListener("toggle", storeDisclosure, true);
      room.removeEventListener("change", onChange);
      room.removeEventListener("input", onInput);
      room.removeEventListener("click", onClick);
    };
  };
})();
