(() => {
  "use strict";
  const { t, esc } = window.FMFClient;
  const key = (v) => String(v);
  const same = (a, b) => key(a) === key(b);
  const number = (n, places = 1) =>
    Number.isFinite(n)
      ? n.toLocaleString(window.IndiceI18n.locale, {
          maximumFractionDigits: places,
        })
      : "—";
  function magnitude(n) {
    if (!Number.isFinite(n)) return "—";
    const a = Math.abs(n);
    return a > 0 && a < 0.001
      ? "<" + number(0.001, 3)
      : number(a, a < 0.1 ? 3 : a < 1 ? 2 : 1);
  }
  const signed = (n) =>
    !Number.isFinite(n) ? "—" : (n > 0 ? "+" : n < 0 ? "−" : "") + magnitude(n);
  const role = (r) =>
    ({
      GK: t("Portero", "Goalkeeper"),
      DF: t("Defensa", "Defender"),
      MF: t("Medio", "Midfielder"),
      FW: t("Delantero", "Forward"),
    })[r] || t("Sin posición", "Unknown position");
  const edition = (p) =>
    ({
      fifa: t("México, Mundial 2026", "Mexico, 2026 World Cup"),
      events: t("México, Mundial 2018", "Mexico, 2018 World Cup"),
      chivas: "Guadalajara, Apertura 2026",
      tapatio: "Tapatío, Apertura 2026",
    })[p];
  const arrayId = (all, id) => all.find((p) => same(p.id, id));
  const numTag = (p) => esc(p.shirt ?? p.number ?? "–");
  const safeSource = (url, label) =>
    /^https?:\/\//.test(url || "")
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
      : esc(label);
  function coordinates(count) {
    if (count === 1)
      return [
        [0.32, 0.43],
        [0.72, 0.43],
      ];
    if (count === 2)
      return [
        [0.49, 0.46],
        [0.2, 0.26],
        [0.77, 0.67],
      ];
    if (count === 3)
      return [
        [0.5, 0.41],
        [0.2, 0.19],
        [0.8, 0.19],
        [0.5, 0.77],
      ];
    return [
      [0.5, 0.43],
      [0.2, 0.17],
      [0.8, 0.17],
      [0.8, 0.72],
      [0.2, 0.72],
    ];
  }
  function arc(from, to, offset, insetA, insetB) {
    const dx = to.x - from.x,
      dy = to.y - from.y,
      len = Math.max(1, Math.hypot(dx, dy));
    const cx = (from.x + to.x) / 2 - (offset * dy) / len,
      cy = (from.y + to.y) / 2 + (offset * dx) / len;
    const la = Math.hypot(cx - from.x, cy - from.y),
      lb = Math.hypot(cx - to.x, cy - to.y);
    return `M${from.x + ((cx - from.x) * insetA) / la} ${from.y + ((cy - from.y) * insetA) / la} Q${cx} ${cy} ${to.x + ((cx - to.x) * insetB) / lb} ${to.y + ((cy - to.y) * insetB) / lb}`;
  }
  function mount(host, config) {
    const api = window.FMFTwinGraphModel;
    const pool = config.pool;
    const roster = api.roster(pool);
    const saved = config.state?.pool === pool ? config.state : {};
    const first = arrayId(roster, config.anchor ?? saved.anchor) || roster[0];
    let s = {
      pool,
      candidates: [],
      selected: null,
      minute: config.minute ?? 60,
      metric: config.metric,
      layer: "all",
      chain: false,
      second: null,
      secondMinute: 75,
      edge: null,
      openEdge: false,
      ...saved,
      anchor: first.id,
    };
    let comparison,
      rotation,
      lastSize = null,
      closed = false,
      calcTimer = null;
    const optionsFor = () => api.candidates(pool, s.anchor);
    const anchor = () => arrayId(roster, s.anchor);
    const metrics = () =>
      window.FMFTwinModel.metrics(
        pool === "chivas" || pool === "tapatio" ? "club" : pool,
        anchor().role,
      );
    const metricLabel = () => {
      const m = metrics().find((m) => m.id === s.metric);
      return m ? t(m.es, m.en) : s.metric;
    };
    const selected = () =>
      comparison?.options?.find((o) => same(o.player.id, s.selected));
    const commit = () =>
      config.onState?.({ ...s, candidates: [...s.candidates] });
    function normalize() {
      const eligible = optionsFor(),
        ids = new Set(eligible.map((p) => key(p.id)));
      if (!Array.isArray(s.candidates)) s.candidates = [];
      s.candidates = [...new Set(s.candidates.map(key))]
        .filter((id) => ids.has(id))
        .slice(0, 4)
        .map((id) => arrayId(eligible, id).id);
      if (!s.candidates.length)
        s.candidates = api.suggest(pool, s.anchor, 3).map((p) => p.id);
      if (!s.candidates.some((id) => same(id, s.selected)))
        s.selected = s.candidates[0] ?? null;
      if (!metrics().some((m) => m.id === s.metric))
        s.metric = metrics()[0]?.id;
      if (!["all", "observed", "simulated"].includes(s.layer)) s.layer = "all";
      s.minute = Math.max(0, Math.min(90, Math.round(Number(s.minute) || 0)));
      if (s.minute >= 90 || s.candidates.length < 2) s.chain = false;
      if (
        !s.candidates.some((id) => same(id, s.second)) ||
        same(s.second, s.selected)
      )
        s.second = s.candidates.find((id) => !same(id, s.selected)) ?? null;
      s.secondMinute = Math.max(
        Math.min(90, s.minute + 1),
        Math.min(90, Math.round(Number(s.secondMinute) || 75)),
      );
    }
    function controls() {
      return `<div class="kg-toolbar"><div class="kg-field"><span>${t("Titular de referencia", "Reference starter")}</span><button type="button" class="kg-trigger" data-kg-anchor aria-haspopup="dialog"><strong>${esc(anchor().name)}</strong>${window.FMFTwinPicker.icon("switch")}</button></div>
        <label for="kg-metric">${t("Indicador del puesto", "Position metric")}<select id="kg-metric" data-kg-metric>${metrics()
          .map(
            (m) =>
              `<option value="${m.id}" ${s.metric === m.id ? "selected" : ""}>${esc(t(m.es, m.en))}</option>`,
          )
          .join("")}</select></label>
        <div class="kg-slider"><label for="kg-minute">${t("Primer cambio", "First substitution")} <output data-kg-clock for="kg-minute">${s.minute}′</output></label><input type="range" id="kg-minute" data-kg-minute min="0" max="90" step="1" value="${s.minute}"></div></div>`;
    }
    function shell() {
      host.innerHTML = `<div class="kg">${controls()}<div class="kg-work"><section class="kg-canvas"><div class="kg-canvas-head"><h2>${t("Conexiones del plantel", "Squad connections")}</h2><button type="button" data-kg-add class="kg-add" aria-haspopup="dialog">${t("Añadir jugador", "Add player")} <span aria-hidden="true">+</span></button></div><div class="kg-stage" data-kg-stage></div><div class="kg-layers" role="group" aria-label="${t("Capas de la red", "Network layers")}"></div><div class="kg-record-actions"><button type="button" class="kg-squad" data-kg-squad aria-haspopup="dialog">${t("Ver todo el plantel", "View the full squad")} <span aria-hidden="true">↗</span></button><div class="kg-edgelist" data-kg-edgelist></div></div></section><section class="kg-inspector" data-kg-inspector></section></div><section class="kg-comparisons" data-kg-comparisons></section></div>`;
      const slider = host.querySelector("[data-kg-minute]");
      slider.style.setProperty("--kg-percent", (s.minute / 90) * 100 + "%");
    }
    function layers() {
      host.querySelector(".kg-layers").innerHTML =
        `<span class="kg-layer-label">${t("Mostrar", "Show")}</span>${[
          ["all", t("Ambas capas", "Both layers")],
          [
            "observed",
            pool === "fifa"
              ? t("Pases registrados", "Recorded passes")
              : t("Partidos compartidos", "Shared appearances"),
          ],
          ["simulated", t("Cambios simulados", "Simulated changes")],
        ]
          .map(
            ([id, name]) =>
              `<button type="button" data-kg-layer="${id}" aria-pressed="${s.layer === id}">${id === "all" ? "" : `<i class="kg-stroke ${id}" aria-hidden="true"></i>`}${name}</button>`,
          )
          .join("")}`;
      const add = host.querySelector("[data-kg-add]");
      add.disabled =
        s.candidates.length >= 4 || optionsFor().length <= s.candidates.length;
      add.title =
        s.candidates.length >= 4
          ? t(
              "Quita un relevo para añadir otro (máximo cuatro).",
              "Remove a replacement to add another (maximum four).",
            )
          : "";
    }
    const edgeKey = (e) => [e.from, e.to].map(key).join(":");
    function paintEdges() {
      const box = host.querySelector("[data-kg-edgelist]");
      const edges = [...(comparison?.edges || [])].sort(
        (a, b) => b.value - a.value,
      );
      if (s.layer === "simulated" || !edges.length) {
        box.hidden = true;
        box.innerHTML = "";
        return;
      }
      box.hidden = false;
      const current = edges.find((e) => edgeKey(e) === s.edge) || edges[0];
      s.edge = edgeKey(current);
      const label = (e) =>
        arrayId(roster, e.from).name +
        (e.directed ? " → " : " / ") +
        arrayId(roster, e.to).name;
      const matchName = (m) =>
        m.opponent?.es ? t(m.opponent.es, m.opponent.en) : m.opponent || m.id;
      const units = current.directed
        ? t("pases registrados", "recorded passes")
        : t("partidos compartidos", "shared appearances");
      box.innerHTML = `<button type="button" data-kg-browse aria-expanded="${Boolean(s.openEdge)}">${s.openEdge ? t("Cerrar fichas de conexión", "Close connection records") : t("Ver fichas de conexión", "View connection records")} (${edges.length}) <span aria-hidden="true">${s.openEdge ? "−" : "+"}</span></button>
      ${s.openEdge ? `<div class="kg-edge-detail"><label>${t("Conexión registrada", "Observed connection")}<select data-kg-edge-choice>${edges.map((e) => `<option value="${esc(edgeKey(e))}" ${edgeKey(e) === s.edge ? "selected" : ""}>${esc(label(e))}</option>`).join("")}</select></label><p><strong>${number(current.value, 0)}</strong> ${units}</p><div class="kg-edge-matches">${current.matches.map((m) => safeSource(m.url, matchName(m) + " (" + m.date + (current.directed ? ", " + number(m.value, 0) + " " + t("pases", "passes") : "") + ")")).join(" ")}</div></div>` : ""}`;
    }
    function paintNetwork() {
      const stage = host.querySelector("[data-kg-stage]");
      if (!stage || !comparison?.ok) return;
      const width = stage.clientWidth || 600,
        height = stage.clientHeight || 310;
      lastSize = [width, height].join("/");
      const nodes = [anchor(), ...comparison.options.map((o) => o.player)],
        layout = coordinates(nodes.length - 1);
      const loc = new Map(
        nodes.map((p, i) => [
          key(p.id),
          {
            x: width * layout[i][0],
            y: height * layout[i][1],
            r: i === 0 ? 24 : 19,
          },
        ]),
      );
      const activeIds = new Set([
        key(s.anchor),
        key(s.selected),
        ...(s.chain ? [key(s.second)] : []),
      ]);
      const edges = comparison.edges || [],
        max = Math.max(1, ...edges.map((e) => e.value));
      const observed =
        s.layer === "simulated"
          ? ""
          : edges
              .map((e) => {
                const a = loc.get(key(e.from)),
                  b = loc.get(key(e.to));
                if (!a || !b) return "";
                const focus = s.openEdge
                  ? edgeKey(e) === s.edge
                  : activeIds.has(key(e.from)) && activeIds.has(key(e.to));
                const w = 1 + 4 * Math.sqrt(e.value / max);
                const line = arc(
                  a,
                  b,
                  e.directed ? Math.min(width * 0.047, 27) : 0,
                  a.r + 3,
                  b.r + 3,
                );
                return `<path class="kg-edge-hit" data-kg-edge="${esc(edgeKey(e))}" d="${line}" stroke="transparent" stroke-width="11"><title>${esc(arrayId(roster, e.from).name)} ${e.directed ? "→" : "/"} ${esc(arrayId(roster, e.to).name)} (${number(e.value, 0)})</title></path><path pointer-events="none" d="${line}" stroke="${focus ? "#91dbc4" : "#739d90"}" stroke-width="${w}" opacity="${focus ? 0.95 : 0.5}" ${e.directed ? 'marker-end="url(#kg-obs-tip)"' : ""}/>`;
              })
              .join("");
      let routes = comparison.options.map((o) => ({
        from: s.anchor,
        to: o.player.id,
        active: same(o.player.id, s.selected),
      }));
      if (s.chain)
        routes = [
          { from: s.anchor, to: s.selected, active: true },
          { from: s.selected, to: s.second, active: true },
        ];
      const sim =
        s.layer === "observed"
          ? ""
          : routes
              .map((e) => {
                const a = loc.get(key(e.from)),
                  b = loc.get(key(e.to));
                if (!a || !b) return "";
                const bend = s.chain
                  ? Math.min(52, width * 0.095)
                  : Math.min(width * 0.13, 72);
                return `<path d="${arc(a, b, bend, a.r + 4, b.r + 5)}" stroke="${e.active ? "#ffca65" : "#c1a15f"}" opacity="${e.active ? 1 : 0.66}" stroke-width="${e.active ? 2.1 : 1.6}" stroke-dasharray="5 5" marker-end="url(#kg-sim-tip)" pointer-events="none"/>`;
              })
              .join("");
      stage.innerHTML = `<svg aria-hidden="true" viewBox="0 0 ${width} ${height}"><defs><marker id="kg-obs-tip" markerWidth="7" markerHeight="7" refX="6" refY="3.5" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 7 3.5 0 7Z" fill="#91dbc4"/></marker><marker id="kg-sim-tip" markerWidth="8" markerHeight="8" refX="7" refY="4" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 8 4 0 8Z" fill="#ffca65"/></marker></defs><g fill="none">${observed}${sim}</g></svg>
        ${nodes
          .map((p, i) => {
            const a = i === 0,
              active = same(p.id, s.selected),
              next = s.chain && same(p.id, s.second);
            const tag = a
              ? t("Titular", "Starter")
              : s.chain
                ? active
                  ? `${s.minute}′`
                  : next
                    ? `${s.secondMinute}′`
                    : ""
                : s.layer === "observed"
                  ? role(p.role)
                  : signed(
                      comparison.options[i - 1].projection?.estimateDelta?.mean,
                    );
            return `<button type="button" data-kg-node="${esc(p.id)}" class="kg-node ${a ? "anchor" : ""} ${active || next ? "selected" : ""}" ${a ? 'aria-haspopup="dialog"' : `aria-pressed="${active}"`} aria-label="${esc(p.name + ", " + role(p.role) + (a ? ", " + t("cambiar titular", "change starter") : ", " + t("ver relevo", "inspect replacement")))}" style="left:${layout[i][0] * 100}%;top:${layout[i][1] * 100}%"><span class="kg-number">${numTag(p)}</span><span class="kg-node-label"><strong>${esc(p.name)}</strong>${tag ? `<small title="${a || s.chain || s.layer === "observed" ? "" : t("Diferencia media frente al titular", "Mean difference versus the starter")}">${tag}</small>` : ""}</span></button>`;
          })
          .join("")}`;
    }
    function totals(out) {
      return `<div class="kg-movement"><div><span>${t("Sin cambio", "No change")}</span><b>${magnitude(out.baseline.mean)}</b></div><span class="kg-move-arrow" aria-hidden="true">→</span><div><span>${s.chain ? t("Con dos cambios", "Two changes") : t("Con relevo", "With replacement")}</span><b>${magnitude(out.rotation.mean)}</b></div></div><p class="kg-delta"><strong>${signed(out.estimateDelta.mean)}</strong> ${t("de diferencia media", "mean difference")} <span>(${t("intervalo del 80%", "80% interval")} ${signed(out.estimateDelta.p10)} ${t("a", "to")} ${signed(out.estimateDelta.p90)})</span></p>`;
    }
    function relationship(o) {
      const r = o.relation,
        pass = r.kind === "passes";
      let title = pass
        ? t("Pases entre ambos", "Passes between players")
        : t("Partidos en los que jugaron ambos", "Matches both appeared in");
      let value = pass
        ? `${number(r.forward, 0)} ${t("del titular al relevo", "from starter to replacement")} / ${number(r.reverse, 0)} ${t("en sentido inverso", "in reverse")}`
        : `${number(r.shared, 0)} ${t("partidos", "matches")}`;
      return `<details class="kg-source"><summary><span>${title}</span><b>${pass ? number(r.forward + r.reverse, 0) : number(r.shared, 0)}</b></summary><p>${value}</p>
        ${
          r.matches?.length
            ? `<div class="kg-reports">${r.matches
                .map((m) => {
                  const matchName = m.opponent?.es
                    ? t(m.opponent.es, m.opponent.en)
                    : m.opponent || m.id;
                  return safeSource(m.url, `${matchName} (${m.date})`);
                })
                .join(" ")}</div>`
            : r.sourceUrl
              ? safeSource(r.sourceUrl, t("Fuente del plantel", "Squad source"))
              : ""
        }</details>`;
    }
    function inspect() {
      const box = host.querySelector("[data-kg-inspector]"),
        o = selected();
      if (!o) {
        box.innerHTML = `<p>${t("Elige un relevo para comparar el puesto.", "Choose a replacement to compare this position.")}</p>`;
        return;
      }
      const out = s.chain ? rotation : o.projection;
      const alternate = s.candidates.filter((id) => !same(id, s.selected));
      const chainAllowed = alternate.length > 0 && s.minute < 90;
      const path =
        s.chain && rotation?.ok
          ? `<div class="kg-timeline" aria-label="${t("Ocupación del puesto", "Playing time in the position")}">${rotation.stages
              .map((v, i) => {
                const p = arrayId(roster, v.id);
                return `<div class="seg-${i}"><small>${v.start}′–${v.end}′</small><strong>${esc(p?.name || v.id)}</strong></div>`;
              })
              .join("")}</div>`
          : "";
      box.innerHTML = `<div class="kg-inspect-head"><div><span>${s.chain ? t("Rotación de tres jugadores", "Three-player rotation") : t("Relevo seleccionado", "Selected replacement")}</span><h2>${esc(o.player.name)}</h2></div><button type="button" data-kg-remove title="${t("Quitar de la comparación", "Remove from comparison")}" aria-label="${esc(t("Quitar a ", "Remove ") + o.player.name)}" ${s.candidates.length <= 1 ? "disabled" : ""}>×</button></div>
        <p class="kg-person-meta">${role(o.player.role)}, ${number(o.player.minutes, 0)} ${t("minutos observados", "observed minutes")}</p>
        ${s.chain ? `<div class="kg-chain-controls"><label>${t("Segundo relevo", "Second replacement")}<select data-kg-second>${alternate.map((id) => `<option value="${esc(id)}" ${same(id, s.second) ? "selected" : ""}>${esc(arrayId(roster, id).name)}</option>`).join("")}</select></label><label>${t("Minuto", "Minute")}<input type="number" data-kg-next-minute min="${s.minute + 1}" max="90" step="1" value="${s.secondMinute}"></label></div>${path}` : ""}
        <div class="kg-statbox" data-kg-stat><h3>${esc(metricLabel())}</h3>${out?.ok ? totals(out) : `<p>${t("Datos insuficientes para estimar este relevo.", "Insufficient evidence to estimate this replacement.")}</p>`}</div>
        ${out?.ok && (s.chain ? out.stages.some((v) => v.priorOnly) : out.priorOnly.a || out.priorOnly.b) ? `<p class="kg-prior">${t("Para un jugador sin minutos, la tasa se estima con la referencia de su posición.", "For a player without observed minutes, the estimate uses the position reference.")}</p>` : ""}
        ${!s.chain ? relationship(o) : ""}
        <div class="kg-extra"><button data-kg-chain type="button" class="${s.chain ? "on" : ""}" aria-pressed="${s.chain}" ${!chainAllowed && !s.chain ? "disabled" : ""}>${s.chain ? t("Volver a un cambio", "Return to one change") : t("Probar un segundo cambio", "Test a second substitution")}</button>
        ${!s.chain ? `<button type="button" data-kg-inspect>${t("Abrir simulación individual", "Open individual simulation")} <span aria-hidden="true">↗</span></button>` : ""}</div>`;
    }
    function ranking() {
      const box = host.querySelector("[data-kg-comparisons]"),
        rows = [...(comparison?.options || [])].sort(
          (a, b) =>
            (b.projection?.estimateDelta?.mean ?? -Infinity) -
            (a.projection?.estimateDelta?.mean ?? -Infinity),
        );
      const extent =
        Math.max(
          0.01,
          ...rows.flatMap((o) =>
            o.projection.ok
              ? [
                  Math.abs(o.projection.estimateDelta.p10),
                  Math.abs(o.projection.estimateDelta.p90),
                  Math.abs(o.projection.estimateDelta.mean),
                ]
              : [],
          ),
        ) * 1.05;
      const x = (n) => Math.min(100, Math.max(0, 50 + (n * 50) / extent));
      box.innerHTML = `<div class="kg-rank-head"><div><h2>${t("Comparación de relevos", "Substitution comparison")}</h2><p>${esc(metricLabel())}. ${t("Cada alternativa ocupa el mismo puesto desde el minuto", "Each alternative fills the same position from minute")} ${s.minute}. ${t("Las barras muestran el intervalo del 80% de la diferencia media frente al titular.", "Bars show the 80% interval for the mean difference from the starter.")}</p></div><div class="kg-rank-actions"><button data-kg-share type="button">${t("Copiar enlace", "Copy scenario link")}</button><button data-kg-export type="button">${t("Descargar escenarios", "Download scenarios")} <span aria-hidden="true">↓</span></button></div></div><div data-kg-shared role="status" aria-live="polite"></div>
        <div class="kg-rank-cols" aria-hidden="true"><span>${t("Jugador", "Player")}</span><span>${t("Diferencia media", "Mean difference")}</span><span>${t("Menos", "Lower")} <i>0</i> ${t("Más", "Higher")}</span></div>
        ${rows
          .map((o) => {
            const d = o.projection.estimateDelta;
            return `<button class="kg-row" type="button" data-kg-row="${esc(o.player.id)}" aria-pressed="${same(o.player.id, s.selected)}"><span>${esc(o.player.name)}</span><b>${d ? signed(d.mean) : "—"}</b><span class="kg-range" aria-label="${d ? esc(t("Intervalo ", "Interval ") + signed(d.p10) + t(" a ", " to ") + signed(d.p90)) : ""}">${d ? `<i style="left:${x(d.p10)}%;width:${Math.max(0.8, x(d.p90) - x(d.p10))}%"></i><b style="left:${x(d.mean)}%"></b>` : ""}</span></button>`;
          })
          .join("")}
        <details class="kg-method"><summary>${t("Cómo leer la red y la simulación", "Reading the network and simulation")}</summary><p>${pool === "fifa" ? t("Las líneas continuas representan pases observados entre jugadores, con flecha hacia el receptor. Su grosor refleja el número de pases.", "Solid lines are observed passes between players. The arrow points to the receiver and the width reflects pass count.") : t("Las líneas continuas conectan a jugadores que participaron en los mismos partidos. Su grosor refleja el número de encuentros compartidos. Una aparición compartida puede corresponder a minutos distintos.", "Solid lines connect players who appeared in the same fixtures. Width reflects the number of shared appearances. They may have played at different times.")} ${t("La línea discontinua representa un relevo propuesto.", "A dashed line represents a proposed substitution.")}</p><p>${t("Cada escenario usa 4,000 réplicas sobre un puesto de 90 minutos, con la misma competición, indicador y titular. En la rotación, cada tramo tiene un solo jugador. Las conexiones observadas sirven para revisar antecedentes; no intervienen como efecto causal en el cálculo.", "Each scenario uses 4,000 draws for one 90-minute position, with the same competition, metric and starter. Each rotation segment has one player. Observed connections supply match history. The model estimates each player’s contribution from their own records and position reference.")}</p></details>`;
    }
    function compute() {
      clearTimeout(calcTimer);
      calcTimer = null;
      normalize();
      comparison = api.compare({
        pool,
        anchor: s.anchor,
        candidates: s.candidates,
        minute: s.minute,
        metric: s.metric,
        seed: 42,
        draws: 4000,
      });
      rotation = s.chain
        ? api.rotation({
            pool,
            anchor: s.anchor,
            stages: [
              { player: s.selected, minute: s.minute },
              { player: s.second, minute: s.secondMinute },
            ],
            metric: s.metric,
            seed: 42,
            draws: 4000,
          })
        : null;
      layers();
      paintEdges();
      paintNetwork();
      inspect();
      ranking();
      commit();
    }
    function redrawAnchor(id) {
      s.anchor = arrayId(roster, id).id;
      s.candidates = [];
      s.selected = null;
      s.chain = false;
      s.second = null;
      normalize();
      shell();
      compute();
      watch();
      config.onAnchor?.(s.anchor);
      host.querySelector("[data-kg-anchor]")?.focus({ preventScroll: true });
    }
    function choose(id) {
      if (!s.candidates.some((c) => same(id, c))) return;
      s.selected = arrayId(roster, id).id;
      if (s.chain) {
        compute();
        return;
      }
      paintNetwork();
      inspect();
      ranking();
      commit();
    }
    function picker(btn, mode) {
      const adding = mode === "add";
      const options = adding
        ? optionsFor().filter((p) => !s.candidates.some((id) => same(id, p.id)))
        : [...roster].sort((a, b) => a.name.localeCompare(b.name, "es"));
      window.FMFTwinPicker.open({
        trigger: btn,
        players: options,
        selectedId: adding ? null : s.anchor,
        title: adding
          ? t("Añadir un relevo", "Add a replacement")
          : t("Elegir titular", "Choose a starter"),
        competition: edition(pool),
        roleName: role,
        onSelect(id) {
          if (!adding) {
            redrawAnchor(id);
            return;
          }
          const p = arrayId(options, id);
          if (!p || s.candidates.length >= 4) return;
          s.candidates.push(p.id);
          s.selected = p.id;
          compute();
          host
            .querySelector(`[data-kg-node="${p.id}"]`)
            ?.focus({ preventScroll: true });
        },
      });
    }
    async function share() {
      if (calcTimer !== null) compute();
      const box = host.querySelector("[data-kg-shared]");
      const url = config.shareUrl?.({ ...s, candidates: [...s.candidates] });
      if (!box || !url) return;
      try {
        await navigator.clipboard.writeText(url);
        if (box.isConnected)
          box.textContent = t(
            "Enlace del escenario copiado.",
            "Scenario link copied.",
          );
      } catch {
        if (!box.isConnected) return;
        box.innerHTML = `<label>${t("Copia este enlace del escenario", "Copy this scenario link")}<input type="text" readonly value="${esc(url)}"></label>`;
        const field = box.querySelector("input");
        field.focus({ preventScroll: true });
        field.select();
      }
    }
    function exportFile() {
      if (calcTimer !== null) compute();
      const short = (p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        minutes: p.minutes,
      });
      const payload = {
        model: "FMFTwinModel",
        edition: pool,
        starter: short(anchor()),
        metric: s.metric,
        firstSubstitution: s.minute,
        seed: 42,
        draws: 4000,
        observedEdges: comparison.edges,
        alternatives: comparison.options.map((o) => ({
          player: short(o.player),
          relation: o.relation,
          estimate: o.projection,
        })),
        selected: s.selected,
        rotation: s.chain ? rotation : null,
      };
      window.LigaNav.download(
        `Indice-MX-${pool}-red.json`,
        JSON.stringify(payload, null, 2),
        "application/json",
      );
    }
    const click = (e) => {
      const hit = e.target.closest("[data-kg-edge]");
      if (hit && host.contains(hit)) {
        s.edge = hit.dataset.kgEdge;
        s.openEdge = true;
        paintEdges();
        paintNetwork();
        commit();
        return;
      }
      const b = e.target.closest("button");
      if (!b || !host.contains(b)) return;
      if (b.hasAttribute("data-kg-squad")) {
        window.FMFTwinSquadNetwork.open({
          trigger: b,
          pool,
          anchor: s.anchor,
          candidates: [...s.candidates],
          selected: s.selected,
          onAnchor: redrawAnchor,
          onCandidate(id) {
            const p = arrayId(optionsFor(), id);
            if (!p) return;
            if (!s.candidates.some((v) => same(v, id))) {
              if (s.candidates.length === 4)
                s.candidates = s.candidates.map((v) =>
                  same(v, s.selected) ? p.id : v,
                );
              else s.candidates.push(p.id);
            }
            s.selected = p.id;
            compute();
            host
              .querySelector(`[data-kg-node="${p.id}"]`)
              ?.focus({ preventScroll: true });
          },
        });
      } else if (b.hasAttribute("data-kg-browse")) {
        s.openEdge = !s.openEdge;
        paintEdges();
        paintNetwork();
        commit();
        host.querySelector("[data-kg-browse]")?.focus({ preventScroll: true });
      } else if (b.hasAttribute("data-kg-anchor")) picker(b, "anchor");
      else if (b.hasAttribute("data-kg-add")) picker(b, "add");
      else if (b.hasAttribute("data-kg-layer")) {
        s.layer = b.dataset.kgLayer;
        layers();
        paintEdges();
        paintNetwork();
        commit();
        host
          .querySelector(`[data-kg-layer="${s.layer}"]`)
          ?.focus({ preventScroll: true });
      } else if (
        b.hasAttribute("data-kg-node") ||
        b.hasAttribute("data-kg-row")
      ) {
        const id = b.dataset.kgNode ?? b.dataset.kgRow;
        if (same(id, s.anchor)) picker(b, "anchor");
        else {
          choose(id);
          host
            .querySelector(
              `[${b.hasAttribute("data-kg-node") ? "data-kg-node" : "data-kg-row"}="${id}"]`,
            )
            ?.focus({ preventScroll: true });
        }
      } else if (b.hasAttribute("data-kg-remove") && s.candidates.length > 1) {
        s.candidates = s.candidates.filter((id) => !same(id, s.selected));
        s.selected = s.candidates[0];
        compute();
        host.querySelector("[data-kg-add]")?.focus({ preventScroll: true });
      } else if (b.hasAttribute("data-kg-chain")) {
        s.chain = !s.chain;
        compute();
        host
          .querySelector(s.chain ? "[data-kg-second]" : "[data-kg-chain]")
          ?.focus({ preventScroll: true });
      } else if (b.hasAttribute("data-kg-inspect"))
        config.onInspect?.({
          pool,
          starter: s.anchor,
          replacement: s.selected,
          minute: s.minute,
          metric: s.metric,
        });
      else if (b.hasAttribute("data-kg-share")) void share();
      else if (b.hasAttribute("data-kg-export")) exportFile();
    };
    function time(el) {
      s.minute = Number(el.value);
      el.style.setProperty("--kg-percent", (s.minute / 90) * 100 + "%");
      host.querySelector("[data-kg-clock]").textContent = s.minute + "′";
    }
    const input = (e) => {
      if (e.target.matches("[data-kg-minute]")) {
        time(e.target);
        clearTimeout(calcTimer);
        calcTimer = setTimeout(compute, 65);
      }
    };
    const change = (e) => {
      const el = e.target;
      if (el.matches("[data-kg-edge-choice]")) {
        s.edge = el.value;
        paintEdges();
        paintNetwork();
        commit();
        host
          .querySelector("[data-kg-edge-choice]")
          ?.focus({ preventScroll: true });
        return;
      }
      if (el.matches("[data-kg-minute]")) {
        time(el);
        compute();
      } else if (el.matches("[data-kg-metric]")) {
        s.metric = el.value;
        compute();
      } else if (el.matches("[data-kg-second]")) {
        s.second = el.value;
        compute();
        host.querySelector("[data-kg-second]")?.focus({ preventScroll: true });
      } else if (el.matches("[data-kg-next-minute]")) {
        const v = el.valueAsNumber;
        if (Number.isInteger(v) && v > s.minute && v <= 90) s.secondMinute = v;
        compute();
        host
          .querySelector("[data-kg-next-minute]")
          ?.focus({ preventScroll: true });
      }
    };
    const observer = new ResizeObserver((entries) => {
      if (
        !closed &&
        entries.some((e) => e.target === host.querySelector("[data-kg-stage]"))
      ) {
        const stage = host.querySelector("[data-kg-stage]");
        if (lastSize !== [stage.clientWidth, stage.clientHeight].join("/"))
          paintNetwork();
      }
    });
    const watch = () => {
      observer.disconnect();
      observer.observe(host.querySelector("[data-kg-stage]"));
    };
    normalize();
    shell();
    compute();
    watch();
    host.addEventListener("click", click);
    host.addEventListener("input", input);
    host.addEventListener("change", change);
    function cleanup() {
      closed = true;
      window.FMFTwinSquadNetwork?.dismiss();
      clearTimeout(calcTimer);
      observer.disconnect();
      host.removeEventListener("click", click);
      host.removeEventListener("change", change);
      host.removeEventListener("input", input);
      window.FMFTwinPicker.dismiss();
    }
    cleanup.finding = () => {
      if (calcTimer !== null) compute();
      const o = selected(),
        out = s.chain ? rotation : o?.projection;
      const names = s.chain
        ? [anchor(), o?.player, arrayId(roster, s.second)]
        : [anchor(), o?.player];
      return {
        title: names
          .filter(Boolean)
          .map((p) => p.name)
          .join(" → "),
        observation: out?.ok
          ? `${metricLabel()}, ${s.minute}′${s.chain ? ", " + s.secondMinute + "′" : ""}. ${t("Diferencia esperada", "Expected difference")} ${signed(out.estimateDelta.mean)}.`
          : t("Datos insuficientes.", "Insufficient data."),
        method: `${edition(pool)}, ${t("4,000 simulaciones por escenario de 90 minutos.", "4,000 simulations per 90-minute scenario.")}`,
        url: o?.relation?.sourceUrl,
      };
    };
    return cleanup;
  }
  window.FMFTwinGraph = { mount };
})();
