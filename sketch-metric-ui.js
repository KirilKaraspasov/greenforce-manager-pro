'use strict';
GFSketch.prototype.bindMetrics=function(on){
 const q=s=>this.root.querySelector(s);
 this.bindZoneBatch(on);
 q('[data-head-distances]').checked=this.data.showHeadDistances!==false;on(q('[data-head-distances]'),'change',e=>{this.data.showHeadDistances=e.target.checked;this.dirty=true;this.paint()});
 on(q('[data-pipe-diameter]'),'change',e=>this.pipeDiameter=Number(e.target.value));on(q('[data-zone-shape]'),'change',e=>this.zoneShape=e.target.value);on(q('[data-active-zone]'),'change',e=>this.activeZoneId=e.target.value);
 on(q('[data-sheet-width]'),'change',e=>{const w=Number(e.target.value);if(!(w>=5&&w<=1000000)){this.message('Ширината на чертежа трябва да е между 5 и 1000000 m.');e.target.value=this.data.pixelsPerMeter?1000/this.data.pixelsPerMeter:'';return}if(this.data.items.length&&!confirm('Промяната на общия мащаб променя изчислените метри и площи на всички елементи. Да я приложа ли?')){e.target.value=this.data.pixelsPerMeter?1000/this.data.pixelsPerMeter:'';return}this.checkpoint();this.data.pixelsPerMeter=1000/w;this.dirty=true;this.properties();this.paint()});
 on(q('[data-zone-apply]'),'click',()=>{const z=this.data.items[this.selected];if(z?.type!=='zone')return;try{this.resizeZoneSides(z,{length:q('[data-zone-length]').value,width:q('[data-zone-height]').value,length2:q('[data-zone-length2]').value,width2:q('[data-zone-height2]').value,diagonal:q('[data-zone-diagonal]').value});}catch(err){this.message(err.message);this.properties();}});
 on(q('[data-zone-area]'),'change',e=>{const z=this.data.items[this.selected];if(z?.type!=='zone'||z.zoneShape==='quadrilateral')return;try{const value=Number(e.target.value),ppm=this.data.pixelsPerMeter||20,sides=GFIrrMetrics.zoneSides(z);if(!(value>0))throw Error('Въведи положителна площ.');const w=z.zoneShape==='square'?Math.sqrt(value):sides[0]/ppm,h=value/w;this.resizeZoneSides(z,{length:w,width:h});}catch(err){this.message(err.message);this.properties();}});
 on(q('[data-zone-name]'),'change',e=>{const z=this.data.items[this.selected];if(z?.type==='zone'){this.checkpoint();z.name=e.target.value.trim()||'Зона';this.refreshZones();this.paint()}});
 for(const [selector,field]of [['data-item-zone','zoneId'],['data-item-diameter','diameter'],['data-valve-thread','thread'],['data-head-nozzle','nozzle'],['data-manual-length','manualLength'],['data-rotation','rotation']])on(q('['+selector+']'),'change',e=>{const item=this.data.items[this.selected];if(!item)return;if(field==='rotation'&&(e.target.value.trim()===''||!Number.isFinite(Number(e.target.value)))){this.message('Въведи ъгъл в градуси.');this.properties();return}if(field==='rotation'&&item.type==='zone'){try{this.rotateZone(Number(e.target.value));}catch(err){this.message(err.message);this.properties();}return;}this.checkpoint();const value=field==='rotation'?((Number(e.target.value)%360)+360)%360:field==='manualLength'?e.target.checked:field==='diameter'?(e.target.value?Number(e.target.value):undefined):e.target.value;if(value===undefined)delete item[field];else item[field]=value;this.properties();this.paint()});
on(q('[data-valve-scale]'),'change',e=>{const item=this.data.items[this.selected];if(item?.type!=='valve')return;this.checkpoint();item.scale=Math.max(.5,Math.min(2.5,Number(e.target.value)/100));this.dirty=true;this.paint()});
};
GFSketch.prototype.resizeZone=function(z,width,height){return this.resizeZoneSides(z,{length:width,width:height});};
GFSketch.prototype.assignZone=function(item){if(!['head','valve','valveTee','valveManifold','line','drip','box'].includes(item.type))return;const zones=this.data.items.filter(i=>i.type==='zone'),preferred=zones.find(z=>z.id===this.activeZoneId),z=preferred&&item.points.every(p=>GFIrrMetrics.contains(p,preferred))?preferred:zones.find(z=>item.points.every(p=>GFIrrMetrics.contains(p,z)));if(z)item.zoneId=z.id;};
GFSketch.prototype.refreshZones=function(){const select=this.root.querySelector('[data-active-zone]');if(!select)return;const zones=this.data.items.filter(i=>i.type==='zone');select.replaceChildren(new Option('Общо трасе / автоматично',''),...zones.map(z=>new Option(z.name||'Зона',z.id)));if(!zones.some(z=>z.id===this.activeZoneId))this.activeZoneId='';select.value=this.activeZoneId;};
GFSketch.prototype.metricProperties=function(){const q=s=>this.root.querySelector(s),i=this.data.items[this.selected],zone=q('.sketch-zone-fields'),component=q('.sketch-component-fields');if(!zone)return;zone.hidden=i?.type!=='zone';for(const field of ['material','qty','unit'])q('[data-'+field+']').parentElement.hidden=!i||['zone','house','text'].includes(i.type);component.hidden=!i||i.type==='zone'||i.type==='house'||i.type==='text';if(!i)return;
 if(i.type==='zone'){const sides=GFIrrMetrics.zoneSides(i),ppm=this.data.pixelsPerMeter,pts=GFIrrMetrics.polygon(i);q('[data-zone-name]').value=i.name||'Зона';for(const [field,n]of [['length',0],['height',3],['length2',2],['height2',1]])q('[data-zone-'+field+']').value=ppm?Math.round(sides[n]/ppm*1000000)/1000000:'';q('[data-zone-area]').value=ppm?GFIrrMetrics.round(GFIrrMetrics.area(i)/(ppm*ppm)):'';q('[data-zone-area]').readOnly=i.zoneShape==='quadrilateral';q('[data-zone-diagonal]').value=ppm&&i.zoneMeasuredDiagonal?Math.round(GFIrrMetrics.dist(pts[0],pts[2])/ppm*1000000)/1000000:'';}
 const select=q('[data-item-zone]');select.replaceChildren(new Option('Без зона',''),...this.data.items.filter(z=>z.type==='zone').map(z=>new Option(z.name||'Зона',z.id)));select.value=i.zoneId||'';q('[data-item-diameter]').value=i.diameter||'';q('[data-item-diameter]').parentElement.hidden=i.type!=='line';q('[data-valve-thread]').value=i.thread||'';q('[data-valve-thread]').parentElement.hidden=!['valve','valveTee','valveManifold'].includes(i.type);q('[data-rotation-fields]').hidden=!['valve','valveTee','valveManifold','zone','head'].includes(i.type);q('[data-rotation]').value=i.rotation||0;q('[data-head-nozzle]').value=i.nozzle||'';q('[data-head-nozzle]').parentElement.hidden=i.type!=='head';q('[data-valve-scale-wrap]').hidden=i.type!=='valve';q('[data-valve-scale]').value=Math.round((Number(i.scale)||1)*100);const automatic=this.data.pixelsPerMeter&&!i.manualLength&&['line','drip'].includes(i.type);q('[data-qty]').readOnly=!!automatic;if(automatic)q('[data-qty]').value=GFIrrMetrics.round(i.points.slice(1).reduce((sum,p,n)=>sum+GFIrrMetrics.dist(i.points[n],p),0)/this.data.pixelsPerMeter);q('[data-manual-length]').checked=!!i.manualLength;q('[data-manual-length]').parentElement.hidden=!['line','drip'].includes(i.type);
};

