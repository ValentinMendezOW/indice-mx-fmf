(() => {
  'use strict';
  const {t} = window.IndiceI18n;
  const calendar = 'https://elcamino.fmf.mx/';
  const bulletin = 'https://fmf.mx/noticia/las-visorias-el-camino-de-la-fmf-llegan-a-mas-estados-en-busca-de-talento_2311';
  const governance = 'https://www.tvazteca.com/aztecadeportes/quien-francisco-iturbide-nuevo-presidente-ejecutivo-liga-bbva-mx/';
  const academy = 'https://fmf.mx/noticia/concluye-con-gran-exito-la-supercopa-2026-femenil-en-la-casa-del-futbol_2289';
  const states = window.FMF_SCOUTING;
  const agenda = states.flatMap(state => state.visits.map(visit => ({state,visit}))).sort((a,b) => a.visit.start.localeCompare(b.visit.start) || a.state.name.localeCompare(b.state.name,'es'));
  const date = (value, opts) => new Intl.DateTimeFormat(window.IndiceI18n.locale,{...opts,timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  const span = (v) => new Intl.DateTimeFormat(window.IndiceI18n.locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).formatRange(new Date(v.start+'T12:00:00Z'),new Date(v.end+'T12:00:00Z'));
  const esc = s => String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const paths = {arrow:'M4 12h16m-7-7 7 7-7 7',play:'M7 4 20 12 7 20Z',pause:'M8 4v16m8-16v16',back:'m14 6-6 6 6 6',next:'m9 6 6 6-6 6',source:'M6 18 18 6M7 6h11v11'};
  const icon = n => `<svg viewBox="0 0 24 24" class="fd-icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
  const external = (url,label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon('source')}</a>`;
  window.FMFClient = {t,esc,icon,external};
  const completed = states.filter(s=>s.visits.some(v=>v.status==='reported')).length;
  const initial = agenda.findIndex(a=>a.state.id==='AGU');
  let remember = initial;
  window.LigaModules ||= {};
  window.LigaModules.federacion = (room,arg,options={}) => {
    let position = options.languageChange ? remember : initial, timer = null;
    const status = v => v.status==='reported'?t('Proceso concluido','Reported complete'):t('Fecha publicada','Scheduled');
    const ordered = [...states].sort((a,b)=>a.name.localeCompare(b.name,'es'));
    const roleRow = (label,role) => `<div><h3>${label}</h3><p>${role}</p></div>`;
    room.innerHTML = `<article class="fd"><header class="fd-head"><div><h1>${t('Mapa de visorías','Scouting coverage map')}</h1><p>${t('Con El Camino, la FMF busca talento sub-14 y sub-15 para sus selecciones menores femeniles y varoniles.','Through El Camino, FMF scouts U14 and U15 players for its girls’ and boys’ national teams.')}</p></div><div class="fd-date">${t('Corte de datos','Data as of')} <b>${date('2026-12-01',{day:'numeric',month:'long',year:'numeric'})}</b></div></header>
    <section class="fd-grid"><div class="fd-map"><div class="fd-mapbar"><h2>${t('Cobertura nacional','National coverage')}</h2><div class="fd-legend"><span><i class="done"></i>${t('Concluida','Complete')}</span><span><i class="future"></i>${t('Programada','Scheduled')}</span></div></div>
    <svg class="fd-mx" viewBox="-6 0 663 426" aria-label="${t('Mapa de las 32 entidades. También puedes elegir una entidad en el selector.','Map of all 32 states. You can also choose a state from the list.')}"><defs><pattern id="fd-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect width="7" height="7" fill="#224749"/><path d="M0 0v7" stroke="#58948a" stroke-width="1.4"/></pattern></defs><g>${states.map(s=>`<path class="fd-region" data-state="${s.id}" d="${s.path}" fill="${s.visits[0].status==='reported'?'#64a99a':'url(#fd-hatch)'}"><title>${esc(s.name+', '+status(s.visits[0]))}</title></path>`).join('')}</g><g class="fd-pin" pointer-events="none"><circle r="7"/><circle r="2.4"/></g>
    <g class="fd-water" aria-hidden="true"><text x="118" y="310">${t('Océano Pacífico','Pacific Ocean')}</text><text x="498" y="195">${t('Golfo de México','Gulf of Mexico')}</text></g></svg>
    <div class="fd-mapfoot"><span class="fd-sequence"></span><div><button data-act="back" aria-label="${t('Visoría anterior','Previous visit')}">${icon('back')}</button><button data-act="play"></button><button data-act="next" aria-label="${t('Siguiente visoría','Next visit')}">${icon('next')}</button></div></div></div>
    <aside class="fd-info"><div class="fd-stat"><b>${completed}<span> / 32</span></b><p>${t('entidades con al menos una visoría concluida','states with at least one completed scouting visit')}</p></div>
    <label class="fd-select">${t('Explorar entidad','Explore a state')}<select data-fd-select>${ordered.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
    <div class="fd-card" aria-live="polite"></div></aside></section>
    <section class="fd-decision"><h2>${t('Qué decide la FMF','Where FMF makes the decision')}</h2><p>${t('Selecciones Menores puede asignar visores, solicitar una segunda observación y decidir a quién invitar a una concentración. El calendario público permite estudiar la cobertura. Para medir el seguimiento, la FMF necesitaría sus registros internos autorizados.','Youth National Teams can assign scouts, request a second observation and choose whom to invite to camp. The public calendar shows geographic coverage. Measuring follow-up requires authorized internal FMF records.')}</p></section>
    <div class="fd-links"><a href="#seleccion">${t('Preparar a la selección','Prepare the national team')}${icon('arrow')}</a><a href="#derechos">${t('Evaluar derechos comerciales','Evaluate commercial rights')}${icon('arrow')}</a><a href="#evidence">${t('Abrir diagnóstico de IA','Open the AI assessment')}${icon('arrow')}</a></div>
    <section class="fd-mandate"><h2>${t('Quién toma cada decisión','Who owns each decision')}</h2><div class="fd-roles">
    ${roleRow(t('Federación','Federation'),t('Dirige selecciones y su programa de detección de talento. Sus visores y entrenadores conservan la decisión deportiva.','Runs national teams and its talent identification programme. Scouts and coaches retain sporting decisions.'))}
    ${roleRow('Liga MX',t('Administra la competición profesional. Su asociación civil reúne a los 18 clubes y a la FMF dentro del marco federativo.','Manages the professional competition. Its civil association includes the 18 clubs and the FMF within the federation’s legal framework.'))}
    ${roleRow(t('Clubes','Clubs'),t('Gestionan sus planteles y academias. La contratación de jugadores y los activos de cada club requieren decisiones de sus titulares.','Manage their squads and academies. Player recruitment and commercial use of club assets require decisions by the respective rights holders.'))}</div></section><details class="fd-method"><summary>${t('Fuentes y método de cobertura','Coverage sources and method')}</summary><p>${t('La captura del calendario contiene 33 citas en 32 entidades; el Estado de México aparece dos veces. Se conserva el estado publicado el 1 de diciembre. Una fecha programada requiere confirmación posterior. El boletín del 19 de noviembre documentó 16 entidades en ese corte.','The calendar snapshot contains 33 visits across 32 states. The State of Mexico appears twice. Status is recorded as published on December 1. Scheduled visits require later confirmation. The November 19 bulletin reported 16 states at that earlier date.')}</p>
    <div class="fd-source-list">${external(calendar,t('Calendario de El Camino (FMF)','El Camino calendar (FMF)'))}${external(bulletin,t('Boletín de la FMF del 19 de noviembre','FMF bulletin of November 19'))}${external(academy,t('Supercopa de la FMF','FMF Supercopa'))}${external(governance,t('El comisionado de la FMF sobre la estructura de Liga MX','FMF Commissioner on Liga MX governance'))}${external('https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/',t('Límites estatales de Natural Earth','State boundaries from Natural Earth'))}</div></details></article>`;
    const playButton=room.querySelector('[data-act="play"]');
    function controls() {
      playButton.innerHTML = icon(timer?'pause':'play')+t(timer?'Pausar':'Recorrer',timer?'Pause':'Play route');
      playButton.setAttribute('aria-pressed',String(!!timer));
      room.querySelector('[data-act="back"]').disabled=position===0;
      room.querySelector('[data-act="next"]').disabled=position===agenda.length-1;
    }
    function stop() { clearInterval(timer);timer=null;controls(); }
    function update(next) {
      position=remember=next;
      const {state,visit}=agenda[position];
      room.querySelectorAll('[data-state]').forEach(p=>p.classList.toggle('selected',p.dataset.state===state.id));
      room.querySelector('[data-fd-select]').value=state.id;
      room.querySelector('.fd-pin').setAttribute('transform',`translate(${state.center.join(' ')})`);
      room.querySelector('.fd-sequence').textContent=t('Visoría','Visit')+' '+(position+1)+' / '+agenda.length;
      const detail = state.id==='AGU' ? t('La FMF reportó más de 300 participantes en las dos jornadas. Visores de selecciones nacionales realizaron la observación.','FMF reported more than 300 participants over two days. National-team scouts carried out the observations.') : visit.status==='reported'? t('El calendario de El Camino marca este proceso como concluido. Las evaluaciones individuales pertenecen al programa interno.','The El Camino calendar marks this visit as complete. Individual evaluations belong to the internal programme.') : t('La FMF publicó estas fechas para la visoría. El calendario se usa aquí para planear cobertura y recursos.','FMF published these dates for a scouting visit. The calendar supports coverage and resource planning.');
      room.querySelector('.fd-card').innerHTML=`<p class="fd-status">${status(visit)}</p><h3>${esc(state.name)}</h3><strong>${esc(span(visit))}</strong><p>${detail}</p>${external(state.id==='AGU'?bulletin:calendar,t('Ver fuente de la FMF','View FMF source'))}`;
      controls();
    }
    room.querySelector('[data-fd-select]').onchange=e=>{stop();update(agenda.findIndex(a=>a.state.id===e.target.value));};
    room.querySelector('.fd-mx').onclick=e=>{const id=e.target.closest('[data-state]')?.dataset.state;if(id){stop();update(agenda.findIndex(a=>a.state.id===id));}};
    room.querySelector('.fd-mapfoot').onclick=e=>{
      const action=e.target.closest('[data-act]')?.dataset.act;if(!action)return;
      if(action==='play'){
        if(timer){stop();return;}
        if(position===agenda.length-1)update(0);
        timer=setInterval(()=>{if(position<agenda.length-1)update(position+1);if(position===agenda.length-1)stop();},1300);
        controls();
      }else{stop();update(Math.max(0,Math.min(agenda.length-1,position+(action==='next'?1:-1))));}
    };
    room.ligaEvidence=()=>{const {state,visit}=agenda[position];return {title:'El Camino ('+state.name+')',observation:status(visit)+' ('+span(visit)+')',method:t('Calendario público de visorías de la FMF, corte al 1 de diciembre de 2026.','FMF public scouting calendar, as of December 1, 2026.'),url:calendar};};
    update(position);
    return ()=>clearInterval(timer);
  };
})();
