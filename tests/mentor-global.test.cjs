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
test('Cadastro livre com assuntos, sem repetição, rodízio e sem métricas inventadas',()=>{
 const r=setup('Inglês\nHistória\nHistória | Idade Média\nhistória | idade média\nHistória | Renascimento\nDesenho');
 assert.equal(r('items.length'),4);
 assert.equal(r("names().join(',')"),'Inglês,Idade Média,Desenho,Inglês,Renascimento,Desenho,Inglês');
 assert.ok(r("ctx().cycle.manual&&ctx().balance.fair&&[...ctx().entries.values()].every(e=>e.examPercent===null&&e.decision.band==='A medir')"));
 assert.ok(r('var snap=JSON.stringify(state);week();snap===JSON.stringify(state)'));
});
test('Cadastro manual homônimo de concurso não herda mínimos, pesos nem datas, inclusive no legado',()=>{
 const r=setup('Português\nContabilidade');
 assert.ok(r(`p.name='Receita Federal Analista Tributário';p.ref='Pré-edital';ctx().balance.fair&&!ctx().rules.nonZero&&ctx().cycle.manual`));
 assert.ok(r("p.priorityConfig={deadline:'2027-02-15'};ctx().cycle.phase==='post'&&!ctx().rules.nonZero"));
});
test('Apenas tempo, assunto posterior e encerramento sem duplicar o registro geral',()=>{
 const r=setup('História\nDesenho');
 assert.ok(r(`p.focusHistory=[{id:items[0].id,ms:1200000,ended:+dayPlus(d,-1)}];
 addTopic();onSave({get:k=>({name:'Brasil',group:'história',inc:'',source:''})[k]});
 validate(state);names()[0]==='Desenho'&&names().includes('Brasil')&&!names().includes('História')&&syllabusTopics().length===2&&journeyTime(p,state,+d).total===1200000`));
});
test('Dois segundos não contam como contato, não disparam revisão e não apagam a retomada',()=>{
 const r=setup('A\nB');
 assert.ok(r(`p.focusHistory=[{id:items[0].id,ms:2000,ended:+dayPlus(d,-1)},{id:items[1].id,ms:1800000,ended:+dayPlus(d,-8)}];
 ctx().balance.resume&&!ctx().load.has(items[0].group)&&names()[0]==='A'&&!week().flatMap(x=>x.slots).some(s=>s.review&&s.id===items[0].id)`));
});
test('30, 60, 120, 180 e 240 minutos respeitam disponibilidade e dias livres',()=>{
 const r=setup();
 for(const m of [30,60,120,180,240])assert.ok(r(`cfg.minutes=[0,${m},${m},0,${m},${m},0];week().every(x=>x.slots.reduce((a,s)=>a+s.min,0)===cfg.minutes[localDay(x.date).getDay()])`));
 assert.ok(r("cfg.minutes.fill(0);week().every(x=>!x.slots.length)"));
});
test('180 dias, 11 matérias, cinco dias por semana, sem questões e sem dívida de frequência',()=>{
 const r=setup(Array.from({length:11},(_,i)=>'Matéria '+i).join('\n'));
 const counts=JSON.parse(r(`cfg.minutes=[0,30,30,30,30,30,0];p.focusHistory=[];
 var visits=items.map(()=>0);
 for(let i=0;i<180;i++,d=dayPlus(d,1)){
  const slots=week()[0].slots;
  if(slots.reduce((n,s)=>n+s.min,0)>30)throw Error('estouro');
  for(const s of slots)if(!s.review){
   visits[items.findIndex(t=>t.id===s.id)]++;
   p.focusHistory.push({id:s.id,ms:s.min*60000,ended:+d});
  }
 }
 validate(state);JSON.stringify(visits)`));
 assert.equal(counts.reduce((x,y)=>x+y),130);
 assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
});
test('Trocar de objetivo e começar do zero isola questões e conserva o anterior',()=>{
 const r=setup('Inglês');
 assert.ok(r(`state.logs=[{id:items[0].id,n:30,ok:10,time:+d,fresh:true}];
 p.focusHistory=[{id:items[0].id,ms:600000,ended:+d}];
 var prior=JSON.stringify(p);create('Viagem','Inglês','clean');validate(state);
 plan()!==p&&JSON.stringify(p)===prior&&!ctx().entries.get(items[0].id).performance.n&&!ctx().load.size&&state.logs.length===1`));
});
test('Pesos, incidência comparável, custo observado e mínimo do módulo em objetivo genérico',()=>{
 const r=setup('A | a1\nA | a2\nA | a3\nA | a4\nB');
 assert.ok(r(`p.weights={A:30,B:10};p.unknown=[];p.ref='Curso';p.examRules={modules:[{groups:['A','B'],minimum:50}],nonZero:true};
 p.stages={};p.focusHistory=[];p.incidence={};
 items.slice(0,4).forEach((t,i)=>{
 p.incidence[t.id]={source:'Amostra',value:[35,25,15,25][i],priority:1};
 if(i<3){p.stages[t.id]=2;p.focusHistory.push({id:t.id,ended:+dayPlus(d,-10+i),ms:(30+i)*60000})}
 });
 var row=ctx().balance.rows.get('A');
 row.weighted&&row.coverage===.75&&row.cost===31&&row.factor>1&&ctx().rules.modules.length===1`));
 assert.ok(r("p.incidence[items[0].id].source='Outra';!ctx().balance.rows.get('A').weighted"));
});
test('Revisão progressiva preserva bloco curto e não cria revisão sem demanda',()=>{
 const r=setup('Inglês');
 assert.ok(r(`var c={phase:'post',exam:'2027-01-01'};Mentor.reviewBudget(30,dayKey(d),c)===10&&Mentor.reviewBudget(60,dayKey(d),c)===20&&Mentor.reviewBudget(240,dayKey(d),c)===45&&Mentor.reviewBudget(60,dayKey(d),ctx().cycle)===15&&week().every(x=>x.slots.every(s=>!s.review))`));
});
test('Lançamento manual consome minutos sem manter um bloco fantasma nem concluir a teoria',()=>{
 const r=setup('Matemática\nBiologia');
 assert.ok(r(`var old=week();p.focusHistory=[manualStudyRecord(p,{id:items[0].id,date:dayKey(d),minutes:15},d)];
 makeWeek(d,old,null,{cfg})[0].slots.reduce((n,s)=>n+s.min,0)===15`));
 assert.ok(r(`p.focusHistory[0].ms=1800000;!makeWeek(d,old,null,{cfg})[0].slots.length&&!p.stages?.[items[0].id]`));
});
test('Pesos manuais não ativam exigências da Receita nem reintroduzem matéria genérica',()=>{
 const r=setup('Português\nInglês');
 assert.ok(r(`p.name='Receita Federal Analista Tributário';p.examWeights={'Português':{questions:10}};
 addTopic();onSave({get:k=>({name:'Leitura',group:'Português',inc:'',source:''})[k]});
 !ctx().rules.nonZero&&syllabusTopics().length===2&&ctx().weights.get('Inglês').kind==='Divisão estimada'`));
});
test('Metas relativas só com pesos completos, respeitam meta explícita e preservam o modo original',()=>{
 const r=setup('A\nB\nC\nD');
 assert.ok(r(`p.weights={A:125,B:100,C:75,D:100};p.unknown=[];p.priorityConfig={mode:'adaptive'};
 function goals(){return [...ctx().entries.values()].map(e=>e.decision.goal).join()}
 goals()==='88,85,85,85'`));
 assert.ok(r("p.weights.C=74;p.weights.B=101;p.minimums={D:90};goals()==='88,85,80,90'"));
 assert.ok(r("p.unknown=['B'];goals()==='70,70,70,90'"));
 assert.ok(r("p.unknown=[];p.priorityConfig.mode='original';goals()==='70,70,70,90'"));
});
for(const mode of ['clean','new','continue'])test('Histórico e 10 mil cartões preservados em '+mode,()=>{
 const r=setup('Inglês | Verbos');
 assert.ok(r(`var id=items[0].id;
 p.focusHistory=[{id,ms:1800000,ended:+dayPlus(d,-2)}];p.stages={[id]:2};
 state.logs=[{id,n:30,ok:23,fresh:true,time:+dayPlus(d,-1)}];
 state.cards=Array.from({length:10000},(_,i)=>({id,q:'Q'+i,a:'A'+i,due:1,step:i%6}));
 var snapshot=()=>JSON.stringify([state.plans[0],state.logs,state.cards]);
 var original=snapshot();create('Outro','Inglês | Verbos','${mode}');
 state=JSON.parse(JSON.stringify(state));validate(state);
 snapshot()===original&&journeyTime(plan(),state,+d).total===${mode==='continue'?1800000:0}
 &&ctx().entries.get(id).performance.n===${mode==='clean'?0:30}
 &&(plan().stages?.[id]===2)===${mode!=='clean'}`));
});
test('Matéria genérica retomada conta como iniciada, sem concluir um novo programa inteiro',()=>{
 const r=setup('Inglês');
 assert.ok(r("p.stages={[items[0].id]:2};create('Outro','Inglês','continue');plan().stages[items[0].id]===1&&p.stages[items[0].id]===2"));
});

