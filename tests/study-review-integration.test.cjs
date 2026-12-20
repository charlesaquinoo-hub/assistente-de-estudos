'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(file='index.html'){
 const html=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
 const source=html.split('<script>').pop().split('</script>')[0];
 new vm.Script(source);
 const el=new Proxy(function(){return el},{get:(obj,k)=>k===Symbol.iterator?function*(){}:obj[k]??el});
 el.querySelector=k=>["#mAI","#toggleCourses","#post26","#restDays","#resumeHint","#saveRest"].includes(k)?{}:el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}},FormData:class{*[Symbol.iterator](){yield* Object.entries({unit:'30',reserve:'20',deadline:'',start:'',end:'',part0:'',part1:'',part2:''});for(let i=0;i<7;i++)yield ['day'+i,'60']}}});
 const run=s=>vm.runInContext(s,ctx);
 run('var window=globalThis,self=globalThis;');
 run(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 run(source.split('\ninitStorage();')[0]);
 if(file==='index.html')run('state=legacyInitial()');
 return run;
}

test('revisão de ontem aparece mesmo no dia livre sem reservar minutos do plano',()=>{
 const r=app();
 const x=JSON.parse(r(`var d=localDay('2026-12-21'),p=plan(),items=studyItems(),id=items[0].id;
 p.capacity={minutes:[0,0,60,60,60,60,60],block:30};
 p.focusHistory=[{id,ms:30*60000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
 var before=JSON.stringify(state),w=makeWeek(d,[],null,{cfg:p.capacity});
 var initial=dailyReviewRoute(p,items,[],'2026-12-21',null);
 var unchanged=before===JSON.stringify(state);deferReview(p,id,'2026-12-21');
 JSON.stringify({first:w[0].slots.length,second:w[1].slots.some(s=>s.review),total:w[1].slots.reduce((n,s)=>n+s.min,0),
 initial:initial.first[0]?.topic.id,skipped:dailyReviewRoute(p,items,[],'2026-12-21',null).first.length,
 resumed:dailyReviewRoute(p,items,[],'2026-12-22',null).first[0]?.topic.id,unchanged,id})`));
 assert.equal(x.first,0);assert.equal(x.second,false);assert.equal(x.total,60);
 assert.equal(x.initial,x.id);assert.equal(x.skipped,0);assert.equal(x.resumed,x.id);assert.equal(x.unchanged,true);
});

test('a revisão anterior entra no próprio bloco e não duplica o lembrete de ontem',()=>{
 const r=app();
 assert.ok(r(`var p=plan(),items=studyItems(),a=items[0],b=items.find(t=>t.subject===a.subject&&t.id!==a.id);
 p.focusHistory=[{id:a.id,ms:60000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
 var x=dailyReviewRoute(p,items,[],'2026-12-21',b);
 recordStudyReview(p,a.id,'2026-12-21',true);
 x.prior.id===a.id&&x.first.length===0&&!dailyReviewRoute(p,items,[],'2026-12-21',b).prior`));
});

test('cronômetro da revisão opcional registra apenas o tempo real e nunca conclui teoria',async()=>{
 const r=app();
 assert.ok(r(`persist=async()=>{};var p=plan(),id=studyItems()[0].id,reviewDate=dayKey(new Date());
 startFocus(id,true,null,0,true);p.timer.since=0;p.timer.ms=123000;timerAction('timerFinish');
 p.focusHistory.length===1&&p.focusHistory[0].ms===123000&&p.focusHistory[0].review
   &&!p.studyReviewDays?.[id]?.[reviewDate]&&!p.focusHistory[0].reviewDone&&!p.stages?.[id]&&!p.timer`));
});

test('cartões não quitam lembrete; confirmação manual sincronizada quita',()=>{
 const r=app();
 assert.ok(r(`var d=localDay('2026-12-21'),p=plan(),id=studyItems()[0].id,c={minutes:Array(7).fill(60),block:30};
 p.focusHistory=[{id,ms:30*60000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
 state.reviewDays=[{id,day:'2026-12-21'}];var a=makeWeek(d,[],null,{cfg:c});
 var before=dailyReviewRoute(p,studyItems(),[],'2026-12-21',null);
 state.reviewDays=[];recordStudyReview(p,id,'2026-12-21',true);
 var restored=validate(JSON.parse(JSON.stringify(state)));
 var b=makeWeek(d,[],null,{cfg:c});
 before.first.some(x=>x.topic.id===id)&&!a[0].slots.some(s=>s.review)&&!b[0].slots.some(s=>s.review)&&restored.plans[restored.active].studyReviewDays[id]['2026-12-21']`));
});
test('uma revisão não realizada não vira reposição de teoria',()=>{
 const r=app();
 assert.equal(r("var p=plan(),id=studyItems()[0].id;p.week={days:[{date:'2026-12-21',slots:[{id,min:5,review:true,done:false}]}]};Mentor.overdue(p,'2026-12-22').length"),0);
});
