'use strict';
// Matching uses only explicit port sizes and discrete manufacturer performance points.
const GFIrrSupplier=(()=>{
 const norm=s=>String(s||'').normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase('bg');
 const ids=new Map();let added=0,updated=0;
 for(const source of GFIrrSupplierData.products){const old=IRR_SUPPLIER_CATALOG.find(p=>norm(p.name)===norm(source.name));const p={...source,id:old?.id||source.id};if(old){Object.assign(old,p);updated++;}else{IRR_SUPPLIER_CATALOG.push(p);added++;}ids.set(source.id,p.id);}
 const products=()=>IRR_SUPPLIER_CATALOG.filter(p=>p.productCategory);
 function fittings(fitting,family=''){
  const ds=fitting.diameters;if(!ds?.length||ds.some(d=>![20,25,32].includes(d)))return [];
  if(fitting.type==='tee'&&new Set(ds).size>1)return []; // Branch ordering is not known.
  return products().filter(p=>p.unit==='бр.'&&(!family||p.productCategory===family)&&!p.dripTransition&&!p.manualConnection&&p.fittingType===fitting.type&&p.portsMM?.length&&(()=>{
   if(fitting.type==='adapter'){
    const thread=fitting.name.match(/(1\/2|3\/4|1)\s*["″“]/)?.[1];const gender=/ВР|вътреш/i.test(fitting.name)?'male':/НР|външ/i.test(fitting.name)?'female':'';
    return !!thread&&!!gender&&p.threadInch===thread&&p.threadGender===gender&&p.portsMM.length===1&&p.portsMM[0]===ds[0];
   }
   if(p.threadInch)return false;
   if(fitting.type==='reducer')return p.portsMM.length===2&&[...p.portsMM].sort().join(':')===[...ds].sort().join(':');
   return new Set(ds).size===1&&p.portsMM.every(d=>d===ds[0])&&p.portsMM.length===(fitting.type==='tee'?3:fitting.type==='cap'?1:2);
  })());
 }
 function fittingPlan(metrics){const rows=new Map();for(const f of metrics.fittings){const key='auto-fitting-'+f.name;let row=rows.get(key);if(!row){row={...f,key,qty:0,candidates:fittings(f)};rows.set(key,row);}row.qty+=f.qty;}return [...rows.values()];}
 function rotorChoices(head,catalog,pressure){
  if(!head.radius||head.outside||!Number.isFinite(pressure))return [];
  const out=[];
  for(const p of catalog.filter(p=>p.productCategory==='ROTOR'&&p.unit==='бр.'&&p.rotorSeries&&p.radiusRangeM)){
   // PRB versions regulate at 3.1 bar; no inferred interpolation of 3.0/3.5 tables.
   const regulated=/PRB|PCSAMR/i.test(p.name);if(regulated&&pressure!==3.1)continue;
   const reduction=['PGP Ultra','I-20','PGP-ADJ','SRM','PGJ','5000'].includes(p.rotorSeries)?.25:0;
   const rows=GFIrrSupplierData.rotorCurves.filter(r=>r.series===(p.rotorSeries==='I-20'?'PGP Ultra':p.rotorSeries)&&r.pressureBar===pressure&&head.sector>=r.minSector&&head.sector<=360&&(reduction?head.radius>=r.radiusM*(1-reduction)-.001&&head.radius<=r.radiusM+.001:Math.abs(head.radius-r.radiusM)<=.05));
   for(const r of rows)out.push({model:p.id+':'+r.nozzle,label:p.rotorSeries+' · дюза '+r.nozzle,body:p.name,catalog:p.id,bodyCatalog:p.id,rotor:true,family:'ROTOR',radius:r.radiusM,targetRadius:head.radius,estimated:Math.abs(head.radius-r.radiusM)>.05,adjustmentSource:p.rotorSeries==='5000'?'https://www.rainbird.com/products/5000-series':'https://www.hunterirrigation.com/rotor-frequently-asked-questions',flow:r.flowLMin,pressure,sector:head.sector,source:r.source});
  }
  return out.sort((a,b)=>a.flow-b.flow||a.label.localeCompare(b.label));
 }
 function applyFittings(rows,plan,selected,record){
  const choices=new Map();for(const entry of selected||[]){const fit=plan.find(f=>f.key===entry.key),p=fit?.candidates.find(p=>p.id===entry.catalogId);if(!p)throw Error('Фитингът не съвпада с вида, диаметъра или резбата на връзката.');choices.set(entry.key,p);}
  return rows.map(row=>{let p=choices.get(row.sketchItemId);const old=(record.buildItems||[]).find(r=>r.sketchItemId===row.sketchItemId||r.sketchSourceIds?.includes(row.sketchItemId));const fit=plan.find(f=>f.key===row.sketchItemId);if(!p&&old?.supplierId)p=fit?.candidates.find(p=>p.id===old.supplierId);if(!p)return row;const same=old?.supplierId===p.id;return {...row,name:p.name,sketchSourceIds:row.sketchSourceIds||[row.sketchItemId],supplierId:p.id,supplierName:p.supplier,sourceURL:p.url,sourceChecked:p.checked,referencePrice:p.price,cost:same?row.cost:null,price:same?row.price:null,includeInPrice:row.includeInPrice!==false,orderMaterial:true};});
 }
 function fittingHTML(plan){return `<h3>Фитинги по трасетата</h3><p>Количествата са от нанесените връзки. Изборът заменя общата позиция, без да добавя втори фитинг. Цените се потвърждават в проекта.</p><label class="field">Система фитинги<select data-fitting-system><option value="">HDPE и PUSH</option><option value="HDPE">HDPE</option><option value="PUSH">PUSH</option></select></label>${plan.map((f,i)=>`<section class="sketch-material-row"><strong>${esc(f.name)} · ${f.qty} бр.</strong><label class="field">Подходящ артикул<select data-plan-fitting="${i}">${fittingOptions(f,'')}</select></label><small>Без точен размер / резба или при редукционен тройник с неясна подредба — уточни ръчно.</small></section>`).join('')||'<p>Няма разпознати тръбни връзки. Свържи трасетата и задай диаметрите в чертежа.</p>'}`;}
 function fittingOptions(f,family){return '<option value="">Запази общата позиция / текущия артикул</option>'+f.candidates.filter(p=>!family||p.productCategory===family).map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${money(p.price)}/бр. ориентир</option>`).join('');}
 function info(p){return [p.productCategory?'Серия / система: '+p.productCategory:'',p.portsMM?'Връзки: '+p.portsMM.map(n=>'Ø'+n).join(' × ')+' mm':'',p.threadInch?'Резба: '+p.threadInch+'″ · '+({male:'външна',female:'вътрешна',unknown:'уточни'}[p.threadGender]||'уточни'):'',p.rotorSeries?'Роторна серия: '+p.rotorSeries:'',p.radiusRangeM?'Обхват на серията: '+p.radiusRangeM.join('–')+' m; точната дюза се подбира отделно':'',p.packCount>1?'Опаковка: '+p.packCount+' броя; цена за комплект':''].filter(Boolean).join(' · ');}
 return {products,fittings,fittingPlan,rotorChoices,applyFittings,fittingHTML,fittingOptions,info,added,updated};
})();
