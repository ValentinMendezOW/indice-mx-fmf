(() => {
  const main = document.querySelector("#workspace");
  const mexicanCases = window.FMF_MEXICO_CASES;
  const peerCases = window.FMF_PEER_CASES;
  const fieldwork = window.FMF_FIELDWORK;
  const archive = window.FMFReplay;
  const stash = "fmf.studio.session.v2";
  const stations = {
    repeticion: { key: "replay", name: "Sala de repetición" },
    atlas: { key: "atlas", name: "Atlas de sedes" },
    competicion: { key: "competition", name: "Mesa de competición" },
  };
  const strokes = {
    play: '<path fill="currentColor" stroke="none" d="M5.8 3.2a1.1 1.1 0 0 1 1.7-.91l14 8.8a1.1 1.1 0 0 1 0 1.82l-14 8.8a1.1 1.1 0 0 1-1.7-.91z"/>',
    arrow: '<path d="M5 12h13m-5-5 5 5-5 5"/>',
    map: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18m0-18c5 5 5 13 0 18"/>',
    tree: '<path d="M5 5v4h7v6h7v4m-7-9h7V5"/><circle cx="5" cy="4" r="2"/><circle cx="19" cy="4" r="2"/><circle cx="19" cy="20" r="2"/>',
    save: '<path d="M6 4h12v17l-6-4-6 4z"/><path d="M9 9h6m-3-3v6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  };
  const icon = (key) =>
    '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    strokes[key] +
    "</svg>";
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const url = (source) => (/^https?:\/\//i.test(source || "") ? source : "");
  const ext = (href, title) =>
    url(href)
      ? '<a href="' +
        esc(href) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(title) +
        "</a>"
      : esc(title);
  const sourceLinks = (sources) =>
    '<div class="citations">' + sources
      .map((s) => ext(s.url, s.publisher + " (" + s.date + ")"))
      .join(" ") + "</div>";
  const say = (message) => {
    clearTimeout(say.timer);
    const box = document.querySelector(".feedback");
    box.textContent = message;
    say.timer = setTimeout(() => (box.textContent = ""), 3200);
  };
  let saved = [],
    storageUnavailable = false,
    mounted = null,
    release = null,
    pending = null;
  try {
    const prior = JSON.parse(localStorage.getItem(stash) || "[]");
    saved = Array.isArray(prior)
      ? prior.filter((n) => n && typeof n.title === "string")
          .map((n) => ({ ...n, title: n.title.replace(/ [\u00b7\u2022] /g, ", ") }))
      : [];
  } catch {
    storageUnavailable = true;
  }
  function persist() {
    try {
      localStorage.setItem(stash, JSON.stringify(saved));
    } catch {
      storageUnavailable = true;
    }
    document.querySelector("#note-count").textContent = saved.length;
  }
  function clock(sec) {
    return (
      Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0")
    );
  }
  function cueButton(e, i, body, cls = "") {
    const name =
      clock(archive.clips[0].clock + e.t) +
      ", " +
      e.player +
      ", " +
      (e.goal ? "Gol" : e.label);
    return (
      '<button class="' +
      cls +
      '" data-cue="' +
      i +
      '" type="button" aria-label="Ver acción ' +
      esc(name) +
      '" title="' +
      esc(name) +
      '">' +
      body +
      "</button>"
    );
  }
  function opening() {
    const c = archive.clips[0];
    const queue = c.events
      .map(
        (e, i) =>
          "<li>" +
          cueButton(
            e,
            i,
            '<span class="q-time">' +
              clock(c.clock + e.t) +
              "</span><span><strong>" +
              esc(e.player) +
              "</strong><small>" +
              esc(e.goal ? "Gol" : i === 4 ? "Pase de gol" : e.label) +
              "</small></span>" +
              icon("arrow"),
            e.goal ? "goal-action" : "",
          ) +
          "</li>",
      )
      .join("");
    const ticks = c.events
      .map((e, i) =>
        cueButton(e, i, "").replace(
          "<button",
          '<button style="left:' + (e.t / c.duration) * 100 + '%"',
        ),
      )
      .join("");
    return (
      '<div class="opening-shell"><div class="matchbar"><div class="match-teams"><span>México</span><strong aria-label="uno a cero">1–0</strong><span>Alemania</span></div><span class="match-date">Moscú, 17 de junio de 2018</span></div>' +
      '<div class="film-desk"><section class="poster" aria-label="Repetición de la jugada de gol"><div class="poster-atmosphere" aria-hidden="true"></div><div class="archive-frame" role="img" aria-label="Fotografía de archivo de Hirving Lozano durante el partido en Moscú"></div><div class="poster-copy"><h1>El gol<br>de Lozano.</h1><p>Del duelo de Herrera al remate. Siete acciones en 13.2 segundos. Detén el pase de Hernández y prueba otro destino.</p><button type="button" class="play-film" data-action="play"><i>' +
      icon("play") +
      '</i><span>Reproducir la jugada</span></button><button type="button" class="pass-entry" data-action="test-pass">Explorar el pase de gol ' +
      icon("arrow") +
      '</button></div><span class="frame-credit">Fotografía de D. Sadovnikov (soccer.ru)</span></section>' +
      '<aside class="editor-rail"><h2>Secuencia del gol</h2><p>Elige una acción para analizarla.</p><ol class="event-queue">' +
      queue +
      "</ol></aside></div>" +
      '<div class="editline"><span>Tiempo de jugada</span><div class="scrub-preview">' +
      ticks +
      '</div><span class="total-time">0.0 / 13.2 s</span></div>' +
      '<div class="session-links">' +
      stationLink(
        "atlas",
        "map",
        "Atlas de sedes",
        "Reproduce la ruta mundialista y mueve la base de concentración.",
      ) +
      stationLink(
        "competicion",
        "tree",
        "Mesa de competición",
        "Fija un cruce y explora el costo de los calendarios posibles.",
      ) +
      "</div></div>"
    );
  }
  function stationLink(href, which, title, desc) {
    return (
      '<a class="station-link" href="#' +
      href +
      '"><span class="station-symbol">' +
      icon(which) +
      "</span><div><h2>" +
      esc(title) +
      "</h2><p>" +
      esc(desc) +
      "</p></div>" +
      icon("arrow") +
      "</a>"
    );
  }
  function room(station) {
    return (
      '<article class="workroom"><header class="workroom-head"><h1>' +
      station.name +
      '</h1><div class="room-tools"><a class="quiet-link" href="#inicio">Portada</a><button class="shell-btn" type="button" data-action="capture">' +
      icon("save") +
      'Guardar hallazgo</button></div></header><div class="room-frame"></div></article>'
    );
  }
  function researchPage() {
    const stages = ["Propósito", "Acceso", "Uso documentado", "Impacto medido"];
    const paragraph = (label, text) =>
      `<p><strong>${esc(label)}</strong><br>${esc(text)}</p>`;
    const caseList = (cases, showCountry) => cases.map((c) => `
      <details><summary>${esc(c.title)}${showCountry ? " (" + esc(c.country) + ")" : ""}</summary>
        <p><strong>${esc(c.actor)}</strong> (${esc(c.when)})<br>${esc(stages[c.stage - 1])}</p>
        <p>${esc(c.finding)}</p>
        ${paragraph("Alcance", c.boundary)}
        ${paragraph("Evidencia a solicitar", c.request)}
        ${paragraph("Qué medir", c.kpi)}
        ${sourceLinks(c.sources)}
      </details>`).join("");
    const dimensions = fieldwork.dimensions.map((d) => `
      <details><summary>${esc(d.title)}</summary>
        <p><strong>${esc(d.question)}</strong></p><p>${esc(d.owner)}</p>
        ${paragraph("Evidencia", d.artifact)}
        ${paragraph("Prueba", d.test)}
        ${paragraph("Medida", d.metric)}
        ${paragraph("Decisión", d.decision)}
      </details>`).join("");
    const pilots = fieldwork.pilots.map((p) => `
      <details><summary>${esc(p.title)}</summary>
        <p><strong>${esc(p.owner)}</strong><br>${esc(p.value)}</p>
        <p>${esc(p.baseline)}</p><p>${esc(p.test)}</p><p>${esc(p.gate)}</p>
        ${paragraph("Control antes de ampliar", p.control)}
      </details>`).join("");
    return `<article class="reading"><div class="report-head"><h1>Diagnóstico de IA de la FMF</h1>
      <button type="button" class="shell-btn" data-action="brief">${icon("download")}Informe en PDF</button></div>
      <p class="read-intro">El CITEC conecta a clubes y selecciones. La próxima inversión depende de qué herramientas se usan en el trabajo cotidiano y qué cuesta obtener una mejora comprobable.</p>
      <p>Al <time datetime="2026-12-01">1 de diciembre de 2026</time>, la revisión reúne ${mexicanCases.length} casos mexicanos y ${new Set(peerCases.map((c) => c.country)).size} federaciones de referencia.</p>
      <h2>Evidencia en México</h2>
      <p>Cada ficha identifica al responsable, la fuente y el hito que acredita. Un anuncio establece propósito. Un contrato o herramienta disponible establece acceso. Para acreditar uso se pide evidencia de trabajo realizado, y para acreditar impacto se necesita una línea base comparable.</p>
      ${caseList(mexicanCases, false)}
      <h2>Referentes internacionales</h2>
      <p>Los procesos se comparan por la decisión que permiten tomar, el alcance de la evidencia y la métrica que la FMF puede probar.</p>${caseList(peerCases, true)}
      <h2>Evaluación interna</h2><p>Revisar una entrega reciente con quien la produce y con quien toma la decisión.</p>${dimensions}
      ${sourceLinks(fieldwork.references)}
      <h2>Decisiones a 90 días</h2><p>Elegir un piloto con un responsable, una comparación viable y derechos confirmados.</p>${pilots}
    </article>`;
  }
  function sourcePage() {
    const sources = [...mexicanCases, ...peerCases].flatMap((c) => c.sources).concat(fieldwork.references);
    const unique = new Map(sources.map((s) => [s.url.split("#")[0], s]));
    const src = [...unique.values()]
      .map(
        (s) =>
          "<li>" +
          ext(s.url, s.title) +
          "<small>" +
          esc(s.publisher) +
          ", " +
          esc(s.date) +
          "</small></li>",
      )
      .join("");
    return (
      '<article class="reading"><div class="report-head"><h1>Fuentes y método</h1></div><p class="read-intro">Los cálculos y las imágenes están incluidos en el archivo del estudio. Las fuentes originales se abren en línea.</p>' +
      "<h2>Jugadas y amenaza esperada</h2><p>Las acciones observadas, sus autores y coordenadas proceden de Wyscout. El modelo estima el valor de las zonas de recepción con pases y remates de cinco ligas en 2017/18. El movimiento entre eventos es una interpolación. " +
      ext(
        "https://doi.org/10.6084/m9.figshare.c.4415000.v5",
        "Pappalardo y Massucco, Figshare",
      ) +
      ", bajo licencia " +
      ext("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0") +
      ".</p>" +
      "<h2>Atlas y asignación de rivales</h2><p>El atlas combina partidos históricos con coordenadas de sedes y cartografía incluida. La mesa de competición evalúa posibles asignaciones según las reglas y los bloques indicados en la herramienta. Cada mesa muestra sus fuentes, supuestos de distancia y alcance.</p>" +
      "<h2>Fotografías del partido</h2><p>Dmitri Sadovnikov / soccer.ru documentó el México–Alemania del 17 de junio de 2018. Se presentan encuadres de archivo con tratamiento de color. Las fotografías y sus adaptaciones se distribuyen bajo la misma licencia. " +
      ext(
        "https://commons.wikimedia.org/wiki/File:Ger-Mex_(10).jpg",
        "Hirving Lozano",
      ) +
      " y " +
      ext(
        "https://commons.wikimedia.org/wiki/File:Ger-Mex_(13).jpg",
        "Celebración mexicana",
      ) +
      ", bajo licencia " +
      ext("https://creativecommons.org/licenses/by-sa/3.0/", "CC BY-SA 3.0") +
      '.</p><h2>Investigación institucional</h2><ul class="read-source-list" role="list">' +
      src +
      "</ul></article>"
    );
  }
  function recordHTML(n, i, interactive) {
    const note = interactive
      ? '<label for="note-' +
        i +
        '">Decisión o pregunta del equipo</label><textarea id="note-' +
        i +
        '" data-note="' +
        i +
        '" placeholder="Añadir una nota para la reunión">' +
        esc(n.note) +
        "</textarea>"
      : n.note
        ? "<p><strong>Decisión o pregunta</strong><br>" + esc(n.note) + "</p>"
        : "";
    return (
      '<article class="session-record"><div class="record-tools"><small>' +
      esc(n.station) +
      "</small>" +
      (interactive
        ? '<button type="button" data-remove="' + i + '">Quitar</button>'
        : "") +
      "</div><h2>" +
      esc(n.title) +
      "</h2><p>" +
      esc(n.observation) +
      "</p>" +
      (typeof n.figure === "string" &&
      n.figure.startsWith("data:image/jpeg;base64,")
        ? '<img class="saved-figure" src="' +
          esc(n.figure) +
          '" alt="Vista del escenario guardado">'
        : "") +
      "<p><small>" +
      esc(n.method) +
      "</small></p>" +
      ext(n.url, "Consultar fuente") +
      note +
      "</article>"
    );
  }
  function bookPage() {
    return (
      '<section class="session-book"><div class="report-head"><h1>Cuaderno de sesión</h1><button type="button" class="shell-btn" data-action="export" ' +
      (!saved.length ? "disabled" : "") +
      ">" +
      icon("download") +
      "Exportar cuaderno</button></div>" +
      (saved.length
        ? "<p>Los hallazgos conservan la configuración que elegiste al guardarlos. Añade la decisión del equipo antes de exportar.</p>" +
          saved.map((n, i) => recordHTML(n, i, true)).join("")
        : '<div class="empty-note"><h2>Aún no hay hallazgos guardados</h2><p>Abre una mesa, elige una jugada, una base o un cruce y pulsa «Guardar hallazgo». Aquí podrás añadir las decisiones tomadas en la reunión.</p><a class="shell-btn" href="#repeticion">Abrir sala de repetición</a></div>') +
      "</section>"
    );
  }
  async function captureFigure(root) {
    const visual = root.querySelector(".rp-pitch, .at-geography, .cs-plot svg");
    if (!visual) return "";
    const svg = visual.cloneNode(true);
    const attr = [
      "fill",
      "fill-opacity",
      "stroke",
      "stroke-width",
      "stroke-dasharray",
      "stroke-linecap",
      "stroke-linejoin",
      "stroke-opacity",
      "opacity",
      "visibility",
      "display",
      "font-family",
      "font-size",
      "font-weight",
      "text-anchor",
      "dominant-baseline",
      "letter-spacing",
      "paint-order",
      "stop-color",
      "stop-opacity",
    ];
    const originals = visual.querySelectorAll("*");
    const copies = svg.querySelectorAll("*");
    for (let i = 0; i < originals.length; i++) {
      const style = getComputedStyle(originals[i]);
      for (const name of attr) {
        let val = style.getPropertyValue(name);
        if (/url\(/.test(val))
          val = val.replace(/url\([^)]*?#([^)"']+)["']?\)/g, "url(#$1)");
        if (name === "font-family") val = "Arial, sans-serif";
        if (val) copies[i].style.setProperty(name, val);
      }
    }
    const viewport = visual.viewBox.baseVal;
    if (!(viewport.width > 0 && viewport.height > 0)) return "";
    const width = 820,
      height = Math.round((width * viewport.height) / viewport.width);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    const objectUrl = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], {
        type: "image/svg+xml;charset=utf-8",
      }),
    );
    try {
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#10212c";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0, width, height);
      return canvas.toDataURL("image/jpeg", 0.86);
    } catch {
      return "";
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  async function capture() {
    const evidence = mounted?.studioEvidence?.();
    if (!evidence || !evidence.observation) {
      say("Elige una jugada o calcula un escenario para guardarlo.");
      return;
    }
    const position = location.hash.slice(1);
    const entry = {
      station: stations[position]?.name || "Estudio de futbol",
      title: evidence.title,
      observation: evidence.observation,
      method: evidence.method || "",
      url: url(evidence.url),
      note: "",
    };
    if (
      saved.some(
        (n) =>
          n.station === entry.station &&
          n.title === entry.title &&
          n.observation === entry.observation,
      )
    ) {
      say("Este hallazgo ya está en el cuaderno.");
      return;
    }
    const trigger = main.querySelector('[data-action="capture"]');
    if (trigger) trigger.disabled = true;
    const pendingFigure = captureFigure(mounted);
    saved.push(entry);
    persist();
    try {
      entry.figure = await pendingFigure;
      persist();
    } finally {
      if (trigger?.isConnected) trigger.disabled = false;
    }
    say(
      storageUnavailable
        ? "Guardado para esta sesión. Exporta el cuaderno antes de cerrar."
        : "Hallazgo guardado en el cuaderno.",
    );
  }
  function exportBook() {
    const text =
      '<!doctype html><html lang="es-MX"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cuaderno de sesión | Entre líneas</title><style>body{background:#fafbf8;color:#172a31;font:16px/1.55 system-ui,Arial;margin:40px auto;padding:0 22px;max-width:800px}h1{font-size:42px;line-height:1.1}h2{font-size:23px;line-height:1.25;margin:4px 0}article{border-top:1px solid #b5c6c4;padding:19px 0;break-inside:avoid}p{margin:8px 0;white-space:pre-wrap}small{color:#41575b}a{color:#126857}header{padding-bottom:18px}.saved-figure{display:block;max-width:100%;width:540px;border-radius:4px}button{padding:8px 15px}@media print{button{display:none}body{margin:0 auto}}</style><header><p>Entre líneas para la Federación Mexicana de Futbol</p><h1>Cuaderno de sesión</h1><p>' +
      esc(new Date().toLocaleDateString("es-MX", { dateStyle: "long" })) +
      "</p><p>" +
      saved.length +
      ' hallazgos</p><button onclick="window.print()">Imprimir o guardar como PDF</button></header>' +
      saved.map((n, i) => recordHTML(n, i, false)).join("") +
      "</html>";
    const href = URL.createObjectURL(
      new Blob([text], { type: "text/html;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = href;
    a.download = "Cuaderno-de-sesion-FMF.html";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }
  function navigateFilm(action) {
    pending = action;
    if (location.hash === "#repeticion") render(true);
    else location.hash = "repeticion";
  }
  function render(focus) {
    if (typeof release === "function") release();
    release = null;
    mounted = null;
    const hash = location.hash.slice(1) || "inicio";
    const station = stations[hash];
    const current = station ? hash : hash === "inicio" ? "repeticion" : "";
    document.querySelectorAll("[data-station]").forEach((a) => {
      if (a.dataset.station === current) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    if (station) {
      main.innerHTML = room(station);
      mounted = main.querySelector(".room-frame");
      release = window.StudioModules[station.key](mounted);
      if (hash === "repeticion" && pending) {
        if (pending.play) mounted.studioPlay?.();
        else {
          mounted.studioCue?.(pending.cue);
          if (pending.test) mounted.querySelector('[data-rp="test"]')?.click();
        }
        pending = null;
      }
    } else if (
      hash === "diagnostico" ||
      hash === "plan" ||
      hash === "benchmark"
    ) {
      main.innerHTML = researchPage();
    } else if (hash === "fuentes") {
      main.innerHTML = sourcePage();
    } else if (hash === "cuaderno") {
      main.innerHTML = bookPage();
    } else {
      main.innerHTML = opening();
    }
    document.title =
      (station?.name ||
        {
          cuaderno: "Cuaderno de sesión",
          diagnostico: "Diagnóstico de IA",
          fuentes: "Fuentes y método",
        }[hash] ||
        "Estudio de futbol") + " | Entre líneas";
    if (focus) main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  main.addEventListener("click", (event) => {
    const b = event.target.closest("button");
    if (!b) return;
    if (b.dataset.cue !== undefined)
      return navigateFilm({ cue: Number(b.dataset.cue) });
    if (b.dataset.remove !== undefined) {
      saved.splice(Number(b.dataset.remove), 1);
      persist();
      main.innerHTML = bookPage();
      say("Hallazgo retirado del cuaderno.");
      return;
    }
    switch (b.dataset.action) {
      case "play":
        navigateFilm({ play: true });
        break;
      case "test-pass":
        navigateFilm({ cue: 4, test: true });
        break;
      case "capture":
        capture();
        break;
      case "export":
        exportBook();
        break;
      case "brief":
        document.querySelector("#brief-file").click();
        break;
    }
  });
  main.addEventListener("input", (event) => {
    const k = event.target.dataset.note;
    if (k !== undefined && saved[k]) {
      saved[k].note = event.target.value;
      persist();
    }
  });
  document.querySelector(".skip").onclick = (e) => {
    e.preventDefault();
    main.focus();
  };
  const full = document.querySelector(".fullscreen");
  if (!document.documentElement.requestFullscreen) full.hidden = true;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      say("El navegador no permite pantalla completa en esta vista.");
    }
  };
  document.addEventListener("fullscreenchange", () => {
    full.title = document.fullscreenElement
      ? "Salir de pantalla completa"
      : "Pantalla completa";
    full.setAttribute("aria-label", full.title);
  });
  window.addEventListener("hashchange", () => render(true));
  persist();
  render(false);
})();
