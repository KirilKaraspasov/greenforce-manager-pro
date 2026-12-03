'use strict';
const SITE_SKETCH_PURPOSES={initial:'Първоначална скица на обекта',inspection:'Оглед / протокол',irrigation:'Поливна система'};
function siteSketchById(id,data=db){return (data.siteSketches||[]).find(r=>r.id===id)}
function validateSiteSketches(data){
 for(const r of data.siteSketches||[]){
  if(typeof r.title!=='string'||!r.title.trim()||r.title.length>150||!Object.hasOwn(SITE_SKETCH_PURPOSES,r.purpose)||typeof r.clientId!=='string'||typeof r.notes!=='string'||r.notes.length>5000)throw Error('Невалидна самостоятелна скица.');
  if(r.clientId&&!data.clients.some(c=>c.id===r.clientId))throw Error('Клиентът на скицата липсва.');
  if(!r.siteSketch||typeof r.siteSketch.previewId!=='string'||!r.siteSketch.previewId)throw Error('Липсва чертеж или изображение на скицата.');
  validateInspectionDrawing({siteSketch:r.siteSketch});
 }
}
function siteSketchHasDrawing(r,table){return table==='irrigation'?!!r.irrigationSketch:!!r.siteSketch||(r.siteSketchPages||[]).length>0}
function siteSketchTargets(purpose,clientId,data=db){
 const table=purpose==='irrigation'?'irrigation':purpose==='inspection'?'inspections':null;
 return table?data[table].filter(r=>r.clientId===clientId&&!siteSketchHasDrawing(r,table)):[];
}
// Build the complete destination before changing any saved record.
function siteSketchDestination(values,sketch,previewId,data=db){
 const title=String(values.title||'').trim(),purpose=values.purpose,clientId=String(values.clientId||''),notes=String(values.notes||'').trim();
 if(!title||title.length>150||!Object.hasOwn(SITE_SKETCH_PURPOSES,purpose)||notes.length>5000)throw Error('Въведи заглавие до 150 знака и предназначение.');
 GFSketch.validate(sketch);
 const c=data.clients.find(c=>c.id===clientId);if(clientId&&!c)throw Error('Избраният клиент вече не съществува.');
 const drawing={...structuredClone(sketch),previewId};
 if(purpose==='initial'||!clientId){
  if(values.targetId)throw Error('Избери клиент преди добавяне към проект или оглед.');
  return {table:'siteSketches',record:{id:values.sourceId||uid(),title,purpose,clientId,notes,date:values.date||today(),updatedAt:new Date().toISOString(),siteSketch:drawing}};
 }
 const table=purpose==='irrigation'?'irrigation':'inspections',old=values.targetId?data[table].find(r=>r.id===values.targetId):null;
 if(values.targetId&&(!old||old.clientId!==clientId))throw Error('Избери запис за същия клиент.');
 if(old&&siteSketchHasDrawing(old,table))throw Error('Този запис вече има скица. Отвори съществуващата скица за редакция.');
 if(old&&values.targetRevision!==JSON.stringify(old))throw Error('Избраният запис е променен. Избери го отново.');
 if(table==='irrigation'){
  const zones=sketch.items.filter(i=>i.type==='zone').length;
  if(zones>64)throw Error('Поливният проект поддържа до 64 зони.');
  const photos=[...(old?.irrigationPhotos||[])];if(photos.length>=photoLimit('irrigationPhotos'))throw Error('Проектът вече има 10 снимки. Освободи място преди добавяне на скица.');
  const record=old?structuredClone(old):{id:uid(),name:title,clientId,zones,controller:'',stage:'Оглед',zoneConfigs:sketch.items.filter(i=>i.type==='zone').map((z,i)=>({name:z.name||'Зона '+(i+1),sketchZoneId:z.id,heads:[],minutes:0,notes:''})),buildItems:[],notes};
  record.irrigationSketch=drawing;record.irrigationPhotos=photos.concat(previewId);
  if(typeof GFProjectIntegrity!=='undefined')GFProjectIntegrity.prepare(record);
  validateIrrigationRecord(record);return {table,record};
 }
 const address=String(values.address||c.address||'').trim();if(!old&&!address)throw Error('Въведи адрес за протокола или запази скицата като първоначална.');
 const record=old?structuredClone(old):{id:uid(),title,clientId,clientName:c.name,address,date:today(),time:'09:00',status:'Планиран',objectType:'Друго',workTypes:[],discount:0,areas:[],lines:[],answers:Object.fromEntries(INSPECTION_QUESTIONS.flatMap(g=>g[2].map(([key])=>[key,{value:'',unknown:true}]))),inspectionPhotos:[],photoDetails:[],internalNotes:notes};
 delete record.siteSketchPages;record.siteSketch=drawing;record.siteSketchInclude=true;
 validateInspection(record,data);return {table,record};
}
async function saveSiteSketch(id,expected,values,sketch,image){
 if(!inspectionDrawingImage(image))throw Error('Невалидно изображение на скицата.');
 const current=siteSketchById(id);
 if(id&&(!current||JSON.stringify(current)!==expected))throw Error('Скицата е променена или преместена. Отвори я отново.');
 const oldPreview=current?.siteSketch?.previewId,previewId=uid(),opts={...values,sourceId:id||'',date:current?.date||today()};
 // Validate before allocating media; validate again inside the atomic database change.
 siteSketchDestination(opts,sketch,previewId);
 await MediaStore.putMany([{id:previewId,data:image}]);let destination;
 try{
  const ok=change(()=>{
   if(id&&JSON.stringify(siteSketchById(id)||null)!==expected)throw Error('Скицата е променена другаде. Отвори я отново.');
   destination=siteSketchDestination(opts,sketch,previewId);
   const rows=db[destination.table],index=rows.findIndex(r=>r.id===destination.record.id);
   if(index<0)rows.push(destination.record);else rows[index]=destination.record;
   if(id&&destination.table!=='siteSketches')db.siteSketches=db.siteSketches.filter(r=>r.id!==id);
  });
  if(!ok)throw Error('Скицата не е записана. Провери свободното място.');
 }catch(err){if(!mediaRecords(db).some(r=>mediaRefs(r).includes(previewId)))await MediaStore.remove([previewId]).catch(()=>{});throw err;}
 if(oldPreview&&!mediaRecords(db).some(r=>mediaRefs(r).includes(oldPreview)))await MediaStore.remove([oldPreview]).catch(()=>{});
 return destination;
}
function siteSketchCards(clientId=''){
 const sources=[...(db.siteSketches||[]).map(r=>({r,table:'siteSketches',title:r.title,purpose:SITE_SKETCH_PURPOSES[r.purpose],preview:r.siteSketch.previewId})),...db.irrigation.filter(r=>r.irrigationSketch).map(r=>({r,table:'irrigation',title:r.name,purpose:'Поливна система',preview:r.irrigationSketch.previewId})),...db.inspections.filter(r=>r.siteSketch||(r.siteSketchPages||[]).length).map(r=>({r,table:'inspections',title:r.title,purpose:'Оглед / протокол',preview:r.siteSketch?.previewId||r.siteSketchPages?.[0]?.previewId}))].filter(x=>!clientId||x.r.clientId===clientId);
 return sources.reverse().map(({r,table,title,purpose,preview})=>`<section class="card"><h3>${esc(title)}</h3><p>${esc(purpose)} · ${r.clientId?esc(cname(r.clientId)):'Без избран клиент'}</p>${preview?`<button type="button" class="inspection-drawing-preview" data-action="photo-stored" data-photo-id="${esc(preview)}" aria-label="Преглед на скицата"><img data-media-id="${esc(preview)}" alt="${esc(title)}" loading="lazy"></button>`:''}${btn(table==='siteSketches'?'Редактирай / добави към клиент':'Отвори скицата','site-sketch-open','edit','primary',`data-id="${esc(r.id)}" data-table="${table}"`)}${table==='siteSketches'?'':btn(table==='irrigation'?'Поливен проект':'Досие на огледа','site-sketch-record','doc','secondary',`data-id="${esc(r.id)}" data-table="${table}"`)}</section>`).join('')||empty('Няма запазени скици. Започни с „Нова скица“.');
}
function siteSketchesView(){const cid=state.sketchClient||'';return `${btn('Нова скица','site-sketch-new','edit','primary wide',`data-client="${esc(cid)}"`)}<p class="notice">Начертай обекта, после избери предназначението и клиента. Без избран клиент скицата остава тук за по-късно.</p><label class="field">Клиент<select id="site-sketch-client"><option value="">Всички скици</option>${db.clients.map(c=>`<option value="${esc(c.id)}" ${c.id===cid?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>${siteSketchCards(cid)}`;}
async function openSiteSketch(id='',pref={}){
 if(document.getElementById('site-sketch-dialog'))return;
 const old=siteSketchById(id);if(id&&!old)throw Error('Скицата липсва.');
 const expected=JSON.stringify(old||null),dlg=document.createElement('dialog');let sketch,saving=false;
 dlg.id='site-sketch-dialog';dlg.innerHTML=`<div class="sketch-heading"><h2>${old?'Редакция на скица':'Нова скица'}</h2><button type="button" data-site-close aria-label="Затвори скицата">×</button></div><p class="sketch-preview-note">Начертай обекта. При записа избери: първоначална скица, оглед или поливна система.</p><div data-site-editor></div><div class="sketch-savebar"><button type="button" data-site-close>Отказ</button><button type="button" data-site-finish>Избери предназначение и запази</button></div><form id="site-sketch-save-form" class="modal-body" hidden><h3>Запис на скицата</h3><div class="form-grid"><label class="field full">Заглавие<input name="title" maxlength="150" required value="${esc(old?.title||pref.title||'Скица на обекта')}"></label><label class="field">Предназначение<select name="purpose">${Object.entries(SITE_SKETCH_PURPOSES).map(([v,t])=>`<option value="${v}" ${v===(old?.purpose||pref.purpose||'initial')?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label class="field">Съществуващ клиент<select name="clientId"><option value="">Без клиент — ще го избера по-късно</option>${db.clients.map(c=>`<option value="${esc(c.id)}" ${c.id===(old?.clientId||pref.clientId)?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label class="field full" data-site-target hidden>Добави към<select name="targetId"></select><small>Показват се записите без скица за избрания клиент.</small></label><label class="field full" data-site-address hidden>Адрес на обекта<input name="address" maxlength="500" value="${esc(client(old?.clientId||pref.clientId)?.address||'')}"></label><label class="field full">Бележки<textarea name="notes" maxlength="5000">${esc(old?.notes||'')}</textarea></label></div><p data-site-destination class="notice"></p><p data-site-error class="error" role="alert" hidden></p><div class="actions"><button type="button" class="secondary" data-site-back>Продължи чертането</button><button type="submit" class="primary">Запази скицата</button></div></form>`;
 document.body.appendChild(dlg);dlg.showModal();
 try{sketch=new GFSketch(dlg.querySelector('[data-site-editor]'),old?.siteSketch||GFSketch.blank());}catch(err){dlg.close();dlg.remove();throw err;}
 // The same GFSketch class and extensions power the existing full irrigation editor.
 const form=dlg.querySelector('form'),purpose=form.elements.purpose,clientPick=form.elements.clientId,target=form.elements.targetId,address=form.elements.address;
 let targetRevision='';
 const refresh=()=>{
  const type=purpose.value,cid=clientPick.value,attached=!!cid&&type!=='initial';
  form.querySelector('[data-site-target]').hidden=!attached;
  target.innerHTML=`<option value="">${type==='irrigation'?'Нов поливен проект':'Нов оглед'}</option>`+siteSketchTargets(type,cid).map(r=>`<option value="${esc(r.id)}">${esc(r.name||r.title)}</option>`).join('');targetRevision='';
  form.querySelector('[data-site-address]').hidden=type!=='inspection'||!cid;address.required=type==='inspection'&&!!cid;
  address.value=client(cid)?.address||'';
  form.querySelector('[data-site-destination]').textContent=attached?(type==='irrigation'?'След записа се отваря поливният проект с всички инструменти за скица, зони, разпръсквачи, дюзи, материали и оферти.':'Скицата се добавя към огледа и може да се включва в протокола и офертата. Попълни останалите данни в досието на огледа.'):'Скицата се запазва в „Скици“. Можеш по-късно да избереш клиент и да я преместиш към оглед или поливен проект.';
 };
 purpose.onchange=refresh;clientPick.onchange=refresh;target.onchange=()=>{const table=purpose.value==='irrigation'?'irrigation':'inspections',r=db[table].find(r=>r.id===target.value);targetRevision=r?JSON.stringify(r):'';address.required=purpose.value==='inspection'&&!!clientPick.value&&!target.value;};refresh();
 const dispose=()=>{sketch.destroy();dlg.close();dlg.remove();};
 const close=()=>{if(saving)return;if((sketch.dirty||form.dataset.changed)&&!confirm('Да затворя ли без запазване на скицата?'))return;dispose();};
 dlg.querySelectorAll('[data-site-close]').forEach(b=>b.onclick=close);dlg.addEventListener('cancel',e=>{e.preventDefault();close();});form.addEventListener('input',()=>form.dataset.changed='true');form.addEventListener('change',()=>form.dataset.changed='true');
 dlg.querySelector('[data-site-finish]').onclick=()=>{form.hidden=false;dlg.querySelector('.sketch-savebar').hidden=true;form.scrollIntoView({block:'start'});form.elements.title.focus({preventScroll:true});};
 dlg.querySelector('[data-site-back]').onclick=()=>{form.hidden=true;dlg.querySelector('.sketch-savebar').hidden=false;dlg.querySelector('[data-site-editor]').scrollIntoView({block:'start'});};
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();if(saving)return;saving=true;const button=form.querySelector('[type=submit]'),errEl=form.querySelector('[data-site-error]');button.disabled=true;errEl.hidden=true;
  try{await sketch.ready;if(sketch.busy)throw Error('Изчакай обработването на фона.');const values={...Object.fromEntries(new FormData(form)),targetRevision};const result=await saveSiteSketch(id,expected,values,sketch.snapshot(),sketch.image());sketch.dirty=false;dispose();if(result.table==='irrigation')go('irrigationSystem',{system:result.record.id});else if(result.table==='inspections')go('inspection',{inspection:result.record.id});else go('siteSketches',{sketchClient:result.record.clientId});toast('Скицата е запазена.');}catch(err){errEl.textContent=err.message||'Записът не успя ('+(err.name||'грешка')+'). Провери свободното място и опитай отново.';errEl.hidden=false;errEl.scrollIntoView({block:'center'});}finally{saving=false;button.disabled=false;}
 };
}
function setupSiteSketches(){
 menu.push(['siteSketches','Скици','edit']);titles.siteSketches='Скици';views.siteSketches=siteSketchesView;
 const home=views.home;views.home=()=>`<div class="card"><div class="actions">${btn('Нова скица','site-sketch-new','edit','primary')}${btn('Моите скици','go','doc','secondary','data-page="siteSketches"')}</div></div>`+home();
 const dossier=views.client;views.client=()=>dossier()+`<section class="card"><h3>Скици на обекта</h3><div class="actions">${btn('Нова скица','site-sketch-new','edit','primary',`data-client="${esc(state.client)}"`)}${btn('Всички скици на клиента','site-sketch-client','doc','secondary',`data-id="${esc(state.client)}"`)}</div></section>`;
 document.addEventListener('change',e=>{if(e.target.id==='site-sketch-client'){state.sketchClient=e.target.value;render();}});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||!b.dataset.action.startsWith('site-sketch-'))return;const id=b.dataset.id,table=b.dataset.table;Promise.resolve().then(()=>{switch(b.dataset.action){case'site-sketch-new':return openSiteSketch('',{clientId:b.dataset.client||''});case'site-sketch-client':return go('siteSketches',{sketchClient:id});case'site-sketch-open':if(table==='irrigation')return openIrrigationSketch(id);if(table==='inspections')return openInspectionDrawing(id);return openSiteSketch(id);case'site-sketch-record':return table==='irrigation'?go('irrigationSystem',{system:id}):go('inspection',{inspection:id});}}).catch(err=>toast(err.message));});
}
