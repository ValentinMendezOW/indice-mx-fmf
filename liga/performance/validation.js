/* A grouped reliability diagram. Group widths, denominators, outcome counts,
   and mean predicted confidence come directly from the offline validation. */
window.LigaCalibration = window.IndiceDemoRenderer(function (tr) {
  const models={frozen:[tr("Poisson congelado", "Frozen Poisson"),'#007c74'],online:[tr("Poisson actualizado", "Updated Poisson"),'#b34c3b'],elo:[tr("Elo actualizado", "Updated Elo"),'#946c1f'],baseline:[tr("Liga por sede", "League by venue"),'#647977']};
  const labels=[tr("Victoria local", "Home win"),tr("Empate", "Draw"),tr("Victoria visitante", "Away win")];
  const fmt=(n,k=1)=>n.toLocaleString(tr("es-MX", "en-US"),{minimumFractionDigits:k,maximumFractionDigits:k});
  const pct=n=>fmt(100*n,0)+'%';
  const stamp=d=>new Date(d+'T12:00:00Z').toLocaleDateString(tr("es-MX", "en-US"),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  function wilson(w,n){
    const z=1.96,p=w/n,den=1+z*z/n,center=(p+z*z/(2*n))/den;
    const width=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)/den;
    return [Math.max(0,center-width),Math.min(1,center+width)];
  }
  function install(host, _arg, previous){
    const base=window.LIGA_FORWARD, sets=[base,...(base.external||[])];
    const studyTitle = study => study.label === "Tres torneos posteriores" ? tr(study.label,"Three later tournaments") : (study.label || "Clausura 2025");
    const scopeNote = study => {
      if (!study.note) return tr("Se utilizan las 17 jornadas etiquetadas por la fuente y se excluye la liguilla.", "All 17 source-labelled matchdays are included and playoffs are excluded.");
      const english = study.label === "Tres torneos posteriores"
        ? "The 51 matchdays span the three tournaments following April 2025. Frozen Poisson retains that single fit. Updated comparison models incorporate results from earlier dates."
        : "The 17 matchdays come from Spanish Wikipedia contributors’ tables linking to Liga MX reports. The frozen benchmark retains its April 2025 fit for all three later tournaments.";
      return tr(study.note, english);
    };
    const state={set:sets.length-1,scope:'all',result:0,model:'frozen',bin:null,...previous};
    const q=k=>host.querySelector('[data-cal="'+k+'"]');
    function study(){return sets[state.set];}
    function cohort(){return study().scopes[state.scope];}
    const periodNames={all:tr("Todas las jornadas", "All matchdays"),early:tr("Jornadas 1–8", "Matchdays 1–8"),late:tr("Jornadas 9–17", "Matchdays 9–17")};
    const options=sets.map((s,i)=>'<option value="'+i+'">'+studyTitle(s)+'</option>').join('');
    host.innerHTML=`<div class="lp-validation"><div class="lv-heading"><div><span class="lv-kicker">${tr("Validación fuera de muestra", "Out-of-sample validation")}</span><h2>${tr("¿Se sostiene el pronóstico?", "How well does the forecast hold up?")}</h2></div><div class="lv-selects">`+
      (sets.length>1?`<label>${tr("Torneo de prueba", "Test tournament")}<select data-cal="study">`+options+'</select></label>':'')+
      `<label>${tr("Tramo de la prueba", "Test period")}<select data-cal="period">`+Object.entries(periodNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label></div></div>'+
      `<div class="lv-columns"><div class="lv-graph"><div class="lv-graph-title"><h3>${tr("Calibración", "Calibration")}</h3><div class="lv-outcomes" aria-label="${tr("Resultado observado", "Observed outcome")}">`+labels.map((l,i)=>'<button type="button" data-result="'+i+'">'+l+'</button>').join('')+'</div></div>'+
      `<svg data-cal="plot" role="group" aria-label="${tr("Probabilidad prevista contra frecuencia observada", "Forecast probability against observed frequency")}" viewBox="0 0 460 235"></svg><div class="lv-focus" data-cal="read"></div></div>`+
      `<div class="lv-metrics"><div class="lv-benchhead"><h3>${tr("Error de pronóstico", "Forecast error")}</h3><span data-cal="meta"></span></div><div class="lv-scorelist" data-cal="scores"></div><div class="lv-headtohead" data-cal="head"></div></div></div>`+
      `<details class="lv-method"><summary>${tr("Cómo se retuvieron los partidos y se midió el error", "How matches were held out and error was measured")}</summary><div data-cal="method"></div></details></div>`;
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
      q('meta').textContent=g.n+tr(" partidos. Menor puntuación de Brier (1 / E / 2) indica menor error.", " matches. A lower Brier score (H / D / A) indicates less error.");
      for(const b of host.querySelectorAll('[data-result]'))b.setAttribute('aria-pressed',String(+b.dataset.result===state.result));
      const order=Object.keys(models).sort((a,b)=>g.brier[a]-g.brier[b]);
      q('scores').innerHTML=order.map(k=>'<button type="button" data-model="'+k+'" aria-pressed="'+(state.model===k)+'"><span class="lv-chip" style="background:'+models[k][1]+'"></span><span>'+models[k][0]+'</span><b>'+fmt(g.brier[k],4)+'</b></button>').join('');
      q('head').innerHTML='<strong>'+g.head.frozen+' / '+g.n+`</strong><span>${tr("partidos con menor error del Poisson congelado frente al actualizado. El actualizado tuvo menor error en", "matches where frozen Poisson had lower error than the updated model. The updated model had lower error in")} `+g.head.online+'.</span>';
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
          const hit=tr("Probabilidad ", "Probability ")+pct(b.p)+tr(", frecuencia ", ", frequency ")+pct(b.o)+', '+b.n+tr(" partidos", " matches");
          return (activeBin?'<path d="M'+x+' '+Y(lo)+'V'+Y(hi)+'M'+(x-4)+' '+Y(lo)+'h8M'+(x-4)+' '+Y(hi)+'h8" stroke="'+c+'" stroke-width="1.3"/>':'')+
            '<g '+(isOn?'tabindex="0" role="button" data-calbin="'+b.i+'" aria-label="'+hit+'"':'')+'><title>'+hit+'</title><circle cx="'+x+'" cy="'+y+'" r="'+(.9+Math.sqrt(b.n)/2.1)+'" fill="'+(b.n<5?'#faf9f3':c)+'" stroke="'+c+'" stroke-width="'+(isOn?1.2:.8)+'"/>'+(activeBin?'<circle cx="'+x+'" cy="'+y+'" r="'+(4.3+Math.sqrt(b.n)/2.1)+'" fill="none" stroke="'+c+'"/>':'')+(isOn?'<circle cx="'+x+'" cy="'+y+'" r="8" fill="transparent"/>':'')+'</g>';
        }).join('')+'</g>';
      }
      q('plot').innerHTML=grid+'<path d="M'+X(0)+' '+Y(0)+'L'+X(1)+' '+Y(1)+'" fill="none" stroke="#8c9b8a" stroke-width="1.3" stroke-dasharray="4 4"/>'+
        Object.keys(models).sort((a,b)=>Number(a===state.model)-Number(b===state.model)).map(series).join('')+
        `<text x="53" y="16">${tr("Frecuencia observada", "Observed frequency")}</text><text x="418" y="230" text-anchor="end">${tr("Probabilidad prevista", "Forecast probability")}</text>`;
      const b=active(),[lo,hi]=wilson(b.w,b.n);
      q('read').innerHTML='<b>'+pct(b.p)+tr(" previsto, ", " forecast, ")+pct(b.o)+` ${tr("observado", "observed")}</b><span>`+b.w+tr(" de ", " of ")+b.n+tr(" partidos. Intervalo de Wilson al 95% ", " matches. 95% Wilson interval ")+pct(lo)+'–'+pct(hi)+'.</span>';
      q('method').innerHTML=`<p>${tr("El modelo congelado conserva las fortalezas de los clubes y las medias de gol por sede aprendidas hasta el", "The frozen model retains club strengths and venue-specific goal rates learned through")} `+stamp(ds.cut)+tr(", con ", ", using ")+fmt(ds.trainingN,0)+tr(" partidos de fase regular. La prueba contiene ", " regular-season matches. The test contains ")+ds.scopes.all.n+tr(" marcadores de ", " scorelines from ")+studyTitle(ds)+tr(", del ", ", from ")+stamp(ds.scopes.all.from)+tr(" al ", " to ")+stamp(ds.scopes.all.to)+'. '+scopeNote(ds)+'</p>'+
        `<p>${tr("Los modelos actualizados incorporan resultados previos una vez cerrada cada fecha. Elo parte de 1500 puntos por club, con K = 20, ventaja local de 60 puntos y peso de empate de 0.75 en la fórmula de Davidson. La referencia de liga fija usa medias de gol por sede. El Brier suma el error cuadrático de las tres probabilidades y lo promedia entre partidos. Un valor de cero corresponde a una predicción perfecta.", "Updated models incorporate earlier results only once a match date has ended. Elo starts each club at 1,500, with K = 20, 60 points of home advantage and a draw weight of 0.75 in the Davidson formula. The fixed league benchmark uses venue-specific goal means. The Brier score sums the squared error of the three probabilities and averages it across matches. Zero is a perfect forecast.")}</p>`+
        `<p>${tr("La diagonal indica coincidencia entre probabilidad y frecuencia. Los puntos agrupan probabilidades en tramos de diez puntos porcentuales, con área proporcional a su muestra. Los círculos huecos contienen menos de cinco partidos. El intervalo describe la proporción observada en el grupo seleccionado y puede ser amplio con muestras pequeñas.", "The diagonal marks agreement between forecast probability and observed frequency. Points represent ten-percentage-point bins, with area proportional to sample size. Hollow circles contain fewer than five matches. The interval describes the observed proportion in the selected bin and may be wide for small samples.")} <a href="`+ds.source+'" target="_blank" rel="noopener noreferrer">'+(ds.sourceLabel||'OpenFootball (CC0)').replace('Colaboradores de Wikipedia en español',tr('Colaboradores de Wikipedia en español','Contributors to Spanish Wikipedia'))+'</a>'+ (ds.license?`. ${tr("Adaptación de resultados bajo", "Adapted results under")} <a href="`+ds.license.url+'" target="_blank" rel="noopener noreferrer">'+ds.license.name+'</a>.':'')+(ds.attributionSources?' '+ds.attributionSources.map(r=>'<a href="'+r.url+'" target="_blank" rel="noopener noreferrer">'+r.label+'</a>').join(', '):'')+'</p>';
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
    q('period').value=state.scope;
    draw();
    return {snapshot:() => ({...state}), evidence(){
      const d=study(),g=cohort(),b=active();
      return {title:tr("Validación, ", "Validation, ")+studyTitle(d)+', '+periodNames[state.scope],
        observation:g.n+tr(" partidos. Brier ", " matches. Brier ")+Object.keys(models).map(k=>models[k][0]+' '+fmt(g.brier[k],4)).join(', ')+'. '+models[state.model][0]+tr(" para ", " for ")+labels[state.result].toLowerCase()+': '+pct(b.p)+tr(" previsto y ", " forecast and ")+pct(b.o)+tr(" observado en ", " observed in ")+b.n+tr(" partidos.", " matches."),
        method:tr("Poisson congelado al ", "Poisson frozen on ")+stamp(d.cut)+tr(", referencias actualizadas solo al cierre de fechas anteriores. Intervalos de Wilson de 95% por grupo de probabilidad.", ", with comparison models updated only after previous match dates. 95% Wilson intervals by probability bin."),url:d.source};
    },cleanup(){host.removeEventListener('click',click);host.removeEventListener('change',change);host.removeEventListener('keydown',key);}};
  }
  return install;
});
