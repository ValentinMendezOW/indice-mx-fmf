(() => {
  const originalMap = window.LigaModules.archive;
  window.LigaModules.archive = window.IndiceDemoRenderer(function (tr) {
  const dataset = window.LIGA_HOLDOUT;
  const number = (n) => n.toLocaleString(tr("es-MX", "en-US"));
  const name = (id) => window.LIGA_DATA.clubs[id]?.name || id;
  const esc = (s) => window.LigaNav.esc(s);
  const pal = ["#14766f", "#c08316", "#ac584b"];
  const median = (values) => {
    const v = [...values].sort((a, b) => a - b),
      k = Math.floor(v.length / 2);
    return v.length ? (v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2) : 0;
  };
  function attendance(host, previous) {
    let tour = "",
      home = "",
      threshold = 25000,
      selected = "",
      page = 0;
    host.innerHTML =
      `<div class="att-controls"><label>${tr("Torneo", "Tournament")} <select data-att-tour><option value="">${tr("Tres torneos", "Three tournaments")}</option>` +
      dataset.sources
        .map(
          (s) => '<option value="' + s.id + '">' + esc(s.label) + "</option>",
        )
        .join("") +
      `</select></label><label>${tr("Club local", "Home club")} <select data-att-home><option value="">${tr("Toda la liga", "Entire league")}</option>` +
      [...new Set(dataset.matches.map((g) => g.home))]
        .sort((a, b) => name(a).localeCompare(name(b), tr("es", "en")))
        .map(
          (id) => '<option value="' + id + '">' + esc(name(id)) + "</option>",
        )
        .join("") +
      `</select></label><span data-att-coverage></span></div><div class="att-grid"><section class="att-board"><div class="eyebrow">${tr("Asistencia registrada en fase regular", "Recorded regular-season attendance")}</div><h2>${tr("Las gradas, partido a partido", "Crowds, match by match")}</h2><p>${tr("Cada punto es un partido en casa. La marca oscura señala la mediana del club.", "Each point is a home match. The dark mark shows the club median.")}</p><div class="att-legend">` +
      dataset.sources
        .map(
          (s, i) =>
            '<span><i style="background:' +
            pal[i] +
            '"></i>' +
            esc(s.label) +
            "</span>",
        )
        .join("") +
      `</div><div data-att-chart></div></section><aside><div class="eyebrow">${tr("Umbral de asistencia", "Attendance threshold")}</div><h3>${tr("¿Cuántos partidos lo alcanzaron?", "How many matches reached it?")}</h3><div class="att-metric"><b data-att-above></b><span data-att-of></span></div><label for="att-threshold">${tr("Personas por partido", "People per match")} <strong data-att-threshold></strong></label><input type="range" id="att-threshold" min="0" max="80000" step="1000"><p data-att-percent></p><hr><span class="eyebrow">${tr("Partido seleccionado", "Selected match")}</span><h4 data-att-match></h4><div data-att-venue></div><b data-att-people></b><a data-att-report target="_blank" rel="noopener">${tr("Abrir informe arbitral ↗", "Open referee report ↗")}</a></aside></div><section class="att-rows"><header><div class="eyebrow">${tr("Detalle del umbral", "Threshold breakdown")}</div><h2>${tr("Partidos con mayor asistencia", "Highest-attendance matches")}</h2></header><div data-att-table></div><div data-att-pages></div></section><details class="mx-detail"><summary>${tr("Fuente, cobertura y límites", "Source, coverage and limitations")}</summary><p>${tr("Los 459 partidos pertenecen a las fases regulares de Apertura 2025, Clausura 2026 y Apertura 2026. Hay 458 cifras de asistencia publicadas. Un partido a puerta cerrada cuenta como cero. La observación sin cifra queda fuera del cálculo. Las entradas se suman por partido y una persona puede aparecer varias veces. La sede corresponde al estadio reportado en la ficha de cada encuentro.", "These 459 regular-season fixtures span Apertura 2025, Clausura 2026 and Apertura 2026. Attendance is published for 458. A match played behind closed doors counts as zero. A missing figure is excluded. Attendance is summed by match and can include repeat visitors. Venues are the stadiums reported in each fixture record.")}</p><p>` +
      dataset.sources
        .map(
          (s) =>
            '<a target="_blank" rel="noopener" href="' +
            esc(s.url) +
            '">' +
            esc(s.label) +
            "</a>",
        )
        .join(", ") +
      `. ${tr("Tablas de los colaboradores de Wikipedia en español bajo licencia", "Tables by Spanish Wikipedia contributors licensed under")} <a target="_blank" rel="noopener" href="` +
      esc(dataset.license.url) +
      '">' +
      esc(dataset.license.name) +
      tr("</a>. Adaptación de los registros publicados de jornada, fecha, estadio, asistencia y marcador.</p></details>", "</a>. Adapted from published matchday, date, stadium, attendance and result records.</p></details>");
    const q = (k) => host.querySelector("[data-att-" + k + "]");
    const chart = echarts.init(q("chart"));
    let scope = [],
      valid = [],
      ordered = [],
      met = [];
    function updateSelection() {
      const g = valid.find((m) => m.id === selected);
      if (!g) {
        q("match").textContent = tr("Sin partido", "No match");
        q("venue").textContent = "";
        q("people").textContent = "";
        q("report").hidden = true;
        return;
      }
      q("match").textContent =
        name(g.home) + " " + g.gh + "–" + g.ga + " " + name(g.away);
      q("venue").textContent = g.date + ", " + g.venue;
      q("people").textContent = number(g.attendance) + tr(" asistentes", " attendees");
      q("report").hidden = !g.report;
      q("report").href = g.report || "#";
    }
    function table() {
      const start = page * 5;
      q("table").innerHTML = met.length
        ? `<div class="att-table-wrap"><table><thead><tr><th>${tr("Fecha", "Date")}</th><th>${tr("Local", "Home")}</th><th>${tr("Visita", "Away")}</th><th>${tr("Estadio", "Stadium")}</th><th>${tr("Asistencia", "Attendance")}</th></tr></thead><tbody>` +
          met
            .slice(start, start + 5)
            .map(
              (g) =>
                "<tr><td>" +
                esc(g.date) +
                "</td><td>" +
                esc(name(g.home)) +
                "</td><td>" +
                esc(name(g.away)) +
                "</td><td>" +
                esc(g.venue) +
                '</td><td><button data-att-id="' +
                g.id +
                '">' +
                number(g.attendance) +
                " ↗</button></td></tr>",
            )
            .join("") +
          "</tbody></table></div>"
        : `<p>${tr("Ningún partido del corte alcanzó ese umbral.", "No match in this selection reached the threshold.")}</p>`;
      q("pages").innerHTML =
        "<span>" +
        number(met.length) +
        ` ${tr("partidos", "matches")}</span><button type="button" data-att-page="-1" ` +
        (page === 0 ? "disabled" : "") +
        ` aria-label="${tr("Página anterior", "Previous page")}">‹</button><button type="button" data-att-page="1" ` +
        (start + 5 >= met.length ? "disabled" : "") +
        ` aria-label="${tr("Página siguiente", "Next page")}">›</button>`;
    }
    function updateThreshold() {
      met = valid
        .filter((g) => g.attendance >= threshold)
        .sort(
          (a, b) => b.attendance - a.attendance || b.date.localeCompare(a.date),
        );
      page = 0;
      q("threshold").textContent = number(threshold);
      q("above").textContent = number(met.length);
      q("of").textContent = tr("de ", "of ") + number(valid.length) + tr(" partidos", " matches");
      q("percent").textContent =
        (valid.length ? ((100 * met.length) / valid.length).toFixed(1) : "0") +
        tr("% alcanzó el umbral. Mediana del corte: ", "% reached the threshold. Median in this selection: ") +
        number(Math.round(median(valid.map((g) => g.attendance)))) +
        tr(" asistentes.", " attendees.");
      chart.setOption({
        series: [
          {
            id: tr("medianas", "medians"),
            markLine: {
              data: [{ xAxis: threshold }],
              symbol: "none",
              lineStyle: { type: "dashed", width: 1.5, color: "#3c5048" },
              label: {
                show: true,
                position: "insideEndTop",
                color: "#263f37",
                formatter: number(threshold),
                fontSize: 10,
              },
            },
          },
        ],
      });
      table();
    }
    function graph() {
      const small = host.clientWidth < 680;
      scope = dataset.matches.filter(
        (g) => (!tour || tour === g.tournament) && (!home || home === g.home),
      );
      valid = scope.filter((g) => Number.isInteger(g.attendance));
      const groups = new Map();
      for (const g of valid) {
        if (!groups.has(g.home)) groups.set(g.home, []);
        groups.get(g.home).push(g.attendance);
      }
      ordered = [...groups.keys()].sort(
        (a, b) => median(groups.get(b)) - median(groups.get(a)),
      );
      q("coverage").textContent =
        number(valid.length) +
        tr(" asistencias publicadas de ", " attendance figures published across ") +
        number(scope.length) +
        tr(" fichas", " records");
      if (!valid.some((g) => g.id === selected))
        selected =
          valid.slice().sort((a, b) => b.attendance - a.attendance)[0]?.id ||
          "";
      q("chart").style.height =
        Math.max(145, ordered.length * (small ? 21 : 23) + 57) + "px";
      chart.resize();
      const series = dataset.sources.map((s, i) => ({
        id: s.id,
        name: s.label,
        type: "scatter",
        symbol: ["circle", "diamond", "triangle"][i],
        symbolSize: small ? 6 : 9,
        itemStyle: { color: pal[i], opacity: 0.72 },
        data: valid
          .filter((g) => g.tournament === s.id)
          .map((g) => ({
            value: [
              g.attendance,
              ordered.indexOf(g.home) + ((+g.round % 5) - 2) * 0.075,
            ],
            matchId: g.id,
            game: g,
          })),
      }));
      series.push({
        id: tr("medianas", "medians"),
        name: tr("Mediana", "Median"),
        type: "scatter",
        symbol: "rect",
        symbolSize: [3, 13],
        silent: true,
        itemStyle: { color: "#213b34", opacity: 1 },
        data: ordered.map((id, i) => [median(groups.get(id)), i]),
      });
      chart.setOption(
        {
          animation: false,
          grid: { left: small ? 83 : 133, right: 17, top: 21, bottom: 28 },
          tooltip: {
            trigger: "item",
            confine: true,
            formatter: (p) => {
              const g = p.data.game;
              return g
                ? "<b>" +
                    esc(name(g.home) + " – " + name(g.away)) +
                    "</b><br>" +
                    esc(g.date + ", " + g.venue) +
                    "<br>" +
                    number(g.attendance) +
                    tr(" asistentes", " attendees")
                : "";
            },
          },
          textStyle: { fontFamily: "DM Sans" },
          xAxis: {
            type: "value",
            min: 0,
            max: Math.max(
              80000,
              Math.ceil(
                Math.max(1, ...valid.map((g) => g.attendance)) / 10000,
              ) * 10000,
            ),
            interval: small ? 20000 : 10000,
            axisLine: { onZero: false },
            axisLabel: {
              fontSize: 10,
              color: "#4a6057",
              formatter: (v) => (v === 0 ? "0" : v / 1000 + tr(" mil", " k")),
            },
            splitLine: { lineStyle: { color: "#d6dfd4", type: "dashed" } },
          },
          yAxis: {
            type: "value",
            inverse: true,
            min: -0.5,
            max: Math.max(0.5, ordered.length - 0.5),
            interval: 0.5,
            axisLine: { show: false },
            axisTick: { show: false },
            axisLabel: {
              fontWeight: 600,
              fontSize: small ? 9 : 11,
              width: small ? 76 : 124,
              overflow: "truncate",
              color: "#304c41",
              formatter: (v) =>
                Number.isInteger(v) && ordered[v] ? name(ordered[v]) : "",
            },
            splitLine: { show: false },
          },
          series,
        },
        true,
      );
      updateSelection();
      updateThreshold();
    }
    function change(e) {
      if (e.target === q("tour")) {
        tour = e.target.value;
        graph();
      }
      if (e.target === q("home")) {
        home = e.target.value;
        graph();
      }
    }
    function scrub(e) {
      if (e.target.id === "att-threshold") {
        threshold = +e.target.value;
        updateThreshold();
      }
    }
    function click(e) {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.attPage) {
        page += +b.dataset.attPage;
        table();
      }
      if (b.dataset.attId) {
        selected = b.dataset.attId;
        updateSelection();
      }
    }
    chart.on("click", (p) => {
      if (p.data.matchId) {
        selected = p.data.matchId;
        updateSelection();
      }
    });
    host.addEventListener("change", change);
    host.addEventListener("input", scrub);
    host.addEventListener("click", click);
    if (previous) {
      ({tour,home,threshold,selected,page} = previous);
      q("tour").value = tour;
      q("home").value = home;
    }
    host.demoScenario = () => ({tour,home,threshold,selected,page});
    host.querySelector("#att-threshold").value = threshold;
    graph();
    let width = host.clientWidth;
    const obs = new ResizeObserver(() => {
      if (host.clientWidth !== width) {
        width = host.clientWidth;
        graph();
      }
    });
    obs.observe(host);
    host.ligaEvidence = () => {
      const example = valid.find((match) => match.id === selected);
      return {
        title:
          tr("Asistencia en partidos de ", "Attendance at matches involving ") +
          (home ? name(home) : "Liga MX") +
          ", " +
          (dataset.sources.find((s) => s.id === tour)?.label || "2025–26"),
        observation:
          number(met.length) +
          tr(" de ", " of ") +
          number(valid.length) +
          tr(" partidos con asistencia publicada alcanzaron ", " matches with published attendance reached ") +
          number(threshold) +
          tr(" asistentes. ", " attendees. ") +
          (example
            ? name(example.home) +
              " vs. " +
              name(example.away) +
              tr(" registró ", " recorded ") +
              number(example.attendance) +
              "."
            : ""),
        method:
          tr("Fase regular. Asistencia por partido. Se incluyen ceros publicados y se excluyen cifras ausentes.", "Regular season. Attendance by match. Reported zeros are included and missing figures excluded."),
        url: example?.report || dataset.sources[0].url,
      };
    };
    return () => {
      delete host.ligaEvidence;
      obs.disconnect();
      chart.dispose();
      host.removeEventListener("click", click);
      host.removeEventListener("change", change);
      host.removeEventListener("input", scrub);
    };
  }
  return (root, _arg, previous) => {
    root.innerHTML =
      `<div class="territory-tabs" role="group" aria-label="${tr("Exploraciones territoriales", "Venue analysis")}"><button type="button" data-territory="map">${tr("Mapa de sedes y eventos", "Venue and event map")}</button><button type="button" data-territory="crowd">${tr("Asistencia 2025–26", "Attendance 2025–26")}</button></div><div class="territory-room"></div>`;
    let dispose = null;
    const host = root.querySelector(".territory-room");
    let active = "map";
    function show(key, saved) {
      active = key;
      if (dispose) dispose();
      host.innerHTML = "";
      root
        .querySelectorAll("[data-territory]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.territory === key)),
        );
      dispose = key === "map" ? originalMap(host,null,{previous:saved}) : attendance(host,saved);
    }
    function click(e) {
      const b = e.target.closest("[data-territory]");
      if (b) show(b.dataset.territory);
    }
    root.addEventListener("click", click);
    show(previous?.tab || "map",previous?.view);
    root.demoScenario = () => ({tab:active,view:host.demoScenario?.()});
    root.ligaEvidence = () => host.ligaEvidence?.();
    return () => {
      delete root.ligaEvidence;
      if (dispose) dispose();
      root.removeEventListener("click", click);
    };
  };
  });
})();