GFSketch.prototype.showCalculations=function(){
 const root=this.root.querySelector('[data-calculation-result]');if(!root)return;
 const s=GFIrrMetrics.analyze(this.data),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const zoneHTML=s.zones.map(z=>{
  const headRows=z.heads.map((h,n)=>'<p>Разпръсквач '+(n+1)+': '+(h.radius?'интервал '+h.radius+' m; необходим радиус поне '+h.radius+' m':'нужен е поне още един разпръсквач')+' · сектор по положение '+h.sector+'°. '+(h.radius?(h.candidates.length?'Каталожни кандидати: '+h.candidates.map(c=>c.name).join(', '):'Няма подходящ стандартен MP1000/2000/3000 в зададения диапазон; промени подредбата / избери друг модел.'):'')+(!h.aligned?' Неподравнени точки — провери покритието.':'')+'</p>').join('');
  const coverage=z.coverage?.complete?'<p><strong>Покритие (приблизителна проверка): '+z.coverage.percent+'%</strong> · '+z.coverage.uncovered+' непокрити пробни точки · '+(z.coverage.headToHead===null?'нужни са поне два разпръсквача':z.coverage.headToHead+' разпръсквача без съседно покритие')+'. Отчитат се радиус, сектор и ориентация, но не налягането, вятърът и реалният дебит.</p>':'<p>Покритие: '+escape(z.coverage?.reason||'не е изчислено')+'</p>';
  return '<article><strong>'+escape(z.name)+' · '+(z.approximate?'≈ ':'')+(z.area??'—')+' m² · горе '+(z.width??'—')+' / долу '+(z.lengthBottom??'—')+' m · ляво '+(z.height??'—')+' / дясно '+(z.widthRight??'—')+' m</strong><p>Тръби в границите: '+(Object.entries(z.pipes).map(([d,m])=>'Ø'+escape(d)+' — '+m+' m').join('; ')||'Няма нанесени тръби.')+'</p><p>Фитинги: '+(z.fittings.map(f=>escape(f.name)+' × '+f.qty).join('; ')||'Няма разпознати възли.')+'</p>'+headRows+coverage+'</article>';
 }).join('');
 const networkSummary='<p><strong>Свързани тръбни мрежи:</strong> '+s.components.length+' · затворени контури: '+s.components.filter(c=>c.closed).length+' · отворени краища за крайна тапа: '+s.components.reduce((n,c)=>n+c.openEnds,0)+'. Всеки затворен контур се отчита като една свързана мрежа, независимо от броя отделни тръбни отсечки.</p>';
 root.innerHTML='<p>Метри по начертаните трасета и общия мащаб. Площта сама по себе си не определя броя тръби. Няма добавен процент резерв.</p>'+networkSummary+zoneHTML+'<h4>Общо тръби по диаметър</h4><p>'+(Object.entries(s.pipeLengths).map(([d,m])=>'Ø'+escape(d)+' — '+m+' m').join(' · ')||'Няма измерени трасета.')+'</p><h4>Предложени фитинги</h4>'+(s.fittings.map(f=>'<p>'+escape(f.name)+' · '+f.qty+' бр.</p>').join('')||'<p>Няма разпознати свързвания.</p>')+'<small>Два прави съосни участъка не изискват автоматично коляно. Кръстосани трасета не са връзка без крайна точка. Преходите са по реално свързаните тръби към клапана, с отделно уточняване на резбата.</small>'+s.warnings.map(w=>'<p class="sketch-warning">'+escape(w)+'</p>').join('')+'<p>Дюзите са предварителни каталожни кандидати. Разстоянието е само геометричен критерий; провери сектора, налягането при дюзата, дебита, вятъра, препятствията и покритието „разпръсквач до разпръсквач“. Тази справка не доказва хидравлична пригодност.</p><a href="https://www.hunterirrigation.com/sites/default/files/CA-Cutsheet-MP-Rotator-EM.pdf" target="_blank" rel="noopener">Hunter — диапазони, сектори и налягане</a>';
};
// Plan an entire batch before modifying the drawing. Keep its existing scale.
GFSketch.prototype.addZoneBatch=function(specs){
 if(this.active||this.busy)throw Error('Завърши текущото действие преди създаване на зони.');
 const fitted=GFSketch.fitZoneBatch(this.data,specs),zones=fitted.zones;for(const z of zones)z.id=GFSketch.id();
 GFSketch.validate({...fitted.data,items:[...fitted.data.items,...zones]});this.checkpoint();const first=fitted.data.items.length;this.data=fitted.data;this.data.items.push(...zones);this.selected=first;this.activeZoneId=zones[0].id;this.tool='select';this.zoom=1;this.pan=[0,0];
 this.root.querySelector('[data-sheet-width]').value=GFIrrMetrics.round(1000/this.data.pixelsPerMeter);
 this.root.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool==='select')));this.root.querySelector('.sketch-text').hidden=true;
 this.refreshZones();this.properties();this.buttons();this.paint();return zones;
};
GFSketch.prototype.bindZoneBatch=function(on){
 const q=s=>this.root.querySelector(s),toggle=q('[data-batch-enabled]'),panel=q('[data-batch-panel]'),count=q('[data-batch-count]'),rows=q('[data-batch-rows]'),message=q('[data-batch-message]');if(!toggle)return;
 const defaults=()=>({length:10,width:8,length2:10,width2:8,diagonal:''});let sizes=[defaults()];
 const read=()=>{for(const row of rows.querySelectorAll('[data-batch-row]')){const r={};for(const field of ['length','width','length2','width2','diagonal'])r[field]=row.querySelector('[data-batch-'+field+']').value;sizes[Number(row.dataset.batchRow)]=r;}};
 const paint=()=>{rows.innerHTML=sizes.map((s,i)=>`<div class="sketch-batch-row" data-batch-row="${i}"><strong>Нова зона ${i+1}</strong><div class="sketch-side-grid">${[['length','Горна дължина'],['width','Лява ширина'],['length2','Долна дължина'],['width2','Дясна ширина']].map(([key,label])=>`<label>${label} (m)<input type="number" min="0.01" max="1000" step="any" data-batch-${key} value="${s[key]}"></label>`).join('')}</div><label class="sketch-diagonal">Диагонал горе вляво → долу вдясно (m, по избор)<input type="number" min="0.01" max="2000" step="any" data-batch-diagonal value="${s.diagonal}" placeholder="За точна форма"></label><span data-batch-area></span></div>`).join('');preview();};
 const preview=()=>{read();for(const row of rows.querySelectorAll('[data-batch-row]')){const out=row.querySelector('[data-batch-area]');try{const shape=GFSketch.quadForDimensions(sizes[Number(row.dataset.batchRow)]);out.textContent=(shape.approximate?'Ориентировъчно ≈ ':'Площ: ')+GFIrrMetrics.round(GFIrrMetrics.area({points:shape.points}))+' m²';}catch(err){out.textContent=err.message;}}};
 on(toggle,'change',()=>{panel.hidden=!toggle.checked;});
 const syncCount=()=>{read();const n=Number(count.value);if(!Number.isInteger(n)||n<1||n>64){message.textContent='Въведи цял брой от 1 до 64.';count.value=sizes.length;return;}sizes=Array.from({length:n},(_,i)=>sizes[i]||defaults());paint();message.textContent='';};
 on(count,'change',syncCount);on(count,'input',()=>{const n=Number(count.value);if(Number.isInteger(n)&&n>=1&&n<=64)syncCount();});on(rows,'input',preview);
 on(q('[data-batch-create]'),'click',()=>{try{if(!toggle.checked)return;if(Number(count.value)!==sizes.length)throw Error('Потвърди броя зони.');read();this.addZoneBatch(sizes);panel.hidden=true;toggle.checked=false;this.message('Зоните са създадени с поне 30% място от всяка страна. Избери зона и плъзни кръглата дръжка за завъртане с писалка или пръст.');message.textContent='Добавени зони: '+sizes.length+'. Запази скицата.';}catch(err){message.textContent=err.message;}});paint();
};

