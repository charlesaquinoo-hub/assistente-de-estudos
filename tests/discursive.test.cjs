'use strict';
// Real app functions, synthetic records. No account, Drive or production I/O.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(){
 const h=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),source=h.split('<script>').pop().split('</script>')[0];
 const el=new Proxy(function(){return el},{get:(o,k)=>k===Symbol.iterator?function*(){}:o[k]??el});el.querySelector=()=>el;
 const c=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}}});
 const r=s=>vm.runInContext(s,c);
 r('var window=globalThis,self=globalThis;');r(fs.readFileSync(path.join(__dirname,'../mentor.js'),'utf8'));r(source.split('\ninitStorage();')[0]);
 r(`state=legacyInitial();var p=Mentor.update26(state),items=syllabusTopics(),t=items.find(t=>p.examRules.discursive.groups.includes(t.group)),sid='10000000-0000-4000-8000-000000000001',sid2='10000000-0000-4000-8000-000000000002',a='20000000-0000-4000-8000-000000000001',b='20000000-0000-4000-8000-000000000002',c='20000000-0000-4000-8000-000000000003',d=localDay('2027-03-01'),at=+localDay('2027-02-27');
 var f={id:t.id,sessionId:sid,date:'2027-02-27',ended:at,ms:1800000,discursive:true};
 var g={id:t.id,sessionId:sid2,date:'2027-02-27',ended:at+1000,ms:1200000,discursive:true};
 var grade=(session,score,parents=[],when=at+10000,source='external',max=30)=>({session,at:when,parents,produced:true,corrected:true,comparable:true,issues:['technical'],score,max,source});`);
 return r;
}
const j=x=>JSON.parse(x);
test('discursiva: só sessões realmente gravadas deste objetivo, nem timer, marca da Semana, prática ou tempo futuro',()=>{
 const r=app();r(`p.focusHistory=[f,{...g,discursive:false},{...g,ended:+localDay('2027-04-01')},{...g,id:'outside'},{...g,pending:true},{...g,date:'2027-02-30'},{...g,date:'2027-03-20'}];
 p.timer={id:t.id,sessionId:sid2,ms:3600000,since:0,block:{discursive:true}};
 p.week={days:[{date:'2027-02-28',slots:[{id:t.id,done:true,min:90,discursive:true}]}]};
 var before=JSON.stringify(state),s=discursiveSummary(p,d)`);
 assert.deepEqual(j(r('JSON.stringify([s.rows.length,s.minutes,s.produced,s.corrected,s.graded.length,JSON.stringify(state)===before])')),[1,30,0,0,0,true]);
});
test('discursiva: nota e competências registradas são independentes de 10/766, 167/200 e tempo',()=>{
 const r=app();r(`p.focusHistory=[f,g];p.stages=Object.fromEntries(items.slice(0,10).map(t=>[t.id,2]));state.logs=[{id:items[0].id,time:at,n:200,ok:167,fresh:true}];
 var before=JSON.stringify([state.logs,p.focusHistory,p.stages,p.week]),base=getGlobalCoverageSummary();
 p.discursiveAssessments={[a]:grade(sid,12),[b]:grade(sid2,18,[],at+12000)};
 var s=discursiveSummary(p,d),after=getGlobalCoverageSummary(),html=discursiveHistoryPanel(p,d)`);
 assert.deepEqual(j(r('JSON.stringify([base.progress.done,base.progress.n,base.all.ok,base.all.n,after.progress.done,after.progress.n,after.all.ok,after.all.n])')),[10,766,167,200,10,766,167,200]);
 assert.ok(r('before===JSON.stringify([state.logs,p.focusHistory,p.stages,p.week])'));
 assert.deepEqual(j(r('JSON.stringify([s.rows.length,s.minutes,s.produced,s.corrected,s.latest.score,s.prior.score])')),[2,50,2,2,18,12]);
 assert.match(r('html'),/Precisão técnica/);assert.match(r('html'),/12\/30.*18\/30/);assert.match(r('html'),/independente das questões objetivas/);
 assert.ok(r('validate(structuredClone(state)).plans[state.active].discursiveAssessments[a].score===12'));
});
test('discursiva: validação bloqueia nota sem correção, acima da escala, origem inválida e ligação cíclica',()=>{
 const r=app();r('var x=grade(sid,10),valid={[a]:x}');
 assert.ok(r('validDiscursiveAssessments(valid)'));
 for(const patch of ["{score:31}","{score:-1}","{corrected:false}","{produced:false}","{source:'invented'}","{max:0}","{issues:['invalid']}","{parents:[b]}"]){
  assert.equal(r("validDiscursiveAssessments({[a]:{...x,..."+patch+"}})"),false,patch);
 }
 assert.equal(r('validDiscursiveAssessments({[a]:grade(sid,10,[b]),[b]:grade(sid,15,[a])})'),false);
 assert.equal(r('validDiscursiveAssessments({[a]:grade(sid,10),[b]:grade(sid2,15,[a])})'),false);
 assert.throws(()=>r('p.discursiveAssessments={[a]:{...x,score:31}};validate(state)'),/Avaliações de discursiva inválidas/);
});
test('discursiva: dois aparelhos offline acrescentam avaliações independentes, sem alterar identidade nem escolher silenciosamente',()=>{
 const r=app();r(`p.focusHistory=[f];p.stages={[t.id]:1};p.discursiveAssessments={[a]:grade(sid,12)};
 var base=structuredClone(state),left=structuredClone(base),right=structuredClone(base);
 left.plans[base.active].discursiveAssessments[b]=grade(sid,13,[a],at+15000);
 right.plans[base.active].discursiveAssessments[c]=grade(sid,14,[a],at+16000);
 var merged=driveMerge(base,left,right),q=merged.plans[merged.active],s=discursiveSummary(q,d)`);
 assert.deepEqual(j(r('JSON.stringify([Object.keys(q.discursiveAssessments).length,s.rows[0].tips.length,s.graded.length,s.produced,s.minutes])')),[3,2,0,0,30]);
 assert.ok(r('equalStudy(q.focusHistory,p.focusHistory)&&equalStudy(q.stages,p.stages)&&equalStudy(merged.logs,state.logs)'));
 assert.ok(r('equalStudy(merged,driveMerge(base,right,left))&&validDiscursiveAssessments(q.discursiveAssessments)'));
 assert.throws(()=>r("var collided=structuredClone(right);collided.plans[base.active].discursiveAssessments[b]=grade(sid,16,[a]);driveMerge(base,left,collided)"),/Mesmo registro de discursiva/);

 assert.match(r('discursiveHistoryPanel(q,d)'),/Avaliações simultâneas preservadas/);
 r(`var next='20000000-0000-4000-8000-000000000004';q.discursiveAssessments[next]=grade(sid,15,[b,c],at+18000);s=discursiveSummary(q,d)`);
 assert.deepEqual(j(r('JSON.stringify([s.rows[0].events.length,s.rows[0].tips.length,s.latest.score,s.minutes])')),[4,1,15,30]);
});
test('discursiva: não comparar fontes, escalas ou dificuldades distintas; não atribuir nota a sessão sem vínculo',()=>{
 const r=app();r(`p.focusHistory=[f,g];p.discursiveAssessments={[a]:grade(sid,12,[],at+10000,'auto'),[b]:grade(sid2,18),[c]:grade('10000000-0000-4000-8000-000000000003',30)};
 var s=discursiveSummary(p,d)`);
 assert.ok(r('s.latest.score===18&&s.prior===null&&s.unlinked===1&&s.graded.length===2'));
});
test('discursiva: 30 min em dia apertado, 60 com produção/correção e 90 somente com evidência externa insuficiente perto da prova',()=>{
 const r=app();r(`var cycle=Mentor.cycle(p,d);function budget(m){return Mentor.writingBudget(p,cycle,Mentor.dayFit(m,cycle.phase),m,0,0,+d)}`);
 assert.deepEqual(j(r('JSON.stringify([budget(30),budget(60),budget(180),budget(240),budget(480)])')),[30,30,60,60,60]);
 r('p.focusHistory=[f];p.discursiveAssessments={[a]:grade(sid,12)}');
 assert.deepEqual(j(r('JSON.stringify([budget(180),budget(240),budget(480)])')),[60,60,90]);
 assert.equal(r('Mentor.writingBudget(p,cycle,Mentor.dayFit(480,cycle.phase),480,2,120,+d)'),30);
 assert.equal(r('cycle={...cycle,today:"2027-01-01"};budget(480)'),60);
});
test('discursiva: agenda respeita capacidade e prova, são sugestões; estudo comum não quita treino',()=>{
 const r=app();r(`var cfg={minutes:Array(7).fill(180),block:30,auto:true},date=dayKey(d);
 p.focusHistory=[{...f,discursive:false,date,ended:+d-60000}];
 var before=JSON.stringify(state),prior=[{date,slots:[{id:t.id,discursive:true,min:30,done:false}]}];
 var w=makeWeek(d,prior,null,{cfg}),slots=w.flatMap(x=>x.slots.filter(s=>s.discursive))`);
 assert.ok(r('slots.length===1&&slots[0].min===60&&JSON.stringify(state)===before'));
 assert.ok(r('w.every(day=>day.slots.reduce((n,s)=>n+s.min,0)<=180&&day.slots.filter(Mentor.isHighSlot).length<=2)'));
 r('p.focusHistory=[{...f,date,ended:+d-60000}];w=makeWeek(d,[],null,{cfg});');
 assert.ok(r('!w.some(x=>x.slots.some(s=>s.discursive))'));
});


