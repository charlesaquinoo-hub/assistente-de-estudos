'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(){
 const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
 const el=new Proxy(function(){return el},{get:(o,k)=>k===Symbol.iterator?function*(){}:o[k]??el});
 el.querySelector=k=>['#mAI','#toggleCourses','#post26','#restDays','#resumeHint','#saveRest'].includes(k)?{}:el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}},FormData:class{}});
 const run=s=>vm.runInContext(s,ctx);
 run('var window=globalThis,self=globalThis;');
 run(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 run(html.split('<script>').pop().split('</script>')[0].split('\ninitStorage();')[0]);
 run(`state=initial();var RealDate=Date,clock=+localDay('2026-12-28');
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 newPlan();onSave({get:k=>({name:'Semana fictícia',subjects:Array.from({length:30},(_,i)=>'Matéria '+i+' | Assunto '+i).join('\\n'),journey:'new'})[k],getAll:()=>[]});
 var p=plan(),items=studyItems();p.capacity={auto:false,minutes:Array(7).fill(120),block:30};`);
 return run;
}
test('Semana: 30 é sugestão, meta pessoal é independente de disponibilidade e bloco',()=>{
 const r=app();
 assert.ok(r(`var w=weekly(),base=weekTimePlan(p,w),text=weekView();
 base.goal.minutes===30&&!base.goal.personal&&base.available===840&&base.lessons===14&&base.rows.every(x=>x.lessons===2)
 &&!p.studyGoalMinutes&&text.includes('Sugestão padrão (nenhuma meta pessoal definida)')&&text.includes('14 aulas médias')`));
 assert.ok(r(`p.studyGoalMinutes=75;var personal=weekTimePlan(p,w),roundtrip=validate(JSON.parse(JSON.stringify(state)));
 personal.goal.personal&&personal.goal.minutes===75&&personal.available===840&&personal.lessons===14&&roundtrip.plans[roundtrip.active].studyGoalMinutes===75
 &&weekView().includes('75 min/dia')&&weekView().includes('Sua meta pessoal')&&scheduleConfig().block===30`));
 assert.ok(r(`p.capacity.minutes=[0,49,50,99,100,120,0];delete p.week;
 var changed=weekTimePlan(p,weekly());changed.available===418&&changed.lessons===6&&changed.goal.minutes===75`));
 assert.throws(()=>r('p.studyGoalMinutes=-1;validate(state)'),/Meta pessoal inválida/);
});
test('Semana: definição da meta e estudo em aparelho diferente fazem merge sem perder histórico',()=>{
 const r=app();
 assert.ok(r(`var base=JSON.parse(JSON.stringify(state)),l=JSON.parse(JSON.stringify(base)),r=JSON.parse(JSON.stringify(base));
 l.plans[l.active].studyGoalMinutes=80;
 r.plans[r.active].focusHistory=[{id:items[0].id,ms:60000,date:dayKey(new Date()),ended:Date.now()}];
 var merged=validate(driveMerge(base,l,r));merged.plans[merged.active].studyGoalMinutes===80
 &&merged.plans[merged.active].focusHistory.length===1&&merged.plans[merged.active].focusHistory[0].ms===60000
 &&!base.plans[base.active].studyGoalMinutes`));
});
test('Semana: enxurrada conserva estudo novo, orçamento, prioridade e pendências além de 35 dias',()=>{
 const r=app();
 const result=JSON.parse(r(`p.focusHistory=items.map((t,i)=>({id:t.id,ms:1800000,date:i===0?'2026-10-01':dayKey(dayPlus(new Date(),-6-i)),ended:+localDay(i===0?'2026-10-01':dayKey(dayPlus(new Date(),-6-i)))}));
 p.studyReviewDays=Object.fromEntries(items.slice(1,4).map(t=>[t.id,{'2026-12-24':true}]));
 var before=JSON.stringify(p.focusHistory),evidence=JSON.stringify(p.studyReviewDays),w=weekly(),projection=weekReviewPlan(p,w),queue=activeReviewQueue(p,items,w,dayKey(new Date()));
 var assignments=w.flatMap((d,i)=>[...d.slots.filter(s=>s.review).map(s=>s.id),...projection.rows[i].extra.map(s=>s.id)]);
 var rows=w.map((d,i)=>({date:d.date,novo:d.slots.filter(s=>!s.review).reduce((a,s)=>a+s.min,0),revisoes:projection.rows[i].used,extras:projection.rows[i].extra.reduce((a,s)=>a+s.min,0),cap:projection.rows[i].cap,capacity:projection.rows[i].capacity}));
 JSON.stringify({rows,queue:queue.length,assigned:assignments.length,unique:new Set(assignments).size,pending:projection.pending.length,pendingIds:projection.pending.map(x=>x.id),assignees:assignments,oldest:items[0].id,first:projection.rows.find(x=>x.extra.length)?.extra[0]?.id,unchanged:before===JSON.stringify(p.focusHistory)&&evidence===JSON.stringify(p.studyReviewDays),next:weekReviewPlan(p,w).rows.map(x=>x.extra.map(y=>y.id))})`));
 assert.equal(result.queue,30);assert.equal(result.assigned,result.unique);
 assert.equal(result.assigned+result.pending,30);assert.ok(result.pending>0);
 assert.equal(result.first,result.oldest);
 assert.ok(result.rows.every(d=>d.novo>=90&&d.revisoes+d.extras<=d.cap&&d.revisoes+d.extras<d.novo&&d.novo+d.revisoes<=d.capacity));
 assert.equal(new Set([...result.assignees,...result.pendingIds]).size,30);assert.ok(result.unchanged);
 assert.ok(result.next.flat().length>1);
 console.log('Semana — prova numérica',JSON.stringify({queue:result.queue,allocated:result.assigned,deferred:result.pending,rows:result.rows}));
});
test('Semana: zero disponibilidade não inventa aulas ou tempo, mesmo com revisão vencida',()=>{
 const r=app();
 assert.ok(r(`p.capacity.minutes.fill(0);p.focusHistory=[{id:items[0].id,ms:1800000,date:'2026-10-01',ended:+localDay('2026-10-01')}];
 var w=weekly(),time=weekTimePlan(p,w),rev=weekReviewPlan(p,w);
 time.available===0&&time.lessons===0&&time.goal.minutes===30&&!time.goal.personal&&!p.studyGoalMinutes
 &&w.every(d=>d.slots.length===0)&&rev.rows.every(d=>d.cap===0&&!d.extra.length)&&rev.pending.length===1&&rev.pending[0].id===items[0].id
 &&p.focusHistory.length===1&&!p.studyReviewDays`));
});
test('Semana: excedente reaparece na semana seguinte e registro antigo não some',()=>{
 const r=app();
 assert.ok(r(`p.focusHistory=items.map((t,i)=>({id:t.id,ms:1800000,date:'2026-10-01',ended:+localDay('2026-10-01')}));
 var before=JSON.stringify(p.focusHistory),days=weekly(),first=weekReviewPlan(p,days);
 var priorPending=first.pending.map(x=>x.id),priorPlanned=first.rows.flatMap(x=>x.extra.map(y=>y.id));
 first.rows.forEach(d=>d.extra.forEach(s=>recordStudyReview(p,s.id,d.date,true)));
 clock=+dayPlus(new Date(),7);var next=weekly(),after=weekReviewPlan(p,next);
 var nextAssigned=next.flatMap((d,i)=>[...d.slots.filter(s=>s.review).map(s=>s.id),...after.rows[i].extra.map(s=>s.id)]);
 var all=new Set([...nextAssigned,...after.pending.map(x=>x.id)]);
 priorPending.length===16&&priorPlanned.length===14&&priorPending.every(id=>all.has(id))
 &&nextAssigned.length===new Set(nextAssigned).size&&priorPending.some(id=>nextAssigned.includes(id))
 &&JSON.stringify(p.focusHistory)===before&&Object.keys(p.studyReviewDays).length===14`));
});
