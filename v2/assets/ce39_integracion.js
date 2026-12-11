/* CE39 — Dashboard principal v2. Serie longitudinal + KPI históricos + Morosidad apilada.
 * Fuentes agregadas públicas, sin microdatos. Las categorías no certifican descargas.
 * Se preservan todas las vistas y controles existentes de v2/assets/app.js.
 */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if (!$("ce39-series")) return;
  const fmt = new Intl.NumberFormat("es-CL",{maximumFractionDigits:0});
  const format = n => Number.isSafeInteger(n) ? fmt.format(n) : "S/I";
  const clp = n => Number.isSafeInteger(n) ? "$"+fmt.format(n) : "S/I";
  const mm = n => Number.isFinite(n) ? "$"+new Intl.NumberFormat("es-CL",{maximumFractionDigits:1}).format(n/1e6)+" MM" : "S/I";
  const ints = x => Number.isSafeInteger(x) && x>=0;
  const node = (tag,cls,value) => {const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
  const names=[
   "Exención legal por avalúo ≤225 UTM (BD5N)",
   "Exención por política municipal RSH (BD9N)",
   "Derechos de aseo asignados al cobro municipal (BD8N)",
   "Contribuciones TGR con marca RSH municipal (BD4N_RSH)",
   "Contribuciones TGR sin esa marca (BD4N_RESTO)"
  ];
  const colors=["#69b8af","#2b8091","#2365a4","#8958b7","#cb9144"];
  const keys=["filtro_avaluo_225utm","rsh_candidato","municipal_potencial","tgr_rsh_candidato_exencion","tgr_resto_sin_marca_rsh"];
  let padr=[],debt=[],sMode="composicion",mUnit="folios",chosen="2026-S2";
  let observation=[],periodScale="semestre",chosenYear="2026",originalLegend="";

  const measures={
   composicion: r=>r.rol_total,
   tgr: r=>r.tgr_subtotal.roles,
   rol_total:r=>r.rol_total,
   folios_listados:r=>debt.find(x=>x.periodo===r.periodo)?.folios??r.cartera.folios_listados,
   saldo_listado_millones_clp:r=>debt.find(x=>x.periodo===r.periodo)?.saldo_clp??null
  };
  function validate(a,b){
    if(!a||!b||!Array.isArray(a.periodos)||!Array.isArray(b.periodos)||
       a.periodos.length!==12||b.periodos.length!==12||
       b.esquema!=="da17_morosidad_apilada_propuesta_v1"||
       b.resumen.folios_periodo!==190838||b.resumen.saldo_listado_clp!==2832929422||
       b.resumen.cierres_juridico_contables!==0||b.resumen.deuda_exigible_depurada_clp!==null)
      throw Error("Fuentes o cuadraturas no acreditadas");
    const ids=new Set(),periods=new Set(),tot={f:0,s:0};
    a.periodos.forEach(p=>{
      if(!/^\d{4}-S[12]$/.test(p.periodo)||ids.has(p.periodo)||!ints(p.rol_total)||
         !p.grupos||keys.some(k=>!ints(p.grupos[k])))throw Error("Padrón mal formado");
      ids.add(p.periodo);
    });
    b.periodos.forEach(p=>{
      if(periods.has(p.periodo)||!ids.has(p.periodo)||!ints(p.folios)||!ints(p.saldo_clp)||
         !p.municipal||!p.legal||!p.no_segmentado||!p.beneficio_aplicado||
         p.beneficio_aplicado.folios!==null||p.beneficio_aplicado.saldo_clp!==null||
         !ints(p.municipal.folios)||!ints(p.legal.folios)||!ints(p.no_segmentado.folios)||
         !ints(p.municipal.saldo_clp)||!ints(p.legal.saldo_clp)||!ints(p.no_segmentado.saldo_clp)||
         p.municipal.folios+p.legal.folios+p.no_segmentado.folios!==p.folios||
         p.municipal.saldo_clp+p.legal.saldo_clp+p.no_segmentado.saldo_clp!==p.saldo_clp)
         throw Error("Segmentos no acreditados: "+p.periodo);
      periods.add(p.periodo);tot.f+=p.folios;tot.s+=p.saldo_clp;
      if(a.periodos.find(x=>x.periodo===p.periodo).cartera.folios_listados!==p.folios)
        throw Error("Carteras de distinto corte");
    });
    if(tot.f!==190838||tot.s!==2832929422||ids.size!==12||periods.size!==12||
       b.resumen.semestres_con_indicio_municipal_y_filtro_legal_tecnicos!==12||
       b.periodos.find(x=>x.periodo==="2026-S2").municipal.folios!==1053||
       b.periodos.find(x=>x.periodo==="2025-S2").municipal.folios!==3226||
       b.periodos.find(x=>x.periodo==="2026-S1").municipal.folios!==2362)
       throw Error("Corte o controles CE38 incompatibles");
  }

  function legend(root,items){
    root.replaceChildren();
    for(const [title,color] of items){
      const entry=node("span","ce39-key");
      const dot=node("i","ce39-dot");dot.style.background=color;dot.setAttribute("aria-hidden","true");
      entry.append(dot,node("span","",title));root.appendChild(entry);
    }
  }
  function periodSync(p){
    chosen=p;
    const dropdown=$("period");
    if(dropdown && dropdown.querySelector('option[value="'+p+'"]')){
      dropdown.value=p;
      dropdown.dispatchEvent(new Event("change",{bubbles:true}));
    }
  }

  function drawSeries(){
    const mode=$("ce39-metric").value;
    sMode=mode;
    const rows=$("ce39-series"),legendRoot=$("ce39-series-legend");
    const max=Math.max(1,...padr.map(p=>measures[mode](p)??0));
    const items=mode==="composicion"?names.map((n,i)=>[n,colors[i]]):mode==="tgr"?
      [[names[3],colors[3]],[names[4],colors[4]]]:
      [[mode==="rol_total"?"ROL del padrón":mode==="folios_listados"?"Folios con saldo listado":"Saldo histórico listado CLP","#3074c5"]];
    legend(legendRoot,items);
    rows.replaceChildren();
    for(const p of padr){
      const total=measures[mode](p);
      const segments=mode==="composicion"?keys.map((k,i)=>({n:p.grupos[k],color:colors[i],label:names[i]})):
        mode==="tgr"?[{n:p.grupos[keys[3]],color:colors[3],label:names[3]},{n:p.grupos[keys[4]],color:colors[4],label:names[4]}]:
        [{n:total??0,color:"#3074c5",label:"Total"}];
      const row=node("button","ce39-row");row.type="button";row.dataset.period=p.periodo;
      row.setAttribute("aria-pressed",String(p.periodo===chosen));
      row.setAttribute("aria-label",p.periodo+": "+(total===null?"S/I":mode==="saldo_listado_millones_clp"?clp(total):format(total)));
      const track=node("span","ce39-track"),bars=node("span","ce39-bars");
      bars.style.width=(100*(total??0)/max).toFixed(3)+"%";
      segments.forEach(s=>{if(!s.n)return;const div=node("i","ce39-seg");div.style.background=s.color;div.style.flexGrow=String(s.n);div.title=s.label+": "+(mode==="saldo_listado_millones_clp"?clp(s.n):format(s.n));bars.appendChild(div);});
      track.appendChild(bars);
      row.append(node("span","ce39-row-year",p.periodo),track,node("span","ce39-row-num",mode==="saldo_listado_millones_clp"?mm(total):format(total)));
      row.onclick=()=>{periodSync(p.periodo);drawSeries();};
      rows.appendChild(row);
    }
    $("ce39-series-status").textContent="12 semestres · "+(mode==="saldo_listado_millones_clp"?"CLP históricos exactos":"ROL / folios según indicador")+
      " · la leyenda BD5N/BD9N nombra filtros técnicos, no exenciones aplicadas";
  }

  function drawAccum(){
    const candidates=debt.reduce((a,r)=>a+r.municipal.folios+r.legal.folios,0);
    const amount=debt.reduce((a,r)=>a+r.municipal.saldo_clp+r.legal.saldo_clp,0);
    $("ce39-k-folios").textContent="190.838";
    $("ce39-k-saldo").textContent=clp(2832929422);
    $("ce39-k-review").textContent=format(candidates);
    $("ce39-k-review-clp").textContent=clp(amount);
    $("ce39-k-correct").textContent="S/I";
    $("ce39-k-correct-clp").textContent="S/I";
  }

  function drawMoro(){
    if(observation.length){
      if(mUnit==="roles"||periodScale==="anio"){drawObservation();return;}
      $("ce39-moro-legend").innerHTML=originalLegend;
      $("ce39-moro-name").closest(".ce39-moro-detail").hidden=false;
      $("ce39-moro-status").textContent="12 semestres · cruces técnicos, no exenciones aplicadas ni deuda exigible certificada";
    }
    const rows=$("ce39-moro-rows"),max=Math.max(1,...debt.map(r=>mUnit==="folios"?r.folios:r.saldo_clp));
    rows.replaceChildren();
    for(const p of debt){
      const total=mUnit==="folios"?p.folios:p.saldo_clp;
      const values=["municipal","legal","no_segmentado"].map((k,i)=>({
        n:mUnit==="folios"?p[k].folios:p[k].saldo_clp,
        color:["#148878","#d69b38","#9baeb9"][i],label:k
      }));
      const row=node("button","ce39-row");row.type="button";row.dataset.period=p.periodo;row.setAttribute("aria-pressed",String(chosen===p.periodo));
      row.setAttribute("aria-label",p.periodo+": "+(mUnit==="folios"?format(total):clp(total))+
        "; indicio municipal "+format(p.municipal.folios)+", filtro legal "+format(p.legal.folios));
      const track=node("span","ce39-track"),bars=node("span","ce39-bars");bars.style.width=(100*total/max).toFixed(3)+"%";
      values.forEach((s,i)=>{
        if(s.n<=0)return;
        const seg=node("i","ce39-seg"+(i===2&&p.periodo==="2026-S2"?" ce39-unclassified":""));
        seg.style.background=i===2&&p.periodo==="2026-S2"?"":s.color;seg.style.flexGrow=String(s.n);
        seg.title=(i===0?"Candidato municipal":i===1?"Filtro legal":"Sin exención identificada en cruce técnico")+": "+
          (mUnit==="folios"?format(s.n):clp(s.n));
        bars.appendChild(seg);
      });
      track.appendChild(bars);
      row.append(node("span","ce39-row-year",p.periodo),track,node("span","ce39-row-num",mUnit==="folios"?format(total):mm(total)));
      row.onclick=()=>{chosen=p.periodo;drawMoro();};
      rows.appendChild(row);
    }
    drawMoroDetail();
    if(observation.length)drawObservationDetail();
  }

  function drawMoroDetail(){
    const p=debt.find(x=>x.periodo===chosen)||debt.at(-1);if(!p)return;
    $("ce39-moro-name").textContent=p.periodo+" · revisión técnica";
    $("ce39-moro-total").textContent=mUnit==="folios"?format(p.folios):clp(p.saldo_clp);
    $("ce39-moro-mun").textContent=mUnit==="folios"?format(p.municipal.folios):clp(p.municipal.saldo_clp);
    $("ce39-moro-legal").textContent=mUnit==="folios"?format(p.legal.folios):clp(p.legal.saldo_clp);
    $("ce39-moro-rest").textContent=mUnit==="folios"?format(p.no_segmentado.folios):clp(p.no_segmentado.saldo_clp);
    $("ce39-moro-note").textContent=
       (p.periodo==="2025-S2"?"Cruce RUT propietario SII / persona RSH 2025; no se suman coincidencias solo por dirección.":
       p.periodo==="2026-S2"?"Coincidencias de la nómina Res. 941, no descuentos; filtro BD5N=0, sin descartar otras causales legales.":
       p.periodo==="2026-S1"?"Partición BD original CE19, sin certificar vigencia ni cuenta corriente.":
       "Grupos técnicos BD de fuente histórica; para 2021-S2 y 2022-S2 la clasificación social es referencial de S1.")+
       " El resto solo está revisado bajo los filtros disponibles, no se certifica su cobro correcto.";
    rowsPressed("ce39-moro-rows",p.periodo);
  }
  function rowsPressed(id,p){$(id).querySelectorAll(".ce39-row").forEach(el=>el.setAttribute("aria-pressed",String(el.dataset.period===p)));}
  function showError(e){
    ["ce39-series-status","ce39-moro-status"].forEach(id=>$(id).textContent="No es posible confirmar datos: "+e.message);
    ["ce39-series","ce39-moro-rows"].forEach(id=>$(id).replaceChildren());
    ["ce39-k-folios","ce39-k-saldo","ce39-k-review","ce39-k-review-clp","ce39-k-correct","ce39-k-correct-clp"].forEach(id=>$(id).textContent="S/I");
    console.warn("CE39 validación:",e.message);
    window.__ce39Ready=false;
  }

  Promise.all([
     fetch("../data/periodos.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("No hay padrón público");return r.json();}),
     fetch("../propuestas/morosidad-apilada-20261123/datos.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("No hay agregado CE38");return r.json();})
  ]).then(([a,b])=>{
     validate(a,b);padr=a.periodos;debt=b.periodos;
     const select=$("ce39-metric");
     select.onchange=drawSeries;
     $("ce39-moro-folios").onclick=()=>{mUnit="folios";setMUnit();drawMoro();};
     $("ce39-moro-clp").onclick=()=>{mUnit="saldo";setMUnit();drawMoro();};
     drawSeries();drawAccum();drawMoro();
     $("ce39-moro-status").textContent="12/12 semestres con segmentación técnica · 0/12 con cierre jurídico-contable";
     window.__ce39Ready=true;
     installMorosityObservation();
  }).catch(showError);
  function setMUnit(){
    $("ce39-moro-folios").setAttribute("aria-pressed",String(mUnit==="folios"));
    $("ce39-moro-clp").setAttribute("aria-pressed",String(mUnit==="saldo"));
    if($("ce39-moro-roles"))$("ce39-moro-roles").setAttribute("aria-pressed",String(mUnit==="roles"));
  }

  // Lectura de cartera agregada ya publicada; no hay ROL individual ni suma de roles entre semestres.
  async function installMorosityObservation(){
    try{
      const response=await fetch("../data/morosidad_cobertura_12_periodos_v1.json",{cache:"no-store"});
      if(!response.ok)throw Error("Fuente agregada no disponible");
      const j=await response.json();
      if(j.corte_cartera!=="2026-10-28"||!Array.isArray(j.periodos)||j.periodos.length!==12)throw Error("Corte incompatible");
      const ids=new Set();
      const records=j.periodos.map(x=>{
        const d=debt.find(y=>y.periodo===x.periodo),v=x.cartera;
        if(!d||ids.has(x.periodo)||!v||!ints(v.roles_prediales_identificados)||v.roles_prediales_identificados>v.folios||
           v.folios!==d.folios||v.saldo_listado_clp!==d.saldo_clp)throw Error("No cuadra "+x.periodo);
        ids.add(x.periodo);
        return {periodo:x.periodo,roles:v.roles_prediales_identificados,folios:v.folios,principal:v.saldo_listado_clp,parcial:v.calidad_roles==="PARCIAL_UNA_CLAVE_VACIA"};
      });
      if(ids.size!==12)throw Error("Períodos repetidos");
      const oldLegend=$("ce39-moro-legend");
      legend(oldLegend,[["Potencial exención municipal (revisar)","#148878"],["Potencial exención por avalúo (revisar)","#d69b38"],["Resto sin indicio en filtro aplicado / por revisar","#9baeb9"]]);
      originalLegend=oldLegend.innerHTML;
      const buttons=$("ce39-moro-clp").parentElement;
      buttons.style.flexWrap="wrap";
      const roleButton=node("button","","Roles");roleButton.id="ce39-moro-roles";roleButton.type="button";roleButton.setAttribute("aria-pressed","false");
      roleButton.onclick=()=>{mUnit="roles";setMUnit();drawMoro();};buttons.appendChild(roleButton);
      const scope=node("select");scope.id="ce39-moro-scale";scope.setAttribute("aria-label","Agrupación temporal");scope.style.cssText="padding:7px;border:1px solid #c5d6e2;border-radius:6px;background:white;color:#29455e";
      for(const [value,label] of [["semestre","Semestre"],["anio","Año"]]){const opt=node("option","",label);opt.value=value;scope.appendChild(opt);}
      scope.onchange=()=>{periodScale=scope.value;chosenYear=chosen.slice(0,4);drawMoro();};buttons.appendChild(scope);
      const detail=node("div","ce39-moro-detail");detail.id="ce39-observation-detail";detail.setAttribute("aria-live","polite");
      $("ce39-moro-name").closest(".ce39-moro-detail").after(detail);
      observation=records;
      $("ce39-moro-clp").textContent="Principal $";
      drawMoro();window.__ce39ObservationReady=true;
    }catch(e){console.warn("Morosidad roles:",e.message);window.__ce39ObservationReady=false;}
  }
  // Agregados técnicos, no nóminas ni autorizaciones de comunicación.
  // Fuente: DA11 cartera por fecha/grupo, DA12 corregido, CE18, CE19, CE36B.
  // Para grupos BD exclusivos, max por vencimiento es una cota inferior de roles distintos;
  // cuando las cotas agotan el universo, el conteo es exacto para esa clasificación técnica.
  const roleReviewBySemester={
  "2021-S1": {
    "a": 1638,
    "b": 4952,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2021-S2": {
    "a": 1647,
    "b": 5000,
    "p": 0,
    "partial": false,
    "reference": true,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2022-S1": {
    "a": 3076,
    "b": 7377,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2022-S2": {
    "a": 2180,
    "b": 7071,
    "p": 0,
    "partial": false,
    "reference": true,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2023-S1": {
    "a": 2755,
    "b": 3731,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2023-S2": {
    "a": 2762,
    "b": 3773,
    "p": 3,
    "partial": true,
    "reference": false,
    "note": "Grupos BD históricos excluyentes por ROL. Máximo por grupo en una fecha; si las sumas no alcanzan el total, se conserva el residuo sin asignar. Incluye filtro de avalúo y RSH canal TGR en A."
  },
  "2024-S1": {
    "a": 2915,
    "b": 3921,
    "p": 44,
    "partial": true,
    "reference": false,
    "note": "Mínimos técnicos: 2.844 BD9N (resumen de recruce), 3 BD5N (ficha DA02), al menos 68 BD4N_RSH; al menos 3.921 BD8N/BD4N_RESTO. 44 sin asignación exacta: el conteo por vencimiento no permite cerrar la unión de cohortes ordinarias y alternativas. Dos folios fuera SII. No son 44 negativas RSH."
  },
  "2024-S2": {
    "a": 2959,
    "b": 4088,
    "p": 1,
    "partial": false,
    "reference": false,
    "note": "DA11: 2.951 BD9N acreditados, mínimo 2 BD5N + 6 BD4N_RSH; mínimo 4.088 BD8N/BD4N_RESTO. Los mínimos agotan el universo de 7.048 roles salvo un ROL fuera SII (dos folios)."
  },
  "2025-S1": {
    "a": 2523,
    "b": 5942,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "CE22: partición completa del cruce directo SII 2025-S1 y RSH <=60 por RUT o domicilio: 2.523 con indicio y 5.942 sin coincidencia en CE22. DA12 anterior, con otra normalización, detecta 4.135 candidatos (incluye avalúo), 4.211 BD8N y 119 BD4N. Esta vista muestra solo CE22; no autoriza cobranza de los 5.942 hasta conciliar candidatos DA12 y otras causales."
  },
  "2025-S2": {
    "a": 2464,
    "b": 5680,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "CE18 · criterio de comunicación 11-12-2026: A incluye 1.614 roles con coincidencia por RUT y 850 solo por domicilio. Son indicios de POTENCIAL exención, no aprobación. B: 5.680 sin coincidencia RSH. A: 4.926 folios / $83.994.330; B: 11.334 folios / $193.168.482; un folio sin ROL ($100) se mantiene fuera de la clasificación predial. La serie histórica de folios CE38 conserva su criterio anterior, solo RUT; no comparar sus segmentos como equivalentes a esta campaña."
  },
  "2026-S1": {
    "a": 1426,
    "b": 12289,
    "p": 0,
    "partial": false,
    "reference": false,
    "note": "CE19: partición BD original por ROL; no reejecución RSH persona. B provisional, pendiente contrastar las nóminas y hallazgos M05 antes de comunicaciones."
  },
  "2026-S2": {
    "a": 1071,
    "b": 10636,
    "p": 8,
    "partial": true,
    "reference": false,
    "note": "CE36/CE36B: 1.071 roles únicos en unión de nómina Res941 (1.053) y propuesta julio (27, 9 comunes); 10.636 BD8N sin coincidencia con ambas listas ni BD9N corregida. Carga 2628 no coincide con BD8N. Ocho roles restantes de otros grupos necesitan reconciliar alertas y canal; no se asume cobro correcto. Corte 28-10-2026 solo cuota septiembre. Este es un mínimo técnico, no nueva reejecución RSH."
  }
};
  const roleReviewLabels=["A · Potencial exención no aplicada (revisar)","B · Sin coincidencia técnica en el cruce evaluado","P · Sin asignación técnica acreditada"];
  const roleReviewColors=["#148878","#3074c5","#9baeb9"];
  function roleReview(x){
    if(periodScale==="semestre"){
      const v=roleReviewBySemester[x.periodo];
      return v&&v.a+v.b+v.p===x.roles?v:null;
    }
    if(!ints(x.roles))return null;
    const sem=observation.filter(r=>r.periodo.startsWith(x.periodo+"-"));
    const s=sem.map(r=>roleReviewBySemester[r.periodo]);
    if(s.length!==2||s.some(v=>!v))return null;
    // A prevalece si hay indicio en cualquier semestre. B exige no caer en A/P
    // en ninguno de los semestres donde aparece. Sin intersección nominal,
    // solo se muestran mínimos matemáticos; el resto sigue pendiente.
    const a=Math.max(...s.map(v=>v.a));
    const b=Math.max(0,x.roles-sem.reduce((n,r,i)=>n+r.roles-s[i].b,0));
    if(a+b>x.roles)return null;
    return {a,b,p:x.roles-a-b,partial:true,reference:s.some(v=>v.reference),
      note:"Vista anual: mínimos matemáticos de A y B a partir de los semestres, no conteos definitivos por grupo. Gris = diferencia hasta el total anual, no una nómina de roles sin cruce. No sumar roles de S1/S2; falta cruzar su unión nominal con precedencia A > P > B."};
  }
  function observationRows(){
    if(periodScale==="semestre")return observation;
    const years=[...new Set(observation.map(x=>x.periodo.slice(0,4)))];
    return years.map(year=>{
      const rows=observation.filter(x=>x.periodo.startsWith(year+"-"));
      // Agregado anual del informe municipal "Morosidad_Derechos_de_Aseo_Recoleta.xlsx",
      // enviado el 10-12-2026; mismo corte y 26 cohortes. No contiene ROL individuales.
      const annual={"2021":[6647,26417,303002990],"2022":[10599,39615,501077274],"2023":[6675,25993,361291066],"2024":[7472,27815,449710581],"2025":[8763,33152,559056811],"2026":[14425,37846,658790700]};
      const folios=rows.reduce((a,x)=>a+x.folios,0),principal=rows.reduce((a,x)=>a+x.principal,0);
      const a=annual[year];
      const roles=a&&a[1]===folios&&a[2]===principal&&a[0]>=Math.max(...rows.map(x=>x.roles))&&a[0]<=rows.reduce((n,x)=>n+x.roles,0)?a[0]:null;
      return {periodo:year,roles,folios,principal,parcial:year==="2025"&&roles!==null};
    });
  }
  function drawObservation(){
    const rows=$("ce39-moro-rows"),records=observationRows(),key=mUnit==="roles"?"roles":mUnit==="folios"?"folios":"principal";
    const isMoney=key==="principal",max=Math.max(1,...records.map(x=>x[key]??0)),sel=periodScale==="anio"?chosenYear:chosen;
    legend($("ce39-moro-legend"),key==="roles"?roleReviewLabels.map((n,i)=>[n+(periodScale==="anio"&&i<2?" · mínimo":""),roleReviewColors[i]]):[[isMoney?"Principal listado (CLP)":"Folios de cartera","#3074c5"]]);
    $("ce39-moro-name").closest(".ce39-moro-detail").hidden=true;
    rows.replaceChildren();
    for(const x of records){
      const val=x[key],row=node("button","ce39-row");row.type="button";row.dataset.period=x.periodo;
      row.setAttribute("aria-pressed",String(sel===x.periodo));row.setAttribute("aria-label",x.periodo+": "+(isMoney?clp(val):format(val))+(key==="roles"&&x.parcial?" (parcial)":""));
      const track=node("span","ce39-track"),bars=node("span","ce39-bars");
      if(val!==null){
        bars.style.width=(100*val/max).toFixed(3)+"%";
        const group=key==="roles"?roleReview(x):null;
        const parts=key==="roles"?(group?[group.a,group.b,group.p]:[0,0,val]):[val];
        parts.forEach((n,i)=>{
          if(!n)return;
          const seg=node("i","ce39-seg");
          seg.style.background=key==="roles"?roleReviewColors[i]:"#3074c5";seg.style.flexGrow=String(n);
          seg.title=key==="roles"?roleReviewLabels[i]+": "+format(n)+(group?.reference?" · fuente referencial S1":"")+(group?.partial&&i<2?" · mínimo técnico":""):isMoney?clp(n):format(n);
          bars.appendChild(seg);
        });
      }
      track.appendChild(bars);row.append(node("span","ce39-row-year",x.periodo),track,node("span","ce39-row-num",isMoney?mm(val):format(val)+(key==="roles"&&x.parcial?"*":"")));
      row.onclick=()=>{if(periodScale==="anio"){chosenYear=x.periodo;}else{chosen=x.periodo;}drawObservation();};
      rows.appendChild(row);
    }
    drawObservationDetail();
    if(key==="roles")$("ce39-moro-status").textContent=periodScale==="anio"?"Roles únicos anuales · A/B son mínimos de clasificación; gris = diferencia de deduplicación, no casos pendientes individuales · no es nómina de comunicación":"Roles únicos por semestre · A/B técnicos; gris pendiente · seleccionar período para ver fuente, calidad y criterio de comunicación";
    else $("ce39-moro-status").textContent="Cartera listada al 28-10-2026 · no equivale a deuda exigible";
  }
  function drawObservationDetail(){
    const root=$("ce39-observation-detail"),records=observationRows();
    const p=records.find(x=>x.periodo===(periodScale==="anio"?chosenYear:chosen))||records.at(-1);
    if(!root||!p)return;
    root.replaceChildren(node("h4","",p.periodo+" · composición de la cartera"));
    const cards=node("div","ce39-detail-values");
    for(const [label,value] of [["ROL prediales identificados",format(p.roles)+(p.parcial?"*":"")],["Folios de cuotas",format(p.folios)],["Principal listado",clp(p.principal)],["Reajustes", "S/I"],["Intereses penales","S/I"],["Multas","S/I"],["Total con recargos","S/I"]]){
      const card=node("div");card.append(node("small","",label),node("strong","",value));cards.appendChild(card);
    }
    root.appendChild(cards);
    const review=roleReview(p);
    if(review){
      const reviewCards=node("div","ce39-detail-values");reviewCards.style.marginTop="10px";
      [review.a,review.b,review.p].forEach((v,i)=>{
        const card=node("div");card.style.borderTop="3px solid "+roleReviewColors[i];
        card.append(node("small","",roleReviewLabels[i]),node("strong","",(review.partial&&i<2?(v===0?"S/I":"≥ "+format(v)):format(v))));reviewCards.appendChild(card);
      });
      root.appendChild(reviewCards);
      root.appendChild(node("p","ce39-subtle",review.note+(review.reference?" Fuente S1 reutilizada como referencia, no acredita vigencia de S2.":"")));
      root.appendChild(node("p","ce39-subtle","Comunicación propuesta a DAF: A · invitar a actualizar antecedentes y revisar eventual exención. B · invitar a regularizar deuda previa validación de exigibilidad. P · revisión interna antes de contactar. Las cifras son técnicas y no habilitan envíos ni bajas automáticas."));
    }
    root.appendChild(node("p","ce39-subtle",periodScale==="anio"?(p.roles===null?"Roles anuales sin agregado compatible; S/I no equivale a cero.":"Conteo anual de ROL únicos del consolidado municipal 10-12-2026, conciliado con folios y principal del mismo corte. No sumar roles entre años."+(p.parcial?" *2025 incluye un folio sin ROL identificado.":"")):p.parcial?"*2025-S2: 8.144 ROL identificados; una clave sin ROL en la fuente.":"Cada rol se cuenta una vez dentro del semestre; no equivale a personas ni a roles con cuatro cuotas morosas."));
    root.appendChild(node("p","ce39-subtle","Corte 28-10-2026 · 26 ventanas de vencimiento de 2021–2026. El saldo listado de este extracto corresponde al principal; faltan agregados de recargos. No es deuda exigible certificada."));
    const source=node("a","","Fuente agregada de los roles y cartera");source.href="../data/morosidad_cobertura_12_periodos_v1.json";root.appendChild(source);
  }
})();