test('discursiva: shell novo com Mentor legado usa reserva anterior segura sem interromper agenda',()=>{
 const r=app();
 r(`var cfg={minutes:Array(7).fill(180),block:30,auto:true};Mentor.writingBudget=undefined;
  var before=JSON.stringify(state),w=makeWeek(d,[],null,{cfg}),slots=w.flatMap(x=>x.slots.filter(s=>s.discursive))`);
 assert.ok(r('slots.length===1&&slots[0].min===30&&JSON.stringify(state)===before'));
 assert.ok(r('w.every(day=>day.slots.reduce((n,s)=>n+s.min,0)<=180)'));
});

// Include the last capacity limiter installed after startup by the browser.
function schedulingApp(){
 const r=app(),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 const start=source.indexOf('window.hybridLimit=');
 assert.ok(start>0);r(source.slice(start,source.indexOf('\n};',start)+3));
 r("var Clock=Date,now=+new Date('2027-01-01T15:00:00Z');Date=class extends Clock{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}");
 return r;
}
test('V5.1.1 • 28 dias móveis com estudo objetivo diário sem quitar, acumular ou empurrar a discursiva',()=>{
 const r=schedulingApp();
 const result=j(r(`JSON.stringify((()=>{
  p.capacity={auto:true,minutes:[180,240,240,240,240,360,300],block:60};
  p.focusHistory=[];const due=[],problems=[],first=+new Date();
  const facts=()=>JSON.stringify([p.focusHistory,p.stages,p.discursiveAssessments,state.logs,p.timer]);
  for(let i=0;i<28;i++){
   now=first+i*86400000;
   const raw=facts(),route=weekly(),today=route[0],dates=route.filter(d=>d.slots.some(s=>s.discursive));
   const expected=dayKey(dayPlus(new Date(),(7-i%7)%7));
   if(dates.length!==1||dates[0].date!==expected||JSON.stringify(weekly())!==JSON.stringify(route)||facts()!==raw)problems.push(i);
   const writing=today.slots.filter(s=>s.discursive);
   if(writing.length)due.push([i,writing.length,writing[0].min]);
   const slot=today.slots.find(s=>!s.review&&!s.discursive&&!s.mixed);
   if(!slot||today.slots.reduce((n,s)=>n+s.min,0)>p.capacity.minutes[new Date().getDay()])throw Error('capacidade '+i);
   p.focusHistory.push({id:writing[0]?.id||slot.id,ms:1800000,date:today.date,ended:now-1,activity:'theory'});
   if(writing.length&&!weekly()[0].slots.some(s=>s.discursive))problems.push('objetiva quitou '+i);
   if(syncReviewPending(state).length)problems.push('sincronização '+i);
  }
  return {due,problems,days:p.focusHistory.length};
 })())`));
 assert.deepEqual(result,{due:[0,7,14,21].map(i=>[i,1,60]),problems:[],days:28});
});
test('V5.1.1 • reservas chegam a Hoje com limitador real, cronômetro, correção, parte e decisão preservados',()=>{
 const r=schedulingApp();
 r(`var cfg={auto:true,minutes:Array(7).fill(30),block:60},slots=()=>makeWeek(d,[],null,{cfg})[0].slots,writing=()=>slots().filter(s=>s.discursive).map(s=>s.min)`);
 assert.equal(r('JSON.stringify(writing())'),'[30]');
 assert.equal(r('cfg.minutes.fill(180);JSON.stringify(writing())'),'[60]');
 r(`cfg.minutes.fill(480);p.focusHistory=[{...f,ended:at-7*86400000,date:'2027-02-20'}];p.discursiveAssessments={[a]:grade(sid,10)};var raw=JSON.stringify(state)`);
 assert.equal(r('JSON.stringify(writing())'),'[90]');
 assert.ok(r('JSON.stringify(state)===raw'));
 r(`var prior=makeWeek(d,[],null,{cfg}),part=prior[0].slots.find(s=>s.discursive);part.partId=sid2;part.min=25;
 var remain=makeWeek(d,prior,null,{cfg}).flatMap(d=>d.slots.filter(s=>s.discursive))`);
 assert.ok(r('remain.length===1&&remain[0].partId===sid2&&remain[0].min===25'));
 r(`p.week={start:dayKey(d),days:prior};p.timer={id:part.id,sessionId:sid2,ms:12345,since:0,date:dayKey(d),block:{discursive:true}};raw=JSON.stringify(state)`);
 assert.ok(r('weekly()===prior&&JSON.stringify(state)===raw'));
 r('delete p.timer;delete p.week;cfg.minutes.fill(30);p.dayChange={date:"2027-02-28",minutes:0,resume:true,order:[t.id]}');
 assert.ok(r('var w=makeWeek(d,[],null,{cfg});w[0].slots.some(s=>s.id===t.id&&s.resumed&&!s.discursive)&&w[1].slots.some(s=>s.discursive)'));
});
test('V5.1.1 • mesmos 60 min em uma ou quatro sessões, duas evidências e uma visita diária à manutenção',()=>{
 const r=app();
 r(`var same=items.filter(x=>x.group===t.group).slice(0,10);
 p.stages={[same[0].id]:2};p.priorityConfig={...p.priorityConfig,mode:'adaptive'};
 var study=same[1].id,other=same[2].id;
 state.logs=[{id:study,time:at+1,n:10,ok:7,fresh:true},{id:study,time:at+2,n:10,ok:8,fresh:true}];
 function trial(n){
  p.focusHistory=Array.from({length:n},(_,i)=>({id:study,date:f.date,ended:at+3600000*(i+1)/n,ms:3600000/n,activity:'theory'}));
  const before=JSON.stringify(state),ctx=planningContext(same,p,+d),e=ctx.entries.get(study);
  const order=adaptiveRank(same,null,null,60,ctx).map(t=>t.id);
  return JSON.stringify([ctx.counts.get(study),ctx.distributionEffort.length,ctx.distributionEffort[0].min,e.performance.n,e.performance.ok,order,JSON.stringify(state)===before]);
 }`);
 const one=j(r('trial(1)')),four=j(r('trial(4)'));
 assert.deepEqual(four,one);assert.deepEqual(one.slice(0,5),[1,1,60,20,15]);assert.equal(one[6],true);
 r(`p.focusHistory.push({...f,id:study},{...f,id:study,discursive:false,review:true},{...f,id:study,discursive:false,cardsOnly:true},{...f,id:study,pending:true,discursive:false},
 {...f,id:other,discursive:false},{...f,id:study,discursive:false,date:'2027-02-28',ended:at+86400000,ms:600000,dailyMs:{'2027-02-27':180000,'2027-02-28':420000}});
 var ctx=planningContext(same,p,+d)`);
 assert.deepEqual(j(r('JSON.stringify([ctx.counts.get(study),ctx.counts.get(other),ctx.distributionEffort.filter(x=>x.id===study).map(x=>x.min).sort((a,b)=>a-b)])')),[2,1,[7,63]]);
});
test('V5.1.1 • Analista distingue origem válida, incompatível, desconhecida, Auditor e zero conhecido',()=>{
 const r=app();
 r(`var same=items.filter(x=>x.subject===t.subject).slice(0,8),samples=[
  [9,'ATRFB · série A'],[3,'ATRFB · série A'],[0,'ATRFB · série A'],[99,'AFRFB · Auditor Fiscal'],[91,'Amostra sem confirmação'],[75,'ATRFB · série A','Inglês técnico incompatível'],[80,'SEFAZ · cargo próprio'],[null,'']];
 p.incidence=Object.fromEntries(same.map((x,i)=>[x.id,{value:samples[i][0],source:samples[i][1],sampleGroup:samples[i][2]||x.subject,scope:'materia',priority:1}]));
 var before=JSON.stringify(state),ctx=planningContext(items,p,+d),es=same.map(x=>ctx.entries.get(x.id))`);
 assert.deepEqual(j(r('JSON.stringify(es.map(e=>e.inc))')),[9,3,0,null,null,null,null,null]);
 assert.ok(r('es.slice(3).every(e=>!e.sample&&e.examPercent===null&&topicPriority(e,ctx,p)===0)&&es[0].sample===es[1].sample'));
 assert.equal(r('studyTopicOrder([es[1],es[0]],p,ctx)[0].inc'),9);
 assert.match(r('labWhy(same[0],ctx,{})'),/ATRFB · série A/);
 assert.match(r('labWhy(same[3],ctx,{})'),/outro cargo.*Só consulta.*Incidência desconhecida/);
 assert.match(r('labWhy(same[7],ctx,{})'),/Incidência desconhecida.*rodízio.*contatos.*ordem do programa/i);
 assert.ok(r('before===JSON.stringify(state)'));
});

