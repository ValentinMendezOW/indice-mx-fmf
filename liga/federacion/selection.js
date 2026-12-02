(() => {
  'use strict';
  const {t,esc,icon,external} = window.FMFClient;
  const {clips,model}=window.FMFReplay;
  const source='https://doi.org/10.6084/m9.figshare.c.4415000.v5';
  const enTitle=['Lozano breaks down the left','Lozano turns provider','Gallardo carries into range','The one-two that frees Willian'];
  const enReading=['After Herrera’s duel, Hernández gets involved twice. His second touch changes the angle of the attack and finds Lozano on the left.','Herrera wins a duel in his own half. Lozano carries forward, beats his opponent and plays Hernández through to finish.','Layún finds Gallardo with a long pass from his own third. Gallardo carries diagonally and shoots from outside the box.','Neymar receives on the left, carries inside and feeds Willian back down the flank. Willian then crosses for Neymar in front of goal.'];
  const eventLabels={'Duelo defensivo':'Defensive duel','Pase':'Pass','Duelo ofensivo':'Attacking duel','Remate':'Shot','Conducción':'Carry','Pase filtrado':'Through ball','Pase largo':'Long pass','Centro':'Cross'};
  const rivals={'Alemania':'Germany','Corea del Sur':'South Korea','Brasil':'Brazil'};
  const fmt=n=>n.toLocaleString(window.IndiceI18n.locale,{maximumFractionDigits:2});
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  const zone=([x,y])=>Math.min(model.rows-1,Math.floor(y*model.rows/100))*model.cols+Math.min(model.cols-1,Math.floor(x*model.cols/100));
  const point=([x,y])=>[x*6.6+12,y*3.8+12];
  const pitch='<rect x="12" y="12" width="660" height="380" rx="1"/><path d="M342 12v380M12 88h100v228H12m660-228H572v228h100M12 149h38v106H12m660-106h-38v106h38"/><circle cx="342" cy="202" r="46"/><circle cx="342" cy="202" r="2"/>';
  let remembered={clip:0,index:0};
  window.LigaModules.seleccion=(room,arg,opt={})=>{
    let clip=opt.languageChange?remembered.clip:0, index=opt.languageChange?remembered.index:0, timer=null,running=false;
    const cur=()=>clips[clip], ev=()=>cur().events[index], title=()=>t(cur().title,enTitle[clip]);
    room.innerHTML=`<article class="fd"><header class="fd-head"><div><h1>${t('Mesa de la selección','National-team match analysis')}</h1><p>${t('Revisa, jugada por jugada, cuatro secuencias de México en el Mundial de 2018.','Review four sequences from Mexico’s 2018 World Cup, one play at a time.')}</p></div></header>
    <div class="fd-grid fd-film"><section class="fd-map"><div class="fd-mapbar"><h2 data-title></h2><b data-clock></b></div><svg class="fd-pitch" viewBox="0 0 684 404" role="img" aria-label="${t('Trayectoria observada en el campo','Observed sequence on the pitch')}"><defs><marker id="fd-arrow" viewBox="0 0 10 10" markerWidth="5" markerHeight="5" refX="8" refY="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="#ffd070"/></marker></defs><g class="fd-lines">${pitch}</g><g data-moves></g></svg><div class="fd-mapfoot"><span data-count></span><div><button data-film="back" aria-label="${t('Evento anterior','Previous event')}">${icon('back')}</button><button data-film="play"></button><button data-film="next" aria-label="${t('Evento siguiente','Next event')}">${icon('next')}</button></div></div></section>
    <aside class="fd-info"><label class="fd-select">${t('Secuencia de partido','Match sequence')}<select data-clips>${clips.map((c,i)=>`<option value="${i}">${t(c.title,enTitle[i])} (${c.opponentCode})</option>`).join('')}</select></label><div class="fd-card" data-observation></div></aside></div>
    <div class="fd-film-events" aria-label="${t('Eventos registrados','Recorded events')}"></div>
    <section class="fd-decision"><h2>${t('Decisión del cuerpo técnico','Coaching decision')}</h2><p data-reading></p><div class="fd-links"><a href="#gemelos">${t('Comparar jugadores y simular un relevo','Compare players and simulate a substitution')}${icon('arrow')}</a></div></section>
    <details class="fd-method"><summary>${t('Cómo se preparó la secuencia','How the sequence was prepared')}</summary><p>${t('Se usan posiciones e instantes de acciones anotadas. El mapa no registra trayectorias continuas de todos los jugadores. Para un pase con destino registrado se muestra el cambio del valor de zona, condicionado a completar el pase. El modelo de amenaza esperada se ajustó con 1,826 partidos de cinco ligas europeas; el cuerpo técnico contrasta las conclusiones con el video.','The map uses locations and times from annotated events. Continuous player tracking is unavailable in this dataset. A pass with an observed destination displays the change in zone value, conditional on completing the pass. The expected-threat model was fitted to 1,826 matches in five European leagues. Coaching staff should review the original video.')}</p>${external(source,t('Datos de Wyscout publicados por Pappalardo y Massucco (CC BY 4.0)','Wyscout data published by Pappalardo and Massucco (CC BY 4.0)'))}</details></article>`;
    const play=room.querySelector('[data-film=play]');
    function paint() {
      remembered={clip,index};
      const c=cur(), e=ev(), xy=point(e.start), label=t(e.label,eventLabels[e.label]);
      room.querySelector('[data-clips]').value=clip;
      room.querySelector('[data-title]').textContent=title();
      room.querySelector('[data-clock]').textContent=clock(c.clock+e.t);
      room.querySelector('[data-count]').textContent=t('Evento','Event')+' '+(index+1)+' / '+c.events.length;
      play.innerHTML=icon(running?'pause':'play')+t(running?'Pausar':'Reproducir',running?'Pause':'Play sequence');
      play.setAttribute('aria-pressed',String(running));
      room.querySelector('[data-film=back]').disabled=index===0;
      room.querySelector('[data-film=next]').disabled=index===c.events.length-1;
      const trace=c.events.slice(0,index+1).map((a,j)=>{
        const from=point(a.start);
        if(!a.end)return '';
        const end=point(a.end);
        return `<line x1="${from[0]}" y1="${from[1]}" x2="${end[0]}" y2="${end[1]}" stroke="${index===j?'#ffd070':'#88b7a5'}" stroke-width="${index===j?4:2.3}" ${index===j?'marker-end="url(#fd-arrow)"':''}/>`;
      }).join('');
      room.querySelector('[data-moves]').innerHTML=trace+`<circle cx="${xy[0]}" cy="${xy[1]}" r="7" stroke="#102f31" stroke-width="2" fill="#ffd070"/>`;
      let measure='';
      if(e.kind==='pass'&&e.end) {
        const diff=(model.values[zone(e.end)]-model.values[zone(e.start)])*100;
        measure=`<p class="fd-measure"><b>${diff>=0?'+':''}${fmt(diff)} pp</b> ${t('cambio en amenaza esperada si el pase se completa','change in expected threat if the pass is completed')}</p>`;
      }
      room.querySelector('[data-observation]').innerHTML=`<p class="fd-status">${t('Marcador final','Final score')}<br>${t('México','Mexico')} ${c.score} ${t(c.opponent,rivals[c.opponent])}</p><h3>${esc(e.player)}</h3><strong>${label} (${clock(c.clock+e.t)})</strong>${measure}<p>${c.attacking==='MEX'?t('México en posesión','Mexico in possession'):t('Brasil en posesión','Brazil in possession')}</p>`;
      room.querySelector('[data-reading]').textContent=t(c.reading,enReading[clip])+' '+t('El analista puede guardar este evento para revisarlo con el entrenador.','The analyst can save this event for review with the coach.');
      room.querySelector('.fd-film-events').innerHTML=c.events.map((a,j)=>`<button type="button" data-event="${j}" aria-pressed="${j===index}"><b>${clock(c.clock+a.t)}</b><span>${esc(t(a.label,eventLabels[a.label]))}</span></button>`).join('');
    }
    function halt(){clearTimeout(timer);timer=null;running=false;}
    function schedule(){
      if(index>=cur().events.length-1){halt();paint();return;}
      timer=setTimeout(()=>{index++;paint();schedule();},Math.max(150,(cur().events[index+1].t-cur().events[index].t)*1000));
    }
    room.querySelector('[data-clips]').onchange=e=>{halt();clip=Number(e.target.value);index=0;paint();};
    function click(e){
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.event!==undefined){halt();index=Number(b.dataset.event);paint();room.querySelector(`[data-event="${index}"]`).focus({preventScroll:true});return;}
      if(!b.dataset.film)return;
      if(b.dataset.film==='play'){if(running)halt();else{if(index===cur().events.length-1)index=0;running=true;schedule();}}
      else{halt();index+=b.dataset.film==='next'?1:-1;}paint();
    }
    room.addEventListener('click',click);
    room.ligaEvidence=()=>({title:title()+' ('+clock(cur().clock+ev().t)+')',observation:ev().player+' ('+t(ev().label,eventLabels[ev().label])+')',method:t('Evento del Mundial de 2018 registrado por Wyscout','2018 World Cup event recorded by Wyscout'),url:source});
    paint();return ()=>{halt();room.removeEventListener('click',click);};
  };
})();
