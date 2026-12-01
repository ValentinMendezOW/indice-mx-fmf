(() => {
  const data = window.FMFTacticsData;
  const number = new Intl.NumberFormat('es-MX', {maximumFractionDigits: 2, minimumFractionDigits: 2});
  const integer = new Intl.NumberFormat('es-MX');
  const date = new Intl.DateTimeFormat('es-MX', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
  const safe = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const periodText = ['Partido completo', 'Primer tiempo', 'Segundo tiempo'];
  const goals = shots => shots.filter(s => s.goal);
  const sumXg = shots => shots.reduce((sum, shot) => sum + shot.xg, 0);

  function xg(shot) {
    const depth = (100 - shot.x) * 1.05;
    const offset = (50 - shot.y) * .68;
    const angle = Math.atan2(7.32 * depth, depth ** 2 + offset ** 2 - 3.66 ** 2);
    const features = [1, Math.hypot(depth, offset), angle, Number(shot.contact === 'Cabeza / cuerpo'),
      Number(shot.kind === 'Tiro libre'), Number(shot.kind === 'Penal')];
    const logit = data.model.beta.reduce((sum, b, i) => sum + b * features[i], 0);
    return 1 / (1 + Math.exp(-logit));
  }

  function shotLabel(s) {
    return s.clock + '′ · ' + s.player + (s.goal ? ' · Gol' : '');
  }

  function pitch(shots, selected, match) {
    // A nominal 105 × 68 m pitch, scaled at five units per metre.
    const left = 24, top = 14, width = 525, height = 340, right = left + width;
    const center = top + height / 2;
    const stripes = Array.from({length: 6}, (_, i) =>
      '<rect x="' + (left + i * width / 6) + '" y="' + top + '" width="' + width / 12 + '" height="' + height + '"/>').join('');
    const markings = `
      <rect x="24" y="14" width="525" height="340" />
      <path d="M286.5 14V354" /><circle cx="286.5" cy="184" r="45.75"/>
      <rect x="24" y="83.2" width="82.5" height="201.6"/><rect x="466.5" y="83.2" width="82.5" height="201.6"/>
      <rect x="24" y="138.2" width="27.5" height="91.6"/><rect x="521.5" y="138.2" width="27.5" height="91.6"/>
      <path d="M106.5 147.44A45.75 45.75 0 0 1 106.5 220.56 M466.5 147.44A45.75 45.75 0 0 0 466.5 220.56"/>
      <rect x="14" y="165.7" width="10" height="36.6"/><rect x="549" y="165.7" width="10" height="36.6"/>
      <path d="M24 19a5 5 0 0 0 5 -5 M544 14a5 5 0 0 0 5 5 M24 349a5 5 0 0 1 5 5 M544 354a5 5 0 0 1 5 -5"/>
    `;
    // Larger marks go underneath. The inspected mark is raised above nearby shots.
    const ordered = [...shots].sort((a, b) =>
      Number(a.id === selected?.id) - Number(b.id === selected?.id) || b.xg - a.xg);
    const marks = ordered.map(s => {
      const cx = s.mex ? left + width * s.x / 100 : right - width * s.x / 100;
      const cy = top + height * (s.mex ? s.y : 100 - s.y) / 100;
      const r = Math.sqrt(14 + 200 * s.xg);
      const label = safe(shotLabel(s) + ' · ' + (s.mex ? 'México' : match.rival) + ' · ' + number.format(s.xg) + ' xG');
      const active = s.id === selected?.id;
      return `<g transform="translate(${cx},${cy})" class="tk-marker ${s.mex ? 'tk-mex' : 'tk-opp'}${active ? ' tk-active' : ''}"
        role="button" tabindex="0" aria-pressed="${active}" aria-label="${label}" data-shot="${s.id}">
        <title>${label}</title>
        <circle class="tk-hit" r="${Math.max(10, r + 4)}"/>
        ${active ? `<circle class="tk-ring" r="${r + 4}"/>` : ''}
        <circle class="tk-spot" r="${r}"/>
        ${s.goal ? '<path class="tk-goal-cross" d="M-2.9 0H2.9M0 -2.9V2.9"/>' : ''}
      </g>`;
    }).join('');
    return `<svg class="tk-pitch" viewBox="0 0 573 368" role="group" aria-label="Mapa interactivo de remates">
      <g class="tk-stripes">${stripes}</g>
      <g class="tk-lines">${markings}</g>
      <g class="tk-pitchdots"><circle cx="286.5" cy="${center}" r="1.85"/><circle cx="79" cy="${center}" r="1.85"/>
        <circle cx="494" cy="${center}" r="1.85"/></g>${marks}</svg>`;
  }

  function comparison(own, rival, team, period) {
    const metrics = [['Remates', own.length, rival.length], ['Goles esperados (xG)', sumXg(own), sumXg(rival)]];
    return `<div class="tk-compare">
      <h4>Comparativa</h4><span class="tk-compare-period">${periodText[period]}</span>
      <div class="tk-keyline"><span><i class="tk-dot tk-mex-dot"></i>México</span><span>${team}<i class="tk-dot tk-opp-dot"></i></span></div>
      ${metrics.map(([label, a, b], index) => {
        const format = val => index ? number.format(val) : val;
        const share = a + b ? 100 * a / (a + b) : 50;
        return `<div class="tk-metric"><div class="tk-values"><strong>${format(a)}</strong><span>${label}</span><strong>${format(b)}</strong></div>
          <div class="tk-bars" aria-hidden="true"><i style="width:${share}%"></i><b></b></div></div>`;
      }).join('')}
    </div>`;
  }

  function inspected(visible, selected, team) {
    if (!selected) return '<div class="tk-inspect"><h4>Remate seleccionado</h4><p>No se registraron remates con estos filtros.</p></div>';
    return `<div class="tk-inspect">
      <label class="tk-field" for="tk-shot-list">Remate seleccionado</label>
      <select id="tk-shot-list" data-control="shot">${visible.map(s =>
        `<option value="${s.id}"${s.id === selected.id ? ' selected' : ''}>${safe(shotLabel(s))}</option>`).join('')}</select>
      <div class="tk-scene"><span>${selected.mex ? 'México' : team}</span><b class="${selected.goal ? 'tk-is-goal' : ''}">${selected.goal ? 'Gol' : selected.blocked ? 'Bloqueado' : 'Sin gol'}</b></div>
      <h4 class="tk-player">${safe(selected.player)}</h4>
      <p>${[selected.kind, selected.contact, selected.counter ? 'Contragolpe' : ''].filter(Boolean).join(' · ')}</p>
      <div class="tk-prob"><strong>${(100 * selected.xg).toFixed(1)}<small>%</small></strong><span>Probabilidad estimada<br>de gol en este remate</span></div>
    </div>`;
  }

  function coachNote(shots, match, half, selectedTeam) {
    const own = shots.filter(s => s.mex === selectedTeam);
    const label = selectedTeam ? 'México' : match.rival;
    if (!own.length) return `${label} no registró remates en este periodo.`;
    const counters = own.filter(s => s.counter);
    const prefix = half ? 'En este tiempo' : 'En el partido';
    if (counters.length) return `${prefix}, ${label} generó ${number.format(sumXg(counters))} de sus ${number.format(sumXg(own))} xG en contragolpes (${counters.length} de ${own.length} remates). ${goals(counters).length ? 'Ese recurso produjo ' + goals(counters).length + (goals(counters).length === 1 ? ' gol.' : ' goles.') : 'Revisa esas secuencias al preparar la sesión de video.'}`;
    const best = own.reduce((a, b) => a.xg >= b.xg ? a : b);
    return `${prefix}, el remate de ${safe(best.player)} al ${best.clock}′ fue la ocasión de mayor xG de ${label} (${number.format(best.xg)}). Revisa esa llegada al preparar la sesión de video.`;
  }

  function methodology() {
    const m = data.model;
    return `<details class="tk-method"><summary>Datos y modelo de goles esperados</summary>
      <p>Los eventos, jugadores y marcadores provienen de Wyscout. Pappalardo y Massucco los publicaron en Figshare bajo CC BY 4.0. Seleccionamos los cuatro partidos de México en Rusia 2018, normalizamos la dirección de ataque y calculamos el xG de cada remate. <a href="https://doi.org/10.6084/m9.figshare.c.4415000.v5" target="_blank" rel="noopener">Colección original</a> · <a href="https://doi.org/10.1038/s41597-019-0247-7" target="_blank" rel="noopener">Artículo científico</a> · <a href="https://doi.org/10.1145/3343172" target="_blank" rel="noopener">PlayeRank</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Licencia</a>.</p>
      <p>El prototipo estima la probabilidad de gol mediante regresión logística. Usa distancia, ángulo, contacto con cabeza o cuerpo, tiro libre y penal. Se entrenó con ${integer.format(m.nTrain)} remates de ${integer.format(m.trainMatches)} partidos de las ligas de Alemania, España, Francia, Inglaterra e Italia en 2017/18.</p>
      <p>En ${integer.format(m.nTest)} remates de los otros ${m.testMatches} partidos del Mundial 2018, obtuvo un error Brier de ${m.brier.toFixed(3)}. La referencia que asigna a todos los remates la tasa de gol del entrenamiento obtuvo ${m.baselineBrier.toFixed(3)}. Un valor menor indica mejor precisión probabilística.</p>
      <p>El xG total suma las probabilidades de los remates. Las coordenadas tienen resolución porcentual y el modelo desconoce la ubicación del portero y los defensores. Los autogoles figuran en el marcador final y quedan fuera del mapa de remates.</p>
    </details>`;
  }

  function tactics(root) {
    const matches = data.matches.map(m => ({...m, shots: m.shots.map(s => ({...s, xg: xg(s)}))}));
    let matchIndex = 0, half = 0, team = 'both', selectedId = null;
    root.innerHTML = '<section class="tk-demo" aria-label="Explorador de remates"></section>';
    const el = root.querySelector('.tk-demo');

    function render(focusSelector) {
      const match = matches[matchIndex];
      const periodShots = match.shots.filter(s => !half || s.half === half);
      const visible = periodShots.filter(s => team === 'both' || s.mex === (team === 'mex'));
      const selected = visible.find(s => s.id === selectedId) || goals(visible).find(s => s.mex) ||
        visible.find(s => s.goal) || [...visible].sort((a, b) => b.xg - a.xg)[0];
      selectedId = selected?.id ?? null;
      const opp = safe(match.rival);
      const rulesOpen = !!el.querySelector('.tk-method[open]');
      el.innerHTML = `<header class="tk-match-head"><div>
        <p>Rusia 2018 <span> / </span> ${match.stage} <span> / </span> ${date.format(new Date(match.date + 'T12:00:00Z'))}</p>
        <h3>México <b>${match.score[0]}–${match.score[1]}</b> ${opp}</h3></div>
        <label class="tk-match-select"><span>Partido</span><select data-control="match">${matches.map((m, i) =>
          `<option value="${i}"${i === matchIndex ? ' selected' : ''}>México vs. ${m.rival}</option>`).join('')}</select></label></header>
        <div class="tk-content"><div class="tk-map-block">
        <div class="tk-controls"><div role="group" aria-label="Equipo en el mapa" class="tk-teams">
          ${[['both','Ambos'],['mex','México'],['opp',opp]].map(([value, label]) => `<button type="button" data-team="${value}" aria-pressed="${team === value}">${label}</button>`).join('')}</div>
          <select data-control="period" aria-label="Periodo del partido">${periodText.map((p,i) => `<option value="${i}"${i === half ? ' selected' : ''}>${p}</option>`).join('')}</select></div>
        <div class="tk-board"><div class="tk-directions"><span>← ${opp}</span><span>México →</span></div>
          ${pitch(visible, selected, match)}<div class="tk-board-foot"><span><i>+</i> Gol</span><span>El tamaño indica el xG</span></div></div>
        <div class="tk-note"><h4>Para la sesión de video</h4><p>${coachNote(periodShots, match, half, team !== 'opp')}</p></div>
        </div><aside class="tk-aside">${comparison(periodShots.filter(s => s.mex), periodShots.filter(s => !s.mex), opp, half)}
        ${inspected(visible, selected, opp)}</aside></div>
        <footer class="tk-foot"><span>Fuente de eventos · Wyscout / Pappalardo y Massucco · CC BY 4.0</span>${methodology()}</footer>`;
      if (rulesOpen) el.querySelector('.tk-method').open = true;
      if (focusSelector) el.querySelector(focusSelector)?.focus({preventScroll: true});
    }

    el.addEventListener('change', event => {
      const control = event.target.dataset.control;
      if (!control) return;
      if (control === 'match') { matchIndex = +event.target.value; selectedId = null; }
      if (control === 'period') half = +event.target.value;
      if (control === 'shot') selectedId = +event.target.value;
      render('[data-control="' + control + '"]');
    });
    el.addEventListener('click', event => {
      const t = event.target.closest('[data-team], [data-shot]');
      if (!t) return;
      if (t.hasAttribute('data-team')) { team = t.dataset.team; render('[data-team="' + team + '"]'); }
      else { selectedId = +t.dataset.shot; render('[data-shot="' + selectedId + '"]'); }
    });
    el.addEventListener('keydown', event => {
      if (event.target.hasAttribute('data-shot') && ['Enter',' '].includes(event.key)) {
        event.preventDefault();
        selectedId = +event.target.dataset.shot;
        render('[data-shot="' + selectedId + '"]');
      }
    });
    render();
  }
  window.FMFDemos = window.FMFDemos || {};
  window.FMFDemos.tactics = tactics;
})();
