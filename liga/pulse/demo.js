(() => {
  "use strict";
  const db = window.PULSE_DATA,
    available = db.rows.filter((r) => r.status === "ok");
  const source =
    "https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events";
  const nf = new Intl.NumberFormat("es-MX"),
    number = (n) => nf.format(n);
  const shortDay = (day) =>
    new Date(day + "T12:00:00Z")
      .toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
      .replaceAll(".", "");
  const norm = (v) =>
    String(v)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const esc = (v) => window.LigaNav.esc(v);
  const signed = (n) => (n > 0 ? "+" + n : String(n));
  const score = (a, b) => (a == null || b == null ? "s/m" : a + "–" + b);
  const style = { win: "#117e72", draw: "#edba56", loss: "#bf6855" };
  const eventName = {
    goal: "Gol",
    miss: "Penal fallado",
    sub: "Cambio",
    card: "Amarilla",
    red: "Roja",
    var: "VAR",
  };
  const detailName = {
    "Normal Goal": "Gol",
    "Own Goal": "Autogol",
    Penalty: "Gol de penal",
    "Yellow Card": "Amarilla",
    "Red Card": "Roja",
    "Missed Penalty": "Penal fallado",
    "Goal cancelled": "Gol anulado",
    "Goal Disallowed - offside": "Gol anulado · fuera de lugar",
    "Penalty confirmed": "Penal confirmado",
    "Penalty cancelled": "Penal anulado",
    "Card upgrade": "Revisión de tarjeta",
    "Goal confirmed": "Gol confirmado",
  };
  const eventLabel = (e) =>
    e[3] === "sub"
      ? "Cambio"
      : detailName[db.details[e[6]]] || db.details[e[6]] || eventName[e[3]];
  const getClock = (e) => e[0] + (e[1] ? "+" + e[1] : "") + "′";
  const csv = (q) => '"' + String(q ?? "").replaceAll('"', '""') + '"';
  const matrix = new Map();
  const lookup = new Map(db.rows.map((r) => [r.id, r]));
  for (const r of available) {
    const h = new Uint8Array(91),
      a = new Uint8Array(91);
    for (const e of r.events)
      if (e[3] === "goal" && e[0] <= 90) (e[2] === 0 ? h : a)[e[0]]++;
    for (let t = 1; t <= 90; t++) {
      h[t] += h[t - 1];
      a[t] += a[t - 1];
    }
    matrix.set(r.id, {
      h,
      a,
      outcome: r.ft[0] > r.ft[1] ? 0 : r.ft[0] === r.ft[1] ? 1 : 2,
    });
  }
  const searchFields = new Map(
    db.rows.map((r) => [
      r.id,
      norm(
        [
          r.id,
          r.h,
          r.a,
          r.v,
          r.ref,
          r.day,
          r.cut,
          r.year,
          ...r.events.flatMap((e) => [db.people[e[4]], db.people[e[5]]]),
        ].join(" "),
      ),
    ]),
  );
  const pct = (k, n, digits = 0) =>
    n
      ? ((100 * k) / n).toLocaleString("es-MX", {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }) + "%"
      : "—";
  function interval(k, n) {
    if (!n) return "—";
    const p = k / n,
      z = 1.96,
      den = 1 + (z * z) / n,
      mid = (p + (z * z) / (2 * n)) / den,
      span = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den;
    return (
      Math.round(100 * (mid - span)) +
      "–" +
      Math.round(100 * (mid + span)) +
      "%"
    );
  }
  function mount(root, initialId) {
    let match = lookup.get(Number(initialId)) || lookup.get(721873);
    if (match.status !== "ok") match = lookup.get(721873);
    let t = match.id === 721873 ? 44 : 45,
      offset = 0,
      clubOnly = false,
      playing = 0,
      series = [],
      eligible = [],
      cohort = [],
      eventFilter = "all",
      allMatches = false,
      searchPage = 0,
      analogsPage = 0,
      analogsOutcome = "all",
      activeEvent = null;
    root.innerHTML = `
<div class="mx-pulse">
<div class="mx-case-meta">
<span class="mx-id">Liga MX varonil</span>
<span id="mx-round">
</span>
<button data-act="search" class="mx-search">
<i aria-hidden="true">⌕</i> Buscar partido</button>
</div>
<div class="mx-case">
<div>
<h1>
<span id="mx-home">
</span> <span class="mx-score">
<strong id="mx-hs">
</strong>
<i>–</i>
<strong id="mx-as">
</strong>
</span> <span id="mx-away">
</span>
</h1>
<div class="mx-location" id="mx-place">
</div>
</div>
<div class="mx-mini">
<div id="mx-spark">
</div>
<div class="mx-final">
<span>Marcador final</span>
<b id="mx-ft">
</b>
</div>
</div>
</div>
<div class="mx-layout">
<div class="mx-chartboard">
<div class="mx-figure-title">
<div>
<div class="eyebrow">Historial de resultados</div>
<h2 id="mx-chart-title">El peso del marcador</h2>
</div>
<div class="mx-legend">
<span>
<i class="w">
</i>Gana local</span>
<span>
<i class="d">
</i>Empate</span>
<span>
<i class="l">
</i>Gana visita</span>
</div>
</div>
<p class="mx-caption" id="mx-caption">
</p>
<div class="mx-canvas-wrap">
<div id="mx-flow" role="img" aria-label="Área apilada con las frecuencias de victoria local, empate y victoria visitante a cada minuto">
</div>
<div id="mx-line" class="mx-cross">
<b>
</b>
</div>
</div>
<div class="mx-transport">
<button data-act="play" id="mx-play" title="Reproducir el partido" aria-label="Reproducir el partido">▶</button>
<label for="mx-minute">Minuto <output id="mx-clock">
</output>
</label>
<input type="range" id="mx-minute" min="0" max="90" step="1" aria-label="Minuto del partido">
<button data-act="prevgoal" class="mx-skip">‹ Gol</button>
<button data-act="nextgoal" class="mx-skip">Gol ›</button>
</div>
</div>
<aside class="mx-inspector">
<div class="mx-inspector-top">
<span class="eyebrow">En este minuto</span>
<b id="mx-pin">
</b>
</div>
<h3 id="mx-state">
</h3>
<div class="mx-chance">
<b id="mx-win">
</b>
<span>victorias<br>del local</span>
</div>
<div id="mx-n" class="mx-n">
</div>
<div class="mx-outcomes" id="mx-units">
</div>
<button type="button" data-act="wins" id="mx-which">
</button>
<div id="mx-results" class="mx-results">
</div>
<fieldset class="mx-test">
<legend>Simular diferencia del local</legend>
<div>
<button data-shift="-1">−1 gol</button>
<button data-shift="0">Observada</button>
<button data-shift="1">+1 gol</button>
</div>
</fieldset>
<label class="mx-check">
<input type="checkbox" id="mx-club"> Solo antecedentes de <span id="mx-club-name">
</span> como local</label>
</aside>
</div>
<section class="mx-sequence">
<div class="mx-section-title">
<div>
<div class="eyebrow">Registro de campo</div>
<h2>Secuencia del partido</h2>
</div>
<label>Eventos <select id="mx-event-filter">
<option value="all">Todos</option>
<option value="goal">Goles</option>
<option value="cards">Tarjetas</option>
<option value="sub">Cambios</option>
<option value="var">VAR</option>
</select>
</label>
</div>
<div id="mx-rail">
</div>
<div id="mx-event-note">
</div>
<details class="mx-detail">
<summary id="mx-detail-title">Acta de eventos</summary>
<div id="mx-details">
</div>
</details>
</section>
<section class="mx-analogs">
<div class="mx-section-title">
<div>
<div class="eyebrow">Evidencia del cálculo</div>
<h2 id="mx-cohort-title">Partidos comparables</h2>
</div>
<button data-act="csv" class="mx-btn">Descargar CSV ↓</button>
</div>
<div id="mx-cohort-desc">
</div>
<div class="mx-table-wrap">
<table>
<thead>
<tr>
<th>Fecha</th>
<th>Local</th>
<th>Visitante</th>
<th id="mx-at">Al corte</th>
<th>Final</th>
<th>
<label for="mx-outcome">Desenlace</label> <select id="mx-outcome" aria-label="Filtrar por desenlace">
<option value="all">Todos</option>
<option value="0">Victoria local</option>
<option value="1">Empate</option>
<option value="2">Victoria visita</option>
</select>
</th>
</tr>
</thead>
<tbody id="mx-examples">
</tbody>
</table>
</div>
<div id="mx-example-pages" class="mx-pages">
</div>
</section>
<details class="mx-method mx-detail">
<summary>Cómo se calculan las frecuencias y qué cubre el archivo</summary>
<p>En cada minuto buscamos partidos de fase regular anteriores a la fecha seleccionada con la misma diferencia de goles local menos visitante. Contamos sus resultados finales. El intervalo de Wilson del 95% describe la incertidumbre de la proporción observada. La comparación por club restringe la muestra a sus partidos en casa. Cada minuto puede reunir un grupo diferente.</p>
<p>Un gol al 45+ se contabiliza en el 45. El corte final agrupa el minuto 90 y todo su tiempo añadido. El acta conserva la marca exacta publicada. Las fechas se expresan en hora del centro de México. La simulación desplaza la diferencia de goles en todos los cortes, manteniendo los eventos del partido observado visibles.</p>
<p>El archivo reúne ${number(db.meta.fixtures)} fichas y ${number(db.meta.events)} eventos. ${number(db.meta.eligible)} partidos de fase regular tienen un registro que reproduce tanto el descanso como el final, sin resolución administrativa. Las 63 fichas sin marcador y las dos resoluciones administrativas quedan fuera de la comparación. Los jugadores y los árbitros se identifican tal como los nombró el proveedor. Los porcentajes representan frecuencias de la liga en cada situación. <a href="${source}" target="_blank" rel="noreferrer">Kaggle · eventos ↗</a> · <a href="https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022" target="_blank" rel="noreferrer">Kaggle · partidos ↗</a>
</p>
</details>
<dialog class="mx-dialog" id="mx-search-dialog">
<header>
<div>
<div class="eyebrow">Archivo Kaggle · Liga MX varonil</div>
<h2>Buscar partido</h2>
</div>
<button data-close aria-label="Cerrar">×</button>
</header>
<input id="mx-query" type="search" placeholder="Club, jugador, árbitro, estadio o fecha" aria-label="Buscar en el archivo">
<label class="mx-search-check">
<input type="checkbox" id="mx-all"> Incluir fichas sin comparación minuto a minuto</label>
<div id="mx-search-count">
</div>
<div id="mx-search-rows">
</div>
<div class="mx-pages" id="mx-search-pages">
</div>
</dialog>
</div>
`;
    const el = (id) => root.querySelector("#mx-" + id);
    const plot = echarts.init(el("flow"), null, { renderer: "canvas" });
    const rail = echarts.init(el("rail"), null, { renderer: "canvas" });
    let size = null;
    function recompute() {
      eligible = available.filter(
        (r) => r.day < match.day && (!clubOnly || r.h === match.h),
      );
      const active = matrix.get(match.id);
      series = Array.from({ length: 91 }, (_, m) => {
        const target = active.h[m] - active.a[m] + offset,
          counts = [0, 0, 0];
        for (const r of eligible) {
          const c = matrix.get(r.id);
          if (c.h[m] - c.a[m] === target) counts[c.outcome]++;
        }
        return { counts, total: counts[0] + counts[1] + counts[2] };
      });
    }
    const plotGrid = () => ({
      top: 24,
      bottom: 24,
      left: root.clientWidth < 480 ? 37 : 44,
      right: 13,
    });
    function drawFlow() {
      const grid = plotGrid();
      const tooltip = {
        trigger: "axis",
        confine: true,
        transitionDuration: 0,
        backgroundColor: "#fcfbf6",
        borderColor: "#567469",
        textStyle: { fontFamily: "DM Sans", color: "#193931", fontSize: 12 },
        formatter: (params) => {
          const at = Number(params[0]?.axisValue),
            sm = series[at];
          if (!sm) return "";
          return (
            "<b>" +
            at +
            "′ · " +
            number(sm.total) +
            " comparables</b><br>Gana local " +
            pct(sm.counts[0], sm.total, 1) +
            "<br>Empate " +
            pct(sm.counts[1], sm.total, 1) +
            "<br>Gana visita " +
            pct(sm.counts[2], sm.total, 1)
          );
        },
      };
      const c = [style.win, style.draw, style.loss];
      plot.setOption(
        {
          animation: false,
          grid,
          tooltip,
          textStyle: { fontFamily: "DM Sans" },
          xAxis: {
            type: "category",
            data: series.map((s, m) => String(m)),
            boundaryGap: false,
            axisLabel: {
              interval: (i) => i % 15 === 0,
              color: "#465b57",
              fontSize: 10,
              formatter: (v) => v + "′",
              hideOverlap: true,
            },
            axisLine: { lineStyle: { color: "#6e827b" } },
            axisTick: { show: false },
            splitLine: { show: false },
          },
          yAxis: {
            type: "value",
            min: 0,
            max: 100,
            interval: 25,
            axisLabel: {
              color: "#455e58",
              fontSize: 10,
              formatter: (v) => v + "%",
            },
            splitLine: { lineStyle: { color: "#d6dcd5", type: "dashed" } },
          },
          series: c.map((color, i) => ({
            type: "line",
            name: ["Gana local", "Empate", "Gana visita"][i],
            stack: "archive",
            data: series.map((s) =>
              s.total ? (100 * s.counts[i]) / s.total : null,
            ),
            step: "end",
            showSymbol: false,
            connectNulls: false,
            silent: true,
            lineStyle: { color: "#fcfbf6", width: 1 },
            areaStyle: { color, opacity: 1 },
            itemStyle: { color },
            emphasis: { disabled: true },
          })),
        },
        true,
      );
      crosshair();
    }
    function crosshair() {
      const px = plot.convertToPixel({ xAxisIndex: 0 }, t);
      if (!Number.isFinite(px)) return;
      const cross = el("line");
      cross.style.left = px + "px";
      cross.querySelector("b").textContent = t === 90 ? "FT" : t + "′";
      cross.classList.toggle("mx-near-end", t > 81);
    }
    function filterEvent(e) {
      return (
        eventFilter === "all" ||
        (eventFilter === "cards"
          ? ["card", "red"].includes(e[3])
          : e[3] === eventFilter)
      );
    }
    const railStyles = {
      goal: ["circle", "#117e72", 13],
      card: ["rect", "#b78815", 7],
      red: ["rect", "#bd4037", 8],
      sub: ["diamond", "#728781", 10],
      var: ["triangle", "#55477b", 11],
      miss: ["emptyCircle", "#953a3d", 12],
    };
    function drawRail() {
      const events = match.events.filter(filterEvent);
      const mobile = root.clientWidth < 520;
      const cluster = new Map();
      const bySide = events.map((e) => {
        const key = e[0] + "-" + e[2],
          index = cluster.get(key) || 0;
        cluster.set(key, index + 1);
        return {
          event: e,
          x: e[0],
          y:
            (e[2] === 0 ? 1 : 0) +
            (index ? 0.13 * Math.ceil(index / 2) * (index % 2 ? 1 : -1) : 0),
        };
      });
      rail.setOption(
        {
          animation: false,
          textStyle: { fontFamily: "DM Sans" },
          grid: { left: mobile ? 72 : 110, right: 19, top: 17, bottom: 22 },
          xAxis: {
            type: "value",
            min: 0,
            max: Math.max(90, ...events.map((e) => e[0])),
            interval: 15,
            axisLabel: {
              color: "#566b64",
              fontSize: 10,
              formatter: (v) => v + "′",
            },
            splitLine: { lineStyle: { color: "#d7ded6", type: "dashed" } },
            axisLine: { lineStyle: { color: "#a1b1a8" } },
            axisTick: { show: false },
          },
          yAxis: {
            type: "value",
            min: -0.5,
            max: 1.5,
            interval: 0.5,
            axisLabel: {
              formatter: (v) => (v === 0 ? match.a : v === 1 ? match.h : ""),
              width: mobile ? 66 : 105,
              overflow: "truncate",
              fontWeight: 600,
              color: "#314b44",
              fontSize: mobile ? 10 : 12,
            },
            splitLine: { show: false },
            axisTick: { show: false },
            axisLine: { show: false },
          },
          series: Object.entries(railStyles).map(
            ([key, [symbol, color, symbolSize]]) => ({
              type: "scatter",
              name: key,
              symbol,
              symbolSize,
              itemStyle: {
                color,
                opacity: 1,
                borderWidth: key === "goal" ? 2 : 0,
                borderColor: "#f6f5ef",
              },
              data: bySide
                .filter((p) => p.event[3] === key)
                .map((p) => ({
                  value: [p.x, p.y],
                  event: p.event,
                  label: {
                    show: key === "goal" && !mobile,
                    position: p.event[2] === 0 ? "top" : "bottom",
                    fontSize: 9,
                    fontWeight: 600,
                    color: "#20594f",
                    formatter: getClock(p.event),
                  },
                })),
              markLine:
                key === "goal"
                  ? {
                      symbol: "none",
                      silent: true,
                      label: { show: false },
                      lineStyle: { type: "solid", width: 1, color: "#b9c7bd" },
                      data: [{ yAxis: 1 }, { yAxis: 0 }],
                    }
                  : undefined,
            }),
          ),
        },
        true,
      );
    }
    function eventInfo() {
      const list = match.events.filter(filterEvent);
      const e =
        activeEvent && list.includes(activeEvent)
          ? activeEvent
          : list.filter((e) => e[0] <= t).at(-1);
      el("event-note").innerHTML = e
        ? "<b>" +
          getClock(e) +
          "</b><strong>" +
          esc(eventLabel(e)) +
          "</strong> " +
          esc(db.people[e[4]] || "Sin jugador registrado") +
          " <span>· " +
          esc(e[2] === 0 ? match.h : match.a) +
          (db.people[e[5]]
            ? " · " +
              (e[3] === "goal" ? "Asistencia: " : "") +
              esc(db.people[e[5]])
            : "") +
          "</span>"
        : "<span>Sin eventos de este tipo hasta el corte.</span>";
      el("detail-title").textContent = "Acta de eventos (" + list.length + ")";
      el("details").innerHTML =
        list
          .map(
            (e) =>
              '<button data-event="' +
              match.events.indexOf(e) +
              '"><b>' +
              getClock(e) +
              "</b><strong>" +
              esc(eventLabel(e)) +
              "</strong><span>" +
              esc(e[2] === 0 ? match.h : match.a) +
              "</span><span>" +
              esc(db.people[e[4]] || "—") +
              (db.people[e[5]] ? " / " + esc(db.people[e[5]]) : "") +
              "</span></button>",
          )
          .join("") || "<p>Sin registros de este tipo.</p>";
    }
    function pageButtons(id, page, total, per, key) {
      el(id).innerHTML =
        "<span>" +
        (total
          ? number(page * per + 1) +
            "–" +
            number(Math.min(total, (page + 1) * per)) +
            " de " +
            number(total)
          : "0 resultados") +
        '</span><button data-page="' +
        key +
        '" data-dir="-1" ' +
        (page === 0 ? "disabled" : "") +
        ' aria-label="Página anterior">‹</button><button data-page="' +
        key +
        '" data-dir="1" ' +
        ((page + 1) * per >= total ? "disabled" : "") +
        ' aria-label="Página siguiente">›</button>';
    }
    function showCohort() {
      const rows = cohort
        .filter(
          (r) =>
            analogsOutcome === "all" ||
            matrix.get(r.id).outcome === Number(analogsOutcome),
        )
        .slice()
        .reverse();
      el("examples").innerHTML =
        rows
          .slice(analogsPage * 6, analogsPage * 6 + 6)
          .map((r) => {
            const s = matrix.get(r.id);
            return (
              "<tr><td>" +
              shortDay(r.day) +
              "</td><td>" +
              esc(r.h) +
              "</td><td>" +
              esc(r.a) +
              "</td><td>" +
              score(s.h[t], s.a[t]) +
              "</td><td><b>" +
              score(...r.ft) +
              '</b></td><td><button data-match="' +
              r.id +
              '" title="Abrir este partido">' +
              ["Gana local", "Empate", "Gana visita"][s.outcome] +
              " ↗</button></td></tr>"
            );
          })
          .join("") ||
        '<tr><td colspan="6">No hay partidos que cumplan este filtro.</td></tr>';
      pageButtons("example-pages", analogsPage, rows.length, 6, "examples");
      el("at").textContent = "Al " + t + "′";
    }
    function pickTime(newTime, event = null) {
      t = Math.max(0, Math.min(90, Math.round(newTime)));
      activeEvent = event;
      analogsPage = 0;
      const actual = matrix.get(match.id),
        dif = actual.h[t] - actual.a[t] + offset,
        s = series[t],
        n = s.total,
        counts = s.counts;
      cohort = eligible.filter((r) => {
        const a = matrix.get(r.id);
        return a.h[t] - a.a[t] === dif;
      });
      el("hs").textContent = actual.h[t];
      el("as").textContent = actual.a[t];
      el("minute").value = t;
      el("clock").textContent = t === 90 ? "Final" : t + "′";
      el("pin").textContent = t === 90 ? "FT" : t + "′";
      el("state").textContent =
        (t === 90 ? "Final · " : "") +
        (offset ? "Escenario · " : "") +
        (dif === 0
          ? "Marcador empatado"
          : "Local " +
            (dif > 0 ? "arriba" : "abajo") +
            " por " +
            Math.abs(dif));
      el("win").textContent = pct(counts[0], n, 1);
      el("n").innerHTML =
        "<b>" +
        number(counts[0]) +
        " de " +
        number(n) +
        "</b> locales ganaron" +
        (n ? ". IC 95%: " + interval(counts[0], n) + "." : ".");
      // At high sample sizes each colored run is a share rather than a single match.
      const units = el("units");
      units.innerHTML = "";
      if (n <= 100) {
        units.className = "mx-outcomes mx-match-units";
        units.setAttribute("aria-label", n + " marcas, una por antecedente");
        for (const r of [...cohort].sort(
          (a, b) => matrix.get(a.id).outcome - matrix.get(b.id).outcome,
        )) {
          const mark = document.createElement("button"),
            s = matrix.get(r.id);
          mark.type = "button";
          mark.className = ["w", "d", "l"][s.outcome];
          mark.dataset.match = r.id;
          mark.title = r.h + " " + score(...r.ft) + " " + r.a + " · " + r.day;
          mark.setAttribute("aria-label", "Abrir " + mark.title);
          units.appendChild(mark);
        }
      } else {
        units.className = "mx-outcomes mx-share";
        units.setAttribute("aria-label", "Distribución de desenlaces");
        counts.forEach((k, i) => {
          const part = document.createElement("i");
          part.className = ["w", "d", "l"][i];
          part.style.width = (100 * k) / n + "%";
          units.appendChild(part);
        });
      }
      el("which").textContent =
        "Ver " +
        number(counts[0]) +
        (counts[0] === 1 ? " victoria local" : " victorias locales") +
        " ↘";
      el("which").disabled = !counts[0];
      el("results").innerHTML = ["Local", "Empate", "Visita"]
        .map(
          (name, i) =>
            '<div><i class="' +
            ["w", "d", "l"][i] +
            '"></i><span>' +
            name +
            "</span><b>" +
            pct(counts[i], n) +
            "</b></div>",
        )
        .join("");
      root
        .querySelectorAll("[data-shift]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", Number(b.dataset.shift) === offset),
        );
      root.querySelector('[data-act="prevgoal"]').disabled = !match.events.some(
        (e) => e[3] === "goal" && e[0] < t,
      );
      root.querySelector('[data-act="nextgoal"]').disabled = !match.events.some(
        (e) => e[3] === "goal" && e[0] > t && e[0] <= 90,
      );
      el("cohort-desc").textContent =
        number(n) +
        " partidos anteriores al " +
        shortDay(match.day) +
        " con diferencia local de " +
        signed(dif) +
        " al " +
        t +
        "′." +
        (n > 0 && n < 25 ? " Muestra pequeña." : "");
      el("caption").textContent =
        "Desenlaces de partidos anteriores con la misma diferencia de goles en cada minuto." +
        (offset ? " Escenario: " + signed(offset) + " gol para el local." : "");
      showCohort();
      crosshair();
      eventInfo();
    }
    function stop() {
      if (playing) clearInterval(playing);
      playing = 0;
      el("play").textContent = "▶";
      el("play").setAttribute("aria-label", "Reproducir el partido");
      el("play").title = "Reproducir el partido";
    }
    function sparkline() {
      const game = matrix.get(match.id),
        diff = Array.from({ length: 91 }, (_, m) => game.h[m] - game.a[m]);
      const lo = Math.min(-1, ...diff),
        hi = Math.max(1, ...diff),
        px = (m) => 4 + m * 1.75,
        py = (d) => 35 - (30 * (d - lo)) / (hi - lo);
      let path = "M4 " + py(diff[0]),
        markers = "";
      for (let m = 1; m < 91; m++) {
        if (diff[m] !== diff[m - 1]) {
          path += " H" + px(m) + " V" + py(diff[m]);
          markers +=
            '<circle cx="' +
            px(m) +
            '" cy="' +
            py(diff[m]) +
            '" r="2.5" fill="#b57b1a"/>';
        }
      }
      path += " H" + px(90);
      el("spark").innerHTML =
        '<svg viewBox="0 0 170 42" aria-label="Diferencia de goles del local durante el partido" role="img"><path d="M4 ' +
        py(0) +
        ' H162" stroke="#a9b7aa" stroke-dasharray="2 3" fill="none"/><path d="' +
        path +
        '" stroke="#147668" fill="none" stroke-width="2.3"/>' +
        markers +
        "</svg><small>Diferencia de goles · 0–90′</small>";
    }
    function initialize() {
      el("home").textContent = match.h;
      el("away").textContent = match.a;
      el("round").textContent =
        match.cut + " " + match.year + "  /  Jornada " + match.round;
      el("place").textContent =
        shortDay(match.day) +
        "   ·   " +
        (match.v === "Estadio Olímpico de Universitario"
          ? "Estadio Olímpico Universitario"
          : match.v || "Sede sin registrar");
      el("ft").textContent = score(...match.ft);
      el("club-name").textContent = match.h;
      el("chart-title").textContent =
        match.id === 721873 ? "La remontada de Pumas" : "El peso del marcador";
      sparkline();
      recompute();
      drawFlow();
      drawRail();
      pickTime(t);
    }
    function searchResults() {
      const words = norm(el("query").value).trim().split(/\s+/).filter(Boolean);
      const found = (allMatches ? db.rows : available)
        .filter((r) => words.every((w) => searchFields.get(r.id).includes(w)))
        .slice()
        .reverse();
      el("search-count").textContent =
        number(found.length) +
        (allMatches ? " fichas" : " partidos con secuencia validada");
      el("search-rows").innerHTML =
        found
          .slice(searchPage * 9, searchPage * 9 + 9)
          .map(
            (r) =>
              '<div class="mx-archive-item"><div><b>' +
              esc(r.h) +
              " " +
              score(...r.ft) +
              " " +
              esc(r.a) +
              "</b><small>" +
              shortDay(r.day) +
              " · " +
              esc(r.cut) +
              " " +
              r.year +
              " · " +
              esc(r.v || "Sede sin registrar") +
              "</small></div>" +
              (r.status === "ok"
                ? '<button data-match="' + r.id + '">Abrir ↗</button>'
                : '<button data-record="' + r.id + '">Ficha ↗</button>') +
              "</div>",
          )
          .join("") || "<p>Sin coincidencias.</p>";
      pageButtons("search-pages", searchPage, found.length, 9, "archive");
    }
    function openMatch(id) {
      if (el("search-dialog").open) el("search-dialog").close();
      if (id === match.id) return;
      window.LigaNav.pulse(id);
    }
    function onClick(ev) {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-close")) {
        el("search-dialog").close();
        return;
      }
      if (b.dataset.match) {
        openMatch(Number(b.dataset.match));
        return;
      }
      if (b.dataset.record) {
        const r = lookup.get(Number(b.dataset.record));
        b.parentNode.insertAdjacentHTML(
          "afterend",
          '<p class="mx-record"><b>' +
            shortDay(r.day) +
            "</b> · Árbitro: " +
            esc(r.ref || "Sin registrar") +
            " · Descanso: " +
            esc(r.ht.map((x) => x ?? "—").join("–")) +
            " · " +
            r.events.length +
            " eventos · " +
            ({
              unplayed: "Programado sin marcador",
              award:
                "Resolución administrativa; la ficha conserva el registro de campo",
              post: "Fase eliminatoria",
              missing: "Sin acta de eventos",
              half: "Descanso sin concordancia",
              score: "Final sin concordancia",
              team: "Equipo sin concordancia",
            }[r.status] || "") +
            "</p>",
        );
        b.disabled = true;
        return;
      }
      if (b.dataset.page) {
        if (b.dataset.page === "archive") {
          searchPage += Number(b.dataset.dir);
          searchResults();
        } else {
          analogsPage += Number(b.dataset.dir);
          showCohort();
        }
        return;
      }
      if (b.dataset.event !== undefined) {
        const e = match.events[Number(b.dataset.event)];
        stop();
        pickTime(e[0], e);
        return;
      }
      if (b.dataset.shift !== undefined) {
        offset = Number(b.dataset.shift);
        recompute();
        drawFlow();
        pickTime(t);
        return;
      }
      switch (b.dataset.act) {
        case "wins":
          stop();
          analogsOutcome = "0";
          analogsPage = 0;
          el("outcome").value = "0";
          showCohort();
          el("cohort-title").scrollIntoView({ block: "start" });
          break;
        case "search":
          stop();
          el("search-dialog").showModal();
          el("query").focus();
          searchResults();
          break;
        case "play":
          if (playing) {
            stop();
            break;
          }
          if (t === 90) pickTime(0);
          el("play").textContent = "Ⅱ";
          el("play").title = "Pausar";
          el("play").setAttribute("aria-label", "Pausar");
          playing = setInterval(() => {
            pickTime(t + 1);
            if (t === 90) stop();
          }, 310);
          break;
        case "prevgoal":
        case "nextgoal": {
          stop();
          const goals = match.events.filter(
            (e) => e[3] === "goal" && e[0] <= 90,
          );
          const e =
            b.dataset.act === "prevgoal"
              ? goals.filter((e) => e[0] < t).at(-1)
              : goals.find((e) => e[0] > t);
          if (e) pickTime(e[0], e);
          break;
        }
        case "csv": {
          const out = cohort
            .filter(
              (r) =>
                analogsOutcome === "all" ||
                matrix.get(r.id).outcome === Number(analogsOutcome),
            )
            .map((r) => {
              const s = matrix.get(r.id);
              return [
                r.id,
                r.day,
                r.h,
                r.a,
                t,
                s.h[t],
                s.a[t],
                ...r.ft,
                offset,
              ];
            });
          window.LigaNav.download(
            "comparables-" + match.id + "-" + t + "min.csv",
            "\uFEFF" +
              [
                [
                  "id",
                  "fecha",
                  "local",
                  "visitante",
                  "minuto",
                  "goles_local_corte",
                  "goles_visita_corte",
                  "goles_local_final",
                  "goles_visita_final",
                  "ajuste_escenario",
                ],
                ...out,
              ]
                .map((row) => row.map(csv).join(","))
                .join("\r\n"),
            "text/csv;charset=utf-8",
          );
          break;
        }
      }
    }
    function onInput(ev) {
      if (ev.target === el("minute")) {
        stop();
        pickTime(Number(ev.target.value));
      }
      if (ev.target === el("query")) {
        searchPage = 0;
        searchResults();
      }
    }
    function onChange(ev) {
      if (ev.target === el("club")) {
        clubOnly = ev.target.checked;
        recompute();
        drawFlow();
        pickTime(t);
      }
      if (ev.target === el("event-filter")) {
        eventFilter = ev.target.value;
        drawRail();
        eventInfo();
      }
      if (ev.target === el("all")) {
        allMatches = ev.target.checked;
        searchPage = 0;
        searchResults();
      }
      if (ev.target === el("outcome")) {
        analogsOutcome = ev.target.value;
        analogsPage = 0;
        showCohort();
      }
    }
    plot.getZr().on("click", (e) => {
      const coord = plot.convertFromPixel({ xAxisIndex: 0 }, e.offsetX);
      if (Number.isFinite(coord)) {
        stop();
        pickTime(coord);
      }
    });
    rail.on("click", (e) => {
      if (e.data?.event) {
        stop();
        pickTime(e.data.event[0], e.data.event);
      }
    });
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onChange);
    initialize();
    let mounted = true;
    const resize = () => {
      if (!mounted || !root.isConnected) return;
      plot.resize();
      rail.resize();
      drawFlow();
      drawRail();
    };
    size = new ResizeObserver(resize);
    size.observe(el("flow"));
    size.observe(el("rail"));
    document.fonts?.ready.then(resize);
    root.ligaEvidence = () => {
      const s = series[t],
        a = matrix.get(match.id);
      return {
        title:
          match.h +
          " – " +
          match.a +
          " · " +
          shortDay(match.day) +
          " · " +
          t +
          "′",
        observation:
          "Marcador observado " +
          score(a.h[t], a.a[t]) +
          ". Diferencia local analizada " +
          signed(a.h[t] - a.a[t] + offset) +
          ". " +
          s.counts[0] +
          " de " +
          s.total +
          " locales comparables ganaron (" +
          pct(s.counts[0], s.total, 1) +
          ").",
        method:
          "Comparables de fase regular anteriores a la fecha del encuentro, con actas conciliadas al descanso y al final, excluyendo resoluciones administrativas." +
          (clubOnly ? " Filtro de local: " + match.h + "." : ""),
        url: source,
      };
    };
    return () => {
      mounted = false;
      stop();
      size.disconnect();
      plot.dispose();
      rail.dispose();
      root.removeEventListener("click", onClick);
      root.removeEventListener("input", onInput);
      root.removeEventListener("change", onChange);
      delete root.ligaEvidence;
    };
  }
  window.LigaModules = window.LigaModules || {};
  window.LigaModules.pulse = mount;
})();