test('unificado — 30 min até 8h, capacidade independe da fase e o orçamento cabe',()=>{
 const r=setup(Array.from({length:8},(_,i)=>'Matéria '+i+' | Assunto '+i).join('\n'));
 for(const m of [30,60,90,120,180,240,300,360,420,480]){
  const out=JSON.parse(r(`cfg.minutes.fill(${m});p.priorityConfig={deadline:''};
   var caps=Mentor.dayFit(${m},'pre'),post=Mentor.dayFit(${m},'post');
   var day=week()[0],ss=day.slots,tag=s=>s.activity;
   JSON.stringify({m:${m},caps,post,sum:ss.reduce((n,s)=>n+s.min,0),groups:new Set(ss.map(s=>items.find(t=>t.id===s.id).subject)).size,
    heavy:ss.filter(s=>tag(s)==='theory').length,heavyMin:ss.filter(s=>tag(s)==='theory').reduce((n,s)=>n+s.min,0),
    types:ss.map(s=>[s.activity,s.min]),names:ss.map(s=>items.find(t=>t.id===s.id).subject)})`));
  console.log('CAPACIDADE',JSON.stringify(out));
  assert.equal(out.caps.subjects,out.post.subjects);
  assert.equal(out.caps.theories,out.post.theories);
  assert.equal(out.sum,m);assert.ok(out.groups<=out.caps.subjects);
  assert.ok(out.heavy<=out.caps.theories);assert.ok(out.heavyMin<=out.caps.theoryMinutes);
  if(m>=180)assert.ok(out.types.some(([t])=>t!=='theory'));
  if(m===180)assert.equal(out.heavy,2);
  if(m>=360)assert.ok(out.groups>=3);
  for(const [t,n] of out.types)assert.ok(n>=out.caps.minimum[t],JSON.stringify(out));
 }
});
test('unificado — revisão avulsa por questão ou cartão não quita, confirmação sim',()=>{
 const r=setup('História | Idade Média\nHistória | Renascimento\nInglês');
 assert.ok(r(`var a=items[0],b=items[1]; p.focusHistory=[{id:a.id,ms:1800000,date:'2026-12-20',ended:+dayPlus(d,-1)}];
 state.logs=[{id:a.id,n:1,ok:1,time:+d,fresh:true}]; state.reviewDays=[{id:a.id,day:'2026-12-21'}];
 var route=()=>dailyReviewRoute(p,items,[],'2026-12-21',null);
 var before=route().first.some(x=>x.topic.id===a.id)&&dailyReviewRoute(p,items,[],'2026-12-21',b).prior?.id===a.id;
 deferReview(p,a.id,'2026-12-21');
 var skip=route().first.length===0&&dailyReviewRoute(p,items,[],'2026-12-22',null).first.some(x=>x.topic.id===a.id);
 recordStudyReview(p,a.id,'2026-12-21',true);
 before&&skip&&route().first.length===0&&!dailyReviewRoute(p,items,[],'2026-12-21',b).prior&&p.focusHistory.length===1&&!p.stages?.[a.id]`));
});
test('unificado — 3h, duas matérias de teoria e possibilidade de terceira leve',()=>{
 const r=setup('A | A1\nB | B1\nC | C1\nD | D1');
 assert.ok(r(`cfg.minutes.fill(180);var ss=week()[0].slots;new Set(ss.map(s=>s.id)).size===2&&ss.filter(Mentor.isHighSlot).length===2`));
 assert.ok(r(`cfg.thirdLight=true;ss=week()[0].slots;
 ss.filter(s=>s.activity==='theory').length===2&&new Set(ss.map(s=>s.id)).size===3&&ss.some(s=>s.activity==='diagnostic'||s.activity==='practice')`));
});
test('unificado — projeção usa o mesmo limite de teoria da capacidade de 30min a 8h',()=>{
 const r=setup('A\nB');
 for(const m of [30,60,90,120,180,240,360,480])assert.ok(r(`
  cfg.minutes.fill(${m});var horizon=Mentor.projection(d,'2026-12-22',cfg.minutes,null,1,0)[0];
  horizon.capacity===${m}&&horizon.net===Mentor.dayFit(${m},'post').theoryMinutes`));
});

test('unificado — adiamento por exposição sobrevive cópia e merge, sem quitar revisão',()=>{
 const r=setup('A | a1\nB | b1');
 assert.ok(r(`var a=items[0],b=items[1];p.capacity={auto:true,minutes:Array(7).fill(60),block:30};
 p.focusHistory=[{id:a.id,ms:1800000,date:'2026-12-20',ended:+dayPlus(d,-1)},{id:b.id,ms:1800000,date:'2026-12-20',ended:+dayPlus(d,-1)}];
 var base=structuredClone(p);deferReview(p,a.id,'2026-12-21');var left=structuredClone(p);
 delete p.studyReviewDeferrals;deferReview(p,b.id,'2026-12-21');var right=structuredClone(p);
 var merged=driveMerge(base,left,right,'estudos.data.plans[0]');Object.assign(p,merged);validate(state);
 dailyReviewRoute(p,items,[],'2026-12-21',null).first.length===0&&dailyReviewRoute(p,items,[],'2026-12-22',null).first.length===2&&p.focusHistory.length===2&&!p.studyReviewDays`));
});
test('unificado — pós-edital genérico também respeita a carga, sem herdar regra da Receita',()=>{
 const r=setup(Array.from({length:8},(_,i)=>'Matéria '+i+' | Assunto '+i).join('\n'));
 r("p.priorityConfig={mode:'adaptive',deadline:'2027-02-15',coverage:85,unknownShare:20}");
 for(const m of [30,60,90,120,180,240,300,360,420,480]){
  assert.ok(r(`cfg.minutes.fill(${m});var ss=week()[0].slots,fit=Mentor.dayFit(${m},'post');
   ctx().cycle.phase==='post'&&!ctx().rules.nonZero&&ss.reduce((n,s)=>n+s.min,0)===${m}
    &&new Set(ss.map(s=>items.find(t=>t.id===s.id).subject)).size<=fit.subjects
    &&ss.filter(Mentor.isHighSlot).length<=fit.theories&&ss.filter(Mentor.isHighSlot).reduce((n,s)=>n+s.min,0)<=fit.theoryMinutes
    &&ss.every(s=>s.min>=fit.minimum[s.activity])`),`${m} min`);
 }
});

