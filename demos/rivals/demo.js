(() => {
  const data = window.FMFRivalsData;
  const dateFormat = new Intl.DateTimeFormat("es-MX", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});
  const prettyDate = day => dateFormat.format(new Date(day + "T12:00:00Z")).replace(/\./g, "");
  const number = value => value.toLocaleString("es-MX");
  const venueText = {"1": "México local", "0": "Cancha neutral", "-1": "Rival local"};
  const outcomeNames = ["Victoria", "Empate", "Derrota"];
  const html = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function probabilities(game, venue) {
    const gap = game.ratings[0] - game.ratings[1] + venue * data.advantage;
    const strength = data.slope * gap / 100;
    const weights = [Math.exp(strength), Math.exp(data.drawIntercept), Math.exp(-strength)];
    const total = weights.reduce((x, y) => x+y);
    return weights.map(x => x/total);
  }

  function percentages(probs) {
    const precise = probs.map(p => p*100);
    const rounded = precise.map(Math.floor);
    const order = precise.map((value, i) => ({i, fraction: value-rounded[i]})).sort((a,b) => b.fraction-a.fraction);
    const remaining = 100 - rounded.reduce((x,y) => x+y);
    order.slice(0, remaining).forEach(({i}) => rounded[i]++);
    return rounded;
  }

  function outcome(goals) {
    return goals[0] > goals[1] ? 0 : goals[0] < goals[1] ? 2 : 1;
  }

  function option(value, label, selected) {
    return '<option value="' + html(value) + '"' + (selected ? ' selected' : '') + '>' + html(label) + '</option>';
  }

  function historyMarkup(rival, selected) {
    const previous = data.archive[rival].filter(m => m.date < selected.date);
    const counts = [0, 0, 0];
    previous.forEach(m => counts[outcome(m.goals)]++);
    const lastGames = previous.slice(-5).reverse();
    return `<section class="rv-history">
      <div class="rv-block-heading"><h3>Enfrentamientos previos</h3><span>${previous.length} partidos</span></div>
      <div class="rv-record" aria-label="Balance histórico de México">
        ${["Victorias", "Empates", "Derrotas"].map((label,i) => `<div><strong>${counts[i]}</strong><span>${label}</span></div>`).join("")}
      </div>
      <h4>Últimos ${lastGames.length} antes del partido</h4>
      <div class="rv-history-list">${lastGames.map(m => {
        const result = outcome(m.goals);
        return `<div class="rv-history-row">
          <span class="rv-form-chip rv-form-${result}" aria-label="${outcomeNames[result]} de México">${["V","E","D"][result]}</span>
          <span><b>${html(m.competition)}</b><small>${prettyDate(m.date)}</small></span>
          <strong aria-label="México ${m.goals[0]}, ${html(data.teams[rival][0])} ${m.goals[1]}">${m.goals[0]} – ${m.goals[1]}</strong>
        </div>`;
      }).join("")}</div>
      <p class="rv-caption">El primer número del marcador corresponde a México.</p>
    </section>`;
  }

  function methodologyMarkup() {
    const e = data.evaluation;
    return `<details class="rv-method"><summary>Modelo, evaluación y fuentes</summary>
      <div class="rv-method-grid">
        <div><h4>De resultados a probabilidades</h4>
          <p>Los ${number(data.worldMatches)} partidos internacionales registrados desde 1872 alimentan un Elo propio. Cada selección empieza en 1,500 puntos. Usamos K = 20, divisor 400 y una ventaja fija de ${data.advantage} puntos para el local. Las actualizaciones se aplican al terminar cada fecha.</p>
          <p>Una regresión multinomial simétrica convierte la diferencia de Elo ajustada por sede en probabilidades de victoria, empate y derrota. Sus dos coeficientes se ajustaron con ${number(data.trainingCount)} partidos internacionales de 2000 a 2017. Cada recreación utiliza el Elo disponible al inicio de ese día.</p>
          <p>En México ya existe otra aplicación de Elo. La Liga MX Femenil combina el ranking y la ubicación geográfica para formar bloques de rivales en su calendario 2026–27. <a href="https://fmf.mx/docs/reglamentos/532.pdf#page=13" target="_blank" rel="noopener noreferrer">Reglamento, art. 23</a></p>
        </div>
        <div><h4>Evaluación con México</h4>
          <p>En los ${e.count} partidos de México entre enero de 2018 y el ${prettyDate(data.cutoff)}, el error de Brier multiclase fue <b>${e.brier.toFixed(3)}</b>, frente a <b>${e.baselineBrier.toFixed(3)}</b> al usar siempre las frecuencias de México en sus ${data.baselineCount} partidos de 2000 a 2017. Un valor menor indica mejor desempeño. La escala va de 0 a 2.</p>
          <p>El archivo incluye prórrogas y excluye las tandas de penales. El modelo usa resultados y sede. Alineaciones, lesiones y estilos de juego quedan fuera de sus variables.</p>
        </div>
      </div>
    </details>
      <p class="rv-source">Fuente de resultados · Mart Jürisoo, con corte al ${prettyDate(data.cutoff)}. <a href="${data.source}" target="_blank" rel="noopener noreferrer">Consultar datos originales</a> <a href="${data.license}" target="_blank" rel="noopener noreferrer">Licencia CC0</a></p>`;
  }

  function mount(root) {
    let rival = "England";
    let game = data.replays[rival].at(-1);
    let venue = game.venue;
    let reveal = false;
    const rivals = Object.keys(data.teams).sort((a,b) => data.teams[a][0].localeCompare(data.teams[b][0], "es"));
    root.innerHTML = `<div class="rv-demo">
      <div class="rv-pickers">
        <label><span>Rival de México</span><select class="rv-rival">${rivals.map(t => option(t,data.teams[t][0],t === rival)).join("")}</select></label>
        <label><span>Partido histórico</span><select class="rv-match"></select></label>
      </div>
      <div class="rv-content"></div>
      ${methodologyMarkup()}
    </div>`;
    const content = root.querySelector(".rv-content");
    const rivalSelect = root.querySelector(".rv-rival");
    const matchSelect = root.querySelector(".rv-match");

    function populateMatches() {
      matchSelect.innerHTML = [...data.replays[rival]].reverse().map(m => option(m.date, prettyDate(m.date) + " · " + m.competition, m.date === game.date)).join("");
    }

    function render(focusSelector) {
      const [name, code] = data.teams[rival];
      const probs = percentages(probabilities(game, venue));
      const selectedResult = outcome(game.goals);
      const actual = venue === game.venue;
      const resultText = ["México ganó", "México empató", "México perdió"][selectedResult];
      const oddsLabel = ["Victoria de México", "Empate", "Victoria del rival"];
      content.innerHTML = `<div class="rv-grid"><div class="rv-main">
        <div class="rv-board rv-op-${code}" role="group" aria-label="Elo de cada selección antes del partido">
          <div class="rv-home"><span class="rv-team-code">MEX</span><strong>México</strong><span class="rv-rating">${number(Math.round(game.ratings[0]))} Elo</span></div>
          <span class="rv-versus" aria-hidden="true">vs.</span>
          <div class="rv-away"><span class="rv-team-code">${code}</span><strong>${html(name)}</strong><span class="rv-rating">${number(Math.round(game.ratings[1]))} Elo</span></div>
        </div>
        <div class="rv-forecast">
          <div class="rv-block-heading"><h3>Pronóstico previo</h3></div>
          <fieldset class="rv-venues"><legend>Simular la sede</legend><div>
            ${[1,0,-1].map(v => `<button type="button" data-venue="${v}" aria-pressed="${v === venue}">${venueText[v]}</button>`).join("")}
          </div></fieldset>
          <p class="rv-venue-note">${actual ? "Sede del partido" : "Sede simulada. Sede del partido"} · ${html(game.city)} · ${venueText[game.venue]}</p>
          <div class="rv-probs">
            <div class="rv-bar" aria-hidden="true">${probs.map((p,i) => `<span class="rv-color-${i}" style="width:${p}%"></span>`).join("")}</div>
            <div class="rv-prob-legend">${probs.map((p,i) => `<div><span>${oddsLabel[i]}</span><b>${p}<small>%</small></b></div>`).join("")}</div>
          </div>
          <div class="rv-reveal">
            ${actual ? (reveal ? `<div class="rv-result" role="status"><div><b>${resultText}</b><span>Probabilidad previa de este resultado · ${probs[selectedResult]}%</span></div><strong>${game.goals[0]} – ${game.goals[1]}</strong></div><button type="button" class="rv-action" data-action="reveal">Ocultar marcador</button>` : `<button type="button" class="rv-action" data-action="reveal">Revelar marcador</button>`) : `<button type="button" class="rv-action" data-action="restore">Volver a la sede real para ver el marcador</button>`}
          </div>
        </div></div>
        ${historyMarkup(rival, game)}
      </div>`;
      if (focusSelector) content.querySelector(focusSelector)?.focus({preventScroll:true});
    }

    function selectMatch(selectedGame) {
      game = selectedGame;
      venue = game.venue;
      reveal = false;
      render();
    }

    rivalSelect.addEventListener("change", () => {
      rival = rivalSelect.value;
      selectMatch(data.replays[rival].at(-1));
      populateMatches();
    });
    matchSelect.addEventListener("change", () => {
      selectMatch(data.replays[rival].find(m => m.date === matchSelect.value));
    });
    content.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-venue")) {
        venue = Number(button.dataset.venue);
        reveal = false;
        render('[data-venue="' + venue + '"]');
      } else if (button.dataset.action === "reveal") {
        reveal = !reveal;
        render('[data-action="reveal"]');
      } else if (button.dataset.action === "restore") {
        venue = game.venue;
        reveal = true;
        render('[data-action="reveal"]');
      }
    });
    populateMatches();
    render();
  }
  window.FMFDemos = window.FMFDemos || {};
  window.FMFDemos.rivals = mount;
})();
