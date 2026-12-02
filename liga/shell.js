(() => {
  "use strict";
  const room = document.querySelector("#room"),
    head = document.querySelector("#view-head");
  const i18n = window.IndiceI18n, t = i18n.t;
  const descriptions = {
    race: [
      "Carrera a la liguilla",
      "Sigue cada jornada y cambia un marcador. La tabla muestra quién cruza el corte de clasificación.",
    ],
    performance: [
      "Rendimiento ajustado",
      "Compara los puntos de cada club con los que cabía esperar por rival y sede antes de cada partido.",
    ],
    commercial: [
      "Mesa de patrocinios",
      "Elige activaciones con datos anteriores al torneo. Comprueba qué asistencia tuvieron y qué precio cubriría los costos del operador.",
    ],
    archive: [
      "Territorio de la liga",
      "Explora los eventos por sede y contrasta la asistencia publicada de 459 partidos recientes.",
    ],
  };
  const descriptionsEn = {
    race: ["Playoff race","Follow each matchday and change a score to see which clubs cross the qualification line."],
    performance: ["Adjusted club performance","Compare actual points with pre-match expectations for the opponent and venue."],
    commercial: ["Sponsorship scenarios","Select activations using pre-tournament data. Compare attendance and the price that would cover the operator’s costs."],
    archive: ["Venues and attendance","Explore events by venue and compare published attendance across 459 recent fixtures."]
  };
  const routes = ["federacion","seleccion","gemelos","derechos","pulse", "race", "performance", "commercial", "archive", "value", "evidence"];
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (k) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[k],
    );
  const notebook = document.querySelector("#notebook");
  document.querySelector(".skip").onclick = (e) => {
    e.preventDefault();
    document.querySelector("#workspace").focus();
  };
  let notes = [];
  try {
    notes = JSON.parse(localStorage.getItem("indice-mx-notes-v3") || "[]");
    if (!Array.isArray(notes)) notes = [];
  } catch {}
  function save() {
    try {
      localStorage.setItem("indice-mx-notes-v3", JSON.stringify(notes));
    } catch {}
    document.querySelector("#note-count").textContent = notes.length;
  }
  // Earlier notebooks stored display separators in the generated finding text.
  const noteText = value => String(value ?? "").replace(/\s+[\u00b7\u2022]\s+/g, ", ");
  function showNotes() {
    document.querySelector("#note-items").innerHTML = notes.length
      ? notes
          .map(
            (n, i) =>
              '<article class="note-item"><button class="note-remove" data-remove="' +
              i +
              '">' + t('Quitar','Remove') + '</button><h3>' +
              esc(noteText(n.title)) +
              "</h3><p>" +
              esc(noteText(n.observation)) +
              "</p><small>" +
              esc(noteText(n.method)) +
              "</small></article>",
          )
          .join("")
      : "<p>" + t("Guarda un hallazgo desde una mesa de análisis para preparar la reunión.","Save a finding from any analysis to prepare for your meeting.") + "</p>";
    document.querySelector("#notes-download").disabled = !notes.length;
  }
  save();
  const download = (name, content, type) => {
    const u = URL.createObjectURL(new Blob([content], { type })),
      a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
  };
  document.querySelector("#notes-toggle").onclick = () => {
    showNotes();
    notebook.showModal();
  };
  notebook.onclick = (e) => {
    if (e.target.closest("[data-close]")) notebook.close();
    const del = e.target.closest("[data-remove]");
    if (del) {
      notes.splice(+del.dataset.remove, 1);
      save();
      showNotes();
    }
  };
  document.querySelector("#notes-download").onclick = () =>
    download(
      t("Indice-MX-cuaderno.txt","Indice-MX-notebook.txt"),
      t("Cuaderno de trabajo de Índice MX","Índice MX working notebook") + "\n\n" +
        notes
          .map((n) =>
            [noteText(n.title), noteText(n.observation), noteText(n.method), n.url]
              .filter(Boolean)
              .join("\n"),
          )
          .join("\n\n"),
      "text/plain;charset=utf-8",
    );
  document.querySelector("#capture").onclick = () => {
    const n = room.ligaEvidence?.();
    if (n) {
      notes.push(n);
      save();
      document.querySelector("#capture-status").textContent =
        t("Guardado en esta sesión.","Saved to this notebook.");
    }
  };
  let cleanup = null,
    current = null;
  function navigate(languageChange = false) {
    const [name, arg] = (location.hash.slice(1) || "federacion").split("/");
    const key = routes.includes(name) ? name : "federacion";
    if (!languageChange && current === key + "/" + (arg || "")) return;
    if (cleanup) cleanup();
    room.innerHTML = "";
    delete room.ligaEvidence;
    delete room.dataset.diagnosticPanel;
    current = key + "/" + (arg || "");
    const desc = (i18n.lang === "en" ? descriptionsEn : descriptions)[key];
    head.innerHTML = desc
      ? '<div class="page-head"><h1>' + desc[0] + '</h1><p>' + desc[1] + '</p></div>'
      : "";
    const module = window.LigaModules?.[key];
    cleanup = module?.(room, arg, {languageChange}) || null;
    window.IndiceNavigation.select(key, room.dataset.diagnosticPanel);
    document.querySelector(".capture-row").hidden = !room.ligaEvidence;
    document.querySelector("#capture-status").textContent = "";
    const capability = {pulse:"pulse", race:"race", performance:"performance", archive:"territory", commercial:"sponsorship"}[key];
    const capabilityLink = document.querySelector("#capability-link");
    capabilityLink.hidden = !capability;
    if (capability) capabilityLink.href = "#value/" + capability;
    if (!languageChange) {
      window.IndiceNavigation.close();
      if (window.scrollY) window.scrollTo(0, 0);
    }
  }
  window.LigaNav = {
    pulse: (id) => {
      location.hash = "pulse/" + Number(id);
    },
    download,
    esc,
  };
  const translated = [...document.querySelectorAll("[data-en]")].map(el => [el, el.textContent]);
  function renderChrome() {
    for (const [el, es] of translated) el.textContent = t(es, el.dataset.en);
    window.IndiceNavigation.render();
    document.querySelector("[data-close]").setAttribute("aria-label",t("Cerrar","Close"));
    document.querySelectorAll("[data-language]").forEach(b => b.setAttribute("aria-pressed",String(b.dataset.language===i18n.lang)));
  }
  document.querySelector(".language-switch").addEventListener("click", event => {
    const button = event.target.closest("[data-language]");
    if (!button || !i18n.set(button.dataset.language)) return;
    const y = window.scrollY;
    renderChrome();
    navigate(true);
    if (notebook.open) showNotes();
    window.scrollTo(0,y);
  });
  window.addEventListener("hashchange", () => navigate());
  renderChrome();
  navigate();
})();
