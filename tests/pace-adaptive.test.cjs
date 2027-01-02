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
 if(file==='index.html')run('state=initial()');
 return run;
}

function setup(lines='Inglês\nHistória | Idade Média\nHistória | Renascimento\nDesenho'){
 const r=app();
 r(`var d=localDay('2026-12-21');
 function create(name,subjects,journey='new'){
   newPlan();onSave({get:k=>({name,subjects,journey})[k],getAll:()=>[]});
 }
 create('Desenvolvimento pessoal',${JSON.stringify(lines)});
 var p=plan(),items=studyItems(),cfg={minutes:Array(7).fill(30),block:30,auto:true};
 function week(){return makeWeek(d,[],null,{cfg})}
 function ctx(){return planningContext(studyItems(),plan(),+d)}
 function names(){return week().flatMap(x=>x.slots.filter(s=>!s.review).map(s=>topics().find(t=>t.id===s.id).name))}
 validate(state);`);
 return r;
}

function paceCase(){
 const r=setup(Array.from({length:40},(_,i)=>(i<20?'A':'B')+' | T'+i).join('\n'));
 r(`p.stages={};p.focusHistory=[];p.ref='Curso';p.weights={A:55,B:45};p.unknown=[];
 p.priorityConfig={mode:'adaptive',deadline:'2026-12-30'};
 cfg.minutes.fill(240);p.capacity={...cfg};
 function record(index,minutes,ago,extra={}){const t=items[index];p.stages[t.id]=2;
 p.focusHistory.push({id:t.id,ms:minutes*60000,ended:+dayPlus(d,-ago),...extra})}
 function pace(){return Mentor.studyPace(items,p,+d)}
 function horizon(){return planningContext(items,p,+d,{cfg}).balance.horizon}
 function rows(){return planningContext(items,p,+d,{cfg}).balance.rows}
 `);
 return r;
}
test('Ritmo recente: melhora, piora e oscila sem se prender ao começo',()=>{
 const r=paceCase();
 assert.ok(r(`record(0,120,20);record(1,120,19);record(2,120,18);pace().unit===120`));
 assert.ok(r(`record(3,30,5);record(4,40,4);record(5,35,3);pace().unit===35&&pace().calibrated`));
 assert.ok(r(`record(6,400,2);pace().unit===40`),'um dia extremo não apaga ritmo recente');
 assert.ok(r(`record(7,90,1);record(8,95,0);pace().unit===95`),'queda sustentada é reconhecida');
 assert.ok(r(`p.focusHistory[6].ms=10*60000;pace().unit===90`),'oscilação usa mediana');
});
test('Dados ausentes mantêm agenda e oportunidades; estimativa explícita é só base',()=>{
 const r=paceCase();
 assert.ok(r(`pace().unit===0&&horizon().possible===null&&horizon().seats>0&&week().flatMap(d=>d.slots).length>0`));
 assert.ok(r(`p.mentor={unit:60,reserve:0};horizon().manual&&horizon().unit===60&&horizon().possible>0`));
 assert.ok(r(`cfg.minutes.fill(0);p.capacity={...cfg};horizon().gross===0&&horizon().possible===0&&week().every(d=>d.slots.length===0)`));
});
test('Projeção usa as três variáveis, sem número máximo de assuntos',()=>{
 const r=paceCase();
 assert.ok(r(`record(0,120,5);record(1,100,4);record(2,110,3);
 var slow=horizon(),pressure=rows().get('A').pressure;
 record(3,15,2);record(4,15,1);record(5,15,0);
 var fast=horizon();fast.possible>slow.possible&&fast.shortage<slow.shortage&&rows().get('A').pressure<pressure`));
 assert.ok(r(`cfg.minutes.fill(720);p.capacity={...cfg};p.priorityConfig.deadline='2027-03-30';
 horizon().possible===pace().pending&&horizon().shortage===0&&rows().get('A').pressure===0`));
 assert.ok(r(`p.priorityConfig.deadline='2026-12-19';horizon()===null&&week().flatMap(d=>d.slots).length>0`),'edital passado não é prazo futuro');
});
test('A agenda efetivamente recebe a correção de pressão, sem recorte nem alterar fatos',()=>{
 const r=paceCase();
 assert.ok(r(`record(0,180,5);record(1,180,4);record(2,180,3);
 cfg.minutes.fill(90);p.capacity={...cfg};var prior=JSON.stringify(state);
 var cx=planningContext(items,p,+d,{cfg}),a=cx.balance.rows.get('A'),b=cx.balance.rows.get('B');
 a.pressure>b.pressure&&a.pressure>0&&a.factor>1&&
 Mentor.savedSelection(items,p,d,cfg,null,cx)===null&&JSON.stringify(state)===prior`));
 assert.ok(r(`var neutral={...cx,balance:{...cx.balance,rows:new Map([...cx.balance.rows].map(([g,q])=>[g,{...q,factor:q.factor-q.pressure}]))}};
 cx.rotation.used=true;neutral.rotation.used=true;
 function rank(z,g,base){return Mentor.groupRank(z,g,base,0,30)}
 var ar=rank(cx,'A',47),br=rank(cx,'B',48),an=rank(neutral,'A',47),bn=rank(neutral,'B',48);
 Mentor.compareGroups(an,bn)>0&&Mentor.compareGroups(ar,br)<0`),'pressão muda uma decisão entre candidatos próximos');
 assert.ok(r(`var copy=JSON.stringify([p.stages,p.focusHistory,state.logs]);week();copy===JSON.stringify([p.stages,p.focusHistory,state.logs])`));
});
test('Conclusão adiantada conta uma vez; tempo incompleto, revisões e simulados não viram conclusão',()=>{
 const r=paceCase();
 assert.ok(r(`record(0,30,5);record(1,40,4);record(2,35,3);var initial=pace();
 var before=JSON.stringify([p.stages,p.focusHistory]);
 p.focusHistory.push({id:items[0].id,ms:999*60000,ended:+d,review:true},
 {id:items[0].id,ms:999*60000,ended:+d,cardsOnly:true},
 {id:items[0].id,ms:999*60000,ended:+d,discursive:true},
 {id:items[0].id,ms:999*60000,ended:+d,mixed:true},
 {id:items[0].id,ms:999*60000,ended:+d,activity:'maintenance'},
 {id:items[3].id,ms:500*60000,ended:+d});
 pace().unit===initial.unit&&pace().long.includes(items[3].id)&&pace().pending===initial.pending`));
 assert.ok(r(`var route=week(),ahead=route.slice(1).flatMap(x=>x.slots).find(s=>!s.review&&!s.discursive&&p.stages[s.id]!==2);
 if(!ahead)throw Error('sem assunto futuro');
 p.stages[ahead.id]=2;p.focusHistory.push({id:ahead.id,ms:20*60000,ended:+d});
 var next=week();pace().pending===initial.pending-1&&next.flatMap(d=>d.slots).filter(s=>s.id===ahead.id).every(s=>s.review||s.activity==='maintenance'||s.activity==='practiceHard')`));
});
test('Lista explicitamente aprovada não é substituída pela previsão automática',()=>{
 const r=paceCase();
 assert.ok(r(`p.edital={schedule:{date:'2026-12-30',url:'https://example.org',reference:'Edital'}};
 p.mentor={unit:60,reserve:0,prioritize:true,cut:{exam:'2026-12-30',ids:[items[12].id]}};
 var before=JSON.stringify(p.mentor);record(0,10,3);record(1,25,2);record(2,15,1);
 var cx=planningContext(items,p,+d,{cfg});Mentor.savedSelection(items,p,d,cfg,null,cx).allow.has(items[12].id)&&JSON.stringify(p.mentor)===before`));
});
test('Programa ATRFB inteiro pode caber sem teto arbitrário; todos os ID continuam elegíveis',()=>{
 const r=app();
 assert.ok(r(`state=legacyInitial();Mentor.update26(state);var p=plan(),items=syllabusTopics(),d=localDay('2027-01-02');
 var cfg={minutes:Array(7).fill(720),block:60,auto:false};p.capacity=cfg;p.stages={};p.focusHistory=[];
 items.slice(0,3).forEach((t,i)=>{p.stages[t.id]=2;p.focusHistory.push({id:t.id,ms:12*60000,ended:+dayPlus(d,-i-1)})});
 var c=planningContext(items,p,+d,{cfg}),h=c.balance.horizon;
 items.length===766&&c.balance.pace.pending===763&&h.possible===763&&h.possibleGross===763&&h.pressureShortage===0&&
 Mentor.savedSelection(items,p,d,cfg,null,c)===null`));
});
test('Fuso civil, pausa, horário de hoje e tempo real são respeitados na projeção',()=>{
 const r=paceCase();
 assert.ok(r(`cfg.minutes.fill(120);p.capacity={...cfg};p.priorityConfig.deadline='2026-12-24';
 p.focusHistory=[{id:items[0].id,ms:30*60000,ended:+d,review:true,date:dayKey(d)}];
 p.dayChange={date:dayKey(d),minutes:60,order:[],resume:'',at:+d};
 var cycle=Mentor.cycle(p,d),paceNow=pace(),h=Mentor.paceHorizon(p,paceNow,cycle,cfg,{start:'2026-12-22',end:'2026-12-22'},+d);
 h.gross===150&&h.net===150&&h.possible===null`));
});