GFSketch.fitZoneBatch=function(data,specs){
 // Validate dimensions/count separately so a placement error never hides invalid input.
 if(!Array.isArray(specs)||!specs.length||specs.length>64||data.items.filter(i=>i.type==='zone').length+specs.length>64)throw Error('До 64 поливни зони общо.');
 for(const s of specs)if(!Number.isFinite(Number(s.length))||!Number.isFinite(Number(s.width))||Number(s.length)<=0||Number(s.width)<=0||Number(s.length)>1000||Number(s.width)>1000)throw Error('Въведи дължина и ширина над 0 и до 1000 m.');
 if(!data.pixelsPerMeter&&(data.items.length||data.background))throw Error('Старата скица няма потвърден мащаб. Първо задай ширината на чертежа в метри.');
 const old=data.pixelsPerMeter||20,points=data.items.flatMap(i=>i.points),maxX=Math.max(1,...points.map(p=>p[0])),maxY=Math.max(1,...points.map(p=>p[1]));
 let upper=Math.min(200,990*old/maxX,740*old/maxY);if(data.background)upper=Math.min(upper,old/(data.backgroundScale||1));
 let fitted;
 for(let ppm=upper;ppm>=.001;ppm*=.85){
  const next=structuredClone(data),ratio=ppm/old;next.pixelsPerMeter=ppm;for(const i of next.items)i.points=i.points.map(p=>p.map(v=>v*ratio));if(next.background){next.backgroundScale=(data.backgroundScale||1)*ratio;if(data.backgroundOffset)next.backgroundOffset=data.backgroundOffset.map(v=>v*ratio);}
  // Smallest existing zone must stay representable too.
  try{GFSketch.validate(next);const zones=GFSketch.planZones(next,specs);GFSketch.validate({...next,items:[...next.items,...zones]});fitted={data:next,zones};break;}catch(err){/* Try a larger physical sheet without changing real dimensions. */}
 }
 if(!fitted)throw Error('Размерите са твърде различни или има твърде много елементи за една скица. Намали броя или раздели проекта. Не са добавени зони.');return fitted;
};


