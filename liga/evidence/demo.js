(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const link = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
  const states = ['Pendiente', 'Declarado en entrevista', 'Verificado con evidencia', 'Medido contra línea base'];
  const englishStates = ['Pending', 'Reported in interview', 'Verified with evidence', 'Measured against baseline'];
  const scopeByCase = {
    'mx-el-camino':'fmf', 'mx-fan-engagement':'fmf', 'mx-app':'fmf',
    'mx-sportian':'joint', 'mx-captura':'joint', 'mx-rendimiento':'joint', 'mx-citec':'joint', 'mx-fan-id':'joint',
    'mx-arbitraje':'league', 'mx-contenidos':'league',
    'mx-patrocinio':'external', 'mx-ai-pro':'external'
  };
  let previousView;
  const iconPaths = {download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4', arrow:'M5 12h14m-6-6 6 6-6 6', open:'M7 17 18 6M8 6h10v10', check:'m4 12 5 5L20 6'};
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${iconPaths[name]}"/></svg>`;
  const sourcesList = items => `<ul class="dx-citations">${items.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(s.publisher)} (${esc(s.date)})</b><span>${esc(s.title)}</span>${icon('open')}</a></li>`).join('')}</ul>`;
  const field = (heading, text) => `<div class="dx-field"><h4>${heading}</h4><p>${esc(text)}</p></div>`;
  const workshopKey = 'indice-mx-evaluacion-v1';
  function readReviews() {
    try { return JSON.parse(localStorage.getItem(workshopKey) || '{}') || {}; }
    catch { return {}; }
  }
  let responses = readReviews();
  const drafts = new Map();

  window.LigaModules ||= {};
  window.LigaModules.evidence = (root, route, options = {}) => {
    const english = window.IndiceI18n?.lang === 'en';
    const t = (spanish, en) => english ? en : spanish;
    const locale = english ? 'en-US' : 'es-MX';
    const format = value => Number(value).toLocaleString(locale);
    const stages = t(['Propósito', 'Acceso', 'Uso', 'Impacto'], ['Purpose', 'Access', 'Use', 'Impact']);
    const stageCriteria = t(
      ['Finalidad o compromiso publicado.', 'Herramienta disponible, contrato o piloto.', 'Trabajo realizado en un proceso identificable.', 'Resultado medido frente a una línea base comparable.'],
      ['Published purpose or commitment.', 'Available tool, contract or pilot.', 'Work carried out in an identifiable process.', 'Outcome measured against a comparable baseline.']
    );
    const stateLabel = id => english ? englishStates[states.indexOf(id)] : id;
    const scopes = {
      fmf: t('Programa de la FMF','FMF program'),
      joint: t('Operación compartida','Joint workflow'),
      league: t('Liga o club','League or club'),
      external: t('Transmisor o torneo externo','Broadcaster or external tournament')
    };
    const panels = ['mexico', 'benchmark', 'taller', 'pilotos', 'cobertura'];
    const mexico = t(window.FMF_MEXICO_CASES, window.FMF_MEXICO_CASES_EN);
    const peers = t(window.FMF_PEER_CASES, window.FMF_PEER_CASES_EN);
    const {dimensions, pilots, comparisons, references, governance} = t(window.FMF_FIELDWORK, window.FMF_FIELDWORK_EN);
    const linkedCase = [...mexico, ...peers].find(c => c.id === route);
    const linkedPanel = peers.includes(linkedCase) ? 'benchmark' : 'mexico';
    const panel = panels.includes(route) ? route : linkedPanel;
    root.dataset.diagnosticPanel = panel;
    const records = panel === 'benchmark' ? peers : mexico;
    let activeCase = linkedCase?.id || records[0].id, selectedStage = 0, selectedScope = '', activeDimension = dimensions[0].id, activePilot = pilots[0].id;
    if (options.languageChange && previousView?.route === route) {
      ({activeCase, selectedStage, selectedScope, activeDimension, activePilot} = previousView);
    }
    const asOf = t('1 de diciembre de 2026', '1 December 2026');
    const sourceCount = new Set([...mexico, ...peers].flatMap(c => c.sources.map(s => s.url.split('#')[0]))).size;
    const countries = new Set(peers.map(c => c.country)).size;
    const hero = `<header class="dx-hero"><div class="dx-heading"><h1>${t('Diagnóstico de IA de la FMF', 'FMF AI maturity assessment')}</h1><p>${t('El área de Selecciones Nacionales Menores opera El Camino. La evaluación permite identificar qué decisiones toman los visores, dónde se retrasa el seguimiento y si la asistencia con IA mejora ese proceso.', 'The federation’s youth national teams already run El Camino. Fieldwork can establish which decisions scouts make, where follow-up stalls and whether AI assistance improves the process.')}</p><div class="dx-edition"><time datetime="2026-12-01">${asOf}</time><span>${sourceCount} ${t('fuentes de casos', 'case sources')}</span><button type="button" data-dx-pdf>${icon('download')} ${t('Informe PDF', 'PDF report')}</button></div></div>
      <figure class="dx-figure"><figcaption>${t('Hasta dónde llega la evidencia en México', 'How far the evidence reaches in Mexico')}</figcaption><div class="dx-bars">${stages.map((stage,i) => {
        const count = mexico.filter(c => c.stage === i+1).length;
        const ticks = Array.from({length:mexico.length},(_,j) => `<i class="${j<count?'dx-filled':''}"></i>`).join('');
        return `<div class="dx-bar"><span>${stage}</span><div aria-hidden="true" class="dx-ticks">${ticks}</div><strong>${count}</strong></div>`;
      }).join('')}</div><p>${t(`Cada caso cuenta una vez. La muestra incluye programas de la FMF, capacidades compartidas y procesos de terceros. Impacto exige una línea base comparable.`, `Each case counts once. The sample includes FMF programs, shared capabilities and third-party workflows. Impact requires a comparable baseline.`)}</p></figure></header>`;
    root.innerHTML = `<section class="ev dx">${panel === 'mexico' ? hero : ''}<div class="dx-body"></div></section>`;
    const body = root.querySelector('.dx-body');

    function governanceNote() {
      return `<details class="dx-method"><summary>${esc(governance.title)}</summary><p>${esc(governance.body)}</p>${sourcesList(governance.sources)}</details>`;
    }
    function rubric() {
      return `<details class="dx-method"><summary>${t('Cómo se clasifica la evidencia', 'How evidence is classified')}</summary><ol>${stages.map((s,i) => `<li><strong>${s}</strong><span>${stageCriteria[i]}</span></li>`).join('')}</ol><p>${t('Se clasifica el proceso y el actor que identifica la fuente. Una publicación de proveedor acredita lo que ese proveedor reporta. La ausencia de una medición pública deja abierta la pregunta sobre el resultado interno.', 'Each rating applies to the process and actor identified by the source. A supplier publication establishes what the supplier reports. When no outcome is publicly measured, internal results remain an open question.')}</p></details>`;
    }
    function counterpart(c) {
      const pair = comparisons.find(item => item.peer === c.id);
      if (!pair) return '';
      const local = mexico.find(item => item.id === pair.mexico);
      return `<section class="dx-pair"><h4>${t('Comparación con México', 'Comparison with Mexico')}</h4><a href="#evidence/${esc(local.id)}">${esc(local.title)} ${icon('arrow')}</a><p>${esc(pair.measure)}</p><details><summary>${t('Condiciones para comparar', 'Conditions for comparison')}</summary><p>${esc(pair.caveat)}</p></details></section>`;
    }
    function caseDetail(c) {
      return `<article class="dx-dossier"><div class="dx-meta"><span>${esc(c.country)}, ${esc(c.when)}</span><span>${esc(scopeByCase[c.id] ? scopes[scopeByCase[c.id]] : c.category)}</span></div><h3>${esc(c.title)}</h3><p class="dx-actor">${esc(c.actor)}</p><p class="dx-finding">${esc(c.finding)}</p>${field(t('Alcance de la evidencia','What the evidence establishes'),c.boundary)}${counterpart(c)}<div class="dx-test">${field(t('Qué pedir a la FMF','What to request from FMF'),c.request)}${field(t('Indicador propuesto','Proposed metric'),c.kpi)}</div><h4>${t('Fuentes primarias', 'Primary sources')}</h4>${sourcesList(c.sources)}</article>`;
    }
    function atlas() {
      const visible = records.filter(c =>
        (!selectedStage || c.stage === selectedStage) && (!selectedScope || scopeByCase[c.id] === selectedScope)
      );
      const scopeFilter = panel === 'mexico' ? `<label class="dx-filter">${t('Ámbito del caso','Case scope')}<select data-scope><option value="">${t('Todos los ámbitos','All scopes')}</option>${Object.entries(scopes).map(([id,label])=>`<option value="${id}" ${selectedScope===id?'selected':''}>${label}</option>`).join('')}</select></label>` : '';
      const selected = visible.find(c => c.id === activeCase) || visible[0];
      if (selected) activeCase = selected.id;
      const rows = visible.map(c => `<div class="dx-case-wrap"><button type="button" class="dx-case" data-case="${esc(c.id)}" aria-pressed="${c.id===activeCase}"><span><small>${esc(panel==='benchmark'?c.country:c.category)}</small><strong>${esc(c.title)}</strong></span><span class="dx-step" aria-label="${t('Hito acreditado: ', 'Documented stage: ')}${stages[c.stage-1]}"><span aria-hidden="true">${stages.map((s,i) => `<i class="${i<c.stage?'on':''}"></i>`).join('')}</span><b>${stages[c.stage-1]}</b></span>${icon('arrow')}</button>${c.id===activeCase?`<div class="dx-inline">${caseDetail(c)}</div>`:''}</div>`).join('');
      const title = panel === 'benchmark' ? t('Qué hacen otras federaciones','What other federations do') : t('Qué está documentado en México','What the evidence shows in Mexico');
      const intro = panel === 'benchmark' ? t(`${countries} países. Cada ficha identifica una práctica transferible, el alcance de la fuente y la prueba que permitiría compararla con México.`, `${countries} countries. Each case identifies a transferable practice, what the source establishes and a test for comparison with Mexico.`) : t('Selecciones, clubes, liga y proveedores tienen responsabilidades distintas. Abre un expediente para ver quién opera el proceso y qué conviene comprobar.', 'National teams, clubs, the league and suppliers have distinct responsibilities. Open a case to see who runs the process and what to verify.');
      return `<div class="dx-intro"><div>${panel === 'mexico' ? `<h2>${title}</h2>` : `<h1>${title}</h1>`}<p>${intro}</p></div><div class="dx-filters">${scopeFilter}<label class="dx-filter">${t('Hito acreditado', 'Documented stage')}<select data-stage><option value="0">${t('Todos los hitos', 'All stages')}</option>${stages.map((s,i)=>`<option value="${i+1}" ${selectedStage===i+1?'selected':''}> ${s}</option>`).join('')}</select></label></div></div>
      ${visible.length?`<div class="dx-atlas"><div class="dx-register"><div class="dx-cols"><span>${visible.length} ${t('expedientes', 'cases')}</span><span>${t('Evidencia', 'Evidence')}</span></div>${rows}</div><div class="dx-aside">${caseDetail(selected)}</div></div>`:`<div class="dx-empty"><h3>${t('Sin expedientes para esta selección', 'No cases match this selection')}</h3><p>${t('Prueba otro ámbito o hito para consultar los casos documentados.', 'Choose another scope or stage to see documented cases.')}</p><button type="button" data-clear-stage>${t('Ver todos los expedientes', 'View all cases')}</button></div>`}${governanceNote()}${rubric()}`;
    }
    function getSaved(id) {
      const entry = responses[id];
      return entry && states.includes(entry.state) ? entry : {state:states[0], reference:''};
    }
    function workshop() {
      const d = dimensions.find(v => v.id === activeDimension);
      const entry = drafts.get(d.id) || getSaved(d.id);
      const reviewed = dimensions.filter(x => getSaved(x.id).state !== states[0]).length;
      return `<div class="dx-intro"><div><h1>${t('Evaluación con el equipo de la FMF', 'Assessment workshop with FMF')}</h1><p>${t('Registra lo que el equipo puede demostrar en seis dimensiones. Los hallazgos se guardan en este navegador. Usa referencias internas breves, sin datos personales.', 'Record what the team can demonstrate across six dimensions. Findings are saved in this browser. Use brief internal references without personal data.')}</p></div><button class="dx-action" data-export type="button">${icon('download')} ${t('Exportar acta', 'Export workshop record')}</button></div>
      <div class="dx-atlas"><div class="dx-register"><div class="dx-cols"><span>${t('Dimensiones', 'Dimensions')}</span><span>${reviewed} / ${dimensions.length} ${t('revisadas', 'reviewed')}</span></div>${dimensions.map(x => `<button type="button" data-dimension="${x.id}" aria-pressed="${x.id===d.id}" class="dx-choice"><strong>${esc(x.title)}</strong><small>${esc(stateLabel(getSaved(x.id).state))}</small>${icon('arrow')}</button>`).join('')}</div>
      <article class="dx-dossier dx-work"><h3 tabindex="-1">${esc(d.question)}</h3><p class="dx-actor">${t('Entrevistar a ', 'Interview ')}${esc(d.owner)}</p>${field(t('Evidencia que solicitar','Evidence to request'),d.artifact)}${field(t('Prueba de campo','Field test'),d.test)}${field(t('Indicador','Metric'),d.metric)}${field(t('Decisión que permite tomar','Decision supported'),d.decision)}
      <form class="dx-form"><label>${t('Resultado de la revisión', 'Review status')}<select name="state">${states.map(s=>`<option value="${esc(s)}" ${s===entry.state?'selected':''}>${esc(stateLabel(s))}</option>`).join('')}</select></label><label>${t('Referencia o siguiente paso', 'Reference or next step')}<textarea name="reference" rows="2" maxlength="900" placeholder="${t('Ej. Informe de jornada revisado con el analista', 'E.g. matchweek report reviewed with the analyst')}" ${entry.state!==states[0]?'required':''}>${esc(entry.reference)}</textarea></label><button class="dx-primary" type="submit">${t('Guardar revisión', 'Save review')}</button><span class="dx-feedback" role="status"></span></form></article></div>
      <details class="dx-method"><summary>${t('Referencias para el diseño de las pruebas', 'References for test design')}</summary><p>${t('El taller propone pruebas propias de la FMF. El marco NIST orienta la gestión del riesgo, el formato EPTS de FIFA sirve para contrastar exportaciones y la carta de FIFPRO orienta las preguntas sobre derechos de los jugadores.', 'These tests are proposed for FMF. The NIST framework informs risk management, FIFA’s EPTS format supports export comparisons and the FIFPRO charter informs questions about players’ data rights.')}</p>${sourcesList(references)}</details>`;
    }
    function plan() {
      const p = pilots.find(x => x.id === activePilot);
      const phases = [['1–30',t('Medir el proceso vigente','Measure the current process'),p.baseline],['31–60',t('Probar en paralelo','Test in parallel'),p.test],['61–90',t('Decidir si se amplía','Decide whether to expand'),p.gate]];
      return `<div class="dx-intro"><div><h1>${t('Decisiones de inversión', 'Investment decisions')}</h1><p>${t('Selecciona el proceso que tiene un responsable, datos accesibles y una decisión próxima. Los criterios y las metas son propuestas para acordar con la FMF.', 'Select a process with an owner, accessible data and an upcoming decision. The proposed criteria and targets should be agreed with FMF.')}</p></div></div>
      <div class="dx-pilot-nav">${pilots.map(x=>`<button type="button" data-pilot="${x.id}" aria-pressed="${x.id===p.id}">${esc(x.title)}</button>`).join('')}</div><article class="dx-pilot"><div><h3>${esc(p.title)}</h3><p>${esc(p.value)}</p><small>${t('Responsable propuesto', 'Proposed owner')}</small><b>${esc(p.owner)}</b></div><ol class="dx-schedule">${phases.map(([days,title,text])=>`<li><span>${t('Días', 'Days')} <b>${days}</b></span><section><h4>${title}</h4><p>${esc(text.replace(/^(?:Días|Days) [^.]+\. /,''))}</p></section></li>`).join('')}</ol></article>${field(t('Control antes de escalar','Control before expansion'),p.control)}`;
    }
    function coverage() {
      const data = window.LIGA_DATA, audit = window.LIGA_AUDIT, pulse = window.PULSE_DATA.meta;
      const regular = data.tournaments.reduce((n,tournament) => n + tournament.regularCount, 0);
      const years = [...new Set(data.tournaments.map(tournament => tournament.year))];
      const holdout = window.LIGA_HOLDOUT, recent = holdout?.matches ?? [];
      const attendanceCount = recent.filter(match => match.attendance !== null).length;
      const lastEvent = new Intl.DateTimeFormat(locale, {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'}).format(new Date(pulse.eventLast+'T12:00:00Z'));
      const strip = ['Clausura','Apertura'].map(half => `<tr><th scope="row">${half}</th>${years.map(year => {
        const tournament = data.tournaments.find(item => item.year === year && item.half === half);
        if (!tournament) return `<td class="ev-blank" aria-label="${t('Fuera del periodo', 'Outside period')}">—</td>`;
        const title = t(
          `${tournament.label}, ${tournament.regularCount} de fase regular y ${tournament.playoffCount} de fase final`,
          `${tournament.label}, ${tournament.regularCount} regular-season and ${tournament.playoffCount} playoff matches`
        );
        return `<td class="${tournament.complete?'':'ev-partial'}" title="${esc(title)}">${tournament.regularCount+tournament.playoffCount}</td>`;
      }).join('')}</tr>`).join('');
      const dataAudit = audit ? `<p>${t(
        `De ${format(audit.rows)} filas de calendario, ${format(audit.scored)} tienen marcador y enlazan con el archivo. Coinciden ${format(audit.scoreAgreement)} marcadores. Atlas–América de febrero de 2021 y Querétaro–Atlas de marzo de 2022 conservan el resultado administrativo. Se corrigieron dos fichas de liguilla al contrastar los registros.`,
        `Of ${format(audit.rows)} schedule rows, ${format(audit.scored)} have a score and match the archive. Scores agree for ${format(audit.scoreAgreement)} matches. Atlas–América in February 2021 and Querétaro–Atlas in March 2022 retain their administrative results. Two playoff records were corrected during reconciliation.`
      )}</p>` : '';
      const recentEvidence = holdout ? `<section class="ev-recent"><h3>${t('Resultados de 2025 y 2026','2025 and 2026 results')}</h3><p>${t(
        `La ampliación añade ${format(recent.length)} partidos de fase regular, con fecha, jornada y enlace al informe arbitral de Liga MX. El archivo incluye el nombre del estadio en los ${format(recent.length)} encuentros y la asistencia en ${format(attendanceCount)}. Los puntos, goles y resultados de los 18 clubes de cada torneo coinciden con las tablas publicadas por Guadalajara.`,
        `The extension adds ${format(recent.length)} regular-season matches with dates, matchweeks and links to Liga MX referee reports. The archive names the stadium for all ${format(recent.length)} matches and records attendance for ${format(attendanceCount)}. Points, goals and results for each tournament’s 18 clubs match Guadalajara’s published standings.`
      )}</p><p>${t('Adaptación de las tablas de los colaboradores de Wikipedia en español. Se normalizaron los equipos, las fechas, los estadios y la asistencia reportada. Esta porción del archivo se comparte bajo CC BY-SA 4.0.', 'Adapted from tables published by Spanish-language Wikipedia contributors. Team names, dates, stadiums and reported attendance were standardized. This part of the archive is shared under CC BY-SA 4.0.')}</p><div class="ev-links">${holdout.sources.map(source=>link(source.url,source.label)).join('')}${link(holdout.license.url,holdout.license.name)}${link('https://www.chivasdecorazon.com.mx/en/estadisticas/tabla_general/Apertura-2026',t('Tabla oficial de Guadalajara para el Apertura 2026','Guadalajara’s official Apertura 2026 standings'))}</div></section>` : '';
      return `<div class="ev-section-intro"><h1>${t('Qué partidos entran en cada análisis','Matches included in each analysis')}</h1><p>${t(
        `La base histórica contiene ${format(data.matches.length)} resultados entre julio de 2010 y mayo de 2025. La ampliación de 2025–26 aporta ${format(recent.length)} partidos regulares posteriores. La cobertura de eventos tiene su propio calendario.`,
        `The historical dataset contains ${format(data.matches.length)} results from July 2010 through May 2025. The 2025–26 extension adds ${format(recent.length)} later regular-season matches. Event coverage follows a separate schedule.`
      )}</p></div><div class="ev-tournaments"><table aria-label="${t('Partidos registrados en cada torneo','Recorded matches by tournament')}"><thead><tr><th scope="col">${t('Torneo','Tournament')}</th>${years.map(year=>`<th scope="col">${year}</th>`).join('')}</tr></thead><tbody>${strip}</tbody></table></div><p class="ev-note">${t('Clausura 2020 cerró después de diez jornadas. Apertura 2019 tuvo 19 clubes y una jornada de descanso por equipo.', 'Clausura 2020 ended after ten matchweeks. Apertura 2019 had 19 clubs and one bye per team.')}</p><div class="ev-sources"><article><h3>${t('Resultados y clasificación', 'Results and standings')}</h3><p>${t(
        `${format(regular)} resultados de fase regular y ${format(data.matches.length-regular)} de fase final. Se usa el marcador a 90 minutos, con tiempo añadido. Las asignaciones administrativas están identificadas.`,
        `${format(regular)} regular-season and ${format(data.matches.length-regular)} playoff results. The archive uses the score after 90 minutes plus stoppage time. Administrative awards are identified.`
      )}</p>${dataAudit}<div class="ev-links">${link(data.source.url,t('Archivo de Liga MX en OpenFootball','Liga MX archive on OpenFootball'))}${link(data.source.licenseUrl,t('Licencia CC0','CC0 license'))}${audit?link(audit.source,t('Calendario y resultados en Kaggle','Schedule and results on Kaggle')):''}${link('https://www.tolucafc.com/palmares-clausura-2025',t('Resultados del Clausura 2025 según Toluca','Clausura 2025 results from Toluca'))}</div></article><article><h3>${t('Eventos y partidos comparables','Events and comparable matches')}</h3><p>${t(
        `De ${format(pulse.fixtures)} fichas de calendario, ${format(pulse.withEvents)} incluyen eventos. Hay ${format(pulse.events)} registros de goles, tarjetas, cambios y revisiones. El último evento registrado corresponde al ${lastEvent}.`,
        `Of ${format(pulse.fixtures)} fixtures, ${format(pulse.withEvents)} include events. There are ${format(pulse.events)} records of goals, cards, substitutions and reviews. The last recorded event is dated ${lastEvent}.`
      )}</p><p>${t(
        `La comparación de estados usa ${format(pulse.eligible)} partidos de fase regular cuyos eventos reproducen el marcador al descanso y al cierre. Se excluyen ${format(pulse.audit.post)} de liguilla, ${format(pulse.audit.unplayed)} sin resultado, ${format(pulse.audit.award)} resueltos administrativamente y ${format(pulse.audit.missing)} sin eventos.`,
        `Match-state comparisons use ${format(pulse.eligible)} regular-season matches whose events reproduce the half-time and final scores. Exclusions comprise ${format(pulse.audit.post)} playoff fixtures, ${format(pulse.audit.unplayed)} without a result, ${format(pulse.audit.award)} administrative awards and ${format(pulse.audit.missing)} without events.`
      )}</p><div class="ev-links">${link('https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022',t('Partidos de Kaggle','Match data on Kaggle'))}${link('https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events',t('Eventos de Kaggle','Event data on Kaggle'))}</div></article></div>${recentEvidence}<section class="ev-recent"><h3>${t('Gemelos digitales de jugadores','Player digital twins')}</h3><p>${t('Los perfiles de México reúnen las cinco fichas de FIFA de 2026 y los eventos de Wyscout de cuatro partidos de 2018. Para Guadalajara y Tapatío se reconstruyeron minutos y goles de 32 cédulas arbitrales del Apertura 2026. Cada plantilla tiene su propia referencia por posición.','Mexico’s profiles combine five FIFA match reports from 2026 and Wyscout events from four fixtures in 2018, each in a separate competition sample. For Guadalajara and Tapatío, minutes and goals come from 32 regular-season Apertura 2026 referee reports. Each squad has its own position reference.')}</p><div class="ev-links"><a href="#gemelos">${t('Explorar perfiles y revisar la validación','Explore players and inspect validation')}</a></div></section>`;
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
      if (b.hasAttribute('data-dx-pdf')) { (document.getElementById(english ? 'research-pdf-en' : 'research-pdf') || document.getElementById('research-pdf')).click(); return; }
      if (b.hasAttribute('data-export')) {
        const notes = dimensions.map(d => {
          const entry = getSaved(d.id);
          return [d.title, t('Responsable propuesto\n','Proposed owner\n')+d.owner, t('Resultado\n','Status\n')+stateLabel(entry.state), t('Referencia\n','Reference\n')+(entry.reference||t('Pendiente','Pending')), t('Evidencia solicitada\n','Evidence requested\n')+d.artifact, t('Prueba\n','Test\n')+d.test, t('Indicador\n','Metric\n')+d.metric, t('Decisión\n','Decision\n')+d.decision].join('\n');
        });
        window.LigaNav.download(t('Acta-diagnostico-FMF.txt','FMF-workshop-record.txt'), t('Evaluación interna de IA de la FMF\n','FMF internal AI assessment\n')+new Date().toLocaleDateString(locale)+'\n\n'+notes.join('\n\n'), 'text/plain;charset=utf-8');
        return;
      }
      if (b.dataset.case) activeCase = b.dataset.case;
      else if (b.dataset.dimension) { preserveDraft(); activeDimension = b.dataset.dimension; }
      else if (b.dataset.pilot) activePilot = b.dataset.pilot;
      else if (b.hasAttribute('data-clear-stage')) { selectedStage = 0; selectedScope = ''; }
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
      if (event.target.matches('[data-scope]')) {
        selectedScope = event.target.value; render();
        body.querySelector('[data-scope]').focus({preventScroll:true});
      }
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
        form.elements.reference.setCustomValidity(t('Indica la fuente o el siguiente paso de la revisión.','Enter the source or next step for the review.'));
        form.elements.reference.reportValidity(); return;
      }
      responses = {...responses, ...readReviews(), [activeDimension]:{state, reference}};
      let message = t('Revisión guardada en este navegador.','Review saved in this browser.');
      try { localStorage.setItem(workshopKey, JSON.stringify(responses)); }
      catch { message = t('Revisión guardada en esta sesión. Exporta el acta para conservarla.','Review saved for this session. Export the workshop record to keep it.'); }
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
    return () => {
      preserveDraft();
      delete root.dataset.diagnosticPanel;
      previousView = {route, activeCase, selectedStage, selectedScope, activeDimension, activePilot};
      Object.entries(handlers).forEach(([name,fn]) => root.removeEventListener(name,fn));
    };
  };
})();
