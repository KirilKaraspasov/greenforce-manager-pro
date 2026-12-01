'use strict';
// Approved planning content is read-only. Only preferences/progress live in settings.
// No plan value is ever inserted into the financial ledger or customer tables.
const BP27_REGIONS={all:'Общо GreenForce',sofia:'София',kostenets:'Костенец',legacy:'Съществуващ портфейл',unassigned:'Неуточнен район',other:'Друг район'};
const BP27_TABS={overview:'План и резултати',tasks:'Месечни задачи',equipment:'Техника',marketing:'Публикации',risks:'Рискове',guide:'Ръководство'};
const BP27_DOCS={sofia:'GreenForce_2027_Sofia.pdf',kostenets:'GreenForce_2027_Kostenets.pdf',operations_marketing:'GreenForce_2027_Operations_Marketing.pdf'};
const BP27_SUBS={sofia:[0,0,2,3,4,4,4,5,5,5,0,0],kostenets:[0,0,0,2,2,2,2,2,2,0,0,0],legacy:[0,0,3,3,3,3,3,3,3,3,0,0]};
const BP27_RATES={sofia:.4,kostenets:.45,legacy:.3};
function bp27Data(data=db){return data.settings.businessPlan2027Content||BP27_TEMPLATE;}

const bp27Object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const bp27Number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100000000;
const bp27Date=x=>typeof x==='string'&&/^2027-(0[1-9]|1[0-2])-\d{2}$/.test(x)&&Number.isFinite(+new Date(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
function bp27ValidateContent(c){
 const text=(x,max=5000)=>typeof x==='string'&&x.length<=max;
 if(!bp27Object(c)||c.schema_version!=='1.0.0'||c.year!==2027||!text(c.package_id,200)||!c.package_id||!bp27Object(c.assumptions)||!bp27Number(c.assumptions.opening_cash_eur)||!bp27Number(c.assumptions.base_capex_eur))throw Error('Това не е файл с бизнес план 2027.');
 if(JSON.stringify(c).length>3000000)throw Error('Планът е прекалено голям.');
 for(const key of ['tasks','posts','equipment','risks']){
  if(!Array.isArray(c[key])||c[key].length!==BP27_TEMPLATE[key].length)throw Error('Непълен раздел: '+key);
  const expected=new Set(BP27_TEMPLATE[key].map(r=>r.id)),seen=new Set();
  for(const r of c[key])if(!bp27Object(r)||!expected.has(r.id)||seen.has(r.id))throw Error('Повторен или невалиден запис в '+key);else seen.add(r.id);
 }
 if(c.tasks.some(t=>!text(t.title)||!text(t.evidence_required)||!['shared','sofia','kostenets'].includes(t.region)||!bp27Date(t.due_date)))throw Error('Невалидни задачи.');
 if(c.posts.some(p=>!Number.isInteger(p.month)||p.month<1||p.month>12||!Number.isInteger(p.week)||p.week<1||p.week>4||!['facebook','tiktok'].includes(p.platform)||!text(p.text,15000)||!text(p.theme)||!bp27Object(p.regional_endings)||!text(p.regional_endings.sofia)||!text(p.regional_endings.kostenets)||!Array.isArray(p.hashtags)||p.hashtags.length>15||p.hashtags.some(t=>!text(t,100))||(p.script!==undefined&&!text(p.script,15000))))throw Error('Невалиден календар за публикации.');
 if(c.equipment.some(e=>!text(e.name)||!text(e.trigger)||!Number.isInteger(e.phase)||e.phase<0||e.phase>20||(e.budget_eur!==null&&!bp27Number(e.budget_eur))))throw Error('Невалидни етапи за техника.');
 if(c.risks.some(r=>['risk','probability','impact','signal','action'].some(k=>!text(r[k]))))throw Error('Невалиден регистър на рискове.');
 if(!Array.isArray(c.monthly_budget)||c.monthly_budget.length!==12)throw Error('Липсва месечен бюджет.');
 for(let i=0;i<12;i++){const b=c.monthly_budget[i];if(!bp27Object(b)||b.month!==i+1||['sofia_revenue_eur','kostenets_revenue_eur','legacy_revenue_eur','fixed_cash_budget_eur','capex_eur'].some(k=>!bp27Number(b[k])))throw Error('Невалиден месечен бюджет.');}
 if(!Array.isArray(c.scenarios)||c.scenarios.length!==3||c.scenarios.some(s=>!text(s.id,50)||!text(s.label,100)||['revenue','operating','free_cash'].some(k=>typeof s[k]!=='number'||!Number.isFinite(s[k])||Math.abs(s[k])>100000000)))throw Error('Невалидни финансови сценарии.');
 if(!bp27Object(c.documents)||Object.keys(BP27_DOCS).some(k=>!text(c.documents[k],300000)))throw Error('Липсва пълен документ.');
 if(c.pdfs!==undefined&&(!bp27Object(c.pdfs)||Object.entries(c.pdfs).some(([k,v])=>!Object.hasOwn(BP27_DOCS,k)||!text(v,1000000)||!/^JVBERi0[A-Za-z0-9+/=\r\n]*$/.test(v))))throw Error('Невалиден PDF документ.');
 if(!Array.isArray(c.sources)||c.sources.length>100||c.sources.some(s=>!text(s.name)||!text(s.finding,15000)||!text(s.url,2000)||!/^https?:\/\//i.test(s.url)))throw Error('Невалидни източници.');
 return c;
}
function bp27BaseSummary(){
 const b=bp27Data().scenarios.find(s=>s.id==='base');if(!b)return '';
 return `Първоначален базов модел за цялата фирма: ${money(b.revenue)} оборот, ${money(b.operating)} оперативен остатък и ${money(b.free_cash)} свободен поток след планираните покупки и условен резерв, преди лични тегления. Това са допускания, а не гарантирани договори.`;
}
function bp27Welcome(){return `<div class="business-plan bp27"><section class="card tint"><h2>Бизнес план 2027</h2><p>София и Костенец · месечни задачи, бюджет, техника, рискове и социални мрежи.</p></section><section class="card"><h3>Зареди личния си план</h3><p>Избери предоставения файл с бизнес плана. Документите и финансовите цели ще се пазят само в данните на твоето приложение.</p><label class="field">Зареди моя план 2027<input id="bp27-import-file" type="file" accept=".json,application/json"></label><p class="muted">Това добавя само бизнес плана. Клиентите, посещенията, плащанията и снимките се запазват.</p></section></div>`;}
function bp27ImportContent(content){
 bp27ValidateContent(content);
 if(db.settings.businessPlan2027Content?.package_id===content.package_id){toast('Този план вече е зареден. Отметките и редакциите са запазени.');return true;}
 return bp27Put(()=>{db.settings.businessPlan2027Content=structuredClone(content);});
}
async function bp27ReadPlan(file){
 if(file.size>3000000)throw Error('Файлът с плана трябва да е под 3 MB.');
 const incoming=bp27ValidateContent(JSON.parse(await file.text()));
 if(db.settings.businessPlan2027Content?.package_id===incoming.package_id){toast('Планът вече е зареден. Отметките са запазени.');return;}
 confirmAction('Добавяне на бизнес план 2027',`Планът съдържа ${incoming.tasks.length} задачи, ${incoming.posts.length} публикации и 3 документа. Ще добавя плана към локалните настройки. Клиентите, финансовите записи и снимките няма да се заменят.`,()=>{const ok=bp27ImportContent(incoming);if(ok)toast('Бизнес планът е зареден.');return ok;});
}
function bp27Config(data=db){return data.settings.businessPlan2027||{};}
function bp27Validate(data){
 const content=data.settings.businessPlan2027Content;if(content!==undefined)bp27ValidateContent(content);
 const p=data.settings.businessPlan2027;if(p===undefined)return;
 if(!bp27Object(p)||p.schemaVersion!==1)throw Error('Невалиден бизнес план 2027.');
 const objectFields=['clientRegions','tasks','posts','equipment','risks','expenseClasses','paymentClasses','reports','targets','inputs'];
 for(const key of objectFields)if(p[key]!==undefined&&(!bp27Object(p[key])||Object.keys(p[key]).length>50000))throw Error('Невалидни настройки на плана: '+key);
 const text=(x,max=5000)=>typeof x==='string'&&x.length<=max;
 const ids=key=>new Set(bp27Data(data)[key].map(r=>r.id));
 for(const [id,r]of Object.entries(p.clientRegions||{}))if(!text(id,200)||!['sofia','kostenets','legacy','unassigned','other'].includes(r))throw Error('Невалиден район на клиент.');
 for(const [id,r]of Object.entries(p.tasks||{}))if(!ids('tasks').has(id)||!bp27Object(r)||![0,50,100].includes(r.progress)||!text(r.evidence)||(r.progress===100&&!r.evidence.trim()))throw Error('Завършената задача изисква кратък отчет.');
 for(const [id,r]of Object.entries(p.posts||{}))if(!ids('posts').has(id)||!bp27Object(r)||!['draft','ready','published'].includes(r.status)||!text(r.notes)||!text(r.text,15000)||!text(r.url,2000)||(r.url&&!/^https?:\/\//i.test(r.url))||(r.date!==''&&!bp27Date(r.date))||(r.status==='published'&&(!r.date||r.date>today()))||['spend','leads','orders'].some(k=>r[k]!==null&&!bp27Number(r[k]))||(r.contribution!==null&&(typeof r.contribution!=='number'||!Number.isFinite(r.contribution)||Math.abs(r.contribution)>100000000))||['leads','orders'].some(k=>r[k]!==null&&!Number.isInteger(r[k])))throw Error('Провери отчета: дата, суми и цял брой запитвания. Публикувана позиция изисква реална дата.');
 for(const [id,r]of Object.entries(p.equipment||{}))if(!ids('equipment').has(id)||!bp27Object(r)||!['planned','deferred','quoted','bought','owned'].includes(r.status)||!text(r.notes)||['quote','cost'].some(k=>r[k]!==null&&!bp27Number(r[k])))throw Error('Провери етапа за техниката.');
 for(const [id,r]of Object.entries(p.risks||{}))if(!ids('risks').has(id)||!bp27Object(r)||!['unassessed','controlled','warning','triggered'].includes(r.status)||!text(r.notes))throw Error('Невалиден контрол на риск.');
 for(const [id,r]of Object.entries(p.expenseClasses||{}))if(!text(id,200)||!bp27Object(r)||!['operating','capex'].includes(r.kind)||!['auto','shared','sofia','kostenets','legacy','other','unassigned'].includes(r.region))throw Error('Невалиден разход в плана.');
 for(const [id,r]of Object.entries(p.paymentClasses||{}))if(!text(id,220)||!['regular','advance'].includes(r))throw Error('Невалидно отчитане на аванс.');
 for(const [m,v]of Object.entries(p.reports||{}))if(!/^2027-(0[1-9]|1[0-2])$/.test(m)||typeof v!=='boolean')throw Error('Невалиден месечен отчет.');
 for(const [m,v]of Object.entries(p.targets||{}))if(!/^2027-(0[1-9]|1[0-2])$/.test(m)||!bp27Object(v)||Object.keys(v).some(k=>!['sofia','kostenets','legacy','fixed','capex'].includes(k))||Object.values(v).some(x=>!bp27Number(x)))throw Error('Невалидна бюджетна цел.');
 const inputs=p.inputs||{};
 for(const key of ['capital','vehicleMonthly','insuranceMonthly'])if(inputs[key]!==undefined&&inputs[key]!==null&&!bp27Number(inputs[key]))throw Error('Провери началните суми.');
 for(const key of ['vehicle','vat','notes'])if(inputs[key]!==undefined&&!text(inputs[key]))throw Error('Провери изходните данни.');
 if(inputs.weekA!==undefined&&inputs.weekA!==''&&!bp27Date(inputs.weekA))throw Error('Провери датата за седмица А.');
}
const bp27PreviousValidate=validateBusinessPlan;
validateBusinessPlan=function(data){bp27PreviousValidate(data);bp27Validate(data);};
const bp27PreviousManagerValidate=managerValidate;
managerValidate=function(data){bp27PreviousManagerValidate(data);bp27Validate(data);};
function bp27Put(fn){return change(()=>{db.settings.businessPlan2027={schemaVersion:1,...bp27Config()};fn(db.settings.businessPlan2027);bp27Validate(db);});}
function bp27Selection(){
 const current=state.bp27Month||'2027-01';
 return {month:/^2027-(0[1-9]|1[0-2])$/.test(current)?current:'2027-01',region:BP27_REGIONS[state.bp27Region]?state.bp27Region:'all',tab:BP27_TABS[state.bp27Tab]?state.bp27Tab:'overview',ytd:state.bp27Range==='ytd'};
}
function bp27Period(month,ytd=false){return {start:ytd?'2027-01-01':month+'-01',end:bpEndDate(month)};}
function bp27Region(id,data=db){return bp27Config(data).clientRegions?.[id]||'unassigned';}
function bp27PaymentKey(p){return (p.kind==='subscription'?'subscription:':'payment:')+p.id;}
function bp27CashRows(data=db){
 const seen=new Set();
 return cashEntries(data).filter(p=>{const key=bp27PaymentKey(p);if(seen.has(key))return false;seen.add(key);return true;});
}
function bp27ExpenseRegion(e,data=db){const c=bp27Config(data).expenseClasses?.[e.id];return c&&c.region!=='auto'?c.region:e.clientId?bp27Region(e.clientId,data):'shared';}
function bp27Metrics(month,region='all',ytd=false,data=db){
 const p=bp27Period(month,ytd),inside=d=>typeof d==='string'&&d>=p.start&&d<=p.end,config=bp27Config(data);
 const acceptsClient=id=>region==='all'||(id?bp27Region(id,data):'unassigned')===region;
 const payments=bp27CashRows(data).filter(r=>inside(r.date)&&acceptsClient(cashClient(r,data)));
 const receipts=payments.filter(r=>config.paymentClasses?.[bp27PaymentKey(r)]!=='advance'),advances=payments.filter(r=>config.paymentClasses?.[bp27PaymentKey(r)]==='advance');
 const expenses=data.expenses.filter(r=>inside(r.date)&&!isAllocation(r)&&(region==='all'||bp27ExpenseRegion(r,data)===region));
 const operating=expenses.filter(r=>config.expenseClasses?.[r.id]?.kind!=='capex'),capex=expenses.filter(r=>config.expenseClasses?.[r.id]?.kind==='capex');
 const visits=data.visits.filter(r=>inside(r.date)&&r.status==='Изпълнено'&&acceptsClient(r.clientId));
 const clients=new Set([...payments.map(r=>cashClient(r,data)),...visits.map(r=>r.clientId)].filter(Boolean));
 const subs=new Set(data.subscriptions.filter(r=>r.start<=p.end&&r.end>=p.end&&!['Отменен','Прекратен','Неактивен'].includes(r.status)&&acceptsClient(r.clientId)).map(r=>r.clientId));
 const receipt=sum(receipts,r=>r.amount),cost=sum(operating,r=>r.amount),invest=sum(capex,r=>r.amount),advance=sum(advances,r=>r.amount),cash=sum(payments,r=>r.amount);
 const work=sum(visits,r=>visitHours(r));
 const travel=sum(data.trips.filter(t=>inside(t.date)),t=>t.durationHours*(region==='all'?1:tripShares(t).filter(s=>acceptsClient(s.clientId)).reduce((n,s)=>n+s.weight,0)/100));
 const reportMonths=bp27Data(data).monthly_budget.filter(b=>{const m='2027-'+String(b.month).padStart(2,'0');return m>=p.start.slice(0,7)&&m<=month;});
 const confirmed=reportMonths.every(b=>config.reports?.['2027-'+String(b.month).padStart(2,'0')]);
 return {income:receipt,cash,advance,cost,capex:invest,result:(cents(receipt)-cents(cost))/100,free:(cents(receipt)-cents(cost)-cents(invest))/100,sharedCost:sum(operating.filter(e=>bp27ExpenseRegion(e,data)==='shared'),e=>e.amount),visits:visits.length,clients:clients.size,subscriptions:subs.size,hours:work+travel,work,travel,hasRecords:payments.length+expenses.length+visits.length>0,confirmed,paymentRows:payments,expenseRows:expenses};
}
function bp27Target(month,region='all',ytd=false,data=db){
 const i=+month.slice(5)-1,rows=bp27Data(data).monthly_budget.filter(b=>ytd?b.month<=i+1:b.month===i+1),config=bp27Config(data);
 let income=0,cost=0,capex=0;
 for(const b of rows){const o=config.targets?.['2027-'+String(b.month).padStart(2,'0')]||{},values={sofia:o.sofia??b.sofia_revenue_eur,kostenets:o.kostenets??b.kostenets_revenue_eur,legacy:o.legacy??b.legacy_revenue_eur};
  if(region==='all'){income+=values.sofia+values.kostenets+values.legacy;cost+=values.sofia*.4+values.kostenets*.45+values.legacy*.3+(o.fixed??b.fixed_cash_budget_eur);capex+=o.capex??b.capex_eur;}
  else if(BP27_RATES[region]!==undefined){income+=values[region];cost+=values[region]*BP27_RATES[region];}
 }
 const subscriptions=region==='all'?Object.values(BP27_SUBS).reduce((n,v)=>n+v[i],0):BP27_SUBS[region]?.[i];
 return {subscriptions,income:Math.round(income*100)/100,cost:Math.round(cost*100)/100,result:Math.round((income-cost)*100)/100,capex:region==='all'?capex:null,hasPlan:region==='all'||BP27_RATES[region]!==undefined,regional:region!=='all'};
}
function bp27Fmt(value){return value===null||value===undefined?'Няма отчет':money(value);}
function bp27Button(label,action,id='',cls='secondary'){return btn(label,action,'edit',cls,`data-id="${esc(id)}"`);}
function bp27Table(headers,rows){return `<div class="bp27-table-scroll"><table><thead><tr>${headers.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((v,i)=>i===0?`<th scope="row">${v}</th>`:`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
function bp27Header(s){
 const completed=bp27Data().tasks.filter(t=>bp27Config().tasks?.[t.id]?.progress===100).length;
 return `<section class="card tint"><h2>Бизнес план 2027</h2><p>София · Костенец · общ резултат за GreenForce</p><p>${completed} от 36 задачи завършени · 48 подготвени публикации</p></section><div class="bp27-filters"><label class="field">Район<select id="bp27-region">${Object.entries(BP27_REGIONS).map(([v,n])=>`<option value="${v}" ${v===s.region?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label class="field">Месец<input id="bp27-month" type="month" min="2027-01" max="2027-12" value="${s.month}"></label></div><div class="bp27-tabs" role="group" aria-label="Раздели на бизнес плана">${Object.entries(BP27_TABS).map(([v,n])=>`<button type="button" class="${s.tab===v?'primary':'secondary'}" data-action="bp27-tab" data-id="${v}" aria-pressed="${s.tab===v}">${esc(n)}</button>`).join('')}</div>`;
}
function bp27Overview(s){
 const a=bp27Metrics(s.month,s.region,s.ytd),t=bp27Target(s.month,s.region,s.ytd),show=a.hasRecords||a.confirmed,future=s.month>today().slice(0,7),config=bp27Config(),period=bp27Period(s.month,s.ytd);
 const comparable=t.hasPlan&&show&&!future;
 const rows=[['Приход за извършена работа','income'],[t.regional?'Отнесени преки разходи':'Оперативни разходи + общ бюджет','cost'],[t.regional?'Принос преди общи фирмени разходи':'Оперативен паричен резултат','result']].map(([n,k])=>[esc(n),t.hasPlan?money(t[k]):'Няма цел',show?money(a[k]):'Няма отчет',comparable?money(a[k]-t[k]):'—']);
 rows.push(['Активни абонатни клиенти',t.subscriptions===undefined?'Няма цел':String(t.subscriptions),show?String(a.subscriptions):'Няма отчет',comparable&&t.subscriptions!==undefined?String(a.subscriptions-t.subscriptions):'—']);
 if(s.region==='all')rows.push(['Покупки на техника',money(t.capex),show?money(a.capex):'Няма отчет',comparable?money(a.capex-t.capex):'—']);
 const year=bp27Target('2027-12',s.region,true),groups=['sofia','kostenets','legacy','other','unassigned'];
 return `<div class="bp27-range"><button data-action="bp27-range" data-id="month" class="${!s.ytd?'primary':'secondary'}">За месеца</button><button data-action="bp27-range" data-id="ytd" class="${s.ytd?'primary':'secondary'}">От януари</button></div><section class="card"><h3>${esc(BP27_REGIONS[s.region])} · ${date(period.start)} – ${date(period.end)}</h3>${future?'<p class="notice">Бъдещ период. Целите още не означават изоставане.</p>':''}<p class="muted">${a.confirmed?'Отчетите за периода са потвърдени.':show?'Има въведени записи. Отчетът още не е потвърден като пълен.':'Няма въведен или потвърден отчет. Празните стойности не са нулев резултат.'}</p>${bp27Table(['Показател','План','Реално','Отклонение'],rows)}<p>Получени пари общо: <strong>${show?money(a.cash):'Няма отчет'}</strong> · от тях отбелязани аванси: ${show?money(a.advance):'Няма отчет'}</p><p>Изпълнени посещения: ${show?a.visits:'—'} · клиенти с дейност: ${show?a.clients:'—'} · абонатни клиенти към края на месеца: ${show?a.subscriptions:'—'}</p><p class="muted">Сравнението използва реално получени плащания по датата им. Планът е за изпълнена работа; при забавени плащания разликата не е загуба на договор. Отбелязаните аванси се показват отделно. Всяко плащане участва веднъж. Неплатени посещения, оферти и сезонни прогнози не се добавят като приход.</p>${t.regional?'<p class="notice">Регионалният принос е преди общите фирмени разходи. Общите разходи са отделно в „Общо GreenForce“, за да не се разпределят произволно. Капиталовите покупки не са оперативен разход.</p>':'<p class="muted">Оперативният резултат не е нетен личен доход. Изключва покупките на техника, отделен данъчен резерв и лични тегления.</p>'}<div class="actions">${bp27Button('Райони на клиентите','bp27-clients')}${bp27Button('Разходи и аванси','bp27-classify')}${bp27Button('Редактирай месечните цели','bp27-target')}</div><label class="bp-check"><input type="checkbox" id="bp27-report" ${config.reports?.[s.month]?'checked':''} ${s.month>today().slice(0,7)?'disabled':''}><span>Проверих всички записи за ${esc(BP_MONTHS[+s.month.slice(5)-1])} 2027 и потвърждавам отчета за цялата фирма.</span></label></section><section class="card"><h3>Годишна рамка · ${esc(BP27_REGIONS[s.region])}</h3><div class="bp27-cards"><p>Оборот по план<strong>${year.hasPlan?money(year.income):'Няма цел'}</strong></p><p>${year.regional?'Принос преди общи разходи':'Оперативен остатък'}<strong>${year.hasPlan?money(year.result):'Няма цел'}</strong></p></div><p>${bp27BaseSummary()}</p></section>${s.region==='all'?`<section class="card"><h3>Без повторно броене по райони</h3>${bp27Table(['Район','Получени за работа','Отнесени разходи'],groups.map(r=>{const v=bp27Metrics(s.month,r,s.ytd);return [esc(BP27_REGIONS[r]),show?money(v.income):'—',show?money(v.cost):'—'];}))}<p>Общи фирмени оперативни разходи: ${show?money(a.sharedCost):'Няма отчет'}. Те участват веднъж в общия резултат.</p></section>`:''}<section class="card"><h3>Изходни условия</h3><p>Реален свободен капитал: ${bp27Fmt(config.inputs?.capital)}<br>Автомобил и право на ползване: ${esc(config.inputs?.vehicle||'Не е потвърдено')}<br>ДДС и осигуряване: ${esc(config.inputs?.vat||'За проверка със счетоводител')}<br>Начало на седмица А: ${config.inputs?.weekA?date(config.inputs.weekA):'Не е зададено'}</p>${bp27Button('Уточни изходните данни','bp27-inputs')}<p class="muted">Моделът приема ${money(bp27Data().assumptions.opening_cash_eur)} начален капитал. Това не е потвърдена наличност. Графикът А/Б не създава автоматични посещения.</p></section><details class="card"><summary>Сценарии: неблагоприятен, базов, силен</summary>${bp27Table(['Сценарий','Оборот','Опер. остатък','Свободен поток'],bp27Data().scenarios.map(r=>[esc(r.label),money(r.revenue),money(r.operating),money(r.free_cash)]))}<p>След планираните покупки и условен резерв, преди лични тегления. Силният сценарий изисква по-добър билет и платена помощ в преките разходи.</p></details>`;
}
function bp27TasksView(s){
 const tasks=bp27Data().tasks.filter(t=>t.due_date.startsWith(s.month)&&(s.region==='all'||t.region===s.region||t.region==='shared')),config=bp27Config();
 const complete=tasks.filter(t=>config.tasks?.[t.id]?.progress===100).length;
 return `<section class="card"><h3>Задачи за ${esc(BP_MONTHS[+s.month.slice(5)-1])}</h3><p>${complete} от ${tasks.length} изпълнени. Общите задачи участват и в двата регионални изгледа.</p><progress value="${complete}" max="${tasks.length||1}" aria-label="Завършени месечни задачи"></progress></section>${tasks.map(t=>{const r=config.tasks?.[t.id]||{progress:0,evidence:''};return `<article class="card"><label class="bp-check"><input type="checkbox" data-bp27-task="${esc(t.id)}" ${r.progress===100?'checked':''}><span><strong>${esc(t.title)}</strong><br><small>${t.region==='shared'?'Обща задача':esc(BP27_REGIONS[t.region])} · до ${date(t.due_date)} · ${r.progress}%</small></span></label><p>Необходимо доказателство: ${esc(t.evidence_required)}</p>${r.evidence?`<p>Отчет: ${esc(r.evidence)}</p>`:''}${bp27Button('Напредък и отчет','bp27-task',t.id)}</article>`;}).join('')}`;
}
function bp27EquipmentView(){return `<section class="card"><h3>Покупки по етапи</h3><p>Базов таван за капиталови покупки: ${money(bp27Data().assumptions.base_capex_eur)}. Автомобилът е отделен условен сценарий. Записът на напредък тук не създава разход; реалната покупка се въвежда във „Финанси“ и се класифицира като техника.</p>${btn('Цели за покупки','go','cart','secondary','data-page="purchaseGoals"')}</section>${bp27Data().equipment.map(e=>{const r=bp27Config().equipment?.[e.id]||{},status={planned:'Планирана',deferred:'Отложена',quoted:'Има оферта',bought:'Купена',owned:'Вече налична'};return `<article class="card"><h3>Етап ${e.phase} · ${esc(e.name)}</h3><p>Бюджет: ${e.budget_eur===null?'Нужни са 3 оферти':money(e.budget_eur)} · ${esc(status[r.status||'planned'])}</p><p>${esc(e.trigger)}</p>${r.quote!==undefined&&r.quote!==null?`<p>Получена оферта: ${money(r.quote)}</p>`:''}${r.cost!==undefined&&r.cost!==null?`<p>Отчетена покупна цена: ${money(r.cost)}</p>`:''}${r.notes?`<p>${esc(r.notes)}</p>`:''}${bp27Button('Обнови етапа','bp27-equipment',e.id)}</article>`;}).join('')}`;}
function bp27MarketingView(s){
 const rows=bp27Data().posts.filter(p=>p.month===+s.month.slice(5)),published=rows.filter(p=>bp27Config().posts?.[p.id]?.status==='published').length;
 return `<section class="card"><h3>Facebook и TikTok · ${published} от ${rows.length} публикувани</h3><p>Копирай текста, добави реални кадри със съгласие и публикувай ръчно. Календарът и отметките не публикуват в социалните мрежи.</p><p>Отчитай разход, квалифицирани запитвания и платени поръчки; гледанията сами не са продажба. При общ изглед избери район преди копиране.</p></section>${rows.map(p=>{const r=bp27Config().posts?.[p.id]||{},text=r.text??p.text;return `<article class="card"><h3>Седмица ${p.week} · ${p.platform==='facebook'?'Facebook':'TikTok'}</h3><p><strong>${esc(p.theme)}</strong> · ${{draft:'Чернова',ready:'Готова',published:'Публикувана'}[r.status||'draft']}</p><div class="bp27-copy">${esc(text)}</div>${p.script?`<p><strong>Видео до ${p.duration_seconds} секунди:</strong></p><p>${esc(p.script)}</p>`:''}<p class="muted">${s.region==='sofia'||s.region==='kostenets'?esc(p.regional_endings[s.region]):'Избери София или Костенец за регионално окончание.'}</p>${r.date?`<p>Дата: ${date(r.date)}</p>`:''}${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Отвори публикацията</a>`:''}<p>Разход: ${bp27Fmt(r.spend)} · запитвания: ${r.leads??'—'} · платени поръчки: ${r.orders??'—'}</p><div class="actions">${bp27Button('Копирай текст','bp27-copy',p.id)}${bp27Button('Редакция и резултати','bp27-post',p.id)}</div></article>`;}).join('')}`;
}
function bp27RisksView(){return `<section class="card"><h3>Ранни сигнали за намеса</h3><p>Оцени всеки риск. „Овладян“ е твоя отчетна оценка, а не автоматична гаранция. Червен сигнал означава корекция преди нова поръчка или покупка.</p></section>${bp27Data().risks.map(r=>{const saved=bp27Config().risks?.[r.id]||{},labels={unassessed:'Неоценен',controlled:'Овладян',warning:'Внимание',triggered:'Задействан'};return `<article class="card bp27-risk ${saved.status==='triggered'?'bp27-alert':''}"><h3>${esc(r.risk)}</h3><p>${esc(r.probability)} вероятност · ${esc(r.impact)} ефект · <strong>${labels[saved.status||'unassessed']}</strong></p><p>Ранен сигнал: ${esc(r.signal)}</p><p>Действие: ${esc(r.action)}</p>${saved.notes?`<p>Твоят отчет: ${esc(saved.notes)}</p>`:''}${bp27Button('Отчети състояние','bp27-risk',r.id)}</article>`;}).join('')}`;}
function bp27Markdown(text){
 const lines=text.split('\n'),out=[];let para=[],table=[];
 function flush(){if(para.length){out.push('<p>'+para.map(esc).join('<br>')+'</p>');para=[];}if(table.length){const rows=table.filter(r=>!r.every(c=>/^[-: ]+$/.test(c)));out.push(bp27Table(rows[0],rows.slice(1).map(r=>r.map(esc))));table=[];}}
 for(const raw of lines){const l=raw.trim();if(l.startsWith('|')){if(para.length)flush();table.push(l.replace(/^\||\|$/g,'').split('|').map(v=>v.trim()));continue;}if(table.length)flush();if(!l){flush();continue;}const h=l.match(/^(#{1,3})\s+(.+)/);if(h){flush();out.push(`<h${Math.min(h[1].length+1,4)}>${esc(h[2])}</h${Math.min(h[1].length+1,4)}>`);}else para.push(l);}flush();return out.join('');
}
function bp27GuideView(s){const doc=state.bp27Document||(['sofia','kostenets'].includes(s.region)?s.region:'operations_marketing');return `<section class="card"><h3>Пълните одобрени документи</h3><label class="field">Документ<select id="bp27-document"><option value="operations_marketing" ${doc==='operations_marketing'?'selected':''}>Общо ръководство и маркетинг</option><option value="sofia" ${doc==='sofia'?'selected':''}>Бизнес план София</option><option value="kostenets" ${doc==='kostenets'?'selected':''}>Бизнес план Костенец</option></select></label>${bp27Button('Запази PDF документа','bp27-pdf',doc)}<p>Документите са вградени и са достъпни офлайн. Цените са проверени на 01.12.2026; прогнозите са допускания.</p></section><article class="card bp27-document">${bp27Markdown(bp27Data().documents[doc]||bp27Data().documents.operations_marketing)}</article><details class="card"><summary>Източници за проверка</summary>${bp27Data().sources.map(s=>`<p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a><br>${esc(s.finding)}</p>`).join('')}</details>`;}
function bp27View(){if(!db.settings.businessPlan2027Content)return bp27Welcome();const s=bp27Selection(),body={overview:bp27Overview,tasks:bp27TasksView,equipment:bp27EquipmentView,marketing:bp27MarketingView,risks:bp27RisksView,guide:bp27GuideView}[s.tab];return `<div class="business-plan bp27">${bp27Header(s)}${body(s)}<p class="muted">Напредъкът се запазва локално и влиза в общия JSON архив.</p>${btn('Архивирай данните и напредъка','backup','download','secondary wide')}</div>`;}
function bp27Field(label,name,value='',type='text',extra=''){return `<label class="field">${esc(label)}<input name="${name}" type="${type}" value="${esc(value??'')}" ${extra}></label>`;}
function bp27Area(label,name,value='',max=5000){return `<label class="field">${esc(label)}<textarea name="${name}" maxlength="${max}" rows="4">${esc(value)}</textarea></label>`;}
function bp27Select(label,name,options,value){return `<label class="field">${esc(label)}<select name="${name}">${Object.entries(options).map(([v,n])=>`<option value="${esc(v)}" ${v===String(value)?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;}
function bp27Form(title,type,id,body){modal(title,`<form id="bp27-form" data-type="${type}" data-id="${esc(id)}">${body}<div id="form-error" class="error" hidden></div><button type="submit" class="primary wide">Запази</button></form>`);}
function bp27TaskEditor(id,complete=false){const t=bp27Data().tasks.find(t=>t.id===id);if(!t)throw Error('Задачата липсва.');const r=bp27Config().tasks?.[id]||{progress:0,evidence:''};bp27Form(t.title,'task',id,`<p>${esc(t.evidence_required)}</p>${bp27Select('Напредък','progress',{'0':'Не е започната','50':'В процес','100':'Изпълнена'},complete?100:r.progress)}${bp27Area('Кратък отчет / доказателство','evidence',r.evidence)}`);}
function bp27ClientsEditor(){bp27Form('Райони на клиентите','clients','',`<p>Променяш само групирането за бизнес плана. Клиентите и финансовите записи се запазват. Един клиент участва само в един район; при преместване сумите не се дублират.</p>${db.clients.map(c=>bp27Select(c.name+(c.address?' · '+c.address:''),'region:'+c.id,Object.fromEntries(Object.entries(BP27_REGIONS).filter(([k])=>k!=='all')),bp27Region(c.id))).join('')||empty('Първо добави клиент.')}`);}
function bp27ClassifyEditor(){const s=bp27Selection(),m=bp27Metrics(s.month,'all',s.ytd);bp27Form('Разходи и аванси','classify','',`<p>Тези избори променят само сравнението в плана. Финансовите записи не се редактират. Разпределенията на остатъка са изключени автоматично.</p><h3>Разходи</h3>${m.expenseRows.map(e=>{const r=bp27Config().expenseClasses?.[e.id]||{kind:'operating',region:'auto'};return `<fieldset><legend>${esc(e.description)} · ${money(e.amount)}</legend>${bp27Select('Вид','kind:'+e.id,{operating:'Оперативен разход',capex:'Капиталова покупка / техника'},r.kind)}${bp27Select('Район','costregion:'+e.id,{auto:'По клиента / общ фирмен',shared:'Общ фирмен',sofia:'София',kostenets:'Костенец',legacy:'Съществуващ портфейл',other:'Друг район',unassigned:'Неуточнен район'},r.region)}</fieldset>`;}).join('')||empty('Няма разходи за периода.')}<h3>Плащания</h3><p>Маркирай плащането като аванс, докато работата не е изпълнена. При изпълнение промени избора; не въвеждай същата сума втори път. Изборът се отнася до целия платежен запис.</p>${m.paymentRows.map(p=>bp27Select(cname(cashClient(p))+' · '+date(p.date)+' · '+money(p.amount),'payment:'+bp27PaymentKey(p),{regular:'За извършена работа',advance:'Аванс за предстояща работа'},bp27Config().paymentClasses?.[bp27PaymentKey(p)]||'regular')).join('')||empty('Няма плащания за периода.')}`);}
function bp27EquipmentEditor(id){const e=bp27Data().equipment.find(e=>e.id===id);if(!e)throw Error('Позицията липсва.');const r=bp27Config().equipment?.[id]||{};bp27Form(e.name,'equipment',id,`<p>${esc(e.trigger)}</p>${bp27Select('Етап','status',{planned:'Планирана',deferred:'Отложена',quoted:'Получена оферта',bought:'Купена',owned:'Вече налична'},r.status||'planned')}${bp27Field('Оферта €','quote',r.quote,'number','min="0" max="100000000" step="0.01"')}${bp27Field('Реална покупна цена €','cost',r.cost,'number','min="0" max="100000000" step="0.01"')}${bp27Area('Бележки, доставчик и връзка към разхода','notes',r.notes||'')}<p>Това не създава разход. Реално платената покупка се записва отделно във „Финанси“.</p>`);}
function bp27PostEditor(id){const p=bp27Data().posts.find(p=>p.id===id);if(!p)throw Error('Публикацията липсва.');const r=bp27Config().posts?.[id]||{};bp27Form(p.theme,'post',id,`${bp27Select('Статус','status',{draft:'Чернова',ready:'Готова',published:'Публикувана'},r.status||'draft')}${bp27Area('Текст','text',r.text??p.text,15000)}${bp27Field('Дата на публикацията','date',r.date||'','date','min="2027-01-01" max="2027-12-31"')}${bp27Field('Линк към публикацията','url',r.url||'','url')}${bp27Field('Рекламен разход €','spend',r.spend,'number','min="0" max="100000000" step="0.01"')}${bp27Field('Квалифицирани запитвания','leads',r.leads,'number','min="0" max="100000000" step="1"')}${bp27Field('Платени поръчки','orders',r.orders,'number','min="0" max="100000000" step="1"')}${bp27Field('Принос от поръчките €','contribution',r.contribution,'number','min="-100000000" max="100000000" step="0.01"')}${bp27Area('Бележки и източник на резултатите','notes',r.notes||'')}<p>Рекламният отчет не създава реално плащане или разход във финансите. Използвай същите операции, без повторно въвеждане.</p>`);}
function bp27RiskEditor(id){const r=bp27Data().risks.find(r=>r.id===id);if(!r)throw Error('Рискът липсва.');const v=bp27Config().risks?.[id]||{};bp27Form(r.risk,'risk',id,`<p>${esc(r.signal)}</p><p>${esc(r.action)}</p>${bp27Select('Състояние','status',{unassessed:'Неоценен',controlled:'Овладян',warning:'Внимание',triggered:'Задействан'},v.status||'unassessed')}${bp27Area('Какво установи / какво предприе','notes',v.notes||'')}`);}
function bp27TargetEditor(){const s=bp27Selection(),b=bp27Data().monthly_budget[+s.month.slice(5)-1],o=bp27Config().targets?.[s.month]||{};bp27Form('Месечни цели · '+s.month,'target',s.month,`<p>Редакцията засяга само плановите суми за този месец. Първоначалният одобрен документ остава достъпен в „Ръководство“. Преките разходи се моделират с 40% София, 45% Костенец и 30% стар портфейл.</p>${[['София: оборот €','sofia',b.sofia_revenue_eur],['Костенец: оборот €','kostenets',b.kostenets_revenue_eur],['Стар портфейл: оборот €','legacy',b.legacy_revenue_eur],['Общи разходи €','fixed',b.fixed_cash_budget_eur],['Капиталови покупки €','capex',b.capex_eur]].map(([l,k,v])=>bp27Field(l,k,o[k]??v,'number','required min="0" max="100000000" step="0.01"')).join('')}`);}
function bp27InputsEditor(){const r=bp27Config().inputs||{};bp27Form('Изходни условия','inputs','',`${bp27Field('Потвърден свободен фирмен капитал €','capital',r.capital,'number','min="0" max="100000000" step="0.01"')}${bp27Field('Автомобил: право и условия за ползване','vehicle',r.vehicle||'')}${bp27Field('Месечен допълнителен наем на автомобил €','vehicleMonthly',r.vehicleMonthly,'number','min="0" max="100000000" step="0.01"')}${bp27Field('Потвърден месечен осигурителен разход €','insuranceMonthly',r.insuranceMonthly,'number','min="0" max="100000000" step="0.01"')}${bp27Field('ДДС / счетоводен режим','vat',r.vat||'')}${bp27Field('Дата в седмица А (събота/неделя)','weekA',r.weekA||'','date','min="2027-01-01" max="2027-12-31"')}${bp27Area('Бележки','notes',r.notes||'')}<p>Това е отчет на допусканията. При променени разходи редактирай и месечните цели; финансови операции и клиентски дати не се създават автоматично.</p>`);}
function bp27SaveForm(type,id,values){
 const n=k=>values[k]===''||values[k]===undefined?null:Number(values[k]);
 return bp27Put(p=>{
  if(type==='task'){p.tasks||={};p.tasks[id]={progress:Number(values.progress),evidence:(values.evidence||'').trim(),updatedAt:new Date().toISOString()};}
  else if(type==='clients'){p.clientRegions||={};for(const c of db.clients)if(values['region:'+c.id]!==undefined)p.clientRegions[c.id]=values['region:'+c.id];}
  else if(type==='equipment'){p.equipment||={};p.equipment[id]={status:values.status,quote:n('quote'),cost:n('cost'),notes:values.notes||''};}
  else if(type==='post'){p.posts||={};p.posts[id]={status:values.status,text:values.text||'',date:values.date||'',url:values.url||'',spend:n('spend'),leads:n('leads'),orders:n('orders'),contribution:n('contribution'),notes:values.notes||''};}
  else if(type==='risk'){p.risks||={};p.risks[id]={status:values.status,notes:values.notes||''};}
  else if(type==='target'){p.targets||={};p.targets[id]=Object.fromEntries(['sofia','kostenets','legacy','fixed','capex'].map(k=>[k,n(k)]));}
  else if(type==='inputs'){p.inputs={capital:n('capital'),vehicleMonthly:n('vehicleMonthly'),insuranceMonthly:n('insuranceMonthly'),vehicle:values.vehicle||'',vat:values.vat||'',weekA:values.weekA||'',notes:values.notes||''};}
  else if(type==='classify'){p.expenseClasses||={};p.paymentClasses||={};for(const [key,value]of Object.entries(values)){if(key.startsWith('kind:')){const eid=key.slice(5);p.expenseClasses[eid]={kind:value,region:values['costregion:'+eid]||'auto'};}else if(key.startsWith('payment:'))p.paymentClasses[key.slice(8)]=value;}}
  else throw Error('Непозната форма.');
 });
}
async function bp27Copy(id){const p=bp27Data().posts.find(p=>p.id===id);if(!p)return;const s=bp27Selection(),r=bp27Config().posts?.[id]||{},text=(r.text??p.text)+(p.regional_endings[s.region]?'\n\n'+p.regional_endings[s.region]:'')+'\n\n'+p.hashtags.map(h=>'#'+h).join(' ');if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);toast('Текстът е копиран.');return;}catch{}}
 modal('Текст за копиране',`<label class="field">Маркирай и копирай<textarea id="bp27-copy-text" rows="12" readonly>${esc(text)}</textarea></label>`);const el=$('#bp27-copy-text');el.focus();el.select();}
async function bp27PDF(id){if(!BP27_DOCS[id])return;const encoded=bp27Data().pdfs?.[id];if(!encoded)throw Error('PDF документът липсва в заредения план.');const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));download(new Blob([bytes],{type:'application/pdf'}),BP27_DOCS[id]);}
setupBusinessPlan=function(){
 if(!menu.some(m=>m[0]==='business-plan'))menu.push(['business-plan','Бизнес план 2027','chart']);titles['business-plan']='Бизнес план 2027';views['business-plan']=bp27View;
 document.addEventListener('click',async e=>{const el=e.target.closest?.('[data-action]');if(!el||!el.dataset.action.startsWith('bp27-'))return;try{const a=el.dataset.action,id=el.dataset.id;
  if(a==='bp27-tab'){if(!BP27_TABS[id])return;state.bp27Tab=id;render();}
  else if(a==='bp27-range'){state.bp27Range=id;render();}
  else if(a==='bp27-task')bp27TaskEditor(id);
  else if(a==='bp27-clients')bp27ClientsEditor();
  else if(a==='bp27-classify')bp27ClassifyEditor();
  else if(a==='bp27-equipment')bp27EquipmentEditor(id);
  else if(a==='bp27-post')bp27PostEditor(id);
  else if(a==='bp27-risk')bp27RiskEditor(id);
  else if(a==='bp27-target')bp27TargetEditor();
  else if(a==='bp27-inputs')bp27InputsEditor();
  else if(a==='bp27-copy')await bp27Copy(id);
  else if(a==='bp27-pdf')await bp27PDF(id);
 }catch(error){toast(error.message);}});
 document.addEventListener('change',e=>{const el=e.target;try{
  if(el.id==='bp27-import-file'&&el.files?.[0]){const file=el.files[0];el.value='';bp27ReadPlan(file).catch(error=>toast(error.message));return;}
  const fields={'bp27-region':'bp27Region','bp27-month':'bp27Month','bp27-document':'bp27Document'};
  if(fields[el.id]){state[fields[el.id]]=el.value;render();}
  else if(el.id==='bp27-report'){const s=bp27Selection();if(s.month>today().slice(0,7))return;if(bp27Put(p=>{p.reports||={};p.reports[s.month]=el.checked;}))render();else el.checked=!el.checked;}
  else if(el.dataset.bp27Task){if(el.checked){el.checked=false;bp27TaskEditor(el.dataset.bp27Task,true);}else if(bp27Put(p=>{p.tasks||={};p.tasks[el.dataset.bp27Task]={...(p.tasks[el.dataset.bp27Task]||{}),progress:0,evidence:p.tasks[el.dataset.bp27Task]?.evidence||''};}))render();else el.checked=true;}
 }catch(error){toast(error.message);}});
 document.addEventListener('submit',e=>{if(e.target.id!=='bp27-form')return;e.preventDefault();const form=e.target;if(form.dataset.saving)return;form.dataset.saving='1';const button=form.querySelector('[type=submit]');button.disabled=true;try{if(bp27SaveForm(form.dataset.type,form.dataset.id,Object.fromEntries(new FormData(form)))){closeDialog();render();toast('Напредъкът е запазен.');}else errorForm('Промяната не е записана. Провери съобщението.');}catch(error){errorForm(error.message);}finally{button.disabled=false;delete form.dataset.saving;}});
};