// Four measured sides define a family of quadrilaterals. An optional diagonal fixes the convex shape.
GFSketch.quadForDimensions=function(spec){
 const value=(v,fallback)=>Number(v===''||v==null?fallback:v),a=value(spec.length),d=value(spec.width),c=value(spec.length2,a),b=value(spec.width2,d),sides=[a,b,c,d];
 if(sides.some(n=>!Number.isFinite(n)||n<=0||n>1000))throw Error('Въведи четири страни над 0 и до 1000 m.');
 if(Math.max(...sides)*2>=sides.reduce((n,v)=>n+v,0)-1e-8)throw Error('Тези четири страни не могат да образуват зона. Провери размерите.');
 const measured=spec.diagonal!==''&&spec.diagonal!=null,diag=measured?Number(spec.diagonal):Math.sqrt((a*c+b*d)*(a*d+b*c)/(a*b+c*d));
 if(!Number.isFinite(diag)||diag<=Math.max(Math.abs(a-b),Math.abs(c-d))+1e-8||diag>=Math.min(a+b,c+d)-1e-8)throw Error('Диагоналът не съответства на въведените страни.');
 const x=(a*a+diag*diag-b*b)/(2*a),y=Math.sqrt(Math.max(0,diag*diag-x*x)),u=(d*d+diag*diag-c*c)/(2*diag),v=Math.sqrt(Math.max(0,d*d-u*u));
 let points=[[0,0],[a,0],[x,y],[u*x/diag-v*y/diag,u*y/diag+v*x/diag]];
 const crosses=points.map((p,i)=>GFIrrMetrics.cross(p,points[(i+1)%4],points[(i+2)%4]));if(!crosses.every(c=>c>1e-10))throw Error('Диагоналът не образува изпъкнала зона. Провери измерването или раздели градината на части.');
 const rectangle=Math.abs(a-c)<1e-8&&Math.abs(b-d)<1e-8&&Math.abs(diag*diag-a*a-d*d)<1e-7;
 const minX=Math.min(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1]));points=points.map(p=>[p[0]-minX,p[1]-minY]);
 return {points,width:Math.max(...points.map(p=>p[0])),height:Math.max(...points.map(p=>p[1])),rectangle,approximate:!measured&&!rectangle,measured};
};
GFSketch.planZones=function(data,specs){
 if(!Array.isArray(specs)||!specs.length||specs.length>64||data.items.filter(i=>i.type==='zone').length+specs.length>64)throw Error('До 64 поливни зони общо.');
 if(data.items.length+specs.length>1000)throw Error('Скицата има твърде много елементи.');
 const ppm=data.pixelsPerMeter;if(!ppm)throw Error('Първо задай ширината на чертежа в метри.');
 const existing=data.items.filter(i=>i.type==='zone'),occupied=data.items.filter(i=>['zone','house','box'].includes(i.type)).map(i=>GFSketch.bounds(i)),result=[],gap=10,margin=10;
 for(const [index,spec]of specs.entries()){
  const shape=GFSketch.quadForDimensions(spec),pw=shape.width*ppm,ph=shape.height*ppm;
  if(shape.points.some((p,i)=>GFIrrMetrics.dist(p,shape.points[(i+1)%4])*ppm<1))throw Error('Зона '+(index+1)+': твърде малка за мащаба.');
  const xs=[margin,...occupied.map(b=>b[2]+gap)].sort((a,b)=>a-b),ys=[margin,...occupied.map(b=>b[3]+gap)].sort((a,b)=>a-b);let place;
  for(const y of ys){for(const x of xs){if(x+pw>1000-margin||y+ph>750-margin)continue;const b=[x,y,x+pw,y+ph];if(occupied.every(o=>b[2]+gap<=o[0]||b[0]>=o[2]+gap||b[3]+gap<=o[1]||b[1]>=o[3]+gap)){place=b;break}}if(place)break}
  if(!place)throw Error('Няма място за зона '+(index+1)+'. Увеличи ширината на чертежа.');
  occupied.push(place);const points=shape.rectangle?[[place[0],place[1]],[place[2],place[3]]]:shape.points.map(p=>[place[0]+p[0]*ppm,place[1]+p[1]*ppm]);
  result.push({type:'zone',name:'Зона '+(existing.length+index+1),zoneShape:shape.rectangle?(Math.abs(Number(spec.length)-Number(spec.width))<1e-8?'square':'rectangle'):'quadrilateral',zoneApproximate:shape.approximate,zoneMeasuredDiagonal:shape.measured,color:'#518b37',width:2,points});
 }return result;
};
GFSketch.addWorkspaceMargin=function(data,zones){
 const all=[...data.items,...zones],points=all.flatMap(i=>i.points),offset=data.backgroundOffset||[0,0];
 if(data.background){const scale=data.backgroundScale||1;points.push(offset,[offset[0]+1000*scale,offset[1]+750*scale]);}
 const minX=Math.min(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxX=Math.max(...points.map(p=>p[0])),maxY=Math.max(...points.map(p=>p[1])),w=Math.max(1,maxX-minX),h=Math.max(1,maxY-minY);
 const ratio=Math.min(1,1000/(1.6*w),750/(1.6*h)),dx=(1000-w*ratio)/2-minX*ratio,dy=(750-h*ratio)/2-minY*ratio;
 data.pixelsPerMeter*=ratio;for(const i of all)i.points=i.points.map(p=>[p[0]*ratio+dx,p[1]*ratio+dy]);
 if(data.background){data.backgroundScale=(data.backgroundScale||1)*ratio;data.backgroundOffset=[offset[0]*ratio+dx,offset[1]*ratio+dy];}
 GFSketch.validate({...data,items:all});return {data,zones};
};
const gfFitWithoutMargin=GFSketch.fitZoneBatch;
GFSketch.fitZoneBatch=function(data,specs){if(Array.isArray(specs))specs.forEach(GFSketch.quadForDimensions);const fit=gfFitWithoutMargin(data,specs);const padded=GFSketch.addWorkspaceMargin(fit.data,fit.zones);if(data.background)padded.data.backgroundScale=(data.backgroundScale||1)*(padded.data.pixelsPerMeter/(data.pixelsPerMeter||20));return padded;};
GFSketch.rotationHandle=function(z){const pts=GFIrrMetrics.polygon(z),a=pts[0],b=pts[1],len=GFIrrMetrics.dist(a,b),sign=Math.sign(GFIrrMetrics.signedArea(pts));return [(a[0]+b[0])/2+(b[1]-a[1])/len*36*sign,(a[1]+b[1])/2-(b[0]-a[0])/len*36*sign];};
GFSketch.zoneCenter=z=>GFIrrMetrics.polygon(z).reduce((c,p)=>[c[0]+p[0]/4,c[1]+p[1]/4],[0,0]);
GFSketch.rotateGroup=function(original,children,degrees){const center=GFSketch.zoneCenter(original),rad=degrees*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),rotate=p=>[center[0]+(p[0]-center[0])*c-(p[1]-center[1])*s,center[1]+(p[0]-center[0])*s+(p[1]-center[1])*c];return [original,...children].map(item=>{const r=structuredClone(item),pts=['zone','house','box'].includes(r.type)&&r.points.length===2?GFIrrMetrics.polygon(r):r.points;r.points=pts.map(rotate);if(['zone','valve','valveTee'].includes(r.type))r.rotation=(((r.rotation||0)+degrees)%360+360)%360;return r;});};
GFSketch.prototype.applyZoneRotation=function(original,children,degrees){const rotated=GFSketch.rotateGroup(original,children,degrees),ids=new Set(rotated.map(r=>r.id)),next={...this.data,items:this.data.items.map(r=>ids.has(r.id)?rotated.find(x=>x.id===r.id):r)};GFSketch.validate(next);for(let i=0;i<this.data.items.length;i++)if(ids.has(this.data.items[i].id))this.data.items[i]=rotated.find(r=>r.id===this.data.items[i].id);};
GFSketch.prototype.rotateZone=function(degrees){const z=this.data.items[this.selected];if(z?.type!=='zone')return;const children=this.data.items.filter(i=>i.zoneId===z.id),delta=degrees-(z.rotation||0),candidate=GFSketch.rotateGroup(z,children,delta),ids=new Set(candidate.map(r=>r.id));GFSketch.validate({...this.data,items:this.data.items.map(i=>ids.has(i.id)?candidate.find(r=>r.id===i.id):i)});this.checkpoint();this.applyZoneRotation(z,children,delta);this.properties();this.paint();};
GFSketch.prototype.beginZoneRotation=function(p,e){const z=this.data.items[this.selected];if(z?.type!=='zone'||GFIrrMetrics.dist(p,GFSketch.rotationHandle(z))>24)return false;const center=GFSketch.zoneCenter(z);this.checkpoint();this.active={id:e.pointerId,pointerType:e.pointerType,selection:true,rotate:true,startAngle:Math.atan2(p[1]-center[1],p[0]-center[0]),original:structuredClone(z),children:this.data.items.filter(i=>i.zoneId===z.id).map(i=>structuredClone(i))};return true;};
GFSketch.prototype.dragZoneRotation=function(a,p){const center=GFSketch.zoneCenter(a.original),delta=(Math.atan2(p[1]-center[1],p[0]-center[0])-a.startAngle)*180/Math.PI;try{this.applyZoneRotation(a.original,a.children,delta);}catch(err){this.message('Завъртането достига края на скицата. Премести зоната към средата или увеличи работното поле.');}};
GFSketch.prototype.resizeZoneSides=function(z,spec){const shape=GFSketch.quadForDimensions(spec),ppm=this.data.pixelsPerMeter||20,center=GFSketch.zoneCenter(z),angle=(z.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),localCenter=shape.points.reduce((v,p)=>[v[0]+p[0]/4,v[1]+p[1]/4],[0,0]),points=shape.points.map(p=>{const x=(p[0]-localCenter[0])*ppm,y=(p[1]-localCenter[1])*ppm;return [center[0]+x*c-y*s,center[1]+x*s+y*c]}),updated={...z,points,zoneShape:shape.rectangle?(Math.abs(Number(spec.length)-Number(spec.width))<1e-8?'square':'rectangle'):'quadrilateral',zoneApproximate:shape.approximate,zoneMeasuredDiagonal:shape.measured};GFSketch.validate({...this.data,pixelsPerMeter:ppm,items:this.data.items.map(i=>i===z?updated:i)});this.checkpoint();this.data.pixelsPerMeter=ppm;Object.assign(z,updated);this.properties();this.paint();};