test('piloto — Hoje e projeção não recriam vagas de teoria após dois blocos concluídos',()=>{
 const r=setup('A\nB\nC\nD\nE\nF');
 assert.ok(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:Array(7).fill(180),block:60,auto:true};
 p.priorityConfig={...priorityConfig(p),deadline:'2026-12-22'};
 var row=weekly()[0],before=row.slots.filter(Mentor.isHighSlot).length;
 for(var i=0;i<row.slots.length;i++){var s=row.slots[i];if(s.activity==='theory'){
  startFocus(s.id,false,{date:row.date,index:i});p.timer.since=0;p.timer.ms=s.min*60000;timerAction('timerFinish')
 }}
 var updated=weekly(),c=Mentor.projectionCommit(p,new Date(),updated),k=Mentor.projectionSpecials(updated,p,false);
 var proj=Mentor.projection(new Date(),'2026-12-22',p.capacity.minutes,null,1,0,c.minutes,k.minutes,c.high,k.high)[0];
 before===2&&p.focusHistory.length===2&&proj.capacity===75&&proj.net===0
 &&updated[0].slots.filter(s=>!s.done&&Mentor.isHighSlot(s)).length===0
 &&updated[0].slots.reduce((n,s)=>n+s.min,0)===180&&validate(state)`));
});
test('piloto — 35 dias de disponibilidade variável e sessões manuais sem métricas fabricadas',()=>{
 const r=setup('A\nB\nC\nD\nE\nF');
 assert.ok(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:[0,180,60,120,0,30,360],block:60,auto:true};
 var total=0,visits=new Set();
 for(let j=0;j<35;j++){
  var today=dayKey(new Date()),row=weekly()[0],cap=p.capacity.minutes[new Date().getDay()];
  if(row.slots.reduce((n,s)=>n+s.min,0)>cap)throw Error('Estouro '+today);
  if(![2,5,8,9,10,11].includes(j))for(const s of row.slots)if(!s.review){
   p.focusHistory.push(manualStudyRecord(p,{id:s.id,date:today,minutes:s.min},new Date()));
   total+=s.min;visits.add(s.id)
  }
  clock+=86400000
 }
 visits.size===6&&p.focusHistory.reduce((n,f)=>n+f.ms,0)===total*60000
 &&!Object.values(p.stages||{}).some(v=>v===2)&&!state.logs.length&&validate(state)`));
});

test('piloto — 65–85 minutos permitem teoria de qualidade em vez de dois blocos insuficientes',()=>{
 const r=setup('A\nB\nC');
 for(const minutes of [65,70,75,80,85]){
  assert.ok(r(`cfg.minutes.fill(${minutes});var row=week()[0].slots;
   row.length===1&&row[0].activity==='theory'&&row[0].min===${minutes}
   &&Mentor.projection(d,'2026-12-22',cfg.minutes,null,1,0)[0].net===${minutes}`),String(minutes));
 }
});

test('estudo livre — 90 dias irregulares não acumulam dívida nem abandonam matéria',()=>{
 const r=setup('A\nB\nC\nD\nE\nF');
 const result=JSON.parse(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:[0,30,30,30,30,30,0],block:30,auto:true};
 // Simulate a legacy cached agenda already carrying 13 hours of unstarted work.
 p.week={start:'2026-12-20',sig:'legacy',days:[{date:'2026-12-20',slots:[{id:items[0].id,min:30,done:false}]},{date:'2026-12-21',slots:[{id:items[1].id,min:30,done:false,recovered:true}]}],
  backlog:Array.from({length:26},(_,i)=>({id:items[i%items.length].id,min:30}))};
 var total=0,maxDebt=0,visits=Object.fromEntries(items.map(t=>[t.id,0]));
 for(let j=0;j<90;j++){
  var today=dayKey(new Date()),row=weekly()[0],cap=p.capacity.minutes[new Date().getDay()];
  if(row.slots.reduce((n,s)=>n+s.min,0)!==cap||row.slots.some(s=>s.recovered))throw Error('Agenda '+today);
  maxDebt=Math.max(maxDebt,p.week.backlog.reduce((n,s)=>n+s.min,0));
  if(j%5!==0&&j%5!==1)for(const s of row.slots)if(!s.review){
   p.focusHistory.push(manualStudyRecord(p,{id:s.id,date:today,minutes:s.min},new Date()));
   visits[s.id]++;total+=s.min;
  }
  clock+=86400000;
 }
 validate(state);
 JSON.stringify({maxDebt,visits:Object.values(visits),total,recorded:p.focusHistory.reduce((n,f)=>n+f.ms/60000,0),logs:state.logs.length,stages:Object.values(p.stages||{}).filter(v=>v===2).length})`));
 assert.equal(result.maxDebt,0);
 assert.equal(result.recorded,result.total);
 assert.equal(result.logs,0);assert.equal(result.stages,0);
 assert.ok(Math.min(...result.visits)>0&&Math.max(...result.visits)-Math.min(...result.visits)<=1,JSON.stringify(result));
 console.log('RODÍZIO LIVRE 90d',JSON.stringify(result));
});

test('estudo livre — falta não apaga estudo parcial, ponto de retomada nem lembrete explícito',()=>{
 const r=setup('História | A1\nHistória | A2\nB\nC');
 assert.ok(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:Array(7).fill(60),block:60,auto:true};
 var day=weekly()[0],s=day.slots[0],id=s.id;
 startFocus(id,false,{date:day.date,index:0});p.timer.since=0;p.timer.ms=1800000;timerAction('timerFinish');
 var history=JSON.stringify(p.focusHistory);
 var after=weekly()[0];if(!after.slots.some(t=>t===s&&!t.done))throw Error('Bloco parcial sumiu');
 saveStudyResumePoint(p,id,'página 22');
 var resume=JSON.stringify(p.resumePoints);
 clock+=86400000;weekly();
 var route=dailyReviewRoute(p,studyItems(),p.week.days,dayKey(new Date()),null);
 p.week.backlog.length===0&&p.week.days.every(d=>!d.slots.some(t=>t.recovered))
 &&JSON.stringify(p.focusHistory)===history&&JSON.stringify(p.resumePoints)===resume
 &&!p.stages?.[id]&&route.first.some(x=>x.topic.id===id)&&validate(state)`));
});

