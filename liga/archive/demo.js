window.LigaModules ||= {};
window.LigaModules.archive = window.IndiceDemoRenderer(function (tr) {
  const archive = "https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022";
  const events = "https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events";
  const series = [
    ["sub",tr("Cambios", "Substitutions"),"#198782"],["card",tr("Amarillas", "Yellow cards"),"#e7ad3f"],["goal",tr("Goles", "Goals"),"#334959"],
    ["red",tr("Rojas", "Red cards"),"#b34c3b"],["var","VAR","#8373a0"],["miss",tr("Penales fallados", "Missed penalties"),"#a89b81"]
  ];
  const int = n => new Intl.NumberFormat(tr("es-MX", "en-US")).format(n);
  const esc = v => String(v).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const opt = (k,v) => '<option value="'+esc(k)+'">'+esc(v)+'</option>';
  const tournament = r => r.cut+" "+r.year;
  const pin = p => [(p.lon+119)*18.1,(34-p.lat)*20.15];
  const aboutPeriod = (bin) => bin.special===120?tr("Prórroga y tanda", "Extra time and shootout"):bin.special?tr("Añadido ", "Stoppage time ")+bin.special+'′': tr("Minutos ", "Minutes ")+bin.from+'–'+bin.to;
  const categories = Object.fromEntries(series.map(([key,name])=>[key,name]));
  function bins(len) {
    const result = [];
    for (let i=1;i<=90;i+=len) {
      result.push({from:i,to:i+len-1,label:i+'–'+(i+len-1),counts:{}});
      if (i+len-1===45 || i+len-1===90) result.push({special:i+len-1,label:(i+len-1)+'+',counts:{}});
    }
    result.push({special:120,label:'>90',counts:{}});
    return result;
  }
  function binIndex(min,extra,list) {
    if (min>90) return list.length-1;
    if (extra>0) return list.findIndex(b=>b.special===min);
    return list.findIndex(b=>!b.special && b.from<=min && min<=b.to);
  }
  function niceStep(max) {
    const raw=(max||4)/4, base=10**Math.floor(Math.log10(raw)), n=raw/base;
    return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*base;
  }
  const mapLabels={
    '3981609':[11,-7,'Tijuana'],'4013708':[0,-15,'Cd. Juárez'],'3981254':[-10,14,'Torreón'],
    '3995465':[12,-10,'Monterrey'],'3996322':[-12,11,'Mazatlán'],'4005539':[-14,8,'Guadalajara'],
    '3530597':[8,22,tr("Cd. de México", "Mexico City")],'3515001':[8,13,'Tuxtla Gtz.'],'3514783':[12,-4,'Veracruz'],
    '4019233':[-10,-10,'Aguascalientes'],'3985606':[10,-13,'San Luis Potosí'],'3998655':[-13,0,'León'],
    '3991164':[-3,-16,'Querétaro'],'3995402':[-12,13,'Morelia'],'3522210':[9,-12,'Pachuca'],
    '3515302':[-13,9,'Toluca'],'3521081':[12,9,'Puebla']
  };
  function install(root, _arg, previous){
    const data=window.PULSE_DATA, geo=window.LIGA_ARCHIVE_GEOGRAPHY;
    const cityID=r=>geo.venues[r.v];
    const tours=[...new Set(data.rows.map(tournament))];
    const dates = new Map(tours.map(t=>[t,data.rows.filter(r=>tournament(r)===t).map(r=>r.day).sort()[0]]));
    tours.sort((a,b)=>dates.get(a).localeCompare(dates.get(b)));
    // A fixed city-area scale within each time mode keeps playback visually comparable.
    const scaleCounts={};
    for(const r of data.rows){
      const status=r.status==='unplayed'?'scheduled':'played';
      for(const period of ['all',tournament(r)]){
        const k=status+'|'+period+'|'+cityID(r);
        scaleCounts[k]=(scaleCounts[k]||0)+1;
      }
    }
    const limits={};
    for(const [k,n] of Object.entries(scaleCounts)){
      const [status,period]=k.split('|');
      const key=status+'|'+(period==='all'?'all':'tour');
      limits[key]=Math.max(limits[key]||0,n);
    }
    const places=Object.entries(geo.points).sort((a,b)=>a[1].name.localeCompare(b[1].name,tr("es", "en")));
    const s={city:'',tour:'',type:'',span:15,bin:null,scheduled:false,central:false,page:0,playing:false};
    let filtered=[], matched=[], cells=[], totalEvents=0, withEvents=0, visibleCount=0,timer=null;
    const q=name=>root.querySelector('[data-ar="'+name+'"]');
    root.innerHTML=`<div class="ar-app"><div class="ar-toolbar"><label>${tr("Torneo", "Tournament")}<select data-ar="tour">`+opt('',tr("Todos los torneos", "All tournaments"))+tours.slice().reverse().map(t=>opt(t,t)).join('')+`</select></label><label>${tr("Sede urbana", "Host city")}<select data-ar="city">`+opt('',tr("Todo México", "All Mexico"))+places.map(([id,p])=>opt(id,p.name)).join('')+`</select></label><div class="ar-status"><label>${tr("Registro", "Match record")}<select data-ar="status"><option value="played">${tr("Con marcador", "With a score")}</option><option value="scheduled">${tr("Programado sin marcador", "Scheduled without a score")}</option></select></label></div><div class="ar-scope" data-ar="scope"></div></div>`+
      `<div class="ar-grid"><section class="ar-mapbox"><div class="ar-maphead"><div><p class="ar-eyebrow">${tr("Geografía de la liga", "League geography")}</p><h2>${tr("Las sedes del torneo", "Tournament venues")}</h2></div><div class="ar-mapctrl"><button data-ar="zoom" type="button">${tr("Ampliar centro", "Zoom into central Mexico")}</button></div></div><svg data-ar="map" class="ar-map" viewBox="0 0 620 402" role="group" aria-label="${tr("Mapa de sedes urbanas mexicanas", "Map of host cities in Mexico")}"></svg>`+
      `<div class="ar-mapfoot"><span class="ar-maplegend"><i></i><i></i><span data-ar="scale-key"></span></span><button type="button" data-ar="play">${tr("▶ Recorrer torneos", "▶ Play tournaments")}</button></div></section>`+
      `<section class="ar-chartbox"><div class="ar-charthead"><div><p class="ar-eyebrow">${tr("Reloj del partido", "Match clock")}</p><h2>${tr("¿Cuándo ocurre la acción?", "When does the action happen?")}</h2></div><div class="ar-scale" aria-label="${tr("Tamaño de intervalo", "Interval length")}"><button type="button" data-span="15">15 min</button><button type="button" data-span="5">5 min</button></div></div><div class="ar-interval-summary" data-ar="headline"></div>`+
      `<svg class="ar-chart" data-ar="chart" viewBox="0 0 570 195" role="group" aria-label="${tr("Conteos de eventos por minuto y categoría", "Event counts by minute and category")}"></svg><div data-ar="legend" class="ar-legend"></div><p class="ar-coverage" data-ar="coverage"></p></section></div>`+
      `<section class="ar-files"><div class="ar-fileshead"><div><p class="ar-eyebrow">${tr("Archivo de partidos", "Match archive")}</p><h2 data-ar="games-title"></h2></div><span data-ar="criteria"></span></div><div class="ar-matchlist" data-ar="games"></div><div class="ar-pagination"><span data-ar="pager"></span><div><button type="button" data-step="-1" aria-label="${tr("Página anterior", "Previous page")}">‹</button><button type="button" data-step="1" aria-label="${tr("Página siguiente", "Next page")}">›</button></div></div></section>`+
      `<details class="ar-source"><summary>${tr("Fuentes, sedes y cobertura", "Sources, venues and coverage")}</summary><p>${tr("El calendario contiene 2,813 registros con marcador y 63 programados sin marcador. Las 2,876 entradas se asignan a 17 sedes urbanas. En 2,695 registros se usó el campo de ciudad y en 181 se usó la localidad escrita entre paréntesis en el nombre del estadio. Guadalajara integra Zapopan. Monterrey integra Guadalupe y San Nicolás de los Garza. Cada círculo se sitúa en el punto de ciudad de GeoNames.", "The schedule contains 2,813 scored fixtures and 63 scheduled fixtures without a score. The 2,876 records are assigned to 17 host cities. The published city field identifies 2,695 records; for another 181, the city is taken from the locality in parentheses in the stadium name. Guadalajara includes Zapopan. Monterrey includes Guadalupe and San Nicolás de los Garza. Each circle marks the city coordinates from GeoNames.")} <a href="https://www.geonames.org/export/" target="_blank" rel="noopener">GeoNames (CC BY 4.0)</a>, <a href="https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2" target="_blank" rel="noopener">${tr("Natural Earth (dominio público)", "Natural Earth (public domain)")}</a></p>`+
      `<p>${tr("El archivo cubre 32,517 eventos en 2,303 partidos. Su último registro de eventos corresponde al 28 de mayo de 2023. Los tramos 45+ y 90+ agrupan el añadido. &gt;90 incluye prórrogas y registros de tanda. La repetición requiere un partido de fase regular con goles conciliados al descanso y al final.", "The archive covers 32,517 events in 2,303 matches. The last event record is dated May 28, 2023. The 45+ and 90+ bins group stoppage time. &gt;90 includes extra time and shootouts. Replay requires a regular-season match whose goals reconcile at halftime and full time.")} <a href="`+archive+`" target="_blank" rel="noopener">${tr("Partidos de Kaggle", "Match data on Kaggle")}</a>, <a href="`+events+`" target="_blank" rel="noopener">${tr("Eventos de Kaggle", "Event data on Kaggle")}</a></p></details></div>`;
    function cityName(){return s.city?geo.points[s.city].name:tr("México", "Mexico");}
    function analyze(){
      const inTour=data.rows.filter(r=>(!s.tour || tournament(r)===s.tour) && (s.scheduled?r.status==='unplayed':r.status!=='unplayed'));
      if(s.city && !inTour.some(r=>cityID(r)===s.city))s.city='';
      const volume={};for(const r of inTour)volume[cityID(r)]=(volume[cityID(r)]||0)+1;
      filtered=s.city?inTour.filter(r=>cityID(r)===s.city):inTour;
      cells=bins(s.span);totalEvents=0;withEvents=0;visibleCount=0;matched=[];
      for(const r of filtered){
        let hits=0;
        withEvents+=r.events.length>0?1:0;totalEvents+=r.events.length;
        for(const e of r.events){
          if(s.type && e[3]!==s.type)continue;
          const i=binIndex(e[0],e[1],cells);
          if(i<0)continue;
          cells[i].counts[e[3]]=(cells[i].counts[e[3]]||0)+1;
          visibleCount++;
          if(s.bin===null || s.bin===i)hits++;
        }
        if((!s.type && s.bin===null)||hits) matched.push({r,hits});
      }
      matched.sort((a,b)=>b.hits-a.hits || b.r.day.localeCompare(a.r.day) || b.r.id-a.r.id);
      q('tour').value=s.tour;q('city').value=s.city;
      for(const o of q('city').options)o.disabled=!!o.value && !volume[o.value];
      q('scope').textContent=int(filtered.length)+(s.scheduled?tr(" programados sin marcador, ", " scheduled without a score, "):tr(" con marcador, ", " with a score, "))+int(totalEvents)+tr(" eventos documentados", " documented events");
      map(volume); chart(); listing();
    }
    function map(volume){
      const svg=q('map'), view=s.central?[212,197,246,159.5]:[0,0,620,402], factor=view[2]/620;
      svg.setAttribute('viewBox',view.join(' '));
      q('zoom').textContent=s.central?tr("Ver país", "View all Mexico"):tr("Ampliar centro", "Zoom into central Mexico");
      q('zoom').setAttribute('aria-pressed',String(s.central));
      const max=limits[(s.scheduled?'scheduled':'played')+'|'+(s.tour?'tour':'all')]||1;
      q('scale-key').textContent=tr("Área proporcional al número de partidos (máximo ", "Circle area reflects match count (maximum ")+int(max)+')';
      const legible=['3981609','4013708','3981254','3995465','3996322','4005539','3530597','3515001','3514783'];
      const symbol=(id,p)=>{
        const [x,y]=pin(p), n=volume[id]||0, focus=id===s.city, r=8.5*Math.sqrt(n/max);
        if(!n)return '';
        const [dx,dy,lab]=mapLabels[id];
        const label=s.central || legible.includes(id) || focus;
        const shade=!s.city||focus?'#efc670':'#9baea1';
        const caption=geo.points[id].name+', '+int(n)+tr(" partidos", " matches");
        return '<g transform="translate('+x+' '+y+') scale('+factor+')" class="ar-pin'+(focus?' focus':'')+'" role="button" tabindex="0" data-place="'+id+'" aria-label="'+esc(caption)+'"><title>'+esc(caption)+'</title>'+
          (focus?'<circle r="'+(r+4)+'" fill="none" stroke="#ffedaf" stroke-width="1.5"/>':'')+
          '<circle r="'+r+'" fill="'+shade+'" fill-opacity=".87" stroke="#133839" stroke-width=".9"/>'+
          '<circle r="'+Math.max(9,r)+'" fill="transparent"/>'+
          (label?'<text class="ar-pin-label" x="'+dx+'" y="'+dy+'" text-anchor="'+(dx<0?'end':'start')+'">'+esc(lab)+'</text>':'')+'</g>';
      };
      const geoLabels=s.central?'':`<g class="ar-geo-labels"><text x="151" y="16">${tr("ESTADOS UNIDOS", "UNITED STATES")}</text><text x="457" y="185">${tr("GOLFO DE MÉXICO", "GULF OF MEXICO")}</text><text x="73" y="278">${tr("OCÉANO PACÍFICO", "PACIFIC OCEAN")}</text></g>`;
      let grid='';
      for(let d=-115;d<=-85;d+=5){const x=(d+119)*18.1;grid+='<path d="M'+x+' 0v405"/>';}
      for(let d=15;d<=30;d+=5){const y=(34-d)*20.15;grid+='<path d="M0 '+y+'h623"/>';}
      svg.innerHTML='<rect x="-4" y="-8" width="640" height="425" fill="#153b40"/><g fill="none" stroke="#71918b" stroke-width=".5" opacity=".21">'+grid+'</g>'+
        '<path d="'+geo.near+'" fill="#244448" stroke="#506969" stroke-width=".45"/><path d="'+geo.mx+'" fill="#3f645f" stroke="#97aca0" stroke-width=".75"/>'+
        '<path d="'+geo.states+'" fill="none" stroke="#9aafa1" stroke-width=".62" opacity=".72"/>'+geoLabels+
        '<g>'+places.slice().sort(([a],[b])=>Number(a===s.city)-Number(b===s.city)||(volume[b]||0)-(volume[a]||0)).map(([id,p])=>symbol(id,p)).join('')+'</g>';
    }
    function chart(){
      const x0=40,bottom=155,top=12,right=560,dx=(right-x0)/cells.length;
      const counts=cells.map(b=>Object.values(b.counts).reduce((a,n)=>a+n,0));
      const high=Math.max(1,...counts),step=Math.max(1,niceStep(high)), ymax=step*Math.ceil(high/step);
      const Y=v=>bottom-(bottom-top)*v/ymax;
      const maxBin=counts.indexOf(Math.max(...counts)), target=s.bin===null?maxBin:s.bin;
      const what=s.type?categories[s.type].toLowerCase():tr("eventos", "events");
      q('headline').innerHTML=visibleCount?'<strong>'+int(counts[target])+'</strong><span>'+esc(what)+` ${tr("en", "in")} <b>`+esc(aboutPeriod(cells[target]).toLowerCase())+'</b><small>'+(s.bin===null?tr("Tramo de mayor actividad", "Peak activity interval"):tr("Tramo seleccionado", "Selected interval"))+', '+Math.round(100*counts[target]/visibleCount)+`${tr("% del total filtrado", "% of filtered total")}</small></span>`:'<strong>0</strong><span>'+esc(what)+` ${tr("registrados", "recorded")}<small>`+int(filtered.length)+` ${tr("partidos en el filtro actual", "matches in the current filter")}</small></span>`;
      let grid='';
      for(let tick=0;tick<=ymax;tick+=step){const y=Y(tick);grid+='<path d="M'+x0+' '+y+'H'+right+'" stroke="'+(tick?'#d4dacf':'#9ea99c')+'"/><text class="ar-ytick" x="'+(x0-6)+'" y="'+(y+3)+'" text-anchor="end">'+int(tick)+'</text>';}
      const bars=cells.map((b,i)=>{
        const selected=s.bin===i, x=x0+i*dx, center=x+dx/2, w=dx*.74;
        let cum=0,stacks='';
        for(const [key,,color] of series){const n=b.counts[key]||0;if(!n)continue;stacks+='<rect x="'+(center-w/2)+'" y="'+Y(cum+n)+'" width="'+w+'" height="'+((bottom-top)*n/ymax)+'" fill="'+color+'"/>';cum+=n;}
        const label=s.span===15?b.label:b.special?b.label:b.to%15===0?String(b.to):'';
        return '<g class="ar-bar" role="button" tabindex="0" data-bin="'+i+'" aria-label="'+esc(aboutPeriod(b))+', '+int(cum)+' '+what+'"><title>'+esc(aboutPeriod(b))+', '+int(cum)+' '+what+'</title><rect class="ar-hit" x="'+x+'" y="6" width="'+dx+'" height="163" fill="'+(selected?'#dae5db':'transparent')+'"/><g opacity="'+(s.bin===null||selected?1:.42)+'">'+stacks+'</g>'+
          (label?'<text x="'+center+'" y="174" text-anchor="middle" class="ar-xtick">'+label+'</text>':'')+'</g>';
      }).join('');
      q('chart').innerHTML=grid+bars;
      q('legend').innerHTML=[['',tr("Todos", "All"),'#152e31'],...series].map(([k,label,c])=>'<button type="button" data-type="'+k+'" aria-pressed="'+String(s.type===k)+'"><i style="background:'+c+'"></i>'+esc(label)+'</button>').join('');
      q('coverage').innerHTML=`<strong>${tr("Cobertura de eventos", "Event coverage")}</strong> `+int(withEvents)+tr(" de ", " of ")+int(filtered.length)+tr(" partidos tienen registros. ", " matches have event records. ")+(s.bin===null?tr("Selecciona una barra para abrir sus partidos.", "Select a bar to open its fixtures."):`<button type="button" data-ar-action="clear-bin">${tr("Quitar tramo ×", "Clear interval ×")}</button>`);
      for(const el of root.querySelectorAll('[data-span]'))el.setAttribute('aria-pressed',String(+el.dataset.span===s.span));
    }
    function listing(){
      const n=matched.length,pageSize=5, nPages=Math.max(1,Math.ceil(n/pageSize));
      s.page=Math.min(s.page,nPages-1);
      q('games-title').textContent=cityName()+', '+int(n)+tr(" partidos", " matches");
      q('criteria').textContent=[s.tour||'2016–2024',s.type?categories[s.type]:tr("Todas las acciones", "All events"),s.bin===null?'':aboutPeriod(cells[s.bin])].filter(Boolean).join(' / ');
      const cur=matched.slice(s.page*pageSize,(s.page+1)*pageSize);
      q('games').innerHTML=cur.length?cur.map(({r,hits})=>{
        const playable=r.status==='ok';
        const score=r.status==='unplayed'?'vs.':r.ft.join('–');
        return '<div class="ar-game"><div class="ar-gdate"><b>'+esc(r.day.split('-').reverse().join('/'))+'</b><small>'+esc(cityNameFor(r))+'</small></div><div class="ar-fixture"><b>'+esc(r.h)+'</b><span>'+esc(score)+'</span><b>'+esc(r.a)+'</b></div><strong class="ar-hits">'+int(hits)+` <small>${tr("eventos", "events")}</small></strong>`+
          (playable?'<button type="button" class="ar-replay" data-fixture="'+r.id+'" aria-label="Reproducir '+esc(r.h+tr(" contra ", " against ")+r.a)+`">${tr("Repetición ↗", "Replay ↗")}</button>`:'<span class="ar-unavailable">'+(r.status==='unplayed'?tr("Sin marcador", "No score"):r.status==='award'?tr("Fallo administrativo", "Administrative ruling"):r.events.length===0?tr("Sin eventos", "No events"):r.status==='post'?tr("Fase final", "Knockout stage"):tr("Cobertura parcial", "Partial coverage"))+'</span>')+'</div>';
      }).join(''):`<p class="ar-empty">${tr("Ningún partido contiene la acción seleccionada en este tramo.", "No match contains the selected event in this interval.")}</p>`;
      q('pager').textContent=n?tr("Partidos ", "Matches ")+int(s.page*pageSize+1)+'–'+int(Math.min(n,(s.page+1)*pageSize))+tr(" de ", " of ")+int(n):tr("0 partidos", "0 matches");
      root.querySelector('[data-step="-1"]').disabled=!s.page;
      root.querySelector('[data-step="1"]').disabled=s.page===nPages-1;
    }
    function cityNameFor(r){return geo.points[cityID(r)].name;}
    function stop(){clearInterval(timer);timer=null;s.playing=false;q('play').textContent=tr("▶ Recorrer torneos", "▶ Play tournaments");}
    function selectTour(t){
      s.tour=t;if(s.city && !data.rows.some(r=>tournament(r)===t&&cityID(r)===s.city) && t)s.city='';
      s.page=0;analyze();
    }
    function play(){
      if(s.playing){stop();return;}
      s.playing=true;q('play').textContent=tr("Ⅱ Pausar", "Ⅱ Pause");
      let i=tours.indexOf(s.tour);if(i>=tours.length-1)i=-1;
      function advance(){i++;if(i>=tours.length){stop();return;}selectTour(tours[i]);}
      advance();timer=setInterval(advance,1400);
    }
    function click(e){
      const b=e.target.closest('[data-place],[data-bin],[data-type],[data-span],[data-fixture],[data-step],[data-ar-action],[data-ar="play"],[data-ar="zoom"]');if(!b)return;
      const d=b.dataset;
      if(d.ar==='play'){play();return;}
      if(d.fixture){window.LigaNav?.pulse(+d.fixture);return;}
      if(d.step){s.page+=Number(d.step);listing();return;}
      stop();
      if(d.place!==undefined)s.city=s.city===d.place?'':d.place;
      else if(d.bin!==undefined)s.bin=s.bin===+d.bin?null:+d.bin;
      else if(d.type!==undefined)s.type=s.type===d.type?'':d.type;
      else if(d.span){s.span=+d.span;s.bin=null;}
      else if(d.ar==='zoom')s.central=!s.central;
      else if(d.arAction==='clear-bin')s.bin=null;
      s.page=0;analyze();
      if(d.place!==undefined)root.querySelector('[data-place="'+d.place+'"]')?.focus({preventScroll:true});
      if(d.bin!==undefined)root.querySelector('[data-bin="'+d.bin+'"]')?.focus({preventScroll:true});
    }
    function change(e){stop();if(e.target===q('tour'))selectTour(e.target.value);if(e.target===q('status')){s.scheduled=e.target.value==='scheduled';s.page=0;analyze();}if(e.target===q('city')){s.city=e.target.value;s.page=0;analyze();}}
    function key(e){const g=e.target.closest('[data-place],[data-bin]');if(g&&['Enter',' '].includes(e.key)){e.preventDefault();click({target:g});}}
    root.addEventListener('click',click);root.addEventListener('change',change);root.addEventListener('keydown',key);
    root.ligaEvidence=()=>({title:tr("Territorio, ", "Venues, ")+cityName()+', '+(s.tour||'2016–2024'),observation:q('scope').textContent+'. '+[...q('headline').querySelectorAll('strong,span')].map(el=>el.innerText).join(' ').replace(/\n/g,' ')+'. '+int(withEvents)+tr(" partidos con eventos registrados.", " matches with recorded events."),method:tr("Partidos por sede urbana. Conteos de eventos por categoría y tiempo de juego, con añadido separado. Fuente de coordenadas: GeoNames.", "Matches by host city. Events by category and match time, with stoppage time shown separately. Coordinate source: GeoNames."),url:events});
    Object.assign(s, previous, {playing:false});
    q('status').value = s.scheduled ? 'scheduled' : 'played';
    root.demoScenario=()=>({...s,playing:false});
    analyze();
    return ()=>{stop();root.removeEventListener('click',click);root.removeEventListener('change',change);root.removeEventListener('keydown',key);delete root.ligaEvidence;};
  }
  return install;
});