/* Group transforms for valve equipment placed inside a valve box. */
GFSketch.prototype.groupChildren=function(item){
 if(item.type==='zone')return this.data.items.filter(x=>x.zoneId===item.id);
 if(item.type!=='box')return [];
 const b=GFSketch.bounds(item),inside=x=>x.points.every(p=>item.points.length===4?GFIrrMetrics.contains(p,item,2):p[0]>=b[0]-2&&p[0]<=b[2]+2&&p[1]>=b[1]-2&&p[1]<=b[3]+2);
 return this.data.items.filter(x=>x.id!==item.id&&!['box','house','zone','text'].includes(x.type)&&inside(x));
};
GFSketch.groupCenter=function(item){
 const pts=item.type==='zone'?GFIrrMetrics.polygon(item):(['box','house'].includes(item.type)&&item.points.length===2?GFIrrMetrics.polygon(item):item.points);
 return pts.reduce((c,p)=>[c[0]+p[0]/pts.length,c[1]+p[1]/pts.length],[0,0]);
};
GFSketch.rotationHandle=function(item){
 const pts=item.type==='zone'?GFIrrMetrics.polygon(item):(['box','house'].includes(item.type)&&item.points.length===2?GFIrrMetrics.polygon(item):item.points);
 if(pts.length<2)return GFSketch.groupCenter(item);
 const a=pts[0],b=pts[1],len=GFIrrMetrics.dist(a,b),sign=Math.sign(GFIrrMetrics.signedArea(pts))||1;
 return [(a[0]+b[0])/2+(b[1]-a[1])/len*36*sign,(a[1]+b[1])/2-(b[0]-a[0])/len*36*sign];
};
GFSketch.rotateGroup=function(original,children,degrees){
 const center=GFSketch.groupCenter(original),rad=degrees*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),rotate=p=>[center[0]+(p[0]-center[0])*c-(p[1]-center[1])*s,center[1]+(p[0]-center[0])*s+(p[1]-center[1])*c];
 return [original,...children].map(item=>{const r=structuredClone(item),pts=(['zone','house','box'].includes(r.type)&&r.points.length===2)?GFIrrMetrics.polygon(r):r.points;r.points=pts.map(rotate);if(['zone','box','house','valve','valveTee','valveManifold','head'].includes(r.type))r.rotation=(((r.rotation||0)+degrees)%360+360)%360;return r;});
};
GFSketch.prototype.applyZoneRotation=function(original,children,degrees){
 const rotated=GFSketch.rotateGroup(original,children,degrees),ids=new Set(rotated.map(r=>r.id)),next={...this.data,items:this.data.items.map(r=>ids.has(r.id)?rotated.find(x=>x.id===r.id):r)};
 GFSketch.validate(next);for(let i=0;i<this.data.items.length;i++)if(ids.has(this.data.items[i].id))this.data.items[i]=rotated.find(r=>r.id===this.data.items[i].id);
};
GFSketch.prototype.beginZoneRotation=function(p,e){
 const item=this.data.items[this.selected];if(!['zone','box'].includes(item?.type)||GFIrrMetrics.dist(p,GFSketch.rotationHandle(item))>24)return false;
 const center=GFSketch.groupCenter(item);this.checkpoint();this.active={id:e.pointerId,pointerType:e.pointerType,selection:true,rotate:true,startAngle:Math.atan2(p[1]-center[1],p[0]-center[0]),original:structuredClone(item),children:this.groupChildren(item).map(x=>structuredClone(x))};return true;
};
GFSketch.prototype.dragZoneRotation=function(a,p){
 const center=GFSketch.groupCenter(a.original),delta=(Math.atan2(p[1]-center[1],p[0]-center[0])-a.startAngle)*180/Math.PI;
 try{this.applyZoneRotation(a.original,a.children,delta);}catch(err){this.message('Завъртането достига края на скицата. Премести шахтата към средата на работното поле.');}
};
GFSketch.prototype.resizeBoxGroup=function(original,children,corner,p){
 const old=original.points.length===4?original.points:GFIrrMetrics.polygon(original),opp=(corner+2)%4,origin=old[opp],u0=old[(opp+1)%4].map((v,n)=>v-origin[n]),v0=old[(opp+3)%4].map((v,n)=>v-origin[n]),det=u0[0]*v0[1]-u0[1]*v0[0];
 if(Math.abs(det)<1e-6)throw Error('Шахтата има невалидна геометрия.');
 const dx=p[0]-origin[0],dy=p[1]-origin[1],a=(dx*v0[1]-dy*v0[0])/det,b=(u0[0]*dy-u0[1]*dx)/det,aa=Math.max(.12,a),bb=Math.max(.12,b),u=u0.map(v=>v*aa),v=v0.map(v=>v*bb);
 const map=q=>{const x=q[0]-origin[0],y=q[1]-origin[1],cx=(x*v0[1]-y*v0[0])/det,cy=(u0[0]*y-u0[1]*x)/det;return [origin[0]+u[0]*cx+v[0]*cy,origin[1]+u[1]*cx+v[1]*cy];};
 const updated={...original,points:old.map(map)},mapped=children.map(c=>({...structuredClone(c),points:c.points.map(map)})),ids=new Set([original.id,...children.map(c=>c.id)]),replacements=new Map([[original.id,updated],...mapped.map(c=>[c.id,c])]);
 const candidate={...this.data,items:this.data.items.map(x=>ids.has(x.id)?replacements.get(x.id):x)};GFSketch.validate(candidate);
 for(let n=0;n<this.data.items.length;n++)if(ids.has(this.data.items[n].id))this.data.items[n]=replacements.get(this.data.items[n].id);
};