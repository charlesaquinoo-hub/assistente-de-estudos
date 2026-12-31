'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function harness({now='2026-12-30T12:00:00Z',reverse=false,mode='',route=false,zone}={}){
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const el=new Proxy(function(){return el},{get:(o,k)=>k===Symbol.iterator?function*(){}:o[k]??el});el.querySelector=k=>['#mAI','#toggleCourses','#post26','#restDays','#resumeHint','#saveRest'].includes(k)?{}:el;
 const store=new Map();
 if(mode)store.set('mentor-distribuicao',mode);
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(k){return store.get(k)??null},setItem(k,v){store.set(k,String(v))}},FormData:class{}});
 const r=s=>vm.runInContext(s,ctx);
 r('var window=globalThis,self=globalThis;');r(fs.readFileSync(path.join(root,'mentor.js'),'utf8'));
 r(html.split('<script>').pop().split('</script>')[0].split('\ninitStorage();')[0]);
 r(`var RealDate=Date,clock=${Date.parse(now)};Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 const fixture=Array.from({length:12},(_,i)=>({id:'topic-'+String(i).padStart(2,'0'),name:'Assunto '+i,subject:'Matéria '+Math.floor(i/2),group:'Matéria '+Math.floor(i/2),inc:null,source:'Teste sintético'}));
 state={topics:fixture,plans:[{name:'Concurso sintético',ref:'Cadastro manual',own:true,ids:fixture.map(t=>t.id),localIds:fixture.map(t=>t.id),weights:Object.fromEntries(fixture.map(t=>[t.group,1])),capacity:{auto:false,minutes:[0,180,180,180,180,180,120],block:60},stages:{'topic-00':2,'topic-02':1},focusHistory:[{id:'topic-00',date:'2026-12-29',ms:3600000,ended:Date.parse('2026-12-30T01:15Z')},{id:'topic-02',date:'2026-12-30',ms:1800000,ended:Date.parse('2026-12-30T16:00Z')}]}],active:0,logs:[{id:'topic-02',n:20,ok:10,fresh:true,time:Date.parse('2026-12-30T16:00Z')},{id:'topic-00',n:20,ok:15,fresh:true,time:Date.parse('2026-12-29T23:30Z')}],cards:[],notes:[]};`);
 if(zone)r('plan().weekCalendarZone='+JSON.stringify(zone));
 if(reverse)r("state.topics.reverse();state.logs.reverse();plan().focusHistory.reverse();plan().weights=Object.fromEntries(Object.entries(plan().weights).reverse());");
 if(route)store.set('estudos-roteiro-v1:'+JSON.stringify(['Concurso sintético','Cadastro manual',null,'topic-00']),JSON.stringify({date:'2026-12-29',done:false,order:['topic-10','topic-08','topic-06'],automatic:false}));
 return r
}
function probe(options){
 const r=harness(options);
 const json=r(`var original=JSON.stringify(state);Math.random=()=>{throw Error('random in generator')};var w=weekly(),ptr=plan().week;
 var first=JSON.stringify(plan().week),again=weekly();var copy=structuredClone(state);delete copy.plans[0].week;
 JSON.stringify({week:first,review:weekReviewPlan(plan(),w).rows,unchanged:JSON.stringify(copy)===original,identity:ptr===plan().week&&again===w})`);
 return JSON.parse(json);
}
if(process.argv[2]==='--probe'){process.stdout.write(JSON.stringify(probe(JSON.parse(process.argv[3]))));}
else{
 function child(tz,options){return JSON.parse(execFileSync(process.execPath,[__filename,'--probe',JSON.stringify(options)],{env:{...process.env,TZ:tz},encoding:'utf8'}))}
 test('same canonical day: exact bytes over host zones, times, local mode/route and wire ordering',()=>{
  const a=child('UTC',{now:'2026-12-30T12:00:00Z'});
  for(const [tz,now] of [['America/Sao_Paulo','2026-12-30T20:00:00Z'],['Asia/Tokyo','2026-12-31T01:00:00Z'],['America/New_York','2026-12-30T04:00:00Z']]){
   const b=child(tz,{now,reverse:true,mode:'anterior',route:true});assert.equal(b.week,a.week);assert.deepEqual(b.review,a.review);assert.ok(b.unchanged&&b.identity)
  }
  assert.ok(a.unchanged&&a.identity);assert.equal(JSON.parse(a.week).start,'2026-12-30');
 });
 test('per-profile zone is a real synchronized input; DST and civil weekdays do not depend on host zone',()=>{
  const a=child('UTC',{zone:'Asia/Tokyo',now:'2026-12-30T20:00:00Z'});
  const b=child('America/Sao_Paulo',{zone:'Asia/Tokyo',now:'2026-12-30T20:00:00Z',reverse:true});
  assert.equal(a.week,b.week);assert.equal(JSON.parse(a.week).start,'2026-12-31');
  const r=harness();
  assert.equal(r("weekCivilEpoch('America/New_York','2026-03-09',0)-weekCivilEpoch('America/New_York','2026-03-08',0)"),23*3600000);
  assert.equal(r("weekCivilEpoch('America/New_York','2026-11-02',0)-weekCivilEpoch('America/New_York','2026-11-01',0)"),25*3600000);
  assert.equal(r("weekCivilDate('Asia/Tokyo','2026-12-31').getDay()"),4);
 });
 test('same row count but changed evidence is a real versioned input; meta and unrelated cards are not',()=>{
  const r=harness();assert.ok(r(`var w0=weekly(),sig0=plan().week.sig;
   plan().studyGoalMinutes=90;plan().focusHistory[0].credit9530='irrelevant-legacy-credit';state.cards.push({id:'topic-00',q:'x',a:'y'});weekly()===w0&&plan().week.sig===sig0`));
  assert.ok(r(`state.logs[0].ok=11;var raw=JSON.stringify(state.logs),next=weekly(),sig=plan().week.sig;
   sig!==sig0&&JSON.stringify(state.logs)===raw&&weekly()===next`));
 });
 test('legacy synchronized route untouched on first access; real later edit generates canonical route',()=>{
  const r=harness();assert.ok(r(`weekly();plan().week.sig=JSON.stringify(['week23-revisoes',false]);var previous=plan().week,raw=JSON.stringify(state);weekly();
   plan().week===previous&&JSON.stringify(state)===raw`));
  assert.ok(r("state=structuredClone(state);plan().stages['topic-04']=2;weekly();JSON.parse(plan().week.sig)[0]==='week24-canonical'"));
 });
 test('pending isolated review and live bound timer remain byte-for-byte untouched',()=>{
  const r=harness();assert.ok(r(`weekly();plan().week.sig=JSON.stringify(['week23-revisoes',false]);var p=plan(),w=p.week;
   var payload={group:'week',identity:syncReviewIdentity(state),base:{root:{},plans:[{week:w}]},alternatives:[{root:{},plans:[{week:w}]},{root:{},plans:[{week:structuredClone(w)}]}]};
   state.syncReviews=[{id:weekInputHash(JSON.stringify(payload)),kind:'capture',payload,provisional:0}];
   var raw=JSON.stringify(state);weekly()===w.days&&JSON.stringify(state)===raw`));
  assert.ok(r(`delete state.syncReviews;p.timer={id:w.days[0].slots[0].id,date:w.start,ms:1000,since:clock,block:{sig:w.sig,index:0,key:focusSlotKey(w.days[0].slots[0])}};
   var raw2=JSON.stringify(state);weekly()===w.days&&JSON.stringify(state)===raw2`));
 });
 test('day rollover is explicit; backward clock never rewinds a stored week; hash matches SHA-256',()=>{
  const r=harness();assert.ok(r(`weekly();var before=plan().week;clock=Date.parse('2026-12-31T02:30Z');weekly();plan().week===before`));
  assert.ok(r(`clock=Date.parse('2026-12-31T03:00Z');weekly();var next=plan().week;next.start==='2026-12-31'&&next!==before`));
  assert.ok(r(`clock=Date.parse('2026-12-30T12:00Z');weekly();plan().week===next`));
  for(const text of ['','abc','Planejamento São Paulo','a'.repeat(1000)])assert.equal(r('weekInputHash('+JSON.stringify(text)+')'),crypto.createHash('sha256').update(text).digest('hex'));
 });
 test('explicit prior route and ordered syllabus remain actual inputs, not arbitrary transport order',()=>{
  const r=harness();assert.ok(r(`weekly();var sig=plan().week.sig;plan().ids.reverse();weekly();plan().week.sig!==sig`));
 });
}
