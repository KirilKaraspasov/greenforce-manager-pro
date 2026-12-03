'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const c=vm.createContext({structuredClone,console,window:{},document:{addEventListener(){}},uid:()=> 'fresh-preview',photoLimit:()=>10,sum:(rows,f)=>rows.reduce((n,r)=>n+f(r),0),cents:n=>Math.round(Number(n)*100)});
for(const f of ['irrigation-catalog.js','sketch-metrics.js','irrigation-sketch.js','irrigation-planner.js','irrigation-sketch-app.js','nozzle-data.js','sketch-project.js','irrigation-supplier-data.js','irrigation-selection.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
const read=s=>vm.runInContext(s,c),P=read('GFSketchProject'),S=read('GFSketch'),catalog=read('IRR_SUPPLIER_CATALOG');
for(const sector of [180,95.02]){
 const h={radius:7.22,sector,aligned:false},cs=P.choices(h,catalog,'AUTO'),mp=cs.find(c=>c.model==='MP3000');
 assert(mp);assert.equal(mp.radius,9.1);assert.equal(mp.targetRadius,7.22);assert.equal(mp.flow,6.9);assert.equal(mp.pressure,2.8);assert.equal(mp.tableSector,180);assert.equal(mp.arcVariant,'90–210°');assert(mp.estimated);assert(cs.some(c=>c.rotor));assert(P.choiceText(mp).includes('табличен ориентир'));
}
assert.equal(P.choices({radius:7.22,sector:280},catalog,'MP',2.8).length,0);assert.equal(P.choices({radius:7.22,sector:95.02,outside:true},catalog,'AUTO').length,0);
const item=(type,id,points,rest={})=>({type,id,points,color:'#2188db',width:3,...rest});
const record={id:'s',name:'QA',flow:50,pressure:4,zones:1,zoneConfigs:[],buildItems:[{name:'Труд',group:'Монтаж и труд',qty:1,price:50,cost:10,unit:'бр.'}],irrigationSketch:{...S.blank(),previewId:'old-preview',items:[item('zone','z',[[100,100],[244.4,100],[244.4,244.4],[87.32,244.4]],{name:'Трева'}),...[[100,100],[244.4,100]].map((p,n)=>item('head','h'+n,[p],{zoneId:'z'}))]},irrigationPhotos:['old-preview','photo']};
const plan=P.plan(record,catalog);assert.equal(plan.heads[0].radius,7.22);assert(Math.abs(plan.heads[0].sector-95.02)<.02);
let result=P.transfer(record,plan,{dynamic:true,loss:.5,heads:{h0:'MP3000',h1:'MP3000'}});
assert.equal(record.irrigationSketch.items[1].nozzle,undefined);assert.equal(result.zoneConfigs[0].designFlow,10.16);assert.equal(result.zoneConfigs[0].designFlowEstimated,true);assert(result.zoneConfigs[0].sketchWaterCheck.includes('табличен ориентир'));
for(const h of result.irrigationSketch.items.filter(i=>i.type==='head')){assert(h.nozzle.includes('90–210°'));assert.equal(h.bodyCatalogId,'nap-pros04');assert.equal(h.nozzleSelection.model,'MP3000');assert.equal(h.nozzleSelection.targetRadius,7.22);}
assert(result.buildItems.some(r=>r.supplierId==='nap-pros04'));assert(result.buildItems.some(r=>r.nozzleSelection?.model==='MP3000'));assert(read('irrigationZoneText')(result.zoneConfigs[0]).includes('2.8 bar'));
// New offers receive an independent technical snapshot; later project edits cannot change it.
result.buildItems.forEach(r=>{r.includeInPrice=true;r.price=1;r.cost=0;});const offer=read('irrigationOfferPref')(result),snapshot=offer.irrigationTechnicalDetails;assert(snapshot.includes('MP3000'));assert(snapshot.includes('7.22 m'));assert(snapshot.includes('95.02°'));assert(snapshot.includes('2.8 bar'));assert(snapshot.includes('табличен ориентир'));result.zoneConfigs[0].heads[0].nozzle='changed';assert.equal(offer.irrigationTechnicalDetails,snapshot);
const repeat=P.transfer(result,P.plan(result,catalog),{heads:{h0:'MP3000',h1:'MP3000'}});assert.equal(repeat.buildItems.length,result.buildItems.length);assert.equal(repeat.buildItems.filter(r=>r.supplierId==='nap-pros04')[0].qty,2);
const changed=structuredClone(result);changed.irrigationSketch.items[2].points=[[260,100]];const repl=P.transfer(changed,P.plan(changed,catalog),{heads:{}});assert.equal(repl.zoneConfigs[0].designFlow,0);assert(repl.zoneConfigs[0].sketchWaterCheck.includes('Непълен'));
S.validate(result.irrigationSketch);const bad=structuredClone(result.irrigationSketch);bad.items[1].nozzleSelection.flow=NaN;assert.throws(()=>S.validate(bad),/Невалидни данни/);
(async()=>{
 c.writes=[];c.MediaStore={putMany:async rows=>c.writes.push(...rows)};S.renderImage=async()=> 'updated-image';const photos={created:[],obsolete:[]};await read('commitSketchProjectPreview')(result,record,photos);assert.equal(result.irrigationSketch.previewId,'fresh-preview');assert.deepEqual(result.irrigationPhotos,['fresh-preview','photo']);assert.equal(c.writes[0].data,'updated-image');assert.deepEqual(photos.created,['fresh-preview']);assert.deepEqual(photos.obsolete,['old-preview']);assert.equal(record.irrigationSketch.previewId,'old-preview');
 await read('commitSketchProjectPreview')(result,structuredClone(result),photos);assert.equal(c.writes.length,1);
 S.renderImage=async()=>{throw Error('render failed')};const before=JSON.stringify(record);await assert.rejects(read('commitSketchProjectPreview')(record,{},photos),/render failed/);assert.equal(JSON.stringify(record),before);assert.equal(c.writes.length,1);
 console.log('PASS 7.22 m / 95.02° suggestions, nonaligned geometry, radius/arc variants, conservative table allowance, structured selection through sketch/materials/dossier/new-offer snapshot, unchanged issued documents, repeat-safe quantities, stale-flow invalidation and atomic preview replacement');
})().catch(e=>{console.error(e);process.exitCode=1});
