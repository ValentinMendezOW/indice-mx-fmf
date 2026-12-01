(() => {
  const { documents, entries } = window.FMF_REGULATIONS;
  const suggested = [
    "¿Qué debo cargar en el SIID antes del partido?",
    "¿Qué pasa si hay empate en la Sub-19?",
    "¿Cuántas jornadas tiene cada categoría?",
  ];
  const stop = new Set(
    "a al algo algun alguna ambos ante cada como con cual cuales cuanto cuantos cuantas cuantos cuando de del debo debe deben dentro dice donde dos el en entre era es esta este fin ha hay horas la las le les liga lo los me mi mx o para parte pasa pasar pero por pueden puedo que quien quienes se segun si son su sus tiene tienen todos un una uno y ya".split(
      " ",
    ),
  );
  function normalize(s) {
    return s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/sub[\s-]*19/g, "sub19");
  }
  function tokens(s) {
    return [
      ...new Set(
        (normalize(s).match(/[a-z0-9]+/g) || []).filter((w) => !stop.has(w)),
      ),
    ];
  }
  const rows = entries.map((entry) => ({
    entry,
    terms: tokens(entry.title + " " + entry.tags + " " + entry.text),
  }));
  const topic = /sub19|juvenil|filiales/;
  const search = (query, filter) => {
    const q = normalize(query);
    let scope = filter;
    const both = /cada categoria|ambas categorias|compar/.test(q);
    const age = q.match(/sub[ -]?(\d{1,2})/);
    const facility = /cancha|cesped|riego|seminario|terreno|calentamiento/.test(
      q,
    );
    if (/premier|liga tdp/.test(q)) return [];
    if ((age && age[1] !== "19") || /varonil|masculin|expansion/.test(q)) {
      if (!facility || (scope !== "all" && scope !== "pitch")) return [];
      scope = "pitch";
    }
    if (!both) {
      const explicit = topic.test(q)
        ? "youth"
        : /primera categoria|primera division|categoria mayor|liga (mx )?femenil/.test(
              q,
            )
          ? "women"
          : null;
      // The pitch protocol applies to both competitions and answers facility-specific queries.
      const required = facility && explicit ? "pitch" : explicit;
      if (required && scope !== "all" && scope !== required) return [];
      if (required) scope = required;
    }
    const terms = tokens(q).filter(
      (w) => !["sub19", "femenil", "categoria", "categorias"].includes(w),
    );
    if (!terms.length) return [];
    const weight = (term) =>
      Math.log(
        1 +
          (rows.length -
            rows.filter((r) => r.terms.includes(term)).length +
            0.5) /
            (rows.filter((r) => r.terms.includes(term)).length + 0.5),
      );
    const hits = rows
      .filter((r) => scope === "all" || r.entry.doc === scope)
      .map((r) => {
        const common = terms.filter((w) => r.terms.includes(w));
        const indexed = tokens(r.entry.tags + " " + r.entry.title);
        return {
          entry: r.entry,
          score: common.reduce(
            (total, w) => total + weight(w) * (indexed.includes(w) ? 1.25 : 1),
            0,
          ),
          topics: common.filter((w) => indexed.includes(w)),
        };
      })
      .filter((r) =>
        r.topics.some(
          (w) =>
            ![
              "partido",
              "partidos",
              "futbol",
              "club",
              "clubes",
              "cuanto",
              "temporada",
              "juego",
              "torneo",
              "antes",
              "oficial",
              "equipo",
              "mexico",
              "pasa",
              "previo",
              "cargar",
              "debo",
              "cada",
              "categoria",
              "mayor",
              "primera",
              "filiales",
              "juvenil",
              "cinco",
              "dos",
              "tres",
            ].includes(w),
        ),
      );
    hits.sort((a, b) => b.score - a.score);
    if (!hits.length) return [];
    return hits
      .filter((h) => h.score >= Math.max(hits[0].score * 0.42, 0.95))
      .slice(0, 3)
      .map((h) => h.entry);
  };
  function el(tag, cls, txt) {
    const n = document.createElement(tag);
    n.className = cls || "";
    if (txt) n.textContent = txt;
    return n;
  }
  function link(url, caption) {
    const a = el("a", "reg-source", caption);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }
  window.FMFDemos = window.FMFDemos || {};
  window.FMFDemos.regulations = function (root) {
    root.innerHTML = `<section class="reg-shell"><div class="reg-work"><div class="reg-bar"><span>Consulta documental</span><span>Temporada 2026–27</span></div>
    <form class="reg-form"><label for="rule-question">¿Qué necesitas consultar?</label><div class="reg-inputrow"><input type="search" id="rule-question" autocomplete="off" maxlength="300" placeholder="Escribe tu pregunta sobre la competencia"><button type="submit">Buscar</button></div>
    <div class="reg-examples"></div></form>
    <div class="reg-results" aria-live="polite"></div></div>
    <aside class="reg-corpus"><div class="reg-book-icon" aria-hidden="true">§</div><h2>Biblioteca de consulta</h2><p>${entries.length} fichas de artículos en tres documentos publicados por la FMF.</p><label for="rule-scope">Buscar en</label><select id="rule-scope"><option value="all">Toda la biblioteca</option></select><div class="reg-books"></div>
    <small>Se buscan términos en resúmenes preparados para la demo. Abre el artículo oficial para aplicar una disposición.</small></aside></section>`;
    const input = root.querySelector("input"),
      select = root.querySelector("select"),
      results = root.querySelector(".reg-results");
    for (const [key, d] of Object.entries(documents)) {
      const o = el("option", "", d.title);
      o.value = key;
      select.append(o);
      const row = el("div", "reg-book");
      row.append(link(d.url, d.title + " ↗"), el("small", "", d.published));
      root.querySelector(".reg-books").append(row);
    }
    function show() {
      results.replaceChildren();
      const q = input.value.trim();
      if (!q) {
        results.append(
          el(
            "p",
            "reg-empty",
            "Escribe una consulta o elige una de las preguntas.",
          ),
        );
        return;
      }
      const hits = search(q, select.value);
      if (!hits.length) {
        results.append(
          el("h3", "", "Sin coincidencias en estas fichas"),
          el(
            "p",
            "reg-empty",
            "Prueba con jornadas, penales, cambio de horario o reporte de cancha. Puedes ampliar el filtro a toda la biblioteca.",
          ),
        );
        return;
      }
      results.append(el("h3", "", "Artículos relacionados"));
      for (const e of hits) {
        const d = documents[e.doc],
          card = el("article", "reg-answer");
        card.append(
          el("span", "reg-citation", d.title + "  /  Art. " + e.art),
          el("h4", "", e.title),
          el("p", "", e.text),
          link(
            d.url + "#page=" + e.page,
            "Leer " +
              (e.end ? "páginas " + e.page + "–" + e.end : "página " + e.page) +
              " en el PDF oficial ↗",
          ),
        );
        results.append(card);
      }
    }
    for (const query of suggested) {
      const b = el("button", "reg-suggest", query);
      b.type = "button";
      b.onclick = () => {
        input.value = query;
        select.value = "all";
        show();
      };
      root.querySelector(".reg-examples").append(b);
    }
    root.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      show();
    };
    select.onchange = show;
    input.value = suggested[0];
    show();
  };
})();
