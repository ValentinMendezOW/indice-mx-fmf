(() => {
  "use strict";
  const room = document.querySelector("#room"),
    head = document.querySelector("#view-head");
  const i18n = window.IndiceI18n, t = i18n.t;
  const descriptions = {
    race: [
      "Clasificación · Liga MX varonil",
      "Carrera a la liguilla",
      "Sigue cada jornada y cambia un marcador. La tabla muestra quién cruza el corte de clasificación.",
    ],
    performance: [
      "Evaluación · Liga MX varonil",
      "Rendimiento ajustado",
      "Compara los puntos de cada club con los que cabía esperar por rival y sede antes de cada partido.",
    ],
    commercial: [
      "Comercial · Liga MX varonil",
      "Mesa de patrocinios",
      "Elige activaciones con datos anteriores al torneo. Comprueba qué asistencia tuvieron y qué precio cubriría los costos del operador.",
    ],
    archive: [
      "Geografía · Liga MX varonil",
      "Territorio de la liga",
      "Explora los eventos por sede y contrasta la asistencia publicada de 459 partidos recientes.",
    ],
  };
  const descriptionsEn = {
    race: ["Standings · Men’s Liga MX","Playoff race","Follow each matchday and change a score to see which clubs cross the qualification line."],
    performance: ["Analysis · Men’s Liga MX","Adjusted club performance","Compare actual points with pre-match expectations for the opponent and venue."],
    commercial: ["Commercial analysis · Men’s Liga MX","Sponsorship scenarios","Select activations using pre-tournament data. Compare attendance and the price that would cover the operator’s costs."],
    archive: ["Geography · Men’s Liga MX","Venues and attendance","Explore events by venue and compare published attendance across 459 recent fixtures."]
  };
  const routes = ["federacion","seleccion","derechos","pulse", "race", "performance", "commercial", "archive", "value", "evidence"];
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
  function showNotes() {
    document.querySelector("#note-items").innerHTML = notes.length
      ? notes
          .map(
            (n, i) =>
              '<article class="note-item"><button class="note-remove" data-remove="' +
              i +
              '">' + t('Quitar','Remove') + '</button><h3>' +
              esc(n.title) +
              "</h3><p>" +
              esc(n.observation) +
              "</p><small>" +
              esc(n.method) +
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
      t("ÍNDICE MX · Cuaderno de trabajo","ÍNDICE MX · Working notebook") + "\n\n" +
        notes
          .map((n) =>
            [n.title, n.observation, n.method, n.url]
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
    const withinDiagnostic = current?.startsWith("evidence/") && key === "evidence";
    if (cleanup) cleanup();
    room.innerHTML = "";
    delete room.ligaEvidence;
    current = key + "/" + (arg || "");
    document.querySelectorAll("[data-route]").forEach((a) => {
      if (a.dataset.route === key) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    const leagueMenu = document.querySelector(".league-menu");
    leagueMenu.open = false;
    leagueMenu.classList.toggle("current", !!leagueMenu.querySelector('[aria-current="page"]'));
    const desc = (i18n.lang === "en" ? descriptionsEn : descriptions)[key];
    head.innerHTML = desc
      ? '<div class="page-head"><div><div class="eyebrow">' +
        desc[0] +
        "</div><h1>" +
        desc[1] +
        "</h1></div><p>" +
        desc[2] +
        "</p></div>"
      : "";
    const module = window.LigaModules?.[key];
    cleanup = module?.(room, arg, {languageChange}) || null;
    document.querySelector(".capture-row").hidden = !room.ligaEvidence;
    document.querySelector("#capture-status").textContent = "";
    const capability = {pulse:"pulse", race:"race", performance:"performance", archive:"territory", commercial:"sponsorship"}[key];
    const capabilityLink = document.querySelector("#capability-link");
    capabilityLink.hidden = !capability;
    if (capability) capabilityLink.href = "#value/" + capability;
    if (languageChange) return;
    if (withinDiagnostic && arg && window.matchMedia("(max-width:680px)").matches) {
      room.querySelector(".dx-nav")?.scrollIntoView({block:"start"});
    } else {
      window.scrollTo(0, 0);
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
    document.title = t("Índice MX · Inteligencia para la FMF","Índice MX · FMF decision support");
    document.querySelector(".route-nav").setAttribute("aria-label",t("Vistas del observatorio","Analysis workspaces"));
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
  const leagueMenu = document.querySelector(".league-menu");
  leagueMenu.addEventListener("click",e=>{ if (e.target.closest("a")) leagueMenu.open=false; });
  document.addEventListener("click",e=>{ if (!leagueMenu.contains(e.target)) leagueMenu.open=false; });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape" && leagueMenu.open) { leagueMenu.open=false; leagueMenu.querySelector("summary").focus(); }
  });
  window.addEventListener("hashchange", () => navigate());
  renderChrome();
  navigate();
})();
