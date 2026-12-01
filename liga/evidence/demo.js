(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const format = value => Number(value).toLocaleString('es-MX');
  const stages = ['Propósito', 'Acceso', 'Uso', 'Impacto'];
  const stageCriteria = ['Finalidad o compromiso publicado.', 'Herramienta disponible, contrato o piloto.', 'Trabajo realizado en un proceso identificable.', 'Resultado medido frente a una línea base comparable.'];
  const states = ['Pendiente', 'Declarado en entrevista', 'Verificado con evidencia', 'Medido contra línea base'];
  const panels = [['mexico','Evidencia en México'], ['benchmark','Benchmark internacional'], ['taller','Evaluación interna'], ['pilotos','Decisiones a 90 días'], ['cobertura','Datos de los demos']];
  const iconPaths = {download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', arrow:'M5 12h14m-6-6 6 6-6 6', open:'M7 17 18 6M8 6h10v10', check:'m4 12 5 5L20 6'};
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${iconPaths[name]}"/></svg>`;
  const sourcesList = items => `<ul class="dx-citations">${items.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(s.publisher)} · ${esc(s.date)}</b><span>${esc(s.title)}</span>${icon('open')}</a></li>`).join('')}</ul>`;
  const field = (heading, text) => `<div class="dx-field"><h4>${heading}</h4><p>${esc(text)}</p></div>`;
  const workshopKey = 'indice-mx-evaluacion-v1';
  function readReviews() {
    try { return JSON.parse(localStorage.getItem(workshopKey) || '{}') || {}; }
    catch { return {}; }
  }
  let responses = readReviews();
  const drafts = new Map();

  window.LigaModules ||= {};
  window.LigaModules.evidence = (root, route) => {
    const mexico = window.FMF_MEXICO_CASES, peers = window.FMF_PEER_CASES;
    const {dimensions, pilots, comparisons, references} = window.FMF_FIELDWORK;
    const linkedCase = [...mexico, ...peers].find(c => c.id === route);
    const linkedPanel = peers.includes(linkedCase) ? 'benchmark' : 'mexico';
    const panel = panels.some(([key]) => key === route) ? route : linkedPanel;
    const records = panel === 'benchmark' ? peers : mexico;
    let activeCase = linkedCase?.id || records[0].id, selectedStage = 0, activeDimension = dimensions[0].id, activePilot = pilots[0].id;
    const asOf = '1 de diciembre de 2026';
    const sourceCount = new Set([...mexico, ...peers].flatMap(c => c.sources.map(s => s.url.split('#')[0]))).size;
    const countries = new Set(peers.map(c => c.country)).size;
    const hero = `<header class="dx-hero"><div class="dx-heading"><h1>Diagnóstico de IA de la FMF</h1><p>Sportian reporta acceso a su plataforma para 51 clubes. La primera decisión para el CITEC es comprobar cuántos la usan en un partido y qué gana el cuerpo técnico con ese trabajo.</p><div class="dx-edition"><time datetime="2026-12-01">${asOf}</time><span>${sourceCount} fuentes de casos</span><button type="button" data-dx-pdf>${icon('download')} Informe PDF</button></div></div>
      <figure class="dx-figure"><figcaption>Hasta dónde llega la evidencia en México</figcaption><div class="dx-bars">${stages.map((stage,i) => {
        const count = mexico.filter(c => c.stage === i+1).length;
        const ticks = Array.from({length:mexico.length},(_,j) => `<i class="${j<count?'dx-filled':''}"></i>`).join('');
        return `<div class="dx-bar"><span>${stage}</span><div aria-hidden="true" class="dx-ticks">${ticks}</div><strong>${count}</strong></div>`;
      }).join('')}</div><p>Cada uno de los ${mexico.length} casos cuenta una vez. Impacto exige un resultado frente a una línea base comparable.</p></figure></header>`;
    root.innerHTML = `<section class="ev dx">${hero}<nav class="dx-nav" aria-label="Secciones del diagnóstico">${panels.map(([key,label]) => `<a href="#evidence/${key}" ${key===panel?'aria-current="page"':''}>${label}</a>`).join('')}</nav><div class="dx-body"></div></section>`;
    const body = root.querySelector('.dx-body');

    function rubric() {
      return `<details class="dx-method"><summary>Cómo se clasifica la evidencia</summary><ol>${stages.map((s,i) => `<li><strong>${s}</strong><span>${stageCriteria[i]}</span></li>`).join('')}</ol><p>Se clasifica el proceso y el actor que identifica la fuente. Una publicación de proveedor acredita lo que ese proveedor reporta. La ausencia de una medición pública deja abierta la pregunta sobre el resultado interno.</p></details>`;
    }
    function counterpart(c) {
      const pair = comparisons.find(item => item.peer === c.id);
      if (!pair) return '';
      const local = mexico.find(item => item.id === pair.mexico);
      return `<section class="dx-pair"><h4>Comparación con México</h4><a href="#evidence/${esc(local.id)}">${esc(local.title)} ${icon('arrow')}</a><p>${esc(pair.measure)}</p><details><summary>Condiciones para comparar</summary><p>${esc(pair.caveat)}</p></details></section>`;
    }
    function caseDetail(c) {
      return `<article class="dx-dossier"><div class="dx-meta"><span>${esc(c.country)} · ${esc(c.when)}</span><span>${esc(c.category)}</span></div><h3>${esc(c.title)}</h3><p class="dx-actor">${esc(c.actor)}</p><p class="dx-finding">${esc(c.finding)}</p>${field('Alcance de la evidencia',c.boundary)}${counterpart(c)}<div class="dx-test">${field('Qué pedir a la FMF',c.request)}${field('Indicador propuesto',c.kpi)}</div><h4>Fuentes primarias</h4>${sourcesList(c.sources)}</article>`;
    }
    function atlas() {
      const visible = records.filter(c => !selectedStage || c.stage === selectedStage);
      const selected = visible.find(c => c.id === activeCase) || visible[0];
      if (selected) activeCase = selected.id;
      const rows = visible.map(c => `<div class="dx-case-wrap"><button type="button" class="dx-case" data-case="${esc(c.id)}" aria-pressed="${c.id===activeCase}"><span><small>${esc(panel==='benchmark'?c.country:c.category)}</small><strong>${esc(c.title)}</strong></span><span class="dx-step" aria-label="Hito acreditado: ${stages[c.stage-1]}"><span aria-hidden="true">${stages.map((s,i) => `<i class="${i<c.stage?'on':''}"></i>`).join('')}</span><b>${stages[c.stage-1]}</b></span>${icon('arrow')}</button>${c.id===activeCase?`<div class="dx-inline">${caseDetail(c)}</div>`:''}</div>`).join('');
      const title = panel === 'benchmark' ? 'Qué hacen otras federaciones' : 'Qué está documentado en México';
      const intro = panel === 'benchmark' ? `${countries} países. Cada ficha identifica una práctica transferible, el alcance de la fuente y la prueba que permitiría compararla con México.` : 'Selecciones, clubes, liga y proveedores tienen responsabilidades distintas. Abre un expediente para ver quién opera el proceso y qué conviene comprobar.';
      return `<div class="dx-intro"><div><h2>${title}</h2><p>${intro}</p></div><label class="dx-filter">Hito acreditado<select data-stage><option value="0">Todos los hitos</option>${stages.map((s,i)=>`<option value="${i+1}" ${selectedStage===i+1?'selected':''}>${s}</option>`).join('')}</select></label></div>
      ${visible.length?`<div class="dx-atlas"><div class="dx-register"><div class="dx-cols"><span>Expedientes · ${visible.length}</span><span>Evidencia</span></div>${rows}</div><div class="dx-aside">${caseDetail(selected)}</div></div>`:`<div class="dx-empty"><h3>Sin expedientes con este hito</h3><p>Ninguna de las fuentes revisadas en esta selección acredita el hito elegido.</p><button type="button" data-clear-stage>Ver todos los expedientes</button></div>`}${rubric()}`;
    }
    function getSaved(id) {
      const entry = responses[id];
      return entry && states.includes(entry.state) ? entry : {state:states[0], reference:''};
    }
    function workshop() {
      const d = dimensions.find(v => v.id === activeDimension);
      const entry = drafts.get(d.id) || getSaved(d.id);
      const reviewed = dimensions.filter(x => getSaved(x.id).state !== states[0]).length;
      return `<div class="dx-intro"><div><h2>Evaluación con el equipo de la FMF</h2><p>Registra lo que el equipo puede demostrar en seis dimensiones. Los hallazgos se guardan en este navegador. Usa referencias internas breves, sin datos personales.</p></div><button class="dx-action" data-export type="button">${icon('download')} Exportar acta</button></div>
      <div class="dx-atlas"><div class="dx-register"><div class="dx-cols"><span>Dimensiones</span><span>${reviewed} / ${dimensions.length} revisadas</span></div>${dimensions.map(x => `<button type="button" data-dimension="${x.id}" aria-pressed="${x.id===d.id}" class="dx-choice"><strong>${esc(x.title)}</strong><small>${esc(getSaved(x.id).state)}</small>${icon('arrow')}</button>`).join('')}</div>
      <article class="dx-dossier dx-work"><h3 tabindex="-1">${esc(d.question)}</h3><p class="dx-actor">Entrevistar a ${esc(d.owner)}</p>${field('Evidencia que solicitar',d.artifact)}${field('Prueba de campo',d.test)}${field('Indicador',d.metric)}${field('Decisión que permite tomar',d.decision)}
      <form class="dx-form"><label>Resultado de la revisión<select name="state">${states.map(s=>`<option ${s===entry.state?'selected':''}>${s}</option>`).join('')}</select></label><label>Referencia o siguiente paso<textarea name="reference" rows="2" maxlength="900" placeholder="Ej. Informe de jornada revisado con el analista" ${entry.state!==states[0]?'required':''}>${esc(entry.reference)}</textarea></label><button class="dx-primary" type="submit">Guardar revisión</button><span class="dx-feedback" role="status"></span></form></article></div>
      <details class="dx-method"><summary>Referencias para el diseño de las pruebas</summary><p>El taller propone pruebas propias de la FMF. El marco NIST orienta la gestión del riesgo, el formato EPTS de FIFA sirve para contrastar exportaciones y la carta de FIFPRO orienta las preguntas sobre derechos de los jugadores.</p>${sourcesList(references)}</details>`;
    }
    function plan() {
      const p = pilots.find(x => x.id === activePilot);
      const phases = [['1–30','Medir el proceso vigente',p.baseline],['31–60','Probar en paralelo',p.test],['61–90','Decidir si se amplía',p.gate]];
      return `<div class="dx-intro"><div><h2>Tres decisiones de inversión</h2><p>Selecciona el proceso que tiene un responsable, datos accesibles y una decisión próxima. Los criterios y las metas son propuestas para acordar con la FMF.</p></div></div>
      <div class="dx-pilot-nav">${pilots.map(x=>`<button type="button" data-pilot="${x.id}" aria-pressed="${x.id===p.id}">${esc(x.title)}</button>`).join('')}</div><article class="dx-pilot"><div><h3>${esc(p.title)}</h3><p>${esc(p.value)}</p><small>Responsable propuesto</small><b>${esc(p.owner)}</b></div><ol class="dx-schedule">${phases.map(([days,title,text])=>`<li><span>Días <b>${days}</b></span><section><h4>${title}</h4><p>${esc(text.replace(/^Días [^.]+\. /,''))}</p></section></li>`).join('')}</ol></article>${field('Control antes de escalar',p.control)}`;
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
      const views = {mexico: atlas, benchmark: atlas, taller: workshop, pilotos: plan, cobertura: coverage};
      body.innerHTML = views[panel]();
    };
    function preserveDraft() {
      const form = body.querySelector('form');
      if (form) drafts.set(activeDimension, {state:form.elements.state.value, reference:form.elements.reference.value});
    }
    function click(event) {
      const b = event.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-dx-pdf')) { document.getElementById('research-pdf').click(); return; }
      if (b.hasAttribute('data-export')) {
        const notes = dimensions.map(d => {
          const entry = getSaved(d.id);
          return [d.title, 'Responsable propuesto · '+d.owner, 'Resultado · '+entry.state, 'Referencia · '+(entry.reference||'Pendiente'), 'Evidencia solicitada · '+d.artifact, 'Prueba · '+d.test, 'Indicador · '+d.metric, 'Decisión · '+d.decision].join('\n');
        });
        window.LigaNav.download('Acta-diagnostico-FMF.txt', 'FMF · Evaluación interna de IA\n'+new Date().toLocaleDateString('es-MX')+'\n\n'+notes.join('\n\n'), 'text/plain;charset=utf-8');
        return;
      }
      if (b.dataset.case) activeCase = b.dataset.case;
      else if (b.dataset.dimension) { preserveDraft(); activeDimension = b.dataset.dimension; }
      else if (b.dataset.pilot) activePilot = b.dataset.pilot;
      else if (b.hasAttribute('data-clear-stage')) selectedStage = 0;
      else return;
      render();
      const focus = body.querySelector('.dx-register [aria-pressed="true"], .dx-pilot-nav [aria-pressed="true"], [data-stage]');
      if (b.dataset.dimension && matchMedia('(max-width:680px)').matches) {
        const heading = body.querySelector('.dx-work h3');
        heading.focus({preventScroll:true});
        heading.scrollIntoView({block:'start'});
      } else if (b.dataset.case) {
        const selected = body.querySelector('.dx-case[aria-pressed="true"]');
        selected.focus({preventScroll:true});
        if (matchMedia('(max-width:680px)').matches) selected.scrollIntoView({block:'nearest'});
      } else if (focus) focus.focus({preventScroll:true});
    }
    function change(event) {
      if (event.target.matches('[data-stage]')) {
        selectedStage = Number(event.target.value); render();
        body.querySelector('[data-stage]').focus({preventScroll:true});
      }
      if (event.target.name === 'state') {
        const reference = event.target.form.elements.reference;
        reference.required = event.target.value !== states[0];
        reference.setCustomValidity('');
        preserveDraft();
      }
    }
    function submit(event) {
      event.preventDefault();
      const form = event.target, reference = form.elements.reference.value.trim(), state = form.elements.state.value;
      if (state !== states[0] && !reference) {
        form.elements.reference.setCustomValidity('Indica la fuente o el siguiente paso de la revisión.');
        form.elements.reference.reportValidity(); return;
      }
      responses = {...responses, ...readReviews(), [activeDimension]:{state, reference}};
      let message = 'Revisión guardada en este navegador.';
      try { localStorage.setItem(workshopKey, JSON.stringify(responses)); }
      catch { message = 'Revisión guardada en esta sesión. Exporta el acta para conservarla.'; }
      drafts.delete(activeDimension); render();
      body.querySelector('.dx-form button').focus({preventScroll:true});
      body.querySelector('[role="status"]').textContent = message;
    }
    function input(event) {
      if (event.target.name === 'reference') event.target.setCustomValidity('');
      preserveDraft();
    }
    const handlers = {click, change, submit, input};
    Object.entries(handlers).forEach(([name,fn]) => root.addEventListener(name,fn));
    render();
    return () => Object.entries(handlers).forEach(([name,fn]) => root.removeEventListener(name,fn));
  };
})();
