/* Geographic replay and finite-site minimization using published match locations. */
(() => {
  const km = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
  const shortDate = new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const fmtDate = (iso) =>
    shortDate.format(new Date(iso + "T12:00:00Z")).replace(".", "");
  const radians = (x) => (x * Math.PI) / 180;
  const degrees = (x) => (x * 180) / Math.PI;
  const RADIUS = 6371.0088;
  const glyph = {
    play: '<path d="m6 3 11 7-11 7z" fill="currentColor"/>',
    pause: '<path d="M5 3h4v14H5zm7 0h4v14h-4z" fill="currentColor"/>',
    check:
      '<path d="m3 10 4 4L17 4" fill="none" stroke="currentColor" stroke-width="2"/>',
    camp: '<path d="M3 17h14L10 4zM8 17l2-5 2 5" fill="none" stroke="currentColor" stroke-width="1.7"/>',
    arrow:
      '<path d="m6 4 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  };
  const icon = (key) =>
    '<svg viewBox="0 0 20 20" aria-hidden="true">' + glyph[key] + "</svg>";
  const el = (tag, cls, content) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  function button(cls, text, handle) {
    const node = el("button", cls, text);
    node.type = "button";
    node.addEventListener("click", handle);
    return node;
  }
  const dist = (a, b) => {
    const deltaLat = radians(b[1] - a[1]),
      deltaLon = radians(b[0] - a[0]);
    const h =
      Math.sin(deltaLat / 2) ** 2 +
      Math.cos(radians(a[1])) *
        Math.cos(radians(b[1])) *
        Math.sin(deltaLon / 2) ** 2;
    return RADIUS * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
  };
  const cartesian = ([lon, lat]) => [
    Math.cos(radians(lat)) * Math.cos(radians(lon)),
    Math.cos(radians(lat)) * Math.sin(radians(lon)),
    Math.sin(radians(lat)),
  ];
  function arc(a, b, ratio) {
    if (a[0] === b[0] && a[1] === b[1]) return a;
    const av = cartesian(a),
      bv = cartesian(b);
    const d = dist(a, b) / RADIUS;
    const u = Math.sin((1 - ratio) * d) / Math.sin(d),
      v = Math.sin(ratio * d) / Math.sin(d);
    const xyz = av.map((n, i) => n * u + bv[i] * v);
    return [
      degrees(Math.atan2(xyz[1], xyz[0])),
      degrees(Math.atan2(xyz[2], Math.hypot(xyz[0], xyz[1]))),
    ];
  }
  function sv(tag, props = {}, text = "") {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, val] of Object.entries(props))
      node.setAttribute(name, String(val));
    if (text) node.textContent = text;
    return node;
  }
  const landText = {
    2018: [
      ["RUSIA", 52.4, 55.8],
      ["MAR CASPIO", 51.3, 45.9],
    ],
    2014: [
      ["BRASIL", -39.5, -6.5],
      ["ATLÁNTICO", -33.25, -5.2],
    ],
    2026: [
      ["MÉXICO", -101.1, 20.9],
      ["PACÍFICO", -104.6, 17.95],
    ],
  };
  const mapWidth = 960,
    mapHeight = 500;
  const labels = {
    Moscow: [-14, -18, "end"],
    "Rostov-on-Don": [15, -8, "start"],
    Ekaterinburg: [-14, -16, "end"],
    Samara: [16, 0, "start"],
    Fortaleza: [14, -8, "start"],
    Natal: [14, -7, "start"],
    Recife: [14, 3, "start"],
    "Mexico City": [-15, 26, "end"],
    Zapopan: [15, -8, "start"],
  };
  function putMapLabel(svg, x, y, text, props = {}) {
    svg.append(
      sv(
        "text",
        { x, y, class: "at-bg-label", "text-anchor": "middle", ...props },
        text,
      ),
    );
  }
  function mount(root) {
    const data = window.StudioAtlasData;
    let campaign = data.campaigns[0],
      scope = "all",
      base = campaign.games[0].city;
    let fixture = 1,
      elapsed = 0,
      playing = false,
      completed = false,
      frame = null;
    let arrowNode = null,
      travelTrail = null,
      currentProjection = null,
      lastTime = null;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const secondsPerFixture = 3.5;
    const section = el("section", "atlas-studio");
    section.setAttribute("aria-label", "Atlas de la selección");
    root.replaceChildren(section);
    section.innerHTML = `
      <div class="at-toolbar">
        <div class="at-years" role="group" aria-label="Campaña mundialista"></div>
        <label class="at-scope-label">Calendario <select class="at-scope"><option value="all">Campaña completa</option><option value="groups">Fase de grupos</option></select></label>
      </div>
      <div class="at-main">
        <div class="at-primary">
          <div class="at-map">
            <svg class="at-geography" viewBox="0 0 960 500" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Mapa de sedes. Selecciona una ciudad como base de concentración."></svg>
            <div class="at-leg-display" aria-hidden="true"><i></i><span></span></div>
            <div class="at-map-key"><span><i class="at-key-base"></i>Base</span><span><i class="at-key-city"></i>Sede</span></div>
          </div>
          <div class="at-replay">
            <button type="button" class="at-play"></button>
            <div class="at-fixture-info"><b></b><small></small></div>
            <div class="at-trip"><b></b><small>ida y vuelta</small></div>
          </div>
          <div class="at-scrubber"><label class="at-visually-hidden" for="at-position">Posición del recorrido</label><input id="at-position" type="range" min="0" step="0.01" value="1"></div>
          <div class="at-stops" role="group" aria-label="Partidos del calendario"></div>
        </div>
        <aside class="at-ledger">
          <div class="at-ledger-inner">
            <div class="at-ledger-head"><span class="at-gold-icon">${icon("camp")}</span><h3>Base de concentración</h3></div>
            <div class="at-scenario"><span class="at-scenario-title"></span><div class="at-metric"><strong></strong><span>km</span></div><p></p></div>
            <div class="at-comparison"><div class="at-list-head"><span>Ciudades candidatas</span><span>Recorrido total</span></div><div class="at-bases"></div></div>
            <div class="at-insight" aria-live="polite"><p></p></div>
          </div>
        </aside>
      </div>
      <details class="at-method"><summary>Modelo de distancia y fuentes</summary><div class="at-method-body"></div></details>`;
    const find = (selector) => section.querySelector(selector);
    const yearsNode = find(".at-years"),
      svg = find(".at-geography"),
      play = find(".at-play");
    const range = find("#at-position"),
      stopsNode = find(".at-stops"),
      basesNode = find(".at-bases");
    const activeGames = () =>
      scope === "groups" ? campaign.games.slice(0, 3) : campaign.games;
    const candidates = () => [...new Set(activeGames().map((g) => g.city))];
    const roundTrip = (from, to) =>
      2 * dist(campaign.cities[from].ll, campaign.cities[to].ll);
    const sortedBases = () =>
      candidates()
        .map((id) => ({
          id,
          total: activeGames().reduce((t, g) => t + roundTrip(id, g.city), 0),
        }))
        .sort((a, b) => a.total - b.total);
    const format = (n) => km.format(n);
    const cityName = (c) => campaign.cities[c].name;
    const scopeName = () =>
      scope === "groups" ? "fase de grupos" : "campaña completa";
    function projection() {
      const [west, south, east, north] = campaign.bounds;
      return ([lon, lat]) => [
        ((lon - west) / (east - west)) * mapWidth,
        ((north - lat) / (north - south)) * mapHeight,
      ];
    }
    function routePoints(from, to, project) {
      const a = campaign.cities[from].ll,
        b = campaign.cities[to].ll;
      return Array.from({ length: 28 }, (_, i) =>
        project(arc(a, b, i / 27))
          .map((v) => v.toFixed(2))
          .join(","),
      ).join(" ");
    }
    function drawMap() {
      const p = projection(),
        active = activeGames()[fixture].city;
      currentProjection = p;
      svg.replaceChildren();
      svg.append(
        sv(
          "title",
          {},
          "Sedes de México en " + campaign.name + " " + campaign.year,
        ),
        sv("image", {
          href: campaign.terrain,
          width: mapWidth,
          height: mapHeight,
          preserveAspectRatio: "none",
        }),
      );
      const [west, south, east, north] = campaign.bounds;
      const spacing = east - west > 20 ? 5 : 2;
      const grid = sv("g", { class: "at-grid" });
      for (
        let lon = Math.ceil(west / spacing) * spacing;
        lon < east;
        lon += spacing
      ) {
        const x = p([lon, north])[0];
        grid.append(sv("path", { d: `M${x} 0V500` }));
      }
      for (
        let lat = Math.ceil(south / spacing) * spacing;
        lat < north;
        lat += spacing
      ) {
        const y = p([west, lat])[1];
        grid.append(sv("path", { d: `M0 ${y}H960` }));
      }
      svg.append(grid);
      for (const [word, lon, lat] of landText[campaign.year]) {
        const [x, y] = p([lon, lat]);
        putMapLabel(svg, x, y, word, {
          class:
            word.includes("RUSIA") ||
            word.includes("BRASIL") ||
            word.includes("MÉXICO")
              ? "at-country"
              : "at-water",
        });
      }
      for (const id of candidates()) {
        if (id === base || id === active) continue;
        svg.append(
          sv("polyline", {
            points: routePoints(base, id, p),
            class: "at-optional",
          }),
        );
      }
      if (active !== base) {
        svg.append(
          sv("polyline", {
            points: routePoints(base, active, p),
            class: "at-line",
          }),
        );
      }
      travelTrail = sv("polyline", { class: "at-travel-trail" });
      svg.append(travelTrail);
      for (const id of candidates()) {
        const [x, y] = p(campaign.cities[id].ll),
          [dx, dy, align] = labels[id];
        const g = sv("g", {
          class: "at-site" + (id === base ? " is-base" : ""),
          transform: `translate(${x},${y})`,
          role: "button",
          tabindex: 0,
          "aria-label": "Simular base en " + cityName(id),
          "aria-pressed": id === base,
        });
        g.append(
          sv("title", {}, "Simular base en " + cityName(id)),
          sv("circle", { r: 20, fill: "transparent", class: "at-hit" }),
        );
        if (id === base) {
          g.append(
            sv("circle", { r: 12.5, class: "at-base-ring" }),
            sv("path", {
              d: "M0 -6.4 6.4 0 0 6.4 -6.4 0Z",
              class: "at-base-dot",
            }),
          );
        } else {
          if (id === active)
            g.append(sv("circle", { r: 12.5, class: "at-stop-ring" }));
          g.append(sv("circle", { r: 5.1, class: "at-site-dot" }));
        }
        g.append(
          sv(
            "text",
            { x: dx, y: dy, "text-anchor": align, class: "at-site-label" },
            cityName(id),
          ),
        );
        g.addEventListener("click", () => pickBase(id));
        g.addEventListener("keydown", (evt) => {
          if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            pickBase(id);
            const next = Array.from(svg.querySelectorAll(".at-site")).find(
              (n) => n.getAttribute("aria-pressed") === "true",
            );
            next?.focus();
          }
        });
        svg.append(g);
      }
      const [baselineLat, northY] = [south + (north - south) * 0.075, 468];
      const perDegree = dist([west, baselineLat], [west + 1, baselineLat]);
      const scaleWidth =
        ((campaign.scale / perDegree) * mapWidth) / (east - west);
      const sym = sv("g", { class: "at-scale" });
      sym.append(
        sv("path", { d: `M26 ${northY - 6}v6h${scaleWidth}v-6` }),
        sv("text", { x: 26, y: northY - 12 }, campaign.scale + " km"),
      );
      svg.append(sym);
      const compass = sv("g", {
        transform: "translate(921 46)",
        class: "at-compass",
      });
      compass.append(
        sv("text", { "text-anchor": "middle", y: -10 }, "N"),
        sv("path", { d: "M0 -4 6 14 0 11 -6 14Z", fill: "#d8e7e6" }),
      );
      svg.append(compass);
      arrowNode = sv("g", { class: "at-runner", "aria-hidden": "true" });
      arrowNode.append(
        sv("circle", { r: 13, fill: "#142b31", opacity: ".78" }),
        sv("path", {
          d: "M-9 -2 -5 -2 -1 -7 1 -7 0 -2 7 -1 10 0 7 1 0 2 1 7 -1 7 -5 2 -9 2 -7 0Z",
          fill: "#f0fffb",
        }),
      );
      svg.append(arrowNode);
      updateMotion();
    }
    function updateMotion() {
      if (!arrowNode) return;
      const game = activeGames()[fixture],
        a = campaign.cities[base].ll,
        b = campaign.cities[game.city].ll;
      const t = elapsed / secondsPerFixture,
        outward = t <= 0.5,
        fraction = outward ? t * 2 : (1 - t) * 2;
      const clamp = (x) => Math.max(0, Math.min(1, x));
      const prog = clamp(fraction),
        off = outward ? 0.009 : -0.009;
      const point = currentProjection(arc(a, b, prog));
      const dt = prog + off >= 0 && prog + off <= 1 ? off : -off;
      const nearby = currentProjection(arc(a, b, clamp(prog + dt)));
      const theta =
        degrees(Math.atan2(nearby[1] - point[1], nearby[0] - point[0])) +
        (dt === off ? 0 : 180);
      arrowNode.setAttribute(
        "transform",
        `translate(${point[0]},${point[1]}) rotate(${theta})`,
      );
      const motionVisible =
        game.city !== base && (playing || elapsed > 0) && !reduced;
      arrowNode.style.display = motionVisible ? "" : "none";
      travelTrail.style.display = motionVisible ? "" : "none";
      if (motionVisible) {
        const trailStart = clamp(prog + (outward ? -0.17 : 0.17));
        const path = Array.from({ length: 12 }, (_, i) =>
          currentProjection(
            arc(a, b, trailStart + ((prog - trailStart) * i) / 11),
          ).join(","),
        );
        travelTrail.setAttribute("points", path.join(" "));
      }
      const legLabel =
        game.city === base
          ? "Partido en la ciudad base"
          : outward
            ? cityName(base) + " → " + cityName(game.city)
            : cityName(game.city) + " → " + cityName(base);
      const legText = find(".at-leg-display span");
      if (legText.textContent !== legLabel) legText.textContent = legLabel;
      range.value = completed ? activeGames().length : fixture + t;
      range.setAttribute(
        "aria-valuetext",
        `Partido ${fixture + 1} de ${activeGames().length}. ${game.rival}, ${cityName(game.city)}.`,
      );
    }
    function updateButton() {
      play.innerHTML =
        icon(playing ? "pause" : "play") +
        "<span>" +
        (playing ? "Pausar" : completed ? "Repetir" : "Reproducir") +
        "</span>";
      play.setAttribute(
        "aria-label",
        playing ? "Pausar recorrido" : "Reproducir recorrido de partidos",
      );
    }
    function drawFixture() {
      const games = activeGames(),
        g = games[fixture];
      find(".at-fixture-info b").textContent =
        `México ${g.score[0]}–${g.score[1]} ${g.rival}`;
      find(".at-fixture-info small").textContent =
        `${fmtDate(g.date)}, ${campaign.cities[g.city].stadium} (${g.phase})`;
      find(".at-trip b").textContent = format(roundTrip(base, g.city)) + " km";
      stopsNode.style.setProperty("--stops", games.length);
      stopsNode.replaceChildren();
      games.forEach((m, i) => {
        const mark = button("at-stop", "", () => {
          stop();
          fixture = i;
          elapsed = 0;
          completed = false;
          drawFixture();
          drawMap();
          updateButton();
        });
        mark.dataset.fixture = String(i);
        mark.setAttribute(
          "aria-label",
          "Ver partido contra " + m.rival + " del " + fmtDate(m.date),
        );
        mark.setAttribute("aria-pressed", String(i === fixture));
        mark.append(el("small", "", fmtDate(m.date)), el("b", "", m.short));
        stopsNode.append(mark);
      });
      range.max = games.length;
    }
    function renderDecision() {
      const choices = sortedBases(),
        selected = choices.find((c) => c.id === base),
        best = choices[0];
      find(".at-scenario-title").textContent =
        "Concentración en " + cityName(base);
      find(".at-metric strong").textContent = format(selected.total);
      const games = activeGames(),
        away = games.filter((g) => g.city !== base).length;
      find(".at-scenario p").textContent =
        `${away} ${away === 1 ? "viaje" : "viajes"} de ida y vuelta para ${games.length} partidos.`;
      basesNode.replaceChildren();
      const max = choices[choices.length - 1].total || 1;
      choices.forEach((choice) => {
        const selected = choice.id === base;
        const btn = button("at-base", "", () => pickBase(choice.id));
        btn.setAttribute("aria-pressed", String(selected));
        btn.setAttribute(
          "aria-label",
          "Usar " +
            cityName(choice.id) +
            " como base, " +
            format(choice.total) +
            " kilómetros",
        );
        const label = el("span", "at-base-name", cityName(choice.id)),
          qty = el("b", "", format(choice.total) + " km");
        const bar = el("i", "at-compare-bar");
        bar.style.setProperty("--fraction", (choice.total / max) * 100 + "%");
        btn.append(label, qty, bar);
        basesNode.append(btn);
      });
      const alternative = choices[1];
      const delta = selected.total - best.total;
      const insight = find(".at-insight p");
      if (base === best.id) {
        insight.textContent = alternative
          ? `${cityName(best.id)} minimiza el recorrido. Ahorra ${format(alternative.total - best.total)} km frente a ${cityName(alternative.id)}, la siguiente opción.`
          : "El calendario concentra todos los partidos en esta ciudad.";
      } else {
        insight.textContent = `Cambiar la base a ${cityName(best.id)} recortaría ${format(delta)} km (${Math.round((delta / selected.total) * 100)} %) en este calendario.`;
      }
      root.studioEvidence = () => ({
        title:
          "Base en " +
          cityName(base) +
          ", " +
          campaign.name +
          " " +
          campaign.year,
        observation: `${format(selected.total)} km para ${games.length} partidos en ${scopeName()}. ${insight.textContent}`,
        method:
          "Comparación de bases candidatas mediante distancias geodésicas entre centros urbanos. Supuesto de regreso a la misma base tras cada partido.",
        url: data.results,
      });
    }
    function pickBase(id) {
      if (!candidates().includes(id)) return;
      stop();
      base = id;
      elapsed = 0;
      completed = false;
      renderDecision();
      drawFixture();
      drawMap();
    }
    function stop() {
      playing = false;
      lastTime = null;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      updateButton();
    }
    function tick(now) {
      if (!playing || !section.isConnected) {
        stop();
        return;
      }
      if (lastTime !== null)
        elapsed +=
          Math.min(0.15, (now - lastTime) / 1000) *
          (activeGames()[fixture].city === base ? 2.8 : 1);
      lastTime = now;
      if (elapsed >= secondsPerFixture) {
        if (fixture + 1 === activeGames().length) {
          elapsed = secondsPerFixture;
          completed = true;
          stop();
          updateMotion();
          return;
        }
        elapsed -= secondsPerFixture;
        fixture += 1;
        drawFixture();
        drawMap();
      } else updateMotion();
      frame = requestAnimationFrame(tick);
    }
    function updateMethod() {
      const body = find(".at-method-body");
      body.replaceChildren(
        el(
          "p",
          "",
          "Se prueban todas las ciudades del calendario seleccionado como base fija. La suma incluye un viaje de ida y vuelta por partido entre los centros urbanos de Natural Earth, con distancia de gran círculo. La simulación excluye el ingreso al país, hoteles, aeropuertos y desplazamientos locales. Los horarios, costos y condiciones de entrenamiento requieren datos de operación.",
        ),
        el(
          "p",
          "",
          "Las tres primeras jornadas permiten planear con el calendario de grupos. La campaña completa incorpora las eliminatorias ya disputadas. Las líneas muestran los viajes del escenario elegido. Para 2026 se usa Guadalajara como centro metropolitano del estadio situado en Zapopan.",
        ),
      );
      const links = el("div", "at-source-links");
      [
        [data.results, "Resultados de Jürisoo (CC0)"],
        [campaign.source, "Sedes según la FIFA"],
        [data.places, "Coordenadas de Natural Earth"],
        [data.map, "Relieve de Natural Earth"],
      ].forEach(([url, title]) => {
        const a = el("a", "", title);
        a.href = url;
        a.target = "_blank";
        a.rel = "noreferrer";
        links.append(a);
      });
      body.append(links);
    }
    function reset(c, selectedScope) {
      stop();
      campaign = c;
      scope = selectedScope;
      if (!candidates().includes(base)) base = activeGames()[0].city;
      fixture = Math.min(1, activeGames().length - 1);
      elapsed = 0;
      completed = false;
      find(".at-scope").value = scope;
      [...yearsNode.children].forEach((node) =>
        node.setAttribute(
          "aria-pressed",
          String(node.dataset.year === campaign.year),
        ),
      );
      drawFixture();
      renderDecision();
      drawMap();
      updateMethod();
      updateButton();
    }
    [...data.campaigns]
      .sort((a, b) => a.year.localeCompare(b.year))
      .forEach((c) => {
        const choice = button("at-year", c.name + " " + c.year, () =>
          reset(c, scope),
        );
        choice.dataset.year = c.year;
        yearsNode.append(choice);
      });
    find(".at-scope").addEventListener("change", (e) =>
      reset(campaign, e.target.value),
    );
    play.addEventListener("click", () => {
      if (playing) {
        stop();
        return;
      }
      if (completed) {
        fixture = 0;
        elapsed = 0;
        completed = false;
        drawFixture();
        drawMap();
      }
      playing = true;
      lastTime = null;
      updateButton();
      frame = requestAnimationFrame(tick);
    });
    range.addEventListener("input", () => {
      stop();
      const pos = Number(range.value),
        count = activeGames().length;
      fixture = Math.min(Math.floor(pos), count - 1);
      elapsed = (pos - fixture) * secondsPerFixture;
      completed = pos === count;
      drawFixture();
      drawMap();
      updateButton();
    });
    reset(campaign, scope);
    return () => {
      stop();
      delete root.studioEvidence;
    };
  }
  window.StudioModules = window.StudioModules || {};
  window.StudioModules.atlas = mount;
})();
