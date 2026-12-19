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

test('Planejador reserva uma revisão no próximo dia disponível sem furar o orçamento',()=>{
 const r=app();
 const result=r(`var d=localDay('2026-12-21'),p=plan(),id=studyItems()[0].id;
 p.focusHistory=[{id,ms:30*60000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
 var before=JSON.stringify(state),w=makeWeek(d,[],null,{cfg:{minutes:[0,0,60,60,60,60,60],block:30}});
 JSON.stringify({first:w[0].slots.length,second:w[1].slots.filter(s=>s.review),total:w[1].slots.reduce((n,s)=>n+s.min,0),
 checks:w.slice(2).flatMap(d=>d.slots).filter(s=>s.review).length,unchanged:before===JSON.stringify(state),id})`);
 const x=JSON.parse(result);
 assert.equal(x.first,0);assert.equal(x.second.length,1);assert.equal(x.second[0].id,x.id);
 assert.equal(x.total,60);assert.equal(x.checks,0);assert.equal(x.unchanged,true);
});

test('cartões feitos e revisões manuais sincronizadas impedem nova revisão no mesmo dia',()=>{
 const r=app();
 assert.ok(r(`var d=localDay('2026-12-21'),p=plan(),id=studyItems()[0].id,c={minutes:Array(7).fill(60),block:30};
 p.focusHistory=[{id,ms:30*60000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
 state.reviewDays=[{id,day:'2026-12-21'}];var a=makeWeek(d,[],null,{cfg:c});
 state.reviewDays=[];recordStudyReview(p,id,'2026-12-21',true);
 var restored=validate(JSON.parse(JSON.stringify(state)));
 var b=makeWeek(d,[],null,{cfg:c});
 !a[0].slots.some(s=>s.review)&&!b[0].slots.some(s=>s.review)&&restored.plans[restored.active].studyReviewDays[id]['2026-12-21']`));
});
test('uma revisão não realizada não vira reposição de teoria',()=>{
 const r=app();
 assert.equal(r("var p=plan(),id=studyItems()[0].id;p.week={days:[{date:'2026-12-21',slots:[{id,min:5,review:true,done:false}]}]};Mentor.overdue(p,'2026-12-22').length"),0);
});
