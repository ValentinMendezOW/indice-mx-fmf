(() => {
  'use strict';
  const phases = ['Propósito', 'Acceso', 'Uso', 'Impacto'];
  const panels = [['compare', 'Comparación internacional'], ['diagnostic', 'Preguntas para la FMF'], ['plan', 'Plan de 90 días'], ['data', 'Cobertura de datos']];
  const format = value => Number(value).toLocaleString('es-MX');
  const esc = text => String(text ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;

  window.LigaModules ||= {};
  window.LigaModules.evidence = root => {
    const research = window.FMF_RESEARCH;
    const sources = new Map(research.sources.map(source => [source.id, source]));
    const citations = ids => ids.map(id => sources.get(id)).filter(Boolean).map(s => link(s.url, `${s.publisher}, ${s.date}`)).join('');
    const cases = [
      {country:'México', org:'Selección varonil', title:'Informes del Mundial', stage:3,
       body:'Lenovo reportó que las 48 selecciones participantes, incluida México, usaron FIFA AI Pro durante el Mundial de 2026. El servicio preparaba informes a partir de los datos del torneo.',
       lesson:'Pedir dos informes de México y reconstruir quién los consultó, qué cambió y cuánto tardó el análisis.', sources:['fifapro']},
      {country:'México', org:'FMF / CITEC', title:'Análisis para 51 clubes', stage:2,
       body:'Sportian comunicó que los 51 clubes de Liga MX, Expansión y Femenil podían analizar sus partidos en la plataforma desde la temporada 2026/27. La FMF incluyó a Sportian entre los siete aliados de la nueva etapa del CITEC.',
       lesson:'Revisar el uso mensual por club, división y rol. Pedir un informe que haya llegado al cuerpo técnico.',sources:['sportian','citec26']},
      {country:'México', org:'Liga MX', title:'Fuera de lugar semiautomático', stage:3,
       body:'Genius Sports reportó que el sistema operó desde el inicio del Clausura 2026. Detecta el instante del pase y avisa al VAR. El reglamento asigna al árbitro la decisión final.',
       lesson:'Comparar la duración de las revisiones y las correcciones de alertas con las de una temporada anterior.',sources:['saot','reg25']},
      {country:'México', org:'FMF', title:'Intereses de aficionados', stage:1,
       body:'El aviso de privacidad de Fan Engagement contempla analítica e IA para estimar intereses y evaluar servicios. La implementación de los modelos requiere confirmación con el equipo comercial.',
       lesson:'Identificar una campaña, su finalidad, los permisos aplicables y un grupo de comparación.',sources:['fan']},
      ...research.peers.map((peer,i) => ({country:peer.country,org:peer.federation,title:peer.focus,stage:[3,2,3,2][i],body:peer.body,lesson:peer.lesson,sources:peer.sources}))
    ];
    let activePanel = 'compare', activeCase = 0;
    root.innerHTML = `<section class="ev"><header class="ev-title"><div><h1>La IA dentro de la FMF</h1><p>La selección y la Liga MX ya documentan usos concretos. Para decidir dónde ampliar la inversión, el CITEC necesita medir la frecuencia, el costo y el resultado de cada proceso.</p></div><div class="ev-publication"><time datetime="2026-11-30">${esc(research.asOf)}</time><button type="button" data-ev-pdf><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v9m-3-3 3 3 3-3M4 12v4h12v-4"/></svg>Descargar diagnóstico PDF</button></div></header><nav class="ev-nav" aria-label="Secciones del diagnóstico">${panels.map(([key,title]) => `<button type="button" data-ev-panel="${key}">${title}</button>`).join('')}</nav><div class="ev-body"></div></section>`;
    const body = root.querySelector('.ev-body');
    function selectedDetail(c) {
      return `<div class="ev-selected"><p class="ev-byline">${esc(c.org)}</p><h3>${esc(c.title)}</h3><p>${esc(c.body)}</p><h4>Qué medir en México</h4><p>${esc(c.lesson)}</p><div class="ev-links">${citations(c.sources)}</div></div>`;
    }
    function compare() {
      const header = `<div class="ev-matrix-head" aria-hidden="true"><span>Proceso</span>${phases.map(p=>`<span>${p}</span>`).join('')}</div>`;
      const rows = cases.map((c,i) => {
        const cells = phases.map((_,index) => `<span class="ev-level ${index < c.stage ? 'ev-reached' : ''} ${index+1===c.stage?'ev-current':''}" aria-hidden="true"><i></i></span>`).join('');
        return `<button class="ev-case" data-ev-case="${i}" type="button" aria-pressed="${i===activeCase}" aria-label="${esc(c.country+', '+c.title+'. Hito acreditado: '+phases[c.stage-1])}"><span class="ev-case-label"><strong>${esc(c.title)}</strong><small>${esc(c.country)}</small></span>${cells}</button>${i===activeCase?`<div class="ev-mobile-detail">${selectedDetail(c)}</div>`:''}`;
      }).join('');
      return `<div class="ev-section-intro"><h2>Qué demuestra la evidencia pública</h2><p>Cada fila corresponde a un proceso. El punto señala el último hito respaldado por su fuente. Selecciona una fila para leer el caso.</p></div><div class="ev-comparison"><div class="ev-matrix">${header}${rows}</div><aside class="ev-dossier">${selectedDetail(cases[activeCase])}</aside></div><p class="ev-note">Impacto exige un resultado comparado con una línea base. Las publicaciones consultadas dejan esa medición pendiente. El diagnóstico de la federación requiere observar el trabajo de sus equipos.</p>`;
    }
    function diagnostic() {
      const rows = research.dimensions.map(d => `<tr><th scope="row">${esc(d.name)}</th><td>${esc(d.signal)}</td><td>${esc(d.verify)}${d.sources?`<div class="ev-links">${citations(d.sources)}</div>`:''}</td></tr>`).join('');
      return `<div class="ev-section-intro"><h2>Qué revisar con la FMF</h2><p>Reunir a Dirección, CITEC, selecciones, Operaciones, Jurídico, Contenidos y al responsable deportivo de un club. Pedir una entrega del último mes y seguirla hasta su usuario.</p></div><div class="ev-responsive-table"><table class="ev-review-table"><thead><tr><th>Dimensión</th><th>Antecedente público</th><th>Evidencia que conviene solicitar</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    function plan() {
      const steps = research.roadmap.map(s => `<li><div class="ev-period">${esc(s.period)}</div><div><h3>${esc(s.title)}</h3><p>${esc(s.action)}</p><small>${esc(s.owner)}</small></div><div class="ev-gate"><h4>Decisión al cierre</h4><p>${esc(s.gate).replace('Metas propuestas: ', 'Las metas propuestas son ')}</p></div></li>`).join('');
      return `<div class="ev-section-intro"><h2>Probar un informe de jugada en 90 días</h2><p>Dos analistas preparan notas a partir del video y los eventos de 20 secuencias con permiso de uso. El revisor contrasta la evidencia y el cuerpo técnico decide si la incorpora.</p></div><ol class="ev-plan">${steps}</ol><p class="ev-note">Las metas son criterios propuestos para el ensayo. Cada secuencia se trabaja con ambos métodos, en orden cruzado y con analistas distintos. El tiempo incluye revisión y correcciones.</p>`;
    }
    function coverage() {
      const data = window.LIGA_DATA, audit = window.LIGA_AUDIT, pulse = window.PULSE_DATA.meta;
      const regular = data.tournaments.reduce((n,t)=>n+t.regularCount,0);
      const years = [...new Set(data.tournaments.map(t=>t.year))];
      const strip = ['Clausura','Apertura'].map(half=>`<tr><th scope="row">${half}</th>${years.map(year=>{
        const t=data.tournaments.find(t=>t.year===year && t.half===half);
        return t?`<td class="${t.complete?'':'ev-partial'}" title="${t.label} · ${t.regularCount} de fase regular y ${t.playoffCount} de fase final">${t.regularCount+t.playoffCount}</td>`:`<td class="ev-blank" aria-label="Fuera del periodo">—</td>`;
      }).join('')}</tr>`).join('');
      const dataAudit = audit ? `<p>De ${format(audit.rows)} filas de calendario, ${format(audit.scored)} tienen marcador y enlazan con el archivo. Coinciden ${format(audit.scoreAgreement)} marcadores. Atlas–América de febrero de 2021 y Querétaro–Atlas de marzo de 2022 conservan el resultado administrativo. Se corrigieron dos fichas de liguilla al contrastar los registros.</p>` : '';
      const holdout = window.LIGA_HOLDOUT;
      const recent = holdout?.matches ?? [];
      const recentEvidence = holdout ? `<section class="ev-recent"><h3>Resultados de 2025 y 2026</h3><p>La ampliación añade ${format(recent.length)} partidos de fase regular, con fecha, jornada y enlace al informe arbitral de Liga MX. El archivo incluye el nombre del estadio en los ${format(recent.length)} encuentros y la asistencia en ${format(recent.filter(m=>m.attendance!==null).length)}. Los puntos, goles y resultados de los 18 clubes de cada torneo coinciden con las tablas publicadas por Guadalajara.</p><p>Adaptación de las tablas de los colaboradores de Wikipedia en español. Se normalizaron los equipos, las fechas, los estadios y la asistencia reportada. Esta porción del archivo se comparte bajo CC BY-SA 4.0.</p><div class="ev-links">${holdout.sources.map(source=>link(source.url,source.label)).join('')}${link(holdout.license.url,holdout.license.name)}${link('https://www.chivasdecorazon.com.mx/en/estadisticas/tabla_general/Apertura-2026','Guadalajara · tabla oficial de Apertura 2026')}</div></section>` : '';
      return `<div class="ev-section-intro"><h2>Qué partidos entran en cada análisis</h2><p>La base histórica contiene ${format(data.matches.length)} resultados entre julio de 2010 y mayo de 2025. La ampliación de 2025–26 aporta ${format(recent.length)} partidos regulares posteriores. La cobertura de eventos tiene su propio calendario.</p></div><div class="ev-tournaments"><table aria-label="Partidos registrados en cada torneo"><thead><tr><th scope="col">Torneo</th>${years.map(y=>`<th scope="col">${y}</th>`).join('')}</tr></thead><tbody>${strip}</tbody></table></div><p class="ev-note">Clausura 2020 cerró después de diez jornadas. Apertura 2019 tuvo 19 clubes y una jornada de descanso por equipo.</p><div class="ev-sources"><article><h3>Resultados y clasificación</h3><p>${format(regular)} resultados de fase regular y ${format(data.matches.length-regular)} de fase final. Se usa el marcador a 90 minutos, con tiempo añadido. Las asignaciones administrativas están identificadas.</p>${dataAudit}<div class="ev-links">${link(data.source.url,'OpenFootball · archivo de Liga MX')}${link(data.source.licenseUrl,'Licencia CC0')}${audit?link(audit.source,'Kaggle · calendario y resultados'):''}${link('https://www.tolucafc.com/palmares-clausura-2025','Toluca · validación de Clausura 2025')}</div></article><article><h3>Eventos y partidos comparables</h3><p>De ${format(pulse.fixtures)} fichas de calendario, ${format(pulse.withEvents)} incluyen eventos. Hay ${format(pulse.events)} registros de goles, tarjetas, cambios y revisiones. El último evento registrado corresponde al ${new Intl.DateTimeFormat('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(pulse.eventLast+'T12:00:00Z'))}.</p><p>La comparación de estados usa ${format(pulse.eligible)} partidos de fase regular cuyos eventos reproducen el marcador al descanso y al cierre. Se excluyen ${format(pulse.audit.post)} de liguilla, ${format(pulse.audit.unplayed)} sin resultado, ${format(pulse.audit.award)} resueltos administrativamente y ${format(pulse.audit.missing)} sin eventos.</p><div class="ev-links">${link('https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022','Kaggle · partidos')}${link('https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events','Kaggle · eventos')}</div></article></div>${recentEvidence}`;
    }
    const render = () => {
      root.querySelectorAll('[data-ev-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.evPanel===activePanel)));
      body.innerHTML = ({compare,diagnostic,plan,data:coverage})[activePanel]();
    };
    function click(event) {
      const b = event.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-ev-pdf')) { document.getElementById('research-pdf')?.click(); return; }
      if (b.dataset.evPanel) { activePanel=b.dataset.evPanel; render(); }
      if (b.dataset.evCase!==undefined) {
        activeCase=Number(b.dataset.evCase); render();
        body.querySelector(`[data-ev-case="${activeCase}"]`).focus({preventScroll:true});
      }
    }
    root.addEventListener('click',click);
    render();
    return ()=>root.removeEventListener('click',click);
  };
})();