test('estudo livre — pedido explícito de reestudo sobrevive à virada e volta à fila sem recriar dívidas comuns',()=>{
 const r=setup('A\nB\nC\nD');
 assert.ok(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:Array(7).fill(180),block:60,auto:true};
 var id=items[0].id;p.stages={[id]:2};
 p.week={start:'2026-12-20',sig:'legacy',days:[{date:'2026-12-20',slots:[{id:items[1].id,min:30,done:false}]},{date:'2026-12-21',slots:[{id:items[2].id,min:30,done:false,recovered:true}]}],
 backlog:[{id,min:30,requested:true},{id:items[1].id,min:30}]};
 var requested=()=>p.week.backlog.filter(s=>s.requested).reduce((n,s)=>n+s.min,0)+p.week.days.flatMap(d=>d.slots).filter(s=>s.requested&&!s.done).reduce((n,s)=>n+s.min,0);
 weekly();var first=requested();clock+=86400000;weekly();
 var second=requested(),onlyExplicit=p.week.backlog.every(x=>x.requested)&&p.week.days.every(d=>d.slots.every(s=>!s.recovered||s.requested));
 var found=p.week.days.find(d=>d.date===dayKey(new Date())&&d.slots.some(s=>s.requested));
 if(found){var index=found.slots.findIndex(s=>s.requested),s=found.slots[index];
  startFocus(id,false,{date:found.date,index});p.timer.since=0;p.timer.ms=s.min*60000;timerAction('timerFinish');
  clock+=86400000;weekly();
 }
 first===30&&second===30&&onlyExplicit&&!!found&&requested()===0&&p.stages[id]===2&&validate(state)`));
});

test('objetivo com prazo ignora sugestões nunca iniciadas, sem recriar horas de ausência anterior do estudo livre',()=>{
 const r=setup('A\nB\nC');
 assert.ok(r(`var RealDate=Date,clock=+d;
 Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}};
 persist=async()=>{};p.focusHistory=[];p.capacity={minutes:Array(7).fill(30),block:30,auto:true};
 weekly();clock+=86400000;weekly();clock+=86400000;weekly();
 var free=p.week.backlog.length===0;
 p.priorityConfig={...priorityConfig(p),deadline:'2027-10-01'};weekly();
 clock+=86400000;weekly();
 free&&!Mentor.cycle(p).manual&&p.week.backlog.length===0
 &&p.focusHistory.length===0&&validate(state)`));
});

test('Domingo reduzido, retomada na terça, sem mudar a semana nem repetir na quarta',()=>{
 const r=setup('Português\nDireito\nBiologia');
 assert.ok(r(`d=localDay('2026-12-20');cfg.minutes=[180,0,60,60,60,60,60];
 var id=items[2].id;p.dayChange={date:dayKey(d),minutes:0,resume:'2026-12-22',order:[id],at:+d};
 var w=week();validate(state);
 !w[0].slots.length&&!w[1].slots.length&&w[2].slots[0].id===id&&w[2].slots[0].resumed&&
 !w[3].slots.some(s=>s.resumed)&&cfg.minutes[0]===180&&
 Mentor.projection(d,'2026-12-23',cfg.minutes,null,100,0,undefined,undefined,undefined,undefined,p.dayChange)[0].net===60`));
 assert.ok(r(`p.dayChange.minutes=30;week()[0].slots.reduce((n,s)=>n+s.min,0)===30`));
});
test('Falta sem contato não gera dívida de Português, parcial e pedido são mantidos',()=>{
 const r=setup('Português\nDireito');
 assert.ok(r(`p.priorityConfig={...priorityConfig(),deadline:'2027-01-01'};
 var id=items[0].id;p.week={sig:'["week12-global-roteiro"]',backlog:[{id,min:30}],days:[{date:'2026-12-20',slots:[{id,min:40,done:false}]}]};
 !Mentor.overdue(p,dayKey(d)).length&&!activeReviewQueue(p,items,p.week.days,dayKey(d)).length`));
 assert.ok(r(`p.week.backlog=[];p.focusHistory=[{id,date:'2026-12-20',ended:+dayPlus(d,-1),ms:600000}];
 Mentor.overdue(p,dayKey(d))[0].min===30`));
});
test('Indicadores usam o mesmo programa, inclusive matéria geral e virada da semana',()=>{
 const r=setup('História\nInglês');
 assert.ok(r(`addTopic();onSave({get:k=>({name:'Brasil',group:'História',inc:'',source:''})[k]});
 var id=syllabusTopics()[0].id;p.stages={[id]:2};p.focusHistory=[{id,ms:3600000,date:'2026-12-20',ended:+d}];
 var m=followMetrics(d);m.total===2&&m.complete===1&&m.minutes===0&&generalFocusSummary(state,d).thisWeek===0&&
 Mentor.committedMinutes(p,'2026-12-20',[],d)===60`));
});
test('Revisões entre 30 min e 8h respeitam o saldo e não se fragmentam',()=>{
 const r=setup('A\nB\nC\nD');
 assert.ok(r(`p.focusHistory=items.map(t=>({id:t.id,ms:1800000,ended:+dayPlus(d,-6)}));
 p.studyReviewDays=Object.fromEntries(items.map(t=>[t.id,{'2026-12-16':true}]));
 [30,60,120,180,240,360,480].every(m=>{
 cfg.minutes.fill(m);const slots=week()[0].slots,reviews=slots.filter(s=>s.review);
 return reviews.length&&reviews.every(s=>s.min>=(m<60?10:15)&&s.min<=30)&&
 reviews.reduce((n,s)=>n+s.min,0)<=45&&slots.reduce((n,s)=>n+s.min,0)<=m
 })`));
});
test('Domingo sem estudo: conserva a ordem real, ignora prévias e respeita segunda curta',()=>{
 const r=setup('Português\nMatemática\nDireito\nInglês');
 assert.ok(r(`var old=[{date:'2026-12-20',slots:[3,2,1].map(i=>({id:items[i].id,min:60,done:false}))},
 {date:'2026-12-21',slots:[{id:items[0].id,min:30,done:false}]}];
 var snap=JSON.stringify(state);var row=makeWeek(d,old,null,{cfg})[0];
 row.slots.length===1&&row.slots[0].automatic&&row.slots[0].id===items[3].id&&row.slots[0].min===30&&
 !row.slots[0].done&&!row.slots[0].review&&!row.slots[0].recovered&&JSON.stringify(state)===snap`));
 assert.ok(r(`cfg.minutes.fill(180);cfg.thirdLight=true;var slots=makeWeek(d,old,null,{cfg})[0].slots;
 slots.slice(0,3).map(s=>s.id).join()===old[0].slots.map(s=>s.id).join()&&slots.reduce((n,s)=>n+s.min,0)===180`));
});
test('Roteiro local atravessa dia livre e vários dias sem registros sem virar dívida',()=>{
 const r=setup('A\nB\nC');
 assert.ok(r(`var memory=new Map();smallGet=k=>memory.get(k);smallSet=(k,v)=>memory.set(k,v);
 var id=items[2].id;Mentor.rememberRoute(p,{date:'2026-12-20',slots:[{id,min:60}]});
 cfg.minutes[1]=0;var days=week();Mentor.rememberRoute(p,days[0]);
 !days[0].slots.length&&days[1].slots[0].id===id&&days[1].slots[0].automatic&&
 makeWeek(dayPlus(d,10),[],null,{cfg})[0].slots[0].id===id&&
 !activeReviewQueue(p,items,days,dayKey(dayPlus(d,10))).length&&!Mentor.overdue(p,dayKey(d)).length`));
});
test('Tempo parcial, questões, bloco feito e encerramento intencional impedem retomada integral',()=>{
 const r=setup('A\nB\nC');
 assert.ok(r(`var id=items[2].id,date='2026-12-20',old=[{date,slots:[{id,min:30,done:false}]}];
 function auto(){return makeWeek(d,old,null,{cfg})[0].slots.some(s=>s.automatic)}
 var yes=auto();p.focusHistory=[{id,date,ended:+dayPlus(d,-1),ms:600000}];var partial=auto();
 p.focusHistory=[];state.logs=[{id,n:1,time:+dayPlus(d,-1),ok:1,fresh:true}];var questions=auto();
 state.logs=[];old[0].slots[0].done=true;var done=auto();old[0].slots[0].done=false;
 p.dayChange={date,minutes:0,order:[],resume:'',at:+dayPlus(d,-1)};
 yes&&!partial&&!questions&&!done&&!auto()`));
});

test('Desempate de retomada não sobrepõe pesos novos nem o pré-requisito do assunto',()=>{
 const r=setup('A | Base\nA | Avançado\nB | Outro');
 assert.ok(r(`p.ref='Curso';p.unknown=[];p.weights={A:1,B:10};
 var old=[{date:'2026-12-20',slots:[{id:items[1].id,min:30,done:false}]}];
 function next(){return makeWeek(d,old,null,{cfg})[0].slots[0]}
 next().id===items[2].id&&!next().automatic`));
 assert.ok(r(`p.weights={A:10,B:1};p.incidence={[items[1].id]:{priority:2,value:90,source:'Curso',prerequisites:['Base']}};
 next().id===items[0].id&&!next().automatic`));
});

function routeApp(){
 const r=setup('A\nB\nC\nD');
 r(`var NativeDate=Date,clockNow=+d;
 Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[clockNow]))}static now(){return clockNow}};
 persist=async()=>{};p.capacity=cfg;
 function mark(i){document.onclick({target:{closest:()=>({dataset:{act:'weekDone',id:i+',0'}})}})}
 function resumeNext(){adjustToday();onSave({get:k=>k==='action'?'resume':null})}
 function finish(min){clockNow+=min*60000;p.timer.ms=min*60000;p.timer.since=0;timerAction('timerFinish')}`);
 return r
}
test('Retomada ignora tempo sem vínculo, dois segundos e questão de outro assunto',()=>{
 const r=routeApp();
 assert.ok(r(`var id=items[3].id,date='2026-12-20',old=[{date,slots:[{id,min:30,done:false}]}];
 p.focusHistory=[{id,ms:2000,ended:+dayPlus(d,-1)}];
 state.freeFocusHistory=[{id:'avulso',ms:600000,ended:+dayPlus(d,-1)}];
 state.logs=[{id:items[1].id,n:1,ok:1,time:+dayPlus(d,-1),fresh:true}];
 var s=makeWeek(d,old,null,{cfg})[0].slots[0];s.automatic&&s.id===id`));
});
test('Retomar duas vezes e depois incluir pausa conserva a ordem no próximo dia útil',()=>{
 const r=routeApp();
 assert.ok(r(`weekly();resumeNext();var original=JSON.stringify(p.dayChange);resumeNext();
 var day=p.dayChange.resume;p.mentor={unit:0,reserve:20,pause:{start:day,end:day}};
 var w=weekly();original===JSON.stringify(p.dayChange)&&!w[1].slots.length&&w[2].slots[0].resumed&&
 w[2].slots[0].id===p.dayChange.order[0]&&!w[3].slots.some(s=>s.resumed)`));
});
test('Sessões parciais fecham somente o bloco exato e sugerem o saldo no regressivo',()=>{
 const r=routeApp();
 assert.ok(r(`cfg.minutes.fill(60);var day=weekly()[0],s=day.slots[0],ref={date:day.date,index:0};
 startFocus(s.id,false,ref);finish(20);var partial=!s.done&&blockLeft(p,s,day.date)===40;
 var suggestion;focusGoalForm=n=>suggestion=n;startCountdown(s.id,false,ref);
 startFocus(s.id,false,ref);finish(40);validate(state);
 partial&&suggestion===40&&s.done&&p.focusHistory.length===2&&
 !p.stages?.[s.id]&&!p.studyReviewDays&&blockSpent(p,{id:s.id},day.date)===0`));
});
test('Antecipar manutenção mantém o tipo e não confirma amanhã nem gera revisão',()=>{
 const r=routeApp();
 assert.ok(r(`p.stages=Object.fromEntries(items.map(t=>[t.id,2]));
 var w=weekly(),s=w[1].slots[0];mark(1);
 startFocus(s.id,false,{date:w[1].date,index:0});validate(state);finish(30);
 !s.done&&p.focusHistory[0].activity==='maintenance'&&p.focusHistory[0].date===dayKey(d)&&
 !activeReviewQueue(p,items,w,dayKey(dayPlus(d,1))).length`));
});
test('Confirmar teoria na Semana gera lembrete persistente sem inventar minutos e permite desfazer',()=>{
 const r=routeApp();
 assert.ok(r(`var id=weekly()[0].slots[0].id;mark(0);mark(0);
 var undone=!studyReviewEvidence(p,items,weekly()).studies.length;mark(0);
 clockNow+=86400000;var w=weekly();validate(state);
 var route=dailyReviewRoute(p,items,w,w[0].date,null);
 undone&&!p.focusHistory?.length&&!p.studyReviewDays&&route.first.length===1&&route.first[0].topic.id===id`));
});
test('Véspera com discursiva não separa cinco minutos do diagnóstico',()=>{
 const r=routeApp();
 assert.ok(r(`state=legacyInitial();p=Mentor.update26(state);items=studyItems();d=localDay('2027-03-20');
 [60,150].every(m=>{cfg.minutes.fill(m);const slots=week()[0].slots;
 return slots.every(s=>s.min>=10)&&slots.some(s=>s.discursive)&&slots.reduce((n,s)=>n+s.min,0)===m})`));
});

test('Mínimo menor não rebaixa treino nem transforma 70% em alto domínio',()=>{
 const r=routeApp();
 assert.ok(r(`p.weights={A:125,B:100,C:75,D:100};p.unknown=[];p.priorityConfig={mode:'adaptive'};
 p.minimums={A:50,B:90};var id=items[0].id;
 state.logs=[1,2].map(i=>({id,n:50,ok:35,time:+dayPlus(d,-i),fresh:true}));
 var c=ctx(),a=c.entries.get(id).decision;
 a.goal===88&&a.band==='Baixo'&&c.entries.get(items[1].id).decision.goal===90&&p.minimums.A===50`));
 assert.ok(r(`p.unknown=['B'];ctx().entries.get(id).decision.goal===70`));
});
test('Roteiro parcial preserva os demais pendentes em ordem, inclusive no registro local',()=>{
 const r=routeApp();
 assert.ok(r(`var memory=new Map();smallGet=k=>memory.get(k);smallSet=(k,v)=>memory.set(k,v);
 var old={date:'2026-12-20',slots:[1,3,2].map(i=>({id:items[i].id,min:30,done:i===1}))};
 Mentor.rememberRoute(p,old);
 function next(previous){return makeWeek(d,previous,null,{cfg})[0].slots[0]}
 var direct=next([old]),local=next([]);
 direct.automatic&&local.automatic&&direct.id===items[3].id&&local.id===direct.id`));
 assert.ok(r(`state.logs=[{id:items[3].id,n:1,ok:1,fresh:true,time:+dayPlus(d,-1)}];
 next([old]).automatic&&next([old]).id===items[2].id`));
 assert.ok(r(`state.logs=[];p.focusHistory=[{id:items[3].id,ended:+dayPlus(d,-1),ms:600000}];
 next([old]).automatic&&next([old]).id===items[2].id`));
});
test('Saldo menor que 15 min não vira bloco nem capacidade projetada, e a retomada atravessa o dia',()=>{
 const r=routeApp();
 assert.ok(r(`cfg.minutes=[0,10,30,0,0,0,0];
 var id=items[3].id,w=makeWeek(d,[{date:'2026-12-20',slots:[{id,min:30}]}],null,{cfg});
 !w[0].slots.length&&w[1].slots[0].id===id&&w[1].slots[0].automatic&&
 Mentor.projection(d,'2026-12-22',cfg.minutes,null,1,0)[0].net===0`));
 assert.ok(r(`cfg.minutes.fill(60);p.focusHistory=[{id,ms:51*60000,date:dayKey(d),ended:+d}];
 !week()[0].slots.length&&Mentor.projection(d,'2026-12-22',cfg.minutes,null,1,0,new Map([[dayKey(d),51]]))[0].net===0`));
});
test('Sobras curtas são redistribuídas em blocos personalizados, sem alterar o orçamento',()=>{
 const r=routeApp();
 assert.ok(r(`cfg.auto=false;cfg.block=90;
 [91,95,99,104,105,181,185,191,271,275,365,451,480].every(m=>{
 cfg.minutes.fill(m);const ss=week()[0].slots;
 return ss.every(s=>s.min>=15&&s.min<=90)&&ss.reduce((n,s)=>n+s.min,0)===m})`));
});
test('Véspera da Receita respeita o teto intenso do dia com discursiva e simulado misto',()=>{
 const r=routeApp();
 assert.ok(r(`state=legacyInitial();p=Mentor.update26(state);items=studyItems();d=localDay('2027-03-20');
 [35,60,95,125,130,150,155,160,180].every(m=>{cfg.minutes.fill(m);const ss=week()[0].slots,fit=Mentor.dayFit(m,'post');
 return ss.every(s=>s.min>=15)&&ss.some(s=>s.discursive)&&ss.reduce((n,s)=>n+s.min,0)<=m&&
 ss.filter(Mentor.isHighSlot).reduce((n,s)=>n+s.min,0)<=fit.theoryMinutes&&ss.filter(Mentor.isHighSlot).length<=fit.theories})`));
});

function timerDevice(){
 const r=routeApp();
 r(`var memory=new Map();smallGet=k=>memory.get(k)||'';smallSet=(k,v)=>memory.set(k,v);
 function switchDevice(){localTimerKey='';memory.clear()}
 function answer(m,s=0,after='pause'){return onSave({get:k=>({minutes:String(m),seconds:String(s),after})[k]})}
 var id=items[0].id,alerts=[];globalThis.alert=msg=>alerts.push(msg);`);
 return r
}
test('Troca de aparelho: três horas estimadas não entram nas métricas e são corrigidas para 45 minutos',()=>{
 const r=timerDevice();
 assert.ok(r(`cfg.minutes.fill(60);var day=weekly()[0],slot=day.slots[0];startFocus(slot.id,false,{date:day.date,index:0});
 var original=JSON.stringify(p.timer);clockNow+=180*60000;switchDevice();
 var held=timerPending(p.timer)&&!timerView().includes('id="focusClock"')&&Mentor.committedMinutes(p,day.date,[],new Date())===0;
 timerAction('timerFinish');held&&JSON.stringify(p.timer)===original&&!p.focusHistory?.length&&answer('')===false`));
 assert.ok(r(`answer(45)==='timerChecked'&&!p.timer.since&&p.timer.ms===2700000&&!timerPending(p.timer)&&validate(state)`));
 assert.ok(r(`clockNow+=3600000;timerAction('timerFinish');timerAction('timerFinish');
 !slot.done&&p.focusHistory.length===1&&p.focusHistory[0].ms===2700000&&blockLeft(p,slot,day.date)===15&&validate(state)`));
});
test('Aparelho original reabre sem bloqueio, outro recebe pausa e continua apenas após confirmar',()=>{
 const r=timerDevice();
 assert.ok(r(`startFocus(id);clockNow+=2700000;localTimerKey='';var local=!timerPending(p.timer);
 timerAction('timerToggle');switchDevice();clockNow+=7200000;var remote=timerPending(p.timer);
 timerAction('timerToggle');local&&remote&&!p.timer.since&&p.timer.ms===2700000&&answer(45,0,'resume')==='timerChecked'`));
 assert.ok(r(`clockNow+=5*60000;timerAction('timerFinish');p.focusHistory[0].ms===3000000`));
});
test('Revisão longa e clique acidental exigem conferência e nunca confirmam revisão',()=>{
 const r=timerDevice();
 assert.ok(r(`startFocus(id,true,null,0,true);clockNow+=7200000;timerAction('timerFinish');
 !p.focusHistory?.length&&answer(120)==='timerChecked'`));
 assert.ok(r(`timerAction('timerFinish');startFocus(id);clockNow+=2000;timerAction('timerFinish');
 p.focusHistory.length===1&&!p.focusHistory[0].reviewDone&&!p.studyReviewDays&&!!p.timer`));
});
test('Cronômetro livre corrigido só aparece uma vez no histórico sem vínculo',()=>{
 const r=timerDevice();
 assert.ok(r(`state.freeTimer={id:crypto.randomUUID(),ms:0,since:Date.now(),date:dayKey(d)};claimTimer(state.freeTimer);
 clockNow+=10800000;switchDevice();timerAction('timerAdjust');answer(45,12);timerAction('timerFinish');
 state.freeFocusHistory.length===1&&state.freeFocusHistory[0].ms===2712000&&!state.freeTimer&&!p.focusHistory?.length&&validate(state)`));
});
test('Pausa que chega durante a correção invalida o formulário antigo',()=>{
 const r=timerDevice();
 assert.ok(r(`startFocus(id);switchDevice();timerAction('timerAdjust');p.timer={...p.timer,since:0,ms:2700000};render=()=>{};
 answer(180)===false&&alerts.length===1&&p.timer.ms===2700000&&!p.focusHistory?.length`));
});
test('Drive recusa duas durações da mesma sessão vinculada sem duplicar o estudo',()=>{
 const r=timerDevice();
 assert.throws(()=>r(`var sid=crypto.randomUUID(),a={id,ms:2700000,ended:+d,sessionId:sid},b={...a,ended:+d+1,ms:10800000};
 driveMerge([],[a],[b],'estudos.data.plans[0].focusHistory')`),/Conflito/);
 assert.ok(r(`driveMerge([],[a],[structuredClone(a)],'estudos.data.plans[0].focusHistory').length===1`));
});
test('Sessão antiga sem origem exige confirmação e ganha identificação local ao retomar',()=>{
 const r=timerDevice();
 assert.ok(r(`p.timer={id,ms:0,since:+d,date:dayKey(d)};clockNow+=10800000;timerAction('timerFinish');
 var held=timerPending(p.timer)&&!p.focusHistory?.length;answer(45);timerAction('timerToggle');
 held&&!timerPending(p.timer)&&elapsed(p.timer)===2700000`));
});
test('Pausa e finalização solicitam sincronização prioritária depois da gravação',()=>{
 const r=timerDevice();
 assert.ok(r(`var saves=[];persist=async urgent=>saves.push(urgent);startFocus(id);clockNow+=2700000;
 timerAction('timerToggle');timerAction('timerFinish');saves.length===3&&saves[1]===true&&saves[2]===true`));
 assert.ok(r(`var syncs=0;driveToken='ficticio';driveRecoveryBlocked=()=>false;driveStatus=()=>{};driveSync=()=>syncs++;
 driveBusy=true;queueDrive(true);var queued=driveSync.timerPending&&syncs===0;driveBusy=false;queueDrive(true);queued&&syncs===1`));
});

test('Módulo parcial não transfere risco e só a disciplina crítica interrompe retomada',()=>{
 const r=setup('A | a1\nB | b1\nC | c1');
 assert.equal(true,r(`p.weights={A:55,B:25,C:20};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-21'};
 p.examRules={modules:[{minimum:50,groups:['B','C']}]};p.examWeights={B:{questions:10},C:{questions:10}};
 p.dayChange={date:'2026-12-20',resume:dayKey(d),minutes:0,order:[items[0].id],at:+dayPlus(d,-1)};
 function sample(i,ok,days){return {id:items[i].id,n:10,ok,time:+dayPlus(d,-days),fresh:true}}
 state.logs=[sample(1,4,1),sample(1,4,1)];cfg.minutes.fill(60);
 function first(){return week()[0].slots[0].id}
 function risks(){return [...ctx().balance.rows].filter(([,x])=>x.risk).map(([g])=>g).join()}
 !risks()&&ctx().entries.get(items[1].id).moduleAttention&&first()===items[0].id`));
 assert.equal(true,r(`state.logs=[sample(1,1,1),sample(1,1,2),sample(2,7,1),sample(2,7,2)];
 risks()==='B'&&first()===items[0].id`));
 assert.equal(true,r(`state.logs.forEach(l=>l.time-=8*86400000);risks()==='B'&&first()===items[1].id`));
 assert.equal(true,r(`p.examWeights.C.questions=30;!risks()&&first()===items[0].id`));
 assert.equal(true,r(`p.examWeights.C.questions=10;state.logs=[sample(1,4,1),sample(1,4,2),sample(2,5,1),sample(2,5,2)];!risks()`));
});
test('Simulado alinhado protege a matéria afetada por 28 dias de calendário, sem apagar histórico',()=>{
 const r=setup();
 assert.equal(true,r(`state=legacyInitial();p=Mentor.update26(state);items=studyItems();
 var mock={id:'simulado1',name:'Teste',date:dayKey(dayPlus(d,-27)),penalty:0,weighted:true,
 rows:Object.keys(p.weights).map((subject,i)=>({subject,total:p.examWeights[subject].questions,weight:i<7?1:2,correct:i===0?0:i<6?1:p.examWeights[subject].questions,wrong:0}))};
 p.externalMocks={simulado1:mock};var a=Mentor.evidence26(p,+d);
 a[0].zero&&a[0].danger&&a[6].moduleBelow&&!a[6].danger&&a[6].factor===1&&ctx().balance.rows.get('Português').risk`));
 assert.equal(true,r(`[28,142].every(days=>{mock.date=dayKey(dayPlus(d,-days));const x=Mentor.evidence26(p,+d)[0];
 return x.stale&&x.exam===mock.date&&!x.zero&&!x.danger&&x.factor===1&&!ctx().balance.rows.get('Português').risk})`));
});
test('Acerto observado não promove domínio sem evidência suficiente',()=>{
 const r=setup();
 assert.equal(true,r(`function check(n){return Mentor.decisionMatrix({relevance:'Alta',target:88,performance:{recentN:n,recentOK:n,recentDates:new Set([1,2])}})}
 var a=check(20);a.observed===100&&a.band==='Médio'&&Mentor.evidenceLabel(a).includes('Confirme em outra sessão')&&check(29).band==='Alto'&&check(10).band==='A medir'`));
});
test('Pendência longa suspende previsão e incentivo, sem apagar tempo',()=>{
 const r=setup('A | a1\nA | a2\nA | a3\nA | a4\nA | a5\nB | b');
 assert.equal(true,r(`p.weights={A:60,B:40};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-10'};
 p.incidence=Object.fromEntries(items.slice(0,5).map(t=>[t.id,{value:20,source:'Banco',scope:'materia',priority:1}]));
 p.stages=Object.fromEntries(items.slice(0,3).map(t=>[t.id,2]));p.focusHistory=items.slice(0,3).map((t,i)=>({id:t.id,ended:+dayPlus(d,-10),ms:[20,25,30][i]*60000}));
 function row(){return ctx().balance.rows.get('A')}var before=row();p.focusHistory.push({id:items[3].id,ended:+dayPlus(d,-1),ms:200*60000});
 before.cost===50&&row().cost===null&&row().overrun&&row().factor<before.factor&&p.focusHistory.length===4`));
});
test('Flashcards manuais e livres abatem o teto, sem quitar ou duplicar revisões',()=>{
 const r=routeApp();
 assert.equal(true,r(`cfg.minutes.fill(180);var id=items[0].id,todayKey=dayKey(d);
 p.focusHistory=items.map(t=>({id:t.id,ended:+dayPlus(d,-6),ms:1800000}));
 p.studyReviewDays=Object.fromEntries(items.map(t=>[t.id,{'2026-12-16':true}]));
 function reviews(){return week()[0].slots.filter(s=>s.review).reduce((n,s)=>n+s.min,0)}
 var original=reviews();openManualStudy();onSave({get:k=>({topic:id,minutes:'20',activity:'cards',date:todayKey})[k]});
 original===45&&reviews()===20&&p.focusHistory.at(-1).cardsOnly&&!p.focusHistory.at(-1).reviewDone`));
 assert.equal(true,r(`state.freeFocusHistory=[{id:'livre',date:todayKey,ended:+d,ms:1500000}];openTimeLink('livre');onSave({get:k=>({topic:id,activity:'cards'})[k]});
 !reviews()&&Mentor.reviewUsed(p,todayKey,[],d)===45&&activeReviewQueue(p,items,[],todayKey).some(t=>t.id===id)&&!state.freeFocusHistory.length`));
 assert.equal(true,r(`p.focusHistory.push({id,review:true,ms:900000,ended:+d});var saved=[{id,review:true,min:15,done:true}];
 Mentor.reviewUsed(p,todayKey,saved,d)===60&&Mentor.committedMinutes(p,todayKey,saved,d)===60`));
});
test('Terceira leve depende da escolha nos dois regimes e preserva a faixa de 4h',()=>{
 const r=setup('A\nB\nC\nD');
 assert.ok(r(`['','2027-01-30'].every(deadline=>{
 p.priorityConfig={mode:'adaptive',deadline};return [179,180,210,239,240].every(m=>[false,true].every(opt=>{
 cfg.minutes.fill(m);cfg.thirdLight=opt;const slots=week()[0].slots,ids=[...new Set(slots.map(s=>s.id))];
 return ids.length===(m>=240||m>=180&&opt?3:2)&&slots.reduce((n,s)=>n+s.min,0)<=m&&
 (m>=240||slots.filter(s=>s.id===ids[2]).every(s=>!Mentor.isHighSlot(s)))
 }))})`));
});

test('Custo desconhecido é conservador e uma previsão invalidada não melhora o fator',()=>{
 const r=setup('A | a1\nA | a2\nA | a3\nA | a4\nB | b');
 assert.ok(r(`p.weights={A:53,B:47};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-10'};
 p.incidence=Object.fromEntries(items.slice(0,4).map((t,i)=>[t.id,{value:i===3?85:5,source:'Banco',scope:'materia',priority:1}]));
 function row(){return ctx().balance.rows.get('A')}
 var initial=row();p.stages=Object.fromEntries(items.slice(0,3).map(t=>[t.id,2]));
 p.focusHistory=items.slice(0,3).map(t=>({id:t.id,ms:960*60000,ended:+dayPlus(d,-3)}));
 var before=row();p.focusHistory.push({id:items[3].id,ms:961*60000,ended:+dayPlus(d,-1)});
 initial.efficiency===.8&&before.efficiency===.5&&row().cost===null&&row().overrun&&row().efficiency===.5&&row().factor<before.factor`));
});
test('Risco possível e disciplina sem medição usam apenas oportunidade leve, sem monopolizar o saldo',()=>{
 const r=setup('A\nB\nC\nD\nE');
 assert.ok(r(`p.weights={A:40,B:25,C:20,D:10,E:5};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-21'};
 p.examRules={modules:[{minimum:50,groups:['D','E']}]};state.logs=[{id:items[3].id,n:20,ok:8,time:+dayPlus(d,-1),fresh:true}];
 cfg.minutes.fill(240);var days=week(),ss=days[0].slots;
 ss[0].id===items[0].id&&ss[2].id===items[3].id&&ss[2].activity==='diagnostic'&&ss[2].min===25&&
 ss.filter(s=>s.id===items[3].id).length===1&&ss.reduce((n,s)=>n+s.min,0)===240&&
 days[1].slots.some(s=>s.id===items[4].id&&s.activity==='diagnostic')&&!ctx().balance.rows.get('E').risk`));
 assert.ok(r(`cfg.minutes.fill(30);week()[0].slots[0].id===items[0].id&&week()[0].slots.length===1`));
});
test('As duas teorias têm prática integrada no mesmo tempo, inclusive no estudo livre',()=>{
 const r=routeApp();
 assert.ok(r(`cfg.minutes.fill(180);var ss=week()[0].slots,heavy=ss.filter(Mentor.isTheorySlot),c=ctx();
 heavy.length===2&&heavy.every(s=>Mentor.practicePlan(s).includes('40 min para teoria e 20 min para questões e correção')&&
 Mentor.guideToday(items.find(t=>t.id===s.id),s,c,p).includes('mesmo cronômetro'))&&
 ss.reduce((n,s)=>n+s.min,0)===180&&!Mentor.practicePlan({review:true,min:60})&&!Mentor.practicePlan({activity:'practice',min:60})&&
 Mentor.practicePlan({activity:'theory',min:25}).includes('sem consulta')`));
});
test('Zero recente só reconhece recuperação com inéditas posteriores em duas datas',()=>{
 const r=setup();
 assert.ok(r(`state=legacyInitial();p=Mentor.update26(state);items=studyItems();
 var mock={id:'simulado1',name:'Teste',date:dayKey(dayPlus(d,-14)),penalty:0,weighted:true,
 rows:Object.keys(p.weights).map((subject,i)=>({subject,total:p.examWeights[subject].questions,weight:i<7?1:2,correct:i<7?i:10,wrong:0}))};
 p.externalMocks={simulado1:mock};function zero(){return Mentor.evidence26(p,+d)[0]}
 function series(days,ok,fresh=true){return {id:items.find(t=>t.group==='Português').id,n:10,ok,time:+dayPlus(d,-days),fresh}}
 state.logs=[series(15,10),series(14,10),series(2,10,false),series(1,10)];
 !zero().recovered&&Math.abs(zero().zeroFactor-5/3)<1e-8`));
 assert.ok(r(`state.logs=[series(2,10),series(1,10)];zero().recovered&&!zero().danger&&zero().factor===1.15&&!ctx().balance.rows.get('Português').risk`));
 assert.ok(r(`state.logs=[series(2,5),series(1,5)];zero().zeroFactor===1.5&&!zero().recovered&&zero().danger`));
 assert.ok(r(`state.logs=[series(2,1),series(1,1)];zero().confirmed&&zero().zeroFactor===2&&zero().factor===3`));
 assert.ok(r(`state.logs=[];[7,8,14,21,27,28].map(n=>{mock.date=dayKey(dayPlus(d,-n));return zero().zeroFactor}).every((x,i,a)=>i===0?x===2:x<a[i-1])`));
});

test('Piloto · a quarta leve é opcional de 5h a 5h59 sem alterar os demais limites',()=>{
 const r=setup('A\nB\nC\nD\nE\nF');
 assert.ok(r(`p.stages=Object.fromEntries(items.map(t=>[t.id,1]));
 var returnTest=[299,300,330,359,360].every(m=>[false,true].every(opt=>{
  cfg.minutes.fill(m);cfg.fourthLight=opt;
  const ss=week()[0].slots,ids=[...new Set(ss.map(s=>s.id))];
  return ids.length===(m>=360||m>=300&&opt?4:3)&&ss.reduce((n,s)=>n+s.min,0)===m&&
   (m>=360||ss.filter(s=>s.id===ids[3]).every(s=>!Mentor.isHighSlot(s)))
 }));returnTest`));
});
test('Piloto · estagnação só suspende o incentivo depois de correção comparável e reteste',()=>{
 const r=setup('A | a1\nA | a2\nA | a3\nA | a4\nB | b');
 assert.ok(r(`p.weights={A:53,B:47};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-10'};
 p.incidence=Object.fromEntries(items.slice(0,4).map((t,i)=>[t.id,{value:25,source:'Banco',scope:'materia',priority:1}]));
 p.stages=Object.fromEntries(items.slice(0,3).map(t=>[t.id,2]));
 p.focusHistory=items.slice(0,3).map(t=>({id:t.id,ms:60*60000,ended:+dayPlus(d,-25)}));
 var id=items[3].id,sid=crypto.randomUUID();
 p.focusHistory.push({id,ms:600000,ended:+dayPlus(d,-19)},{id,ms:600000,ended:+dayPlus(d,-4),sessionId:sid});
 state.logs=[17,16,3,1].map(j=>({id,n:10,ok:2,time:+dayPlus(d,-j),fresh:true}));
 function row(){return ctx().balance.rows.get('A')}
 var before=row();p.sessionChecks={[sid]:{corrected:true}};
 before.finish>0&&!row().holdFinish`));
 assert.ok(r(`p.sessionChecks[sid].comparable=true;var held=row();held.holdFinish&&held.finish===0&&
 Math.abs(before.factor-held.factor-before.finish)<1e-8&&held.efficiency===before.efficiency&&held.coverage===before.coverage`));
 assert.ok(r(`p.focusHistory.at(-1).ended=+d;!row().holdFinish`));
 assert.ok(r(`p.focusHistory.at(-1).ended=+dayPlus(d,-4);state.logs.at(-1).ok=4;!row().holdFinish&&row().finish>0`));
 assert.ok(r(`state.logs.at(-1).ok=2;p.examRules={discursive:{groups:['A'],points:30,minimum:50}};!row().holdFinish`));
});
test('Piloto · registro opcional não duplica questões, minutos ou revisão e sobrevive ao merge',()=>{
 const r=routeApp();
 assert.ok(r(`var id=items[0].id;state.logs=[{id,n:10,ok:6,time:+d,fresh:true}];
 openManualStudy();onSave({get:k=>({topic:id,date:dayKey(d),minutes:'45',activity:'theory',check_theory:'on',check_practice:'on'})[k]});
 var f=p.focusHistory.at(-1),sid=f.manualId,base=structuredClone(state);editCheck(sid);
 onSave({get:k=>({check_corrected:'on',check_practice:'on'})[k]});validate(state);
 p.sessionChecks[sid].corrected&&p.focusHistory.length===1&&p.focusHistory[0].ms===2700000&&state.logs.length===1&&!f.reviewDone&&
 !p.studyReviewDays?.[id]&&!p.stages?.[id]`));
 assert.ok(r(`var other=structuredClone(base),sid2=crypto.randomUUID();
 other.plans[other.active].sessionChecks[sid2]={theory:true};
 var combined=driveMerge(base,state,other);validate(combined);
 combined.plans[combined.active].sessionChecks[sid].corrected&&combined.plans[combined.active].sessionChecks[sid2].theory`));
});
test('Piloto · filtro e subdivisão pedagógica preservam o grupo oficial e a meta',()=>{
 const r=setup('A | a1\nA | a2\nB | b\nC | c\nD | d\nE | e\nF | f');
 assert.ok(r(`p.weights={A:30,B:20,C:18,D:15,E:10,F:7};p.unknown=[];p.priorityConfig={mode:'adaptive',deadline:'2027-02-21'};
 p.edital={bindings:Object.fromEntries(items.map(t=>[t.id,{group:t.group,subject:t.subject,name:t.name}]))};
 var t=items.find(x=>x.group==='D'),full=ctx(),single=planningContext([t],p,+d);
 p.edital.bindings[items[0].id].subject='Parte 1';p.edital.bindings[items[1].id].subject='Parte 2';
 [full,single,ctx()].every(c=>c.total===100&&c.entries.get(t.id).relevance==='Baixa'&&c.entries.get(t.id).practiceTarget===85)`));
});
