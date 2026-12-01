(() => {
  const { clips, model } = window.FMFReplay;
  const source = "https://doi.org/10.6084/m9.figshare.c.4415000.v5";
  const nf = new Intl.NumberFormat("es-MX");
  const one = (n) => n.toFixed(1);
  const two = (n) => n.toFixed(2);
  const signed = (n) => (n >= 0 ? "+" : "−") + two(Math.abs(n));
  const esc = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (ch) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[ch],
    );
  const clock = (n) =>
    Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
  const zone = ([x, y]) =>
    Math.min(model.rows - 1, Math.floor((y / 100) * model.rows)) * model.cols +
    Math.min(model.cols - 1, Math.floor((x / 100) * model.cols));
  const xt = (point) => model.values[zone(point)] * 100;
  const pp = (e, p) => xt(p) - xt(e.start);
  const canModel = (e) => e.end && (e.kind === "pass" || e.kind === "carry");
  const icon = (name, sz = 18) => {
    const p = {
      play: '<path d="m7 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
      pause: '<path d="M7.5 4v16m9-16v16" stroke-width="4"/>',
      back: '<path d="M6 5v14m13-14L8 12l11 7Z"/>',
      next: '<path d="M18 5v14M5 5l11 7-11 7Z"/>',
      grid: '<path d="M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18"/>',
      target:
        '<circle cx="12" cy="12" r="6.5"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
      arrow: '<path d="M3 12h16m-6-6 6 6-6 6"/>',
      complete: '<path d="m4 12 5 5L20 6"/>',
      replay: '<path d="M4 6v5h5M4 11a8 8 0 1 1 1 6"/>',
    };
    return (
      '<svg viewBox="0 0 24 24" width="' +
      sz +
      '" height="' +
      sz +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      p[name] +
      "</svg>"
    );
  };
  // A calibrated trapezoid gives a broadcast-table view. Each event remains anchored to its measured coordinates.
  const view = ([x, y]) => {
    const fy = y / 100,
      fx = x / 100;
    return [94 - 60 * fy + fx * (635 + 120 * fy), 36 + 269 * fy];
  };
  const point = (xy) =>
    view(xy)
      .map((v) => v.toFixed(2))
      .join(",");
  const path = (ps) => ps.map((xy, i) => (i ? "L" : "M") + point(xy)).join(" ");
  const rectPath = (xa, ya, xb, yb) =>
    path([
      [xa, ya],
      [xb, ya],
      [xb, yb],
      [xa, yb],
    ]) + "Z";
  const arc = (cx, cy, rx, ry, a, b) => {
    const p = [];
    for (let i = 0; i <= 48; i++) {
      const t = ((a + ((b - a) * i) / 48) * Math.PI) / 180;
      p.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return path(p);
  };
  function pitchBase(uid) {
    const outer = rectPath(0, 0, 100, 100);
    const stripes = Array.from(
      { length: 6 },
      (_, i) =>
        '<path d="' +
        rectPath(i * 16.667, 0, i * 16.667 + 8.333, 100) +
        '" fill="#b2ffdb" opacity=".035"/>',
    ).join("");
    const mesh = (pos) => {
      const a = view([pos, 44.62]),
        b = view([pos, 55.38]),
        dx = pos === 0 ? -8 : 8,
        dy = -9;
      let s =
        '<path d="M' +
        a +
        "l0,-9 L" +
        [b[0], b[1] - 9] +
        "L" +
        b +
        "M" +
        [a[0], a[1] - 9] +
        "l" +
        dx +
        ",-2 L" +
        [b[0] + dx, b[1] - 11] +
        "L" +
        [b[0], b[1] - 9] +
        '"/>';
      for (let i = 1; i < 5; i++) {
        const u = i / 5,
          x = a[0] + (b[0] - a[0]) * u,
          y = a[1] + (b[1] - a[1]) * u;
        s += '<path opacity=".45" d="M' + [x, y + dy] + "l" + dx + ',-2"/>';
      }
      return s;
    };
    const marks = [
      outer,
      path([
        [50, 0],
        [50, 100],
      ]),
      arc(50, 50, 8.71, 13.46, 0, 360),
      rectPath(0, 20.35, 15.715, 79.65),
      rectPath(84.285, 20.35, 100, 79.65),
      rectPath(0, 36.53, 5.24, 63.47),
      rectPath(94.76, 36.53, 100, 63.47),
      arc(10.476, 50, 8.71, 13.46, -53, 53),
      arc(89.524, 50, 8.71, 13.46, 127, 233),
    ]
      .map((d) => '<path d="' + d + '"/>')
      .join("");
    const heat = model.values
      .map((val, i) => {
        const x = i % model.cols,
          y = Math.floor(i / model.cols),
          l = 100 / model.cols,
          h = 100 / model.rows;
        const f = Math.min(1, Math.sqrt(val / Math.max(...model.values)));
        const color =
          f < 0.36
            ? "#47c8bb"
            : f < 0.56
              ? "#b5dca1"
              : f < 0.8
                ? "#f2d27d"
                : "#ffac58";
        return (
          '<path d="' +
          rectPath(x * l, y * h, (x + 1) * l, (y + 1) * h) +
          '" fill="' +
          color +
          '" fill-opacity="' +
          (0.025 + f * 0.72).toFixed(3) +
          '" stroke="#b0dbc4" stroke-opacity=".11" stroke-width=".65"/>'
        );
      })
      .join("");
    return (
      '<defs><linearGradient id="' +
      uid +
      '-field" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#234d49"/><stop offset=".54" stop-color="#123b36"/><stop offset="1" stop-color="#0d302e"/></linearGradient><pattern id="' +
      uid +
      '-grain" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 2h1m2 3h.8m2-4h.75" stroke="#dbffdf" opacity=".17" stroke-width=".6"/></pattern><filter id="' +
      uid +
      '-shadow" x="-15%" y="-25%" width="130%" height="160%"><feGaussianBlur stdDeviation="7"/></filter></defs>' +
      '<path d="' +
      outer +
      '" fill="#000" transform="translate(0,9)" opacity=".55" filter="url(#' +
      uid +
      '-shadow)"/>' +
      '<path d="' +
      outer +
      '" fill="#284d4a" stroke="#163f3e" stroke-width="10" transform="translate(0,3)"/><path d="' +
      outer +
      '" fill="url(#' +
      uid +
      '-field)"/>' +
      stripes +
      '<path d="' +
      outer +
      '" fill="url(#' +
      uid +
      '-grain)"/><g class="rp-heat" visibility="hidden">' +
      heat +
      "</g>" +
      '<g fill="none" stroke="#93b9a9" stroke-opacity=".71" stroke-width="1.4" vector-effect="non-scaling-stroke">' +
      marks +
      "</g>" +
      [10.476, 50, 89.524]
        .map(
          (x) =>
            '<circle cx="' +
            view([x, 50])[0] +
            '" cy="' +
            view([x, 50])[1] +
            '" r="1.7" fill="#a2c6b8"/>',
        )
        .join("") +
      '<g fill="none" stroke="#a1cbcb" stroke-width="1.1">' +
      mesh(0) +
      mesh(100) +
      "</g>"
    );
  }
  function mini(clip) {
    const points = clip.events.map((e) => [
      (e.start[0] * 0.86 + 3).toFixed(1),
      (e.start[1] * 0.45 + 4).toFixed(1),
    ]);
    const s = points[0],
      t = points.at(-1);
    return (
      '<svg viewBox="0 0 94 54" aria-hidden="true"><rect x="2" y="3" width="88" height="47" rx="1" fill="none" stroke="#699392" opacity=".5"/><path d="M46 3v47m44-35H76v22h14" stroke="#699392" opacity=".5" fill="none"/><polyline points="' +
      points.join(" ") +
      '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none"/><circle cx="' +
      s[0] +
      '" cy="' +
      s[1] +
      '" r="2" fill="currentColor"/><circle cx="' +
      t[0] +
      '" cy="' +
      t[1] +
      '" r="3.2" fill="#ffd486"/></svg>'
    );
  }
  function mount(root) {
    const uid = "rp" + Math.random().toString(36).slice(2, 9);
    let clip = clips[0],
      time = 0,
      speed = 1,
      playing = false,
      raf = 0,
      last = 0,
      index = -1,
      heat = false,
      testing = false,
      alternative = null,
      disposed = false;
    root.innerHTML =
      '<section class="rp-room" aria-label="Sala de repetición"><div class="rp-film"><div class="rp-main"><div class="rp-head"><div><p class="rp-context"></p><h2></h2></div><span class="rp-watch" aria-label="Reloj del partido"></span></div><div class="rp-pitchwrap"><div class="rp-pitchmeta"><span class="rp-orient"></span><button type="button" class="rp-layer" data-rp="heat" aria-pressed="false">' +
      icon("grid", 15) +
      ' Amenaza xT</button></div><svg class="rp-pitch" viewBox="0 0 825 330" tabindex="0" role="group" aria-label="Mapa táctico de la secuencia">' +
      pitchBase(uid) +
      '<g class="rp-traces"></g><g class="rp-target"></g><g class="rp-points"></g><g class="rp-player-tag" aria-hidden="true"></g><g class="rp-ball" aria-hidden="true"><ellipse cy="3.5" rx="8" ry="3" fill="#061715" opacity=".6"/><circle class="rp-ball-halo" r="12" fill="none" stroke="#fff0bc" stroke-opacity=".55"/><circle r="5.4" fill="#fff1ba" stroke="#2f432e" stroke-width="1.4"/></g></svg><div class="rp-pitchfoot"><span class="rp-key"><i></i> Acción registrada</span><span class="rp-key rp-routekey"><i></i> Trayecto interpolado</span><span class="rp-heatkey" hidden>Menor <i></i> Mayor xT</span></div></div><div class="rp-transport"><button type="button" class="rp-play" data-rp="play"></button><button type="button" class="rp-step" data-rp="back" aria-label="Acción anterior" title="Acción anterior">' +
      icon("back", 16) +
      '</button><button type="button" class="rp-step" data-rp="next" aria-label="Acción siguiente" title="Acción siguiente">' +
      icon("next", 16) +
      '</button><div class="rp-scrubwrap"><div class="rp-ticks"></div><input class="rp-scrub" type="range" step=".001" min="0" value="0" aria-label="Tiempo de la secuencia"></div><span class="rp-elapsed"></span><button type="button" class="rp-speed" data-rp="speed" aria-label="Cambiar velocidad">1×</button></div></div><aside class="rp-inspector"><div class="rp-inspect-top"><span>Acciones del ataque</span><b class="rp-count"></b></div><div class="rp-list"></div><div class="rp-profile"></div><div class="rp-analysis"></div></aside></div><div class="rp-chapters" aria-label="Elegir secuencia"></div><details class="rp-method"><summary>Datos y cálculo de la amenaza esperada</summary><div class="rp-method-content"></div></details></section>';
    const q = (s) => root.querySelector(s);
    const els = Object.fromEntries(
      [
        "context",
        "head",
        "watch",
        "orient",
        "pitch",
        "heat",
        "heatkey",
        "points",
        "traces",
        "target",
        "ball",
        "player-tag",
        "list",
        "analysis",
        "chapters",
        "scrub",
        "ticks",
        "count",
        "elapsed",
        "speed",
        "play",
      ].map((key) => [key, q(".rp-" + key)]),
    );
    const choices = clips
      .map(
        (c, i) =>
          '<button data-clip="' +
          i +
          '" type="button" aria-pressed="' +
          (i === 0) +
          '">' +
          mini(c) +
          "<span><small>MEX / " +
          c.opponentCode +
          ", " +
          (Math.floor((c.clock + c.duration) / 60) + 1) +
          "′</small><b>" +
          esc(
            [
              "El gol de Lozano",
              "La asistencia de Lozano",
              "La diagonal de Gallardo",
              "El centro de Willian",
            ][i],
          ) +
          "</b></span></button>",
      )
      .join("");
    els.chapters.innerHTML = choices;
    q(".rp-method-content").innerHTML =
      "<p>Se reconstruyen las acciones del equipo atacante con tiempos, actores y posiciones de Wyscout. La trayectoria entre extremos se interpola para la reproducción. Las posiciones de los jugadores sin balón y el recorrido del disparo quedan fuera del registro.</p><p>Entrenamos una superficie xT de " +
      model.cols +
      " × " +
      model.rows +
      " zonas con " +
      nf.format(model.actions) +
      " acciones de " +
      nf.format(model.matches) +
      ' partidos de las cinco grandes ligas europeas de 2017/18. Para cada zona, contamos goles en remates de jugada y traslados completados a cada destino, y dividimos por los remates y traslados intentados. Iteramos hasta convergencia. Los traslados fallidos terminan la cadena, y los partidos de este Mundial quedan fuera del ajuste.</p><p>El cambio de xT es la diferencia entre el valor de las dos zonas, en puntos porcentuales de probabilidad de gol de la posesión modelada. Comparar destinos presupone que el pase llega. La presión defensiva y la probabilidad de completar un pase concreto requieren datos adicionales.</p><div class="rp-method-links"><a href="' +
      source +
      '" target="_blank" rel="noopener">Datos de Wyscout (Pappalardo y Massucco)</a> <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> <a href="https://www.nature.com/articles/s41597-019-0247-7" target="_blank" rel="noopener">Artículo científico</a> <a href="https://doi.org/10.1145/3343172" target="_blank" rel="noopener">PlayeRank</a> <a href="https://karun.in/blog/expected-threat.html" target="_blank" rel="noopener">Fundamento de xT</a></div>';
    function positionAt(t) {
      let i = 0;
      while (i + 1 < clip.events.length && clip.events[i + 1].t <= t + 0.0005)
        i++;
      return i;
    }
    function playButton() {
      const end = time >= clip.duration;
      const label = playing ? "Pausar" : end ? "Repetir" : "Reproducir";
      els.play.innerHTML =
        icon(playing ? "pause" : end ? "replay" : "play", 18) +
        "<span>" +
        label +
        "</span>";
      els.play.setAttribute("aria-label", label + " secuencia");
    }
    function pause() {
      playing = false;
      cancelAnimationFrame(raf);
      last = 0;
      playButton();
    }
    function play() {
      if (disposed || !root.isConnected) return;
      if (testing) stopTest();
      if (time >= clip.duration) time = 0;
      playing = true;
      last = 0;
      paint();
      playButton();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }
    function tick(stamp) {
      if (disposed || !root.isConnected) {
        destroy();
        return;
      }
      if (!playing) return;
      if (last)
        time = Math.min(clip.duration, time + ((stamp - last) / 1000) * speed);
      last = stamp;
      paint();
      if (time >= clip.duration) {
        pause();
        return;
      }
      raf = requestAnimationFrame(tick);
    }
    function seek(t, leaveTest = true) {
      pause();
      if (leaveTest) stopTest();
      time = Math.max(0, Math.min(clip.duration, t));
      paint();
      playButton();
    }
    function setHeat(enabled) {
      heat = enabled;
      els.heat.setAttribute("visibility", heat ? "visible" : "hidden");
      els.heatkey.hidden = !heat;
      q('[data-rp="heat"]').setAttribute("aria-pressed", String(heat));
    }
    function resetClip(i) {
      pause();
      clip = clips[i];
      time = 0;
      index = -1;
      testing = false;
      alternative = null;
      els.context.textContent =
        "Mundial 2018  /  " + clip.stage + "  /  México – " + clip.opponent;
      els.head.querySelector("h2").textContent = clip.title;
      els.orient.innerHTML =
        "<i></i>" +
        (clip.attacking === "MEX" ? "México" : "Brasil") +
        " ataca " +
        icon("arrow", 15);
      els.scrub.max = clip.duration;
      els.ticks.innerHTML = clip.events
        .map((e) => '<i style="left:' + (e.t / clip.duration) * 100 + '%"></i>')
        .join("");
      els.list.innerHTML = clip.events
        .map(
          (e, j) =>
            '<button class="rp-row" type="button" data-event="' +
            j +
            '"><time>' +
            clock(clip.clock + e.t) +
            "</time><span><b>" +
            esc(e.player) +
            "</b><small>" +
            esc(e.goal ? "Gol" : e.label) +
            '</small></span><i aria-hidden="true"></i></button>',
        )
        .join("");
      els.chapters
        .querySelectorAll("button")
        .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
      setHeat(heat);
      paint();
      playButton();
    }
    function annotation(e) {
      if (testing && alternative)
        return (
          "Si el pase llegara a la zona elegida, el cambio sería " +
          signed(pp(e, alternative)) +
          " pp. El destino observado aporta " +
          signed(pp(e, e.end)) +
          " pp."
        );
      if (canModel(e))
        return (
          e.player +
          " mueve el balón de una zona con " +
          two(xt(e.start)) +
          " % de amenaza a otra con " +
          two(xt(e.end)) +
          " %. El cambio estimado es " +
          signed(pp(e, e.end)) +
          " pp."
        );
      if (e.kind === "shot")
        return clip.result === "Gol"
          ? "El remate de " + e.player + " termina en gol."
          : "El remate de " + e.player + " sale desviado.";
      return (
        e.player +
        " interviene en un " +
        e.label.toLowerCase() +
        " en la secuencia que termina en " +
        (clip.result === "Gol" ? "gol." : "remate fuera.")
      );
    }
    function threatProfile() {
      const vals = clip.events.map((a) => xt(a.start)),
        max = Math.max(...vals) || 1;
      const x = (t) => 3 + (t / clip.duration) * 214,
        y = (v) => 44 - (35 * v) / max;
      const pts = vals.map((v, j) => [x(clip.events[j].t), y(v)]);
      const line = pts.map((p, j) => (j ? "L" : "M") + p.join(",")).join(" ");
      const [cx, cy] = pts[index],
        value = vals[index];
      q(".rp-profile").innerHTML =
        "<div><span>Amenaza en el origen</span><b>" +
        two(value) +
        ' %</b></div><svg viewBox="0 0 220 48" aria-label="Amenaza esperada en el punto de inicio de cada acción" role="img"><path d="' +
        line +
        'L217 46H3Z" fill="#71d6bb" opacity=".09"/><path d="M3 46H217" stroke="#577365" stroke-width=".7"/><path d="' +
        line +
        '" fill="none" stroke="#81cbb1" stroke-width="1.5"/><path d="M' +
        cx +
        ' 5V46" stroke="#a9ba9e" stroke-width=".65" stroke-dasharray="2 3"/>' +
        pts
          .map(
            ([a, b], j) =>
              '<circle cx="' +
              a +
              '" cy="' +
              b +
              '" r="' +
              (j === index ? 3.5 : 1.8) +
              '" fill="' +
              (j === index ? "#ffda92" : "#8eb9a5") +
              '"/>',
          )
          .join("") +
        "</svg>";
    }
    function inspector() {
      const e = clip.events[index];
      els.count.textContent = index + 1 + " / " + clip.events.length;
      threatProfile();
      els.list.querySelectorAll("button").forEach((b, i) => {
        b.classList.toggle("rp-current", i === index);
        b.setAttribute("aria-pressed", i === index);
      });
      els.analysis.innerHTML = testing
        ? '<div class="rp-stathead"><span>Destino alternativo</span><strong>' +
          (alternative
            ? signed(pp(e, alternative)) + " <small>pp</small>"
            : "—") +
          "</strong></div><p>" +
          (alternative
            ? "Destino real " +
              signed(pp(e, e.end)) +
              " pp. Diferencia " +
              signed(xt(alternative) - xt(e.end)) +
              " pp."
            : "Toca otra zona de la cancha o usa las flechas del teclado.") +
          ' Valores condicionados a completar el pase.</p><button type="button" data-rp="test" class="rp-action">' +
          icon("complete", 14) +
          " Volver a la jugada</button>"
        : '<div class="rp-stathead"><span>' +
          (canModel(e)
            ? "Cambio de amenaza xT"
            : e.kind === "shot"
              ? "Resultado del remate"
              : "Lectura de la jugada") +
          "</span>" +
          (canModel(e)
            ? "<strong>" + signed(pp(e, e.end)) + " <small>pp</small></strong>"
            : e.kind === "shot"
              ? "<strong>" + clip.result + "</strong>"
              : "") +
          "</div><p>" +
          (canModel(e)
            ? "De " +
              two(xt(e.start)) +
              " % a " +
              two(xt(e.end)) +
              " % de probabilidad de gol en la posesión."
            : esc(clip.reading)) +
          '</p><button type="button" data-rp="test" class="rp-action">' +
          icon("target", 15) +
          " Probar otro destino</button>";
    }
    function drawField() {
      const e = clip.events[index];
      els.traces.innerHTML = clip.events
        .map((a, i) => {
          if (!a.end) return "";
          const color =
            i === index ? "#ffe0a1" : i < index ? "#67eee0" : "#acd2bf";
          return (
            '<path d="' +
            path([a.start, a.end]) +
            '" fill="none" stroke="' +
            color +
            '" stroke-width="' +
            (i === index ? 3.1 : 2.1) +
            '" opacity="' +
            (i > index ? 0.62 : 0.95) +
            '" ' +
            (i > index ? 'stroke-dasharray="5 4"' : "") +
            ' stroke-linecap="round"/>'
          );
        })
        .join("");
      els.points.innerHTML = clip.events
        .map((a, i) => {
          const [x, y] = view(a.start);
          const fill = a.goal
            ? "#ffcd7b"
            : i === index
              ? "#ffe4a4"
              : i < index
                ? "#9ce7c9"
                : "#21483d";
          const stroke = a.goal
            ? "#ffd991"
            : i === index
              ? "#ffeeae"
              : "#98bfa8";
          const numberColor = i <= index || a.goal ? "#14362d" : "#d6e9d7";
          return (
            '<g data-event="' +
            i +
            '" transform="translate(' +
            x +
            " " +
            y +
            ')" class="rp-mark" aria-hidden="true"><title>' +
            esc(a.player + ", " + a.label) +
            '</title><circle r="12" fill="transparent"/><circle r="7.2" fill="' +
            fill +
            '" stroke="' +
            stroke +
            '" stroke-width="1.3"/><text y="3" text-anchor="middle" font-size="9" fill="' +
            numberColor +
            '" font-weight="700">' +
            (i + 1) +
            "</text>" +
            (a.goal
              ? '<circle r="11" fill="none" stroke="#eab86b" stroke-width="1.2"/>'
              : "") +
            "</g>"
          );
        })
        .join("");
      const mobile = window.matchMedia("(max-width:740px)").matches;
      const fontSize = mobile ? 15 : 10.5;
      const [ax, ay] = view(e.start),
        name = e.player.split(" ").at(-1),
        short = mobile ? name : name + ", " + (e.goal ? "Gol" : e.label);
      const w = Math.max(94, short.length * fontSize * 0.57 + 14),
        left = Math.max(8, Math.min(816 - w, ax - w * 0.5)),
        above = ay > 88,
        y = above ? ay - 33 : ay + 13;
      els["player-tag"].innerHTML =
        '<path d="M' +
        ax +
        " " +
        (ay + (above ? -8 : 8)) +
        "V" +
        (above ? y + 20 : y) +
        '" stroke="#ffe7ab" stroke-width="1.3"/><rect x="' +
        left +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="20" rx="4" fill="#111f25" stroke="#928568" stroke-width=".75"/><text x="' +
        (left + 7) +
        '" y="' +
        (y + 14) +
        '" fill="#f8efd6" font-size="' +
        fontSize +
        '" font-weight="600">' +
        esc(short) +
        "</text>";
      const lastEvent = clip.events.at(-1);
      if (index < clip.events.length - 2 && !testing) {
        const [gx, gy] = view(lastEvent.start),
          lx = Math.min(735, gx - 21);
        els["player-tag"].insertAdjacentHTML(
          "beforeend",
          '<path d="M' +
            gx +
            " " +
            (gy + 9) +
            'v10h8" fill="none" stroke="#d7b773" stroke-width=".9"/><text x="' +
            (lx + 32) +
            '" y="' +
            (gy + 23) +
            '" fill="#f2d6a4" font-size="11" font-weight="600">' +
            esc(lastEvent.player.split(" ").at(-1)) +
            "</text>",
        );
      }
      els.target.innerHTML = "";
      if (testing && alternative) {
        const p = view(alternative);
        els.target.innerHTML =
          '<path d="' +
          path([e.start, alternative]) +
          '" stroke="#ffbd68" stroke-dasharray="8 5" stroke-width="2.6" fill="none"/><g transform="translate(' +
          p +
          ')"><circle r="10" stroke="#ffcf86" fill="#5b4d33" stroke-width="1.5"/><path d="M-6 0h12M0 -6V6" stroke="#ffcf86"/></g>';
      }
      els.pitch.classList.toggle("rp-testing", testing);
    }
    function paint(force = false) {
      const i = positionAt(time);
      if (i !== index || force) {
        index = i;
        inspector();
        drawField();
      }
      const e = clip.events[i],
        next = clip.events[i + 1],
        f = next ? Math.max(0, Math.min(1, (time - e.t) / (next.t - e.t))) : 0;
      const xy = e.end
        ? e.start.map((v, j) => v + (e.end[j] - v) * f)
        : e.start;
      els.ball.setAttribute(
        "transform",
        "translate(" + view(xy).join(",") + ")",
      );
      els.scrub.value = time;
      els.scrub.style.setProperty(
        "--rp-progress",
        (time / clip.duration) * 100 + "%",
      );
      els.elapsed.textContent = one(time) + " / " + one(clip.duration) + " s";
      els.watch.textContent = clock(clip.clock + time);
      els.ball.classList.toggle("rp-goal", !!e.goal);
    }
    function stopTest() {
      if (!testing) return;
      testing = false;
      alternative = null;
      paint(true);
    }
    function toggleTest() {
      if (testing) {
        stopTest();
        return;
      }
      pause();
      if (!canModel(clip.events[index])) {
        const j = clip.events.findLastIndex((e) => e.kind === "pass");
        time = clip.events[j].t;
      }
      testing = true;
      alternative = null;
      setHeat(true);
      paint(true);
      els.pitch.focus({ preventScroll: true });
    }
    function alternativeAt(x, y) {
      alternative = [
        Math.max(0, Math.min(100, x)),
        Math.max(0, Math.min(100, y)),
      ];
      inspector();
      drawField();
    }
    function pitchClick(ev) {
      if (!testing) return;
      const matrix = els.pitch.getScreenCTM();
      if (!matrix) return;
      const loc = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(
        matrix.inverse(),
      );
      const y = (loc.y - 36) / 269;
      const x = (loc.x - (94 - 60 * y)) / (635 + 120 * y);
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) alternativeAt(x * 100, y * 100);
    }
    root.addEventListener("click", handleClick);
    function handleClick(ev) {
      const b = ev.target.closest("[data-rp],[data-clip],[data-event]");
      if (testing && ev.target.closest(".rp-pitch")) {
        pitchClick(ev);
        return;
      }
      if (!b) return;
      if (b.hasAttribute("data-clip")) {
        resetClip(+b.dataset.clip);
        return;
      }
      if (b.hasAttribute("data-event")) {
        seek(clip.events[+b.dataset.event].t);
        return;
      }
      switch (b.dataset.rp) {
        case "play":
          playing ? pause() : play();
          break;
        case "back":
          seek(clip.events[Math.max(0, index - 1)].t);
          break;
        case "next":
          seek(clip.events[Math.min(clip.events.length - 1, index + 1)].t);
          break;
        case "heat":
          if (testing) stopTest();
          setHeat(!heat);
          break;
        case "test":
          toggleTest();
          break;
        case "speed":
          speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1;
          els.speed.textContent = speed + "×";
          break;
      }
    }
    const scrub = () => seek(+els.scrub.value);
    els.scrub.addEventListener("input", scrub);
    function keydown(ev) {
      if (
        !testing ||
        !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)
      )
        return;
      ev.preventDefault();
      const p = alternative || clip.events[index].end;
      alternativeAt(
        p[0] +
          (ev.key === "ArrowLeft"
            ? -100 / model.cols
            : ev.key === "ArrowRight"
              ? 100 / model.cols
              : 0),
        p[1] +
          (ev.key === "ArrowUp"
            ? -100 / model.rows
            : ev.key === "ArrowDown"
              ? 100 / model.rows
              : 0),
      );
    }
    els.pitch.addEventListener("keydown", keydown);
    const visibility = () => {
      if (document.hidden && playing) pause();
    };
    document.addEventListener("visibilitychange", visibility);
    function destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      playing = false;
      document.removeEventListener("visibilitychange", visibility);
      root.removeEventListener("click", handleClick);
      els.scrub.removeEventListener("input", scrub);
      els.pitch.removeEventListener("keydown", keydown);
    }
    root.studioEvidence = () => ({
      title: clip.title + ", " + clock(clip.clock + time),
      observation: annotation(clip.events[index]),
      method:
        "Wyscout, Mundial 2018. xT de " +
        nf.format(model.actions) +
        " acciones de liga, modelo espacial de " +
        model.cols +
        " × " +
        model.rows +
        " zonas.",
      url: source,
    });
    root.studioPlay = play;
    root.studioCue = (eventIndex) => {
      if (
        disposed ||
        !Number.isInteger(eventIndex) ||
        eventIndex < 0 ||
        eventIndex >= clips[0].events.length
      )
        return;
      if (clip !== clips[0]) resetClip(0);
      seek(clip.events[eventIndex].t);
    };
    resetClip(0);
    return destroy;
  }
  window.StudioModules = window.StudioModules || {};
  window.StudioModules.replay = mount;
})();
