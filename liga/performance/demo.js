window.LigaModules ||= {};
window.LigaModules.performance = window.IndiceDemoRenderer(function (tr) {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = (n, digits = 1) => n.toLocaleString(tr("es-MX", "en-US"), { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sgn = n => (n > 0 ? "+" : "") + num(n);
  const fmtDate = d => new Date(d+"T12:00:00Z").toLocaleDateString(tr("es-MX", "en-US"),{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
  const line = p => p.map(([x,y],i)=>(i?"L":"M")+x.toFixed(2)+","+y.toFixed(2)).join(" ");
  const clip = (v,l,h) => Math.max(l,Math.min(h,v));
  const sum = (a,key) => a.reduce((s,v)=>s+v[key],0);
  const aboveBelow = (n) => n > 0.05 ? tr("por encima", "above") : n < -0.05 ? tr("por debajo", "below") : tr("en línea", "in line");
  const NS = "http://www.w3.org/2000/svg";
  let mountSerial = 0;

  function mount(root, _arg, previous) {
    const originalModel=window.LigaPerformanceModel.get(window.LIGA_DATA);
    const data = window.LIGA_EXPLORER||window.LIGA_DATA, model = window.LigaPerformanceModel.get(data), instance = "lp"+(++mountSerial);
    const fullTours = data.tournaments.filter(t=>t.complete && t.rounds>0)
      .slice().sort((a,b)=>b.year-a.year || (a.half==="Apertura"?-1:1));
    const state={ tour:fullTours.find(t=>t.id==="A2024") || fullTours[0], selected:null, compare:"", lo:1, hi:17, ix:null, dragged:false };
    let rows=[], active=null, journey=[], refJourney=[], drag=null, stopped=false, timer=null;
    const allMatchesByTour = new Map();
    for (const match of data.matches) if(match.stage==="regular" && !match.awarded && Number.isInteger(match.round)) {
      if(!allMatchesByTour.has(match.tournament)) allMatchesByTour.set(match.tournament,[]);
      allMatchesByTour.get(match.tournament).push(match);
    }
    const club = id=>data.clubs[id];
    const opt=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
    root.innerHTML=`<section class="lp-suite" aria-label="${tr("Laboratorio de clubes", "Club performance analysis")}">`+
      `<div class="lp-controls"><label>${tr("Torneo", "Tournament")}<select data-lp="tour">`+fullTours.map(t=>opt(t.id,t.label)).join("")+`</select></label><label>${tr("Club en foco", "Featured club")}<select data-lp="club"></select></label><label>${tr("Comparar con", "Compare with")}<select data-lp="comp"></select></label><div class="lp-control-note" data-lp="sample"></div></div>`+
      `<div class="lp-brush-box"><div class="lp-brush-title"><strong>${tr("Ventana de jornadas", "Matchday window")}</strong><output data-lp="window"></output><small>${tr("Arrastra los extremos o traza una selección.", "Drag the handles or select a range.")}</small></div><div class="lp-brush-plot"><svg class="lp-brush" role="group" aria-label="${tr("Seleccionar tramo de jornadas", "Select a matchday range")}" viewBox="0 0 600 56"></svg></div><div class="lp-presets"><button type="button" data-window="all">${tr("Todo", "All")}</button><button type="button" data-window="last">${tr("Últimas 5", "Last 5")}</button></div></div>`+
      `<div class="lp-deck"><section class="lp-field"><div class="lp-chart-head"><h2>${tr("Puntos ganados frente al pronóstico", "Points earned against forecast")}</h2><p>${tr("Cada marca representa un club. Selecciónala para abrir su campaña.", "Each mark represents a club. Select it to see its campaign.")}</p></div><svg class="lp-scatter" data-export-chart role="group" aria-label="${tr("Comparar los promedios de puntos de los clubes", "Compare average points per match by club")}"></svg><div class="lp-legend"><span><i class="lp-diag"></i>${tr("Resultado igual al pronóstico", "Results equal to forecast")}</span><span><i class="lp-dot"></i>${tr("Club en foco", "Featured club")}</span></div><div class="lp-readout" data-lp="hover"></div></section>`+
      `<aside class="lp-inspect"><div class="lp-inspect-head"><span>${tr("Trayectoria del club", "Club trajectory")}</span><h2 data-lp="name"></h2></div><div class="lp-pts" data-lp="totals"></div><svg class="lp-journey" role="group" aria-label="${tr("Puntos acumulados y banda del pronóstico", "Cumulative points and forecast range")}"></svg><div class="lp-legend lp-journey-key"></div><p class="lp-interpret" data-lp="insight"></p></aside></div>`+
      `<section class="lp-detail"><div class="lp-fix"><p>${tr("Partido seleccionado", "Selected match")}</p><div class="lp-fix-heading" data-lp="matchname"></div><small data-lp="meta"></small></div><div class="lp-odds" data-lp="odds"></div><div class="lp-picker"><label>${tr("Explorar partidos", "Explore matches")}<select data-lp="fixture"></select></label><div class="lp-step"><button type="button" data-step="-1" aria-label="${tr("Partido anterior", "Previous match")}">${tr("Anterior", "Previous")}</button><button type="button" data-step="1" aria-label="${tr("Partido siguiente", "Next match")}">${tr("Siguiente", "Next")}</button></div></div></section>`+
      `<div data-lp="validation"></div><details class="lp-method"><summary>${tr("Modelo histórico y fuente", "Historical model and source")}</summary><div data-lp="method"></div></details></section>`;
    const q=s=>root.querySelector(s), get=k=>q('[data-lp="'+k+'"]');
    const regular=()=>allMatchesByTour.get(state.tour.id)||[];
    const source=()=>data.sourceByTournament?.[state.tour.id]||window.LIGA_DATA.source;
    function clubIDs(){return [...new Set(regular().flatMap(m=>[m.home,m.away]))].sort((a,b)=>club(a).name.localeCompare(club(b).name,tr("es", "en")));}
    function calc(){
      rows=clubIDs().map(id=>{
        const games=(model.teamGames.get(state.tour.id+"|"+id)||[]).filter(g=>g.match.round>=state.lo&&g.match.round<=state.hi);
        const P=sum(games,"points"),E=sum(games,"expected"),n=games.length;
        return {id,games,P,E,n,yp:n?P/n:0,xp:n?E/n:0,delta:P-E};
      }).filter(r=>r.n>0);
      active=rows.find(r=>r.id===state.selected);
      if(!active){active=rows.slice().sort((a,b)=>b.delta-a.delta)[0];state.selected=active?.id;}
      if(!active)return;
      journey=window.LigaPerformanceModel.journey(active.games);
      const reference=rows.find(r=>r.id===state.compare);
      refJourney=reference?window.LigaPerformanceModel.journey(reference.games):[];
      if(state.ix===null || state.ix>=journey.length){
        state.ix=active.games.reduce((i,g,k,list)=>Math.abs(g.points-g.expected)>Math.abs(list[i].points-list[i].expected)?k:i,0);
      }
    }
    function setTour(t,initial=false){
      state.tour=t;state.lo=1;state.hi=t.rounds;state.ix=null;
      const ids=clubIDs();
      if(initial||!ids.includes(state.selected))state.selected=null;
      if(!ids.includes(state.compare))state.compare="";
      calc();
      get("tour").value=t.id;get("club").innerHTML=ids.map(id=>opt(id,club(id).name)).join("");
      compareOptions();draw();sourceCredit();
    }
    function compareOptions(){
      if(state.compare===state.selected)state.compare="";
      get("comp").innerHTML=opt("",tr("Solo el club en foco", "Featured club only"))+clubIDs().filter(id=>id!==state.selected).map(id=>opt(id,club(id).name)).join("");
      get("comp").value=state.compare;
    }
    function setClub(id) {
      if(!rows.some(r=>r.id===id)){get("club").value=state.selected;return;}
      state.selected=id;state.ix=null;compareOptions();calc();draw();
    }
    function setRange(lo,hi){
      lo=clip(lo,1,state.tour.rounds);hi=clip(hi,lo,state.tour.rounds);
      if(state.lo===lo&&state.hi===hi)return;
      state.lo=lo;state.hi=hi;state.ix=null;calc();draw();
    }
    function brush(){
      const svg=q(".lp-brush"), tours=regular(), R=state.tour.rounds,W=600,L=14,B=586,S=(B-L)/R;
      const volume=Array(R).fill(0), count=Array(R).fill(0);
      for(const g of tours) {volume[g.round-1]+=g.gh+g.ga;count[g.round-1]++;}
      const means=volume.map((n,i)=>n/(count[i]||1));const mx=Math.max(...means,1);
      const jPos=i=>L+S*i;
      const bars=means.map((v,i)=>{
        const h=8+20*v/mx,x=jPos(i)+S*.16;
        return '<rect x="'+x+'" y="'+(36-h)+'" width="'+S*.68+'" height="'+h+'" rx="1" fill="'+(i+1>=state.lo && i+1<=state.hi?"#16857a":"#c7cec3")+`"><title>${tr("J", "MD")}`+(i+1)+' · '+num(v,2)+` ${tr("goles por partido", "goals per match")}</title></rect>`;
      }).join("");
      function handle(side,x,value) {
        const label=side==="lo"?tr("Jornada inicial", "First matchday"):tr("Jornada final", "Last matchday");
        return '<g role="slider" tabindex="0" aria-label="'+label+'" aria-valuemin="'+(side==="hi"?state.lo:1)+'" aria-valuemax="'+(side==="lo"?state.hi:R)+'" aria-valuenow="'+value+'" data-brush-edge="'+side+'" transform="translate('+x+' 0)"><rect x="-9" y="1" width="18" height="38" fill="transparent"/><rect x="-3" y="4" width="6" height="34" rx="2" fill="#123d3a"/><path d="M0 15v10" stroke="#edf6eb" stroke-width="1.4"/></g>';
      }
      const left=jPos(state.lo-1),right=jPos(state.hi), activeEdge=document.activeElement?.dataset?.brushEdge;
      svg.innerHTML='<rect x="'+left+'" y="3" width="'+(right-left)+'" height="36" rx="2" fill="#d7e8df"/>'+bars+
        '<g fill="#526460" font-size="10.8" text-anchor="middle">'+Array.from({length:R},(_,i)=>(i===0||i===R-1||(i+1)%4===0||R<10)?'<text x="'+(jPos(i)+S/2)+'" y="53">'+(i+1)+'</text>':"").join("")+'</g>'+
        handle("lo",left,state.lo)+handle("hi",right,state.hi);
      if(activeEdge)svg.querySelector('[data-brush-edge="'+activeEdge+'"]')?.focus({preventScroll:true});
      get("window").textContent=state.lo===state.hi?tr("J", "MD")+state.lo:tr("J", "MD")+state.lo+tr(" – J", " – MD")+state.hi;
      for(const b of root.querySelectorAll("[data-window]")) b.setAttribute("aria-pressed",String(b.dataset.window==="all"?state.lo===1&&state.hi===R:state.lo===Math.max(1,R-4)&&state.hi===R));
    }
    function axisTicks(min,max,target){
      const raw=(max-min)/target, mult=10**Math.floor(Math.log10(raw));
      const step=([1,2,2.5,5,10].find(v=>v*mult>=raw)||10)*mult;
      const result=[];for(let v=Math.ceil((min-1e-8)/step)*step;v<=max+1e-8;v+=step)result.push(+v.toFixed(3));return result;
    }
    function scatter(){
      const svg=q(".lp-scatter"), W=Math.max(310,Math.round(svg.clientWidth||600)), narrow=W<450;
      const H=narrow?300:316,T=16,L=narrow?40:50,R=W-16,B=H-49;
      const xp=rows.map(r=>r.xp),yp=rows.map(r=>r.yp);
      const minX=Math.max(0,Math.floor((Math.min(...xp)-.10)*10)/10),maxX=Math.min(3,Math.ceil((Math.max(...xp)+.10)*10)/10);
      const minY=Math.max(0,Math.floor((Math.min(...yp)-.10)*5)/5),maxY=Math.min(3,Math.ceil((Math.max(...yp)+.15)*5)/5);
      const X=v=>L+(v-minX)/(maxX-minX)*(R-L),Y=v=>B-(v-minY)/(maxY-minY)*(B-T);
      svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.style.aspectRatio=W+"/"+H;
      svg.setAttribute("aria-label",tr("Puntos por partido reales frente a previstos. ", "Actual versus forecast points per match. ")+rows.length+tr(" clubes. Elige una marca para ver los partidos.", " clubs. Select a mark to see the fixtures."));
      const grid=axisTicks(minX,maxX,narrow?3:6).map(v=>'<path d="M'+X(v)+' '+T+'V'+B+'"/><text x="'+X(v)+'" y="'+(B+16)+'" text-anchor="middle">'+num(v,1)+'</text>').join("")+
        axisTicks(minY,maxY,5).map(v=>'<path d="M'+L+' '+Y(v)+'H'+R+'"/><text x="'+(L-7)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+num(v,1)+'</text>').join("");
      const dx1=X(minX),dx2=X(maxX),dy1=Y(minX),dy2=Y(maxX);
      const clipID=instance+"-clip";
      const selected=active,compare=rows.find(r=>r.id===state.compare);
      const sorted=rows.slice().sort((a,b)=>(b.id===selected.id)-(a.id===selected.id)||(b.id===state.compare)-(a.id===state.compare)||Math.abs(b.delta)-Math.abs(a.delta));
      const centers=rows.map(r=>({x:X(r.xp),y:Y(r.yp)})),occupied=[];
      function labelLocation(px,py,label,priority){
        const w=8.5*label.length+3,h=14;
        const candidates=[[10,-4],[-w-9,-4],[-w/2,-12],[-w/2,20],[10,13],[-w-8,13],[-w/2,-27],[-w/2,31]];
        let best=null,score=Infinity;
        for(const [ox,oy] of candidates){
          const x=clip(px+ox,L+1,R-w),y=clip(py+oy,T+10,B-1);
          let conflict=0;
          for(const p of occupied)if(x<p.x+p.w+1&&x+w+1>p.x&&y-h<p.y+2&&y>p.y-p.h-2)conflict+=40;
          for(const p of centers)if(p.x>x-3&&p.x<x+w+3&&p.y>y-h-3&&p.y<y+4)conflict+=9;
          conflict+=Math.hypot(ox,oy)/30;
          if(conflict<score){score=conflict;best={x,y,w,h};}
        }
        if(!priority&&score>=35)return null;
        occupied.push(best);return best;
      }
      const marks=[];
      for(const r of sorted){
        const x=X(r.xp),y=Y(r.yp),selected=r.id===state.selected,ref=r.id===state.compare;
        const color=selected?"#007c73":ref?"#a86b13":"#60746f",label=club(r.id).short;
        const pos=labelLocation(x,y,label,selected||ref);
        marks.push('<g data-lp-club="'+esc(r.id)+'" class="lp-mark" role="button" tabindex="0" aria-pressed="'+selected+'" aria-label="'+esc(club(r.id).name)+', '+num(r.yp,2)+tr(" puntos ganados y ", " points earned and ")+num(r.xp,2)+` ${tr("previstos por partido\"", "forecast per match\"")}><title>`+esc(club(r.id).name)+' · '+sgn(r.delta)+` ${tr("puntos frente al pronóstico", "points against forecast")}</title>`+
          '<circle cx="'+x+'" cy="'+y+'" r="11" fill="transparent"/>'+(selected||ref?'<circle cx="'+x+'" cy="'+y+'" r="10" fill="none" stroke="'+color+'" stroke-width="1.3"/>':'')+
          '<circle cx="'+x+'" cy="'+y+'" r="'+(selected||ref?5.5:4.4)+'" fill="'+(selected||ref?color:esc(club(r.id).color))+'" stroke="'+(selected||ref?"#fff":color)+'" stroke-width="1.2"/>'+
          (pos?'<text x="'+pos.x+'" y="'+pos.y+'" style="fill:'+color+'" class="lp-clabel">'+esc(label)+'</text>':"")+'</g>');
      }
      const excess=X(selected.xp),edge=Y(selected.xp);
      svg.innerHTML='<defs><clipPath id="'+clipID+'"><rect x="'+L+'" y="'+T+'" width="'+(R-L)+'" height="'+(B-T)+'"/></clipPath></defs>'+
        '<g clip-path="url(#'+clipID+')"><rect x="'+L+'" y="'+T+'" width="'+(R-L)+'" height="'+(B-T)+'" fill="#faf7f0"/><path fill="#e5eee8" d="M'+dx1+' '+T+'H'+dx2+'V'+dy2+'L'+dx1+' '+dy1+'Z"/></g>'+
        '<g class="lp-grid">'+grid+'</g><g clip-path="url(#'+clipID+')"><path class="lp-neutral" d="M'+dx1+' '+dy1+'L'+dx2+' '+dy2+'"/><path stroke="#16877a" stroke-width="1.6" d="M'+excess+' '+edge+'V'+Y(selected.yp)+'"/><path stroke="#16877a" d="M'+(excess-4)+' '+edge+'h8"/></g>'+
        '<g>'+marks.reverse().join("")+'</g><g class="lp-axis"><text x="'+((L+R)/2)+'" y="'+(H-8)+`" text-anchor="middle">${tr("Puntos previstos por partido", "Forecast points per match")}</text><text transform="translate(12 `+((T+B)/2)+`) rotate(-90)" text-anchor="middle">${tr("Puntos ganados por partido", "Points earned per match")}</text></g>`;
      hoverReadout(active);
    }
    function hoverReadout(r){
      get("hover").innerHTML='<strong>'+esc(club(r.id).name)+'</strong><span>'+num(r.xp,2)+tr(" previstos / ", " forecast / ")+num(r.yp,2)+` ${tr("ganados por partido", "earned per match")}</span>`;
    }
    function pathChart(){
      const svg=q(".lp-journey"),W=Math.max(245,Math.round(svg.clientWidth||360)),H=153;
      const L=27,T=12,B=H-24,R=W-10,n=Math.max(journey.length,refJourney.length);
      const max=Math.max(3,...journey.map(z=>Math.max(z.hi,z.observed)),...refJourney.map(z=>z.observed));
      const Y=v=>B-v/max*(B-T),X=i=>L+i/n*(R-L);
      const points=(v,k)=>[[X(0),Y(0)],...v.map((z,i)=>[X(i+1),Y(z[k])])];
      const high=points(journey,"hi"),low=points(journey,"lo");
      const area=line(high)+" "+line(low.reverse()).replace(/^M/,"L")+"Z";
      const ticks=axisTicks(0,max,3).map(v=>'<path d="M'+L+' '+Y(v)+'H'+R+'"/><text x="'+(L-5)+'" y="'+(Y(v)+4)+'" text-anchor="end">'+num(v,0)+'</text>').join("");
      const selectedX=X(state.ix+1),selectedY=Y(journey[state.ix].observed);
      svg.setAttribute("viewBox","0 0 "+W+" "+H);svg.style.aspectRatio=W+"/"+H;
      svg.innerHTML='<g class="lp-grid">'+ticks+'</g><path fill="#d3e3da" d="'+area+'"/><path fill="none" stroke="#718079" stroke-dasharray="4 3" stroke-width="1.8" d="'+line(points(journey,"expected"))+'"/>'+
        (refJourney.length?'<path fill="none" stroke="#a86b13" stroke-width="2" d="'+line(points(refJourney,"observed"))+'"/>':'')+
        '<path fill="none" stroke="#007c73" stroke-width="2.8" stroke-linejoin="round" d="'+line(points(journey,"observed"))+'"/>'+
        '<path d="M'+selectedX+' '+T+'V'+B+'" stroke="#415454" opacity=".5"/><circle r="4.3" cx="'+selectedX+'" cy="'+selectedY+'" fill="#fff" stroke="#007c73" stroke-width="2"/>'+
        journey.map((z,i)=>'<rect data-lp-index="'+i+'" x="'+(X(i+1)-(R-L)/n/2)+'" y="'+T+'" width="'+Math.min((R-L)/n,R-(X(i+1)-(R-L)/n/2))+'" height="'+(B-T)+`" fill="transparent"><title>${tr("J", "MD")}`+z.g.match.round+' · '+esc(club(z.g.opp).name)+'</title></rect>').join("")+
        '<g class="lp-axis"><text x="'+L+'" y="'+(H-5)+`">${tr("Inicio del tramo", "Start of window")}</text><text x="`+R+'" y="'+(H-5)+'" text-anchor="end">'+journey.length+` ${tr("partidos", "matches")}</text></g>`;
      q(".lp-journey-key").innerHTML='<span><i class="lp-real"></i>'+esc(club(active.id).short)+`</span><span><i class="lp-fore"></i>${tr("Previsto", "Forecast")}</span><span><i class="lp-band"></i>${tr("Intervalo 80%", "80% interval")}</span>`+(refJourney.length?'<span><i class="lp-ref"></i>'+esc(club(state.compare).short)+'</span>':'');
    }
    function fixture(){
      const f=journey[state.ix].g,m=f.match;
      get("matchname").innerHTML='<span>'+esc(club(m.home).name)+'</span><b>'+m.gh+'–'+m.ga+'</b><span>'+esc(club(m.away).name)+'</span>';
      get("meta").textContent=tr("J", "MD")+m.round+' · '+fmtDate(m.date)+(Number.isInteger(m.htH)&&Number.isInteger(m.htA)?tr(" · Medio tiempo ", " · Halftime ")+m.htH+'–'+m.htA:'');
      if(m.report){
        const report=document.createElement('a');report.href=m.report;report.target='_blank';report.rel='noopener noreferrer';report.textContent=tr("Informe Liga MX ↗", "Liga MX match report ↗");
        get('meta').append(' · ',report);
      }
      const probs=[f.win,f.draw,f.loss],labels=[tr("Victoria", "Win"),tr("Empate", "Draw"),tr("Derrota", "Loss")];
      get("odds").innerHTML=`<p>${tr("Probabilidades previas ·", "Pre-match probabilities ·")} `+esc(club(active.id).short)+'</p><div class="lp-prob-bar">'+probs.map((p,i)=>'<i style="width:'+p*100+'%;background:'+["#007c73","#d3ad62","#aab8b2"][i]+'"></i>').join("")+'</div><div class="lp-prob-labels">'+probs.map((p,i)=>'<span>'+labels[i]+' <b>'+num(p*100,0)+'%</b></span>').join("")+'</div>';
      get("fixture").innerHTML=journey.map((z,i)=>opt(i,tr("J", "MD")+z.g.match.round+' · '+club(z.g.opp).name+' · '+(z.g.venue==="Local"?tr("Local","Home"):tr("Visita","Away")))).join("");
      get("fixture").value=state.ix;
      q('[data-step="-1"]').disabled=state.ix===0;q('[data-step="1"]').disabled=state.ix===journey.length-1;
    }
    function insight(){
      const final=journey.at(-1),outside=active.P<final.lo||active.P>final.hi;
      return club(active.id).name+tr(" obtuvo ", " earned ")+active.P+tr(" puntos frente a ", " points against a forecast of ")+num(active.E)+tr(" previstos. ", " points. ")+(outside?tr("Quedó fuera del intervalo central", "It finished outside the central interval"):tr("Quedó dentro del intervalo central", "It finished inside the central interval"))+tr(" de ", " of ")+final.lo+tr(" a ", " to ")+final.hi+tr(" puntos.", " points.");
    }
    function draw(){
      if(stopped||!active)return;
      brush();scatter();pathChart();fixture();
      for(const option of get("club").options)option.disabled=!rows.some(r=>r.id===option.value);
      get("club").value=state.selected;get("name").textContent=club(state.selected).name;
      get("sample").textContent=rows.length+tr(" clubes · ", " clubs · ")+(rows.reduce((s,r)=>s+r.n,0)/2)+tr(" partidos en el tramo", " matches in this window");
      get("totals").innerHTML='<div><strong>'+active.P+`</strong><span>${tr("pts ganados", "pts earned")}</span></div><div><strong>`+num(active.E)+`</strong><span>${tr("pts previstos", "pts forecast")}</span></div><div class="`+(active.delta>=0?'positive':'negative')+'"><strong>'+sgn(active.delta)+`</strong><span>${tr("diferencia", "difference")}</span></div>`;
      get("insight").innerHTML=esc(insight())+(refJourney.length?' <b>'+esc(club(state.compare).short)+`</b> ${tr("registró", "recorded")} `+sgn(rows.find(r=>r.id===state.compare).delta)+tr(" en la misma ventana.", " in the same window."):'');
    }
    function inspect(ix){
      state.ix=clip(ix,0,journey.length-1);pathChart();fixture();
    }
    function sourceCredit(){
      const src=source();
      get('source').innerHTML=`${tr("Fuente del torneo", "Tournament source")} <a href="`+esc(src.url)+'" target="_blank" rel="noopener noreferrer">'+esc(src.name.replace("Colaboradores de Wikipedia en español", tr("Colaboradores de Wikipedia en español", "Contributors to Spanish Wikipedia")))+'</a> · '+(src.licenseUrl?'<a href="'+esc(src.licenseUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(src.license)+'</a>':esc(src.license))+'.';
    }
    const test=originalModel.test;
    get("method").innerHTML=`<p>${tr("Para cada partido, una regresión de Poisson en línea estima dos tasas de gol a partir del ataque de cada club, la defensa rival y la condición local o visitante. El modelo convierte las tasas en probabilidades de victoria, empate y derrota. Los puntos previstos equivalen a tres veces la probabilidad de victoria más la probabilidad de empate. Estas predicciones proceden de marcadores, sin datos de remates.", "An online Poisson regression estimates each team’s goal rate from its attack, the opposition’s defence and home or away status. The model converts those rates into win, draw and loss probabilities. Forecast points equal three times win probability plus draw probability. The predictions use scorelines, without shot data.")}</p>`+
      `<p>${tr("Los parámetros se actualizan después de cada fecha de juego, con paso 0.035. La fuerza de los clubes se acerca a la media con una semivida de 180 días. Las medias de goles de local y visitante tienen una semivida de 365 días. Los clubes nuevos comienzan en la media. El historial del explorador contiene", "Parameters update after each match date with a 0.035 step. Club strength reverts toward the league mean with a 180-day half-life. Home and away goal averages have a 365-day half-life. New clubs start at the mean. The explorer holds")} `+num(model.n,0)+tr(" resultados de fase regular hasta ", " regular-season results through ")+fmtDate(model.frozen.cutoff)+tr(". Cada pronóstico se calcula solo con partidos anteriores a su fecha. La ventana filtra jornadas programadas y la curva ordena esos partidos por su fecha real.</p>", ". Each forecast uses only matches before its date. The window filters scheduled matchdays and the curve orders those fixtures by their actual dates.</p>")+
      `<p>${tr("El intervalo central del 80% combina las probabilidades 0 / 1 / 3 de cada partido por convolución discreta. Supone resultados independientes condicionados a las probabilidades previas. Se calculan puntos deportivos por marcador, sin sanciones de tabla. Se excluyen dos resultados administrativos.", "The central 80% interval combines the 0, 1 and 3 point probabilities for each match by discrete convolution. It assumes independent outcomes conditional on the pre-match probabilities. Sporting points follow the recorded scoreline before standings penalties. Two administrative results are excluded.")}</p>`+
      `<p><strong>${tr("Prueba temporal del archivo histórico de OpenFootball.", "Chronological validation using the OpenFootball archive.")}</strong> ${tr("Desde enero de 2021 hasta", "From January 2021 through")} `+fmtDate(test.end)+tr(", en ", ", across ")+num(test.n,0)+tr(" partidos, Brier multiclase de ", " matches, the multiclass Brier score was ")+num(test.model,3)+tr(" para el modelo y ", " for the model and ")+num(test.baseline,3)+` ${tr("para la referencia de goles de liga por sede. Un valor inferior indica menor error de probabilidad. En cada fecha solo se habían incorporado partidos de días anteriores.", "for the venue-based league goals benchmark. Lower scores indicate lower probability error. Each date used only results available on earlier days.")}</p>`+
      '<p data-lp="source"></p>';
    function onClick(e){
      const c=e.target.closest("[data-lp-club]"); if(c){setClub(c.dataset.lpClub);return}
      const k=e.target.closest("[data-lp-index]");if(k){inspect(+k.dataset.lpIndex);return}
      const w=e.target.closest("[data-window]");if(w){setRange(w.dataset.window==="all"?1:Math.max(1,state.tour.rounds-4),state.tour.rounds);return}
      const step=e.target.closest("[data-step]");if(step)inspect(state.ix+Number(step.dataset.step));
    }
    function onChange(e){
      switch(e.target.dataset.lp){
        case "tour":setTour(fullTours.find(t=>t.id===e.target.value));break;
        case "club":setClub(e.target.value);break;
        case "comp":state.compare=e.target.value;calc();draw();break;
        case "fixture":inspect(Number(e.target.value));break;
      }
    }
    function onKey(e){
      const c=e.target.closest("[data-lp-club]");
      if(c&&["Enter"," "].includes(e.key)){e.preventDefault();const id=c.dataset.lpClub;setClub(id);q('[data-lp-club="'+id+'"]').focus();return}
      const which=e.target.dataset.brushEdge;if(!which || !["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
      e.preventDefault();const low=which==="hi"?state.lo:1,high=which==="lo"?state.hi:state.tour.rounds;
      const v=e.key==="Home"?low:e.key==="End"?high:clip(state[which]+(e.key==="ArrowRight"?1:-1),low,high);
      setRange(which==="lo"?v:state.lo,which==="hi"?v:state.hi);
    }
    const brushSvg=q(".lp-brush");
    function pos(e){
      const p=brushSvg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
      return (p.matrixTransform(brushSvg.getScreenCTM().inverse()).x-14)/572*state.tour.rounds;
    }
    function down(e){
      if(e.button!==0)return;e.preventDefault();const point=pos(e),edge=e.target.closest("[data-brush-edge]")?.dataset.brushEdge;
      drag={edge:edge||"new",anchor:clip(Math.floor(point)+1,1,state.tour.rounds)};
      brushSvg.setPointerCapture(e.pointerId);
      if(!edge)setRange(drag.anchor,drag.anchor);
    }
    function move(e){
      if(!drag)return;const point=pos(e),r=clip(Math.floor(point)+1,1,state.tour.rounds);
      if(drag.edge==="lo")setRange(Math.min(state.hi,Math.round(point)+1),state.hi);
      else if(drag.edge==="hi")setRange(state.lo,Math.max(state.lo,Math.round(point)));
      else setRange(Math.min(r,drag.anchor),Math.max(r,drag.anchor));
    }
    function up(e){if(brushSvg.hasPointerCapture(e.pointerId))brushSvg.releasePointerCapture(e.pointerId);drag=null;}
    function over(e){const node=e.target.closest("[data-lp-club]");if(node){const r=rows.find(a=>a.id===node.dataset.lpClub);if(r)hoverReadout(r);}}
    function out(e){if(e.target.closest("[data-lp-club]")&&!e.relatedTarget?.closest?.("[data-lp-club]"))hoverReadout(active);}
    root.addEventListener("click",onClick);root.addEventListener("change",onChange);root.addEventListener("keydown",onKey);root.addEventListener("pointerover",over);root.addEventListener("pointerout",out);
    brushSvg.addEventListener("pointerdown",down);brushSvg.addEventListener("pointermove",move);brushSvg.addEventListener("pointerup",up);brushSvg.addEventListener("pointercancel",up);
    const observer=new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!stopped&&active){scatter();pathChart();}},60)});
    observer.observe(q(".lp-field"));observer.observe(q(".lp-inspect"));
    if (previous) {
      setTour(fullTours.find(t => t.id === previous.tour), true);
      state.selected = previous.selected;
      state.compare = previous.compare;
      state.lo = previous.lo;
      state.hi = previous.hi;
      state.ix = previous.ix;
      compareOptions(); calc(); draw();
    } else setTour(state.tour,true);
    const validationHost=get("validation");
    const validation=window.LIGA_FORWARD && window.LigaCalibration ? window.LigaCalibration(validationHost,null,{previous:previous?.validation}) : null;
    let showValidation=previous?.showValidation || false;
    root.demoScenario=()=>({tour:state.tour.id,selected:state.selected,compare:state.compare,lo:state.lo,hi:state.hi,ix:state.ix,showValidation,validation:validation?.snapshot()});
    const onFocus=e=>{showValidation=!!validation && validationHost.contains(e.target);};
    root.addEventListener("pointerdown",onFocus,true);root.addEventListener("focusin",onFocus);
    root.ligaEvidence=()=>{
      if(showValidation)return validation.evidence();
      const g=journey[state.ix].g;
      return {title:club(active.id).name+' · '+state.tour.label+tr(" · J", " · MD")+state.lo+'–'+state.hi,observation:insight()+tr(" Partido seleccionado: ", " Selected match: ")+club(g.match.home).name+' '+g.match.gh+'–'+g.match.ga+' '+club(g.match.away).name+tr("; probabilidad previa de victoria para ", "; pre-match win probability for ")+club(active.id).name+': '+num(g.win*100,0)+'%.',method:tr("Modelo de Poisson actualizado por fecha, con ajuste por rival y sede. Banda central del 80% condicionada a las probabilidades 1/E/2.", "Poisson model updated by date and adjusted for opponent and venue. Central 80% interval conditional on home, draw and away probabilities."),url:source().url};
    };
    return ()=>{stopped=true;validation?.cleanup();root.removeEventListener("pointerdown",onFocus,true);root.removeEventListener("focusin",onFocus);observer.disconnect();clearTimeout(timer);root.removeEventListener("click",onClick);root.removeEventListener("change",onChange);root.removeEventListener("keydown",onKey);root.removeEventListener("pointerover",over);root.removeEventListener("pointerout",out);delete root.ligaEvidence;};
  }
  return mount;
});
