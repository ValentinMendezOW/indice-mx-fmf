(() => {
  'use strict';
  const {t,esc,external}=window.FMFClient;
  const sources={fmf:'https://fmf.mx/noticia/10-anos-mas-al-lado-del-corazon-adidas-anuncia-la-extension-de-su-alianza-con-la-federacion-mexicana-de-futbol_2139',sum:'https://www.mlssoccer.com/sum/'};
  const assets=[
    ['Activación de selección nacional en México','National-team activation in Mexico','Comprobar titular, exclusividad de categoría y territorio. La FMF anunció la extensión de su alianza con adidas hasta 2034.','Check the rights holder, category exclusivity and territory. FMF announced an extension of its adidas partnership through 2034.',sources.fmf,'adidas'],
    ['Activación en MexTour o MexTour W','MexTour or MexTour W activation','Soccer United Marketing declara derechos comerciales exclusivos en Estados Unidos para MexTour y MexTour W. Revisar autorización, categoría y reparto en el contrato.','Soccer United Marketing identifies exclusive U.S. commercial rights for MexTour and MexTour W. Check approval, category and contractual revenue share.',sources.sum,'Soccer United Marketing'],
    ['Licencia de un clip de selecciones','National-team clip licence','Solicitar cadena de derechos del clip, fecha de expiración, territorios y uso autorizado. El archivo disponible y sus condiciones se validan con Contenidos y Jurídico.','Request the clip’s chain of title, expiry, territories and permitted use. Content and Legal must confirm the available archive and its terms.',null,'']
  ];
  let cache=null;
  window.LigaModules.derechos=(room,arg,opt={})=>{
    const state=opt.languageChange&&cache ? cache : {asset:0,lines:{}};
    const line=()=>state.lines[state.asset] ||= {fee:'',share:'',cost:'',verified:false};
    const money=n=>new Intl.NumberFormat(window.IndiceI18n.locale,{style:'currency',currency:'MXN',currencyDisplay:'code',maximumFractionDigits:0}).format(n);
    const inputs=[['fee',t('Precio cobrado por activación (MXN)','Collected fee per activation (MXN)')],['share',t('Porcentaje que retiene la FMF','Percentage retained by FMF')],['cost',t('Costo total para la FMF (MXN)','Total cost to FMF (MXN)')]];
    room.innerHTML=`<article class="fd"><header class="fd-head"><div><h1>${t('Derechos de selecciones','National-team commercial rights')}</h1><p>${t('Mesa de trabajo para Comercial, Finanzas y Jurídico de la FMF','A workspace for FMF Commercial, Finance and Legal')}</p></div></header><div class="fd-rights"><section><h2>${t('Activo y territorio','Asset and territory')}</h2><label class="fd-select">${t('Escenario propuesto','Proposed scenario')}<select data-asset>${assets.map((a,i)=>`<option value="${i}">${esc(t(a[0],a[1]))}</option>`).join('')}</select></label><div class="fd-rights-scope"></div><div class="fd-inputs">${inputs.map(([key,title])=>`<label>${title}<input name="${key}" type="number" min="0" ${key==='share'?'max="100"':''} step="any" inputmode="decimal" placeholder="—"></label>`).join('')}</div><label class="fd-consent"><input data-confirm type="checkbox"> ${t('Derechos y reparto confirmados para este escenario','Rights and revenue share confirmed for this scenario')}</label></section>
    <aside class="fd-result"><h2>${t('Margen para la FMF','Margin to FMF')}</h2><output data-net></output><p class="fd-formula">${t('Precio cobrado × participación de la FMF − costo total.','Collected fee × FMF share − total cost.')}</p><p data-message role="status"></p></aside></div>
    <section class="fd-decision"><h2>${t('Decisión comercial','Commercial decision')}</h2><p>${t('Evaluar si la operación cubre producción, venta y entrega. Contrastar con ventas comparables para medir margen incremental. Los precios y porcentajes los aporta el usuario; la asistencia de Liga MX por sí sola no acredita ingresos federativos.','Decide whether the deal covers production, sales and fulfilment. Compare it with equivalent sales to measure incremental margin. Users supply the fee and share. Liga MX attendance alone cannot establish federation revenue.')}</p></section></article>`;
    function calculate(){
      const r=line(); const values=inputs.map(([k])=>Number(r[k]));
      const valid=inputs.every(([k])=>r[k]!==''&&room.querySelector(`[name="${k}"]`).validity.valid)&&values.every(Number.isFinite);
      const total=valid&&r.verified ? values[0]*values[1]/100-values[2] : null;
      room.querySelector('[data-net]').textContent=total===null?'—':money(total);
      room.querySelector('[data-message]').textContent=total!==null?t('Resultado del escenario introducido.','Result of the inputs supplied.') : !valid?t('Introduce los tres valores. El porcentaje debe estar entre 0 y 100.','Enter all three values. The percentage must be between 0 and 100.') : t('Confirma los derechos y el reparto para calcular el margen.','Confirm rights and revenue share to calculate the margin.');
      cache=state;
      return total;
    }
    function render(){
      const a=assets[state.asset],r=line();
      room.querySelector('[data-asset]').value=state.asset;
      room.querySelector('.fd-rights-scope').innerHTML=`<p>${t(a[2],a[3])}</p>${a[4]?external(a[4],a[4]===sources.fmf?t('Alianza de la FMF con adidas','FMF’s partnership with adidas'):a[5]):''}`;
      inputs.forEach(([k])=>{room.querySelector(`[name="${k}"]`).value=r[k];});
      room.querySelector('[data-confirm]').checked=r.verified;calculate();
    }
    room.querySelector('[data-asset]').onchange=e=>{state.asset=Number(e.target.value);render();};
    inputs.forEach(([k])=>{room.querySelector(`[name="${k}"]`).oninput=e=>{line()[k]=e.target.value;calculate();};});
    room.querySelector('[data-confirm]').onchange=e=>{line().verified=e.target.checked;calculate();};
    room.ligaEvidence=()=>{const a=assets[state.asset],net=calculate();return {title:t(a[0],a[1]),observation:net===null?t('Revisión comercial pendiente.','Commercial review pending.'):t('Margen estimado de ','Estimated margin of ')+money(net),method:t('Supuestos introducidos por el usuario, sujetos a validación contractual.','User-supplied assumptions subject to contract verification.'),url:a[4]||''};};
    render();
  };
})();
