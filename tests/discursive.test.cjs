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