test('V5.1.1 • 30 min diários permitem retomar saldo de escrita e uma escolha explícita sem duplicação',()=>{
 const r=schedulingApp();
 r(`var cfg={auto:true,minutes:Array(7).fill(30),block:60},queue=[{id:t.id,min:15,discursive:true,requested:true}];
 var resumed=makeWeek(d,[],null,{cfg,queue}),offers=resumed.flatMap(x=>x.slots.filter(s=>s.discursive))`);
 assert.ok(r('!queue.length&&offers.length===1&&offers[0].id===t.id&&offers[0].min===15&&offers[0].requested&&offers[0].recovered'));
 assert.ok(r(`var choice=[{date:dayKey(d),slots:[{id:t.id,min:30,discursive:true,requested:true,done:false}]}];
 var selected=makeWeek(d,choice,null,{cfg});JSON.stringify(selected[0].slots)===JSON.stringify(choice[0].slots)&&selected.slice(1).every(day=>!day.slots.some(s=>s.discursive))`));
});
test('V5.1.1 • aparelhos offline somam sessões reais no mesmo assunto sem misturar previsão, escrita e acertos',()=>{
 const r=schedulingApp();
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 r(html.slice(html.indexOf(' function canonicalFocusOrder('),html.indexOf(' function pausedBankUnion(')));
 r(`p.focusHistory=[];weekly();var id=t.id,base=structuredClone(state),left=structuredClone(base),right=structuredClone(base);
 for(const [x,sessionId,minutes] of [[left,sid,15],[right,sid2,45]]){
  state=x;plan().focusHistory=[{id,ms:minutes*60000,ended:now-minutes,date:'2027-01-01',sessionId}];
  weekly();
 }
 state=mergeCloudHistory(base,left,right,true);var joined=plan(),ctx=planningContext(items,joined,now);
 var before=JSON.stringify([joined.focusHistory,state.logs,joined.stages,joined.discursiveAssessments]);weekly();`);
 assert.ok(r('ctx.counts.get(id)===1&&ctx.distributionEffort.length===1&&ctx.distributionEffort[0].min===60'));
 assert.ok(r('joined.focusHistory.length===2&&syncReviewPending(state).length===0&&before===JSON.stringify([joined.focusHistory,state.logs,joined.stages,joined.discursiveAssessments])'));
});
