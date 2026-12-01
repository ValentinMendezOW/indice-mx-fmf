/* A grouped reliability diagram. Group widths, denominators, outcome counts,
   and mean predicted confidence come directly from the offline validation. */
(function(){
  const models={frozen:['Poisson congelado','#007c74'],online:['Poisson actualizado','#b34c3b'],elo:['Elo actualizado','#946c1f'],baseline:['Liga por sede','#647977']};
  const labels=['Victoria local','Empate','Victoria visitante'];
  const fmt=(n,k=1)=>n.toLocaleString('es-MX',{minimumFractionDigits:k,maximumFractionDigits:k});
  const pct=n=>fmt(100*n,0)+'%';
  const stamp=d=>new Date(d+'T12:00:00Z').toLocaleDateString('es-MX',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  function wilson(w,n){
    const z=1.96,p=w/n,den=1+z*z/n,center=(p+z*z/(2*n))/den;
    const width=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/den;
    return [Math.max(0,center-width),Math.min(1,center+width)];
  }
  function install(host){
    const base=window.LIGA_FORWARD, sets=[base,...(base.external||[])];
    const state={set:sets.length-1,scope:'all',result:0,model:'frozen',bin:null};
    const q=k=>host.querySelector('[data-cal="'+k+'"]');
    function study(){return sets[state.set];}
    function cohort(){return study().scopes[state.scope];}
    const periodNames={all:'Todas las jornadas',early:'Jornadas 1–8',late:'Jornadas 9–17'};
    const options=sets.map((s,i)=>'<option value="'+i+'">'+(s.label||'Clausura 2025')+'</option>').join('');
    host.innerHTML='<div class="lp-validation"><div class="lv-heading"><div><span class="lv-kicker">Validación fuera de muestra</span><h2>¿Se sostiene el pronóstico?</h2></div><div class="lv-selects">'+
      (sets.length>1?'<label>Torneo de prueba<select data-cal="study">'+options+'</select></label>':'')+
      '<label>Tramo de la prueba<select data-cal="period">'+Object.entries(periodNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label></div></div>'+
      '<div class="lv-columns"><div class="lv-graph"><div class="lv-graph-title"><h3>Calibración</h3><div class="lv-outcomes" aria-label="Resultado observado">'+labels.map((l,i)=>'<button type="button" data-result="'+i+'">'+l+'</button>').join('')+'</div></div>'+
      '<svg data-cal="plot" role="group" aria-label="Probabilidad prevista contra frecuencia observada" viewBox="0 0 460 235"></svg><div class="lv-focus" data-cal="read"></div></div>'+
      '<div class="lv-metrics"><div class="lv-benchhead"><h3>Error de pronóstico</h3><span data-cal="meta"></span></div><div class="lv-scorelist" data-cal="scores"></div><div class="lv-headtohead" data-cal="head"></div></div></div>'+
      '<details class="lv-method"><summary>Cómo se retuvieron los partidos y se midió el error</summary><div data-cal="method"></div></details></div>';
    function rows(name){
      return cohort().reliability[name][state.result].map(([n,sum,w],i)=>({n,w,i,p:n?sum/n:0,o:n?w/n:0})).filter(b=>b.n);
    }
    function active(){
      const rr=rows(state.model);
      return rr.find(b=>b.i===state.bin)||rr.reduce((a,b)=>b.n>a.n?b:a);
    }
    function draw(){
      const g=cohort(), ds=study();
      if(q('study'))q('study').value=String(state.set);
      q('meta').textContent=g.n+' partidos · Brier 1 / E / 2 · menor es mejor';
      for(const b of host.querySelectorAll('[data-result]'))b.setAttribute('aria-pressed',String(+b.dataset.result===state.result));
      const order=Object.keys(models).sort((a,b)=>g.brier[a]-g.brier[b]);
      q('scores').innerHTML=order.map(k=>'<button type="button" data-model="'+k+'" aria-pressed="'+(state.model===k)+'"><span class="lv-chip" style="background:'+models[k][1]+'"></span><span>'+models[k][0]+'</span><b>'+fmt(g.brier[k],4)+'</b></button>').join('');
      q('head').innerHTML='<strong>'+g.head.frozen+' / '+g.n+'</strong><span>partidos con menor error del Poisson congelado frente al actualizado. El actualizado tuvo menor error en '+g.head.online+'.</span>';
      const X=v=>53+366*v,Y=v=>197-171*v;
      let grid='';
      for(const t of [0,.25,.5,.75,1]){
        grid+='<path d="M'+X(t)+' '+Y(1)+'V'+Y(0)+'M'+X(0)+' '+Y(t)+'H'+X(1)+'" stroke="#d7ded3"/><text x="'+X(t)+'" y="212" text-anchor="middle">'+pct(t)+'</text><text x="44" y="'+(Y(t)+3)+'" text-anchor="end">'+pct(t)+'</text>';
      }
      function series(name){
        const rr=rows(name), c=models[name][1], isOn=name===state.model;
        const pts=rr.filter(b=>b.n>=5);
        const poly=pts.length>1?'<polyline points="'+pts.map(b=>X(b.p)+','+Y(b.o)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+(isOn?2.2:.9)+'"/>':'';
        return '<g opacity="'+(isOn?1:.32)+'">'+poly+rr.map(b=>{
          const [lo,hi]=wilson(b.w,b.n), x=X(b.p), y=Y(b.o), activeBin=isOn&&b.i===active().i;
          const hit='Probabilidad '+pct(b.p)+', frecuencia '+pct(b.o)+', '+b.n+' partidos';
          return (activeBin?'<path d="M'+x+' '+Y(lo)+'V'+Y(hi)+'M'+(x-4)+' '+Y(lo)+'h8M'+(x-4)+' '+Y(hi)+'h8" stroke="'+c+'" stroke-width="1.3"/>':'')+
            '<g '+(isOn?'tabindex="0" role="button" data-calbin="'+b.i+'" aria-label="'+hit+'"':'')+'><title>'+hit+'</title><circle cx="'+x+'" cy="'+y+'" r="'+(.9+Math.sqrt(b.n)/2.1)+'" fill="'+(b.n<5?'#faf9f3':c)+'" stroke="'+c+'" stroke-width="'+(isOn?1.2:.8)+'"/>'+(activeBin?'<circle cx="'+x+'" cy="'+y+'" r="'+(4.3+Math.sqrt(b.n)/2.1)+'" fill="none" stroke="'+c+'"/>':'')+(isOn?'<circle cx="'+x+'" cy="'+y+'" r="8" fill="transparent"/>':'')+'</g>';
        }).join('')+'</g>';
      }
      q('plot').innerHTML=grid+'<path d="M'+X(0)+' '+Y(0)+'L'+X(1)+' '+Y(1)+'" fill="none" stroke="#8c9b8a" stroke-width="1.3" stroke-dasharray="4 4"/>'+
        Object.keys(models).sort((a,b)=>Number(a===state.model)-Number(b===state.model)).map(series).join('')+
        '<text x="53" y="16">Frecuencia observada</text><text x="418" y="230" text-anchor="end">Probabilidad prevista</text>';
      const b=active(),[lo,hi]=wilson(b.w,b.n);
      q('read').innerHTML='<b>'+pct(b.p)+' previsto · '+pct(b.o)+' observado</b><span>'+b.w+' de '+b.n+' partidos. Intervalo de Wilson al 95% '+pct(lo)+'–'+pct(hi)+'.</span>';
      q('method').innerHTML='<p>El modelo congelado conserva las fortalezas de los clubes y las medias de gol por sede aprendidas hasta el '+stamp(ds.cut)+', con '+fmt(ds.trainingN,0)+' partidos de fase regular. La prueba contiene '+ds.scopes.all.n+' marcadores de '+(ds.label||'Clausura 2025')+', del '+stamp(ds.scopes.all.from)+' al '+stamp(ds.scopes.all.to)+'. '+(ds.note||'Se utilizan las 17 jornadas etiquetadas por la fuente y se excluye la liguilla.')+'</p>'+
        '<p>Los modelos actualizados incorporan resultados previos una vez cerrada cada fecha. Elo parte de 1500 puntos por club, con K = 20, ventaja local de 60 puntos y peso de empate de 0.75 en la fórmula de Davidson. La referencia de liga fija usa medias de gol por sede. El Brier suma el error cuadrático de las tres probabilidades y lo promedia entre partidos. Un valor de cero corresponde a una predicción perfecta.</p>'+
        '<p>La diagonal indica coincidencia entre probabilidad y frecuencia. Los puntos agrupan probabilidades en tramos de diez puntos porcentuales, con área proporcional a su muestra. Los círculos huecos contienen menos de cinco partidos. El intervalo describe la proporción observada en el grupo seleccionado y puede ser amplio con muestras pequeñas. <a href="'+ds.source+'" target="_blank" rel="noopener noreferrer">'+(ds.sourceLabel||'OpenFootball · CC0')+'</a>'+ (ds.license?' · Adaptación de resultados bajo <a href="'+ds.license.url+'" target="_blank" rel="noopener noreferrer">'+ds.license.name+'</a>.':'')+(ds.attributionSources?' '+ds.attributionSources.map(r=>'<a href="'+r.url+'" target="_blank" rel="noopener noreferrer">'+r.label+'</a>').join(' · '):'')+'</p>';
    }
    function click(e){
      const b=e.target.closest('[data-result],[data-model],[data-calbin]');if(!b)return;
      if(b.dataset.result!=null){state.result=+b.dataset.result;state.bin=null;}
      else if(b.dataset.model){state.model=b.dataset.model;state.bin=null;}
      else state.bin=+b.dataset.calbin;
      draw();if(b.dataset.calbin!=null)host.querySelector('[data-calbin="'+state.bin+'"]')?.focus({preventScroll:true});
      else if(b.dataset.model)host.querySelector('[data-model="'+state.model+'"]')?.focus({preventScroll:true});
    }
    function change(e){if(e.target===q('study'))state.set=+e.target.value;if(e.target===q('period'))state.scope=e.target.value;state.bin=null;draw();}
    function key(e){if(e.target.closest('[data-calbin]')&&['Enter',' '].includes(e.key)){e.preventDefault();click(e);}}
    host.addEventListener('click',click);host.addEventListener('change',change);host.addEventListener('keydown',key);
    draw();
    return {evidence(){
      const d=study(),g=cohort(),b=active();
      return {title:'Validación · '+(d.label||'Clausura 2025')+' · '+periodNames[state.scope],
        observation:g.n+' partidos. Brier '+Object.keys(models).map(k=>models[k][0]+' '+fmt(g.brier[k],4)).join(', ')+'. '+models[state.model][0]+' para '+labels[state.result].toLowerCase()+': '+pct(b.p)+' previsto y '+pct(b.o)+' observado en '+b.n+' partidos.',
        method:'Poisson congelado al '+stamp(d.cut)+', referencias actualizadas solo al cierre de fechas anteriores. Intervalos de Wilson de 95% por grupo de probabilidad.',url:d.source};
    },cleanup(){host.removeEventListener('click',click);host.removeEventListener('change',change);host.removeEventListener('keydown',key);}};
  }
  window.LigaCalibration=install;
})();
