'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(file='index.html'){
 const html=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
 const source=html.split('<script>').pop().split('</script>')[0];
 new vm.Script(source);
 const el=new Proxy(function(){return el},{get:(obj,k)=>k===Symbol.iterator?function*(){}:obj[k]??el});
 el.querySelector=k=>["#mAI","#toggleCourses","#post26","#restDays","#resumeHint","#saveRest"].includes(k)?{}:el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}},FormData:class{*[Symbol.iterator](){yield* Object.entries({unit:'30',reserve:'20',deadline:'',start:'',end:'',part0:'',part1:'',part2:''});for(let i=0;i<7;i++)yield ['day'+i,'60']}}});
 const run=s=>vm.runInContext(s,ctx);
 run('var window=globalThis,self=globalThis;');
 run(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 run(source.split('\ninitStorage();')[0]);
 if(file==='index.html')run('state=legacyInitial()');
 return run;
}
test('projeção até a véspera com pausa',()=>{
 const r=app();assert.deepEqual(Array.from(r("Mentor.projection(localDay('2026-12-18'),'2026-12-21',[60,60,60,60,60,60,60],{start:'2026-12-19',end:'2026-12-19'},121,0)"),v=>v.net),[120,180,240])
})
test('sem alteração na leitura',()=>{
 const r=app();r('weekly();var original=JSON.stringify(state);Mentor.open()');assert.ok(r('original===JSON.stringify(state)'))
})
test('agenda sem alterações equivale à original nos três modos',()=>{
 const a=app(),expected=["920b1ab541a0257e74f948e0ba194c7ea0f01d40efe5b0fad23158db4687bf82","920b1ab541a0257e74f948e0ba194c7ea0f01d40efe5b0fad23158db4687bf82","920b1ab541a0257e74f948e0ba194c7ea0f01d40efe5b0fad23158db4687bf82"]; // Agenda de referência da versão 5942454
 for(const mode of ['original','adaptive','intensive']){
  const code="plan().priorityConfig={mode:'"+mode+"',deadline:'',coverage:85,unknownShare:20};JSON.stringify(makeWeek(localDay('2026-12-21')).map(d=>({...d,slots:d.slots.map(({activity,...s})=>s)})))";
  assert.equal(require('node:crypto').createHash('sha256').update(a(code)).digest('hex'),expected.shift());
 }
})
test('data de prova, pausa e blocos concluídos',()=>{
 const r=app();
 r("var id=studyItems()[0].id;var w=makeWeek(localDay('2026-12-21'),[{date:'2026-12-21',slots:[{id,min:15,done:true}]}],null,{pause:{start:'2026-12-22',end:'2026-12-22'},strategy:{deadline:'2026-12-24'}})")
 assert.ok(r("w[0].slots[0].done&&!w[1].slots.length&&w[2].slots.length&&w.slice(3).every(d=>!d.slots.length)"))
})
test('atraso desconta tempo parcial e ignora disciplina complementar',()=>{
 const r=app();assert.equal(r("Mentor.overdue({ids:['a','b'],practiceOnly:['b'],week:{days:[{date:'2026-12-17',slots:[{id:'a',min:30},{id:'b',min:40}]}]},focusHistory:[{id:'a',date:'2026-12-17',ms:600000}]},'2026-12-18').reduce((s,x)=>s+x.min,0)"),20)
})
test('sem disponibilidade, sem previsão',()=>{
 assert.ok(app()("Mentor.projection(new Date(),'',Array(7).fill(0),null,50,0).every(d=>!d.finish&&d.net===0)"))
})
test('link de assunto, disciplina e isolamento de objetivos',()=>{
 const r=app();r("var t=studyItems()[0],p=plan();state.plans.push(structuredClone(p));p.materials={['g:'+JSON.stringify([t.group,t.subject])]:{label:'Curso',ref:'A',url:'https://example.org/curso'},['t:'+t.id]:{label:'Aula',ref:'B',url:'https://example.org/aula'}}");
 assert.match(r("Mentor.link(t)"),/org\/aula/);assert.match(r("delete p.materials['t:'+t.id];Mentor.link(t)"),/org\/curso/);assert.equal(r('state.active=1;Mentor.link(t)'),'')
})
test('links com credenciais e protocolos ativos são rejeitados',()=>assert.ok(app()("['javascript:x','https://a:b@example.org','https://example.org/?token=a'].every(u=>!Mentor.safe(u))")))
test('conflito entre dois materiais',()=>assert.throws(()=>app()("driveMerge({url:'a'},{url:'b'},{url:'c'},'estudos.plans[0].materials.t:id')"),/Duas edições/))
test('cartões e histórico preservados na cópia completa',()=>{
 const r=app();assert.ok(r("var id=studyItems()[0].id;state.cards=Array.from({length:10000},(_,i)=>({id,ankiKey:'a'+i,q:'Q'+i,a:'A',due:i,step:i%5,ankiHeld:i%2===0}));var before=JSON.stringify(state.cards);plan().materials={['t:'+id]:{label:'ABC',ref:'A',url:'https://example.org'}};Mentor.open();var restored=validate(JSON.parse(JSON.stringify(state)));JSON.stringify(restored.cards)===before&&restored.plans[0].materials['t:'+id].label==='ABC'&&Mentor.facts(plan(),syllabusTopics(),new Date()).due===5000"))
})
test('domingo e segunda não misturam as semanas do programa elegível',()=>{
 const r=app();assert.equal(r("var id=syllabusTopics()[0].id;state.logs=[{id,time:+localDay('2026-12-20'),n:25,ok:15,fresh:true}];Mentor.facts(plan(),syllabusTopics(),localDay('2026-12-21')).current.questions"),0);
 assert.equal(r("Mentor.facts(plan(),syllabusTopics(),localDay('2026-12-20')).current.questions"),25)
 // The former fixture used an ineligible legacy catalog entry. Preserve
 // its exclusion explicitly, not by weakening the week boundary assertion.
 assert.equal(r("var legacy=studyItems().find(t=>!syllabusTopics().some(s=>s.id===t.id));!!legacy"),true);
 assert.equal(r("state.logs.push({id:legacy.id,time:+localDay('2026-12-20'),n:40,ok:40,fresh:true});Mentor.facts(plan(),syllabusTopics(),localDay('2026-12-20')).current.questions"),25)
})
test('aplicar, reabrir e aplicar de novo mantém a distribuição',async()=>{
 const r=app();r("scheduleSave=async()=>{};queueDrive=()=>{};createStudyCheckpoint=async()=>{};render=()=>{};var id=studyItems()[0].id;plan().week={days:[{date:'2020-01-01',slots:[{id,min:30,done:false,requested:true}]}]};Mentor.open()");
 await r('document.onclick()');assert.ok(r("!!plan().mentor"),r('document.textContent')+'');
 const saved=r("JSON.stringify(plan().week.days)");assert.equal(saved,r('JSON.stringify(weekly())'));
 r('Mentor.open()');await r('document.onclick()');assert.equal(saved,r('JSON.stringify(weekly())'));assert.equal(r('weekly().flatMap(d=>d.slots).filter(s=>s.recovered).length'),1)
})
test('recusa uma prévia desatualizada',async()=>{
 const r=app();r("Mentor.open();plan().name='mudou'");await r('document.onclick()');assert.match(r('document.textContent'),/mudaram/);assert.ok(r('!plan().mentor'))
})
test('falha de escrita mantém a agenda anterior',async()=>{
 const r=app();r("scheduleSave=async()=>{throw Error('sem espaço')};createStudyCheckpoint=async()=>{};weekly();var snap=JSON.stringify(state);Mentor.open()");await r('document.onclick()');assert.ok(r('snap===JSON.stringify(state)'));assert.match(r('document.textContent'),/sem espaço/)
})
test('tempo zerado na pausa e nenhuma reposição perdida na fila',()=>{
 const r=app();assert.ok(r("var queue=[{id:studyItems()[0].id,min:65}];var days=makeWeek(localDay('2026-12-21'),[],null,{cfg:{minutes:[0,30,30,0,0,0,0],block:30},queue,pause:{start:'2026-12-21',end:'2026-12-21'}});days[0].slots.length===0&&queue[0].min===65&&days[1].slots.length===1&&!days[1].slots[0].recovered"))
})
test('RFB 2026 · atualização preserva o histórico completo, outros objetivos e 10 mil cartões',()=>{
 const r=app();r(`var p=plan(),id=syllabusTopics()[0].id;
 p.stages={[id]:2};p.materials={['t:'+id]:{url:'https://example.org/aula',label:'Teste',ref:'1'}};
 p.focusHistory=[{id,ms:50000,ended:Date.now()}];state.logs=[{id,n:32,ok:22,time:Date.now(),fresh:true}];
 state.cards=Array.from({length:10000},(_,i)=>({id,q:'Q'+i,a:'A',due:i,step:i%5,ankiKey:'anki-'+i,ankiHeld:i%5===0}));
 state.plans.push(structuredClone(p));var before=structuredClone(state);
 Mentor.update26(state);state=validate(JSON.parse(JSON.stringify(state)))`);
 assert.ok(r("['cards','logs'].every(k=>equalStudy(state[k],before[k]))&&equalStudy(state.plans[1],before.plans[1])&&['materials','focusHistory'].every(k=>equalStudy(plan()[k],before.plans[0][k]))&&plan().stages[id]===2&&studyItems().every(t=>t.id===id||!plan().stages[t.id])&&before.plans[0].ids.every(id=>plan().ids.includes(id))"));
 assert.equal(r('syllabusTopics().length'),766);assert.equal(r("Mentor.facts(plan(),syllabusTopics(),new Date()).due"),8000);
 assert.throws(()=>r("Mentor.update26(state)"),/Confira/);
})
test('RFB 2026 · 220 pontos e módulos corrigidos',()=>{
 const r=app();r("var p=Mentor.update26(state),rules=examStudyRules(p)");
 assert.equal(r("resolveExamWeights(p,studyItems()).total"),220);
 assert.ok(r("rules.modules[0].groups.includes('Direito Constitucional')&&rules.modules[0].groups.includes('Direito Administrativo')&&rules.modules[1].groups.includes('Contabilidade Geral')&&rules.discursive.groups.length===1&&rules.discursive.groups[0]==='Direito Tributário e Previdenciário'"));
 assert.equal(r("priorityConfig().deadline"),'2027-03-21')
})
test('RFB 2026 · risco de módulo e zero com simulados compatíveis',()=>{
 const r=app();r(`var p=Mentor.update26(state),mock={id:'simulado1',name:'Teste',date:'2026-12-18',penalty:0,weighted:true,rows:Object.keys(p.weights).map((subject,i)=>({subject,total:p.examWeights[subject].questions,weight:i<7?1:2,correct:i<7?i:10,wrong:0}))};p.externalMocks={simulado1:mock};var a=Mentor.evidence26(p,+localDay('2026-12-19'))`);
 assert.ok(r("a[0].zero&&a[0].factor===2.5&&a[1].danger&&!a[10].danger&&!Mentor.mockReadiness(mock).passes"));
 assert.ok(r("mock.rows[1].total++;!Mentor.mockReadiness(mock)"))
})
test('RFB 2026 · redação somente no conteúdo correto, carga diária e véspera',()=>{
 const r=app();r("var p=Mentor.update26(state);p.capacity={minutes:Array(7).fill(120),block:30,auto:false};var w=makeWeek(localDay('2027-03-16')),writing=w.flatMap(d=>d.slots).filter(s=>s.discursive)");
 assert.ok(r("w.every(d=>d.slots.reduce((n,s)=>n+s.min,0)<=120)&&w.slice(5).every(d=>!d.slots.length)&&writing.length===1&&studyItems().find(t=>t.id===writing[0].id).group==='Direito Tributário e Previdenciário'"))
})
test('RFB 2026 · correspondências não assinalam conclusões por aproximação',()=>{
 const r=app();assert.equal(r("var links=Mentor.related26(plan(),topics());new Set(links.map(l=>l.prev.id)).size"),102);
 assert.ok(r("links.every(l=>l.block.length && l.block.every(t=>t.group===l.v.group))"));
 assert.ok(r("Mentor.correlate([{group:'A',name:'1. Exemplos.'}],[{group:'B',name:'1. Exemplos.'}]).length===0"));
 assert.equal(r("Mentor.update26(state);followMetrics().complete"),0)
})
test('RFB 2026 · sessão ativa impede migração',()=>{
 const r=app();assert.throws(()=>r("plan().timer={};Mentor.update26(state)"));assert.ok(r('!plan().post26'))
})
test('RFB 2026 · prazo curto exibe os dois conjuntos sem apagar assuntos',()=>{
 const r=app();r(`Mentor.update26(state);var orig=JSON.stringify(state);FormData=class{*[Symbol.iterator](){yield* Object.entries({unit:'120',reserve:'25',deadline:dayKey(dayPlus(new Date(),3)),start:'',end:'',part0:'',part1:'',part2:''});for(let i=0;i<7;i++)yield ['day'+i,'90']}};Mentor.open()`);
 assert.match(r("document.innerHTML"),/Fora do tempo estimado · 765/);assert.match(r("document.innerHTML"),/Priorizar até a prova · 1/);
 assert.ok(r("JSON.stringify(state)===orig&&studyItems().length===766"))
})
test('RFB 2026 · reposições limitadas a um quarto dos minutos flexíveis',()=>{
 const r=app();r("var p=Mentor.update26(state);var queue=[{id:studyItems()[0].id,min:180}],w=makeWeek(localDay('2027-03-01'),[],null,{cfg:{minutes:Array(7).fill(120),block:30},queue})");
 assert.ok(r('w.every(d=>!d.slots[0]?.recovered&&d.slots.filter(s=>s.recovered).reduce((n,s)=>n+s.min,0)<=30)&&queue.length===0'))
})
test('ciclo padrão · domingo prova, segunda descanso e terça pré-edital',()=>{
 const r=app();r("var p=Mentor.update26(state);p.capacity={minutes:Array(7).fill(90),block:30,auto:true}");
 assert.equal(r("Mentor.cycle(p,localDay('2027-03-20')).phase"),'post');
 assert.equal(r("Mentor.cycle(p,localDay('2027-03-21')).phase"),'exam');
 assert.equal(r("Mentor.cycle(p,localDay('2027-03-22')).phase"),'rest');
 assert.equal(r("Mentor.cycle(p,localDay('2027-03-23')).phase"),'pre');
 assert.ok(r("var w=makeWeek(localDay('2027-03-21'));!w[0].slots.length&&!w[1].slots.length&&w[2].slots.length>0&&!w.flatMap(d=>d.slots).some(s=>s.discursive||s.mixed)"))
})
test('descanso zero, personalizado e virada de ano',()=>{
 const r=app();r("var p=plan();p.priorityConfig={deadline:'2026-12-31'};p.edital={examDay:'2026-12-31'};p.restDays=0");
 assert.equal(r("Mentor.cycle(p,localDay('2027-01-01')).phase"),'pre');
 assert.equal(r("p.restDays=4;Mentor.cycle(p,localDay('2027-01-02')).resume"),'2027-01-05');
 assert.ok(r("var w=makeWeek(localDay('2027-01-01'));w.slice(0,4).every(d=>!d.slots.length)&&!!w[4].slots.length"));
 assert.throws(()=>r("p.restDays=-1;validate(state)"))
})
test('edital antigo é só referência e sua data não apaga pendências atuais',()=>{
 const r=app();r("var p=plan(),id=p.ids[0];p.priorityConfig={deadline:'2025-12-01'};p.edital={examDay:'2025-12-01'};p.week={start:'2026-12-14',days:[{date:'2026-12-16',slots:[{id,min:30,done:false,requested:true}]}],backlog:[{id,min:30}]}");
 assert.equal(r("Mentor.overdue(p,'2026-12-18').length"),2);
 assert.ok(r("var c=Mentor.cycle(p,localDay('2026-12-18'));c.phase==='pre'&&c.reference&&!c.exam"));
 assert.ok(r("weekly().some(d=>d.slots.length)&&priorityConfig().deadline==='2025-12-01'"))
})
test('pré-edital respeita pausa e dia livre na retomada',()=>{
 const r=app();r("var p=plan();p.priorityConfig={deadline:'2027-03-21'};p.edital={examDay:'2027-03-21'};p.capacity={minutes:[0,30,0,30,30,30,0],block:30};var w=makeWeek(localDay('2027-03-22'),[],null,{pause:{start:'2027-03-24',end:'2027-03-24'}})");
 assert.ok(r("w.slice(0,3).every(d=>!d.slots.length)&&w[3].slots.length===1"))
})
test('autoavaliação antiga não interfere nos pesos nem na agenda',()=>{
 const r=app();assert.ok(r("var p=plan(),g=studyItems()[0].group;p.startingLevels={[g]:'avancado'};var a=JSON.stringify(makeWeek(localDay('2026-12-21')).map(d=>({...d,slots:d.slots.map(({activity,...s})=>s)})));p.startingLevels[g]='novo';JSON.stringify(makeWeek(localDay('2026-12-21')).map(d=>({...d,slots:d.slots.map(({activity,...s})=>s)})))===a"))
})
test('inéditas separadas de revisões, dias distintos, amostra recente e histórico',()=>{
 const r=app();r(`var id=studyItems()[0].id;state.logs=[['2026-01-01',10,5,true],['2026-12-16',5,4,true],['2026-12-16',4,3,true],['2026-12-17',10,10,false],['2026-12-19',5,3,true]].map(([day,n,ok,fresh])=>({id,n,ok,fresh,time:+localDay(day)}));var a=Mentor.records(studyItems(),localDay('2026-12-18')).get(id)`);
 assert.ok(r("a.dates.size===2&&a.n===19&&a.ok===12&&a.recentN===9&&a.recentOK===7"))
})
test('acerto inseguro preserva pontuação, explica a revisão e escapa a anotação',()=>{
 const r=app();r(`var id=studyItems()[0].id,l={id,fresh:true,time:Date.now(),n:10,ok:9,...Mentor.sessionData(new Map([['uncertain','3'],['cause','prazo'],['gap','<img src=x>']]),10,9)};state.logs=[l];var a=Mentor.records(studyItems(),Date.now()).get(id)`);
 assert.ok(r("a.ok===9&&a.action.includes('inseguros')&&Mentor.reviewList(new Map([[id,studyItems()[0]]]),new Date()).includes('&lt;img')"));
 assert.throws(()=>r("Mentor.sessionData(new Map([['uncertain','4']]),5,3)"));
 assert.ok(r("validate(JSON.parse(JSON.stringify(state))).logs[0].uncertain===3"))
})
test('simulado misto único no mês final e sem exceder o dia disponível',()=>{
 const r=app();r("var p=Mentor.update26(state);p.capacity={minutes:Array(7).fill(120),block:30,auto:true};var w=makeWeek(localDay('2027-03-02')),mixed=w.flatMap(d=>d.slots).filter(s=>s.mixed)");
 assert.ok(r("mixed.length===1&&mixed[0].min>=60&&mixed[0].min<=90&&w.every(d=>d.slots.reduce((n,s)=>n+s.min,0)<=120)"));
 assert.ok(r("!makeWeek(localDay('2027-01-02')).flatMap(d=>d.slots).some(s=>s.mixed)"))
})
test('terceiro objetivo reaproveita histórico do primeiro mesmo ao sair do segundo',async()=>{
 const r=app();r(`var id=syllabusTopics()[0].id,t=syllabusTopics()[0];plan().stages={[id]:2};plan().focusHistory=[{id,ms:1000,ended:Date.now()}];state.logs=[{id,n:15,ok:12,time:Date.now(),fresh:true}];state.plans.push({name:'Outro',ref:'Teste',own:true,ids:[],weights:{}});state.active=1;scheduleSave=async()=>{};render=queueDrive=()=>{};createStudyCheckpoint=async()=>{};var draft={role:'Terceiro',groups:[{name:'Língua Portuguesa',body:t.name,weight:10}],pages:[],examDay:'2027-07-01'}`);
 await r("applyContestDraft(draft,'apply')");
 assert.ok(r("plan().ids.includes(id)&&plan().stages[id]===2&&stats(id).n===15&&plan().focusHistory.length===1&&priorityConfig().deadline==='2027-07-01'"))
})
test('objetivo manual · sessão reaproveitada uma vez, registro idêntico e assunto ambíguo',()=>{
 const r=app();r(`var t=syllabusTopics()[0],p=plan();p.stages={[t.id]:2};p.focusHistory=[{id:t.id,ended:Date.now(),ms:8000}];var dst={ids:[t.id]};manualReuse(dst,[t]);manualReuse(dst,[t])`);
 assert.ok(r('dst.stages[t.id]===2&&dst.focusHistory.length===1&&manualMatch(t.name,t.group).id===t.id'));
 assert.ok(r("state.topics.push({...t,id:'teste-outro'});manualMatch(t.name,t.group)===null"))
})
test('registro opcional guarda dúvida sem exigir nota de domínio',()=>{
 const r=app();r("var t=syllabusTopics()[0];study(t.id);onSave(new Map([['n','8'],['ok','7'],['kind','Inéditas'],['q',''],['a',''],['uncertain','2'],['cause','atencao']]))");
 assert.ok(r("stats(t.id).ok===7&&state.logs[0].uncertain===2&&state.logs[0].cause==='atencao'"))
})
test('ISS Niterói e RFB mantêm cursos e históricos separados',()=>{
 const r=app();
 r("Mentor.update26(state);var iss=Mentor.nitConfig(),draft=contestPresetDraft(iss,'teste.json'),built=makePlan(draft,false);applyPreset(built,iss);state.plans.push(built.plan);state.topics.push(...built.created);state.active=1;validate(state)");
 assert.ok(r("Mentor.isNit(plan())&&!Mentor.isRfb26(plan())&&studyItems().length===126&&studyItems().every(t=>Mentor.link(t).includes('niteroi')||Mentor.link(t).includes('/app/dashboard/cursos/'))"));
 assert.ok(r("var first=studyItems()[0];plan().materials={['t:'+first.id]:{url:'https://example.org/',label:'Minha aula',ref:''}};Mentor.link(first).includes('Minha aula')"));
 assert.ok(r("state.active=0;studyItems().length===766&&studyItems().some(t=>Mentor.link(t).includes('/app/dashboard/cursos/'))&&studyItems().every(t=>!Mentor.link(t).includes('/ldi/'))"));
 assert.throws(()=>r("Mentor.update26(state)"));
});
test('bloco dividido não multiplica nem transfere nota para cada subtópico',()=>{
 const r=app();r(`var rows=[{id:'1',name:'1. Parte geral.',group:'Teste'},{id:'2',name:'1.1. Conceito.',group:'Teste'},{id:'3',name:'1.2. Aplicação.',group:'Teste'}],old={id:'4',group:'Teste',name:'1. Parte geral. 1.1. Conceito. 1.2. Aplicação.'};
 state.topics=[...rows,old];state.plans=[{ids:['1','2','3','4'],name:'Teste',practiceOnly:['4']}];state.active=0;state.logs=[{id:'4',fresh:true,time:Date.now(),n:10,ok:7}]`);
 assert.ok(r("var blocks=Mentor.groupedEvidence(rows,Date.now());blocks.length===1&&blocks[0].block.length===3&&blocks[0].n===10&&blocks[0].ok===7"));
 assert.ok(r("[...Mentor.records(rows,Date.now()).values()].every(a=>a.n===0&&a.prior)"));
});

test('início neutro e exemplos opcionais independentes do plano',()=>{
 const r=app();
 r("state=initial();var localStorage={getItem(k){return this[k]},setItem(k,v){this[k]=v}}");
 assert.ok(r("pristineDefault()&&state.topics.length===0"));
 assert.doesNotMatch(r('welcomeScreen()+editalScreen()'),/Receita|Niterói|Auditor-Fiscal/i);
 assert.equal(r("exampleChoices().map(([id,n,get])=>contestPresetDraft(get(),n).groups.length).join(',')"),'11,9');
 r("smallSet('estudos-exemplo-rfb','removed')");
 assert.equal(r("exampleChoices().map(x=>x[0]).join(',')"),'iss');
 assert.ok(r("pristineDefault()&&equalStudy(state,initial())"));
})
test('Professor de Geografia e Analista Ambiental usam exclusivamente os próprios assuntos e prazos',async()=>{
 for(const name of ['Professor de Geografia','Analista Ambiental']){
  const r=app();
  r("state=initial();render=queueDrive=()=>{};scheduleSave=createStudyCheckpoint=async()=>{}");
  await r(`applyContestDraft(contestPresetDraft({format:'assistente-concurso-v1',name:'${name}',examDay:'2030-06-09',groups:[{name:'Geografia',body:'Cartografia\\nClimatologia',weight:40,questions:20}]},'geo.json'),'apply')`);
  assert.equal(r("plan().name"),name);
  assert.ok(r("state.plans.length===1&&state.topics.length===2&&studyItems().every(t=>t.group==='Geografia')&&priorityConfig().deadline==='2030-06-09'"));
  assert.ok(r("!quizPool().length&&!inventory().length&&!Mentor.isNit(plan())&&!Mentor.isRfb26(plan())"));
  assert.doesNotMatch(r("Mentor.open();document.innerHTML+viewPriorityRanking()+objectiveControls()"),/Receita|Niterói|Auditor-Fiscal|FGV|21\/03\/2027|RFB/i);
 }
})
test('arquivar o último objetivo, cadastrar outro e restaurar mantém as sessões e os cartões',()=>{
 const r=app();
 r("state.onboarded=true;var id=plan().ids[0];state.cards=[{id,q:'a',a:'b',due:1,step:1}];plan().focusHistory=[{id,ms:500,ended:1000}];var old=structuredClone(state);state=archiveSnapshot(state,0,true)");
 assert.ok(r("pristineDefault()&&equalStudy(archiveSnapshot(state,1,false),old)"));
 r("startContest({name:'Geografia',own:true,ids:['geo'],ref:'Pré-edital',weights:{Geografia:1}},[{id:'geo',name:'Clima',subject:'Geografia',group:'Geografia',source:'Manual',inc:null}],true)");
 assert.doesNotMatch(r("objectiveControls()"),/Receita/);
 assert.ok(r("state=validate(archiveSnapshot(state,1,false));equalStudy(plan(),old.plans[0])&&equalStudy(state.cards,old.cards)&&state.plans.length===2"));
})
test('link manual do Gran prevalece na discursiva e pode ser removido sem reativar a sugestão',()=>{
 const r=app();r("Mentor.update26(state);var t=studyItems()[0],lessonKey='t:'+t.id,gran={url:'https://aluno.grancursosonline.com.br/curso/123?aula=5#video',label:'Minha aula',ref:''};Mentor.setMaterial(plan(),lessonKey,gran);state=validate(structuredClone(state))");
 for(const code of ['Mentor.link(t,{discursive:true})','Mentor.rowMaterial(t)']){
  const html=r(code);assert.match(html,/aluno\.grancursosonline\.com\.br\/curso\/123\?aula=5#video/);assert.doesNotMatch(html,/estrategia/);assert.match(html,/target="_blank"/);
 }
 r("Mentor.setMaterial(plan(),lessonKey,null);state=validate(structuredClone(state))");
 assert.doesNotMatch(r('Mentor.link(t,null,true)'),/estrategia|grancursos/);
 assert.ok(r("studyItems().some(t=>Mentor.link(t).includes('/app/dashboard/cursos/'))"));
 assert.ok(r("plan().hideCourseSuggestions=true;studyItems().every(t=>!Mentor.link(t))"));
 assert.throws(()=>r("Mentor.setMaterial(plan(),lessonKey,{...gran,url:'javascript:alert(1)'})"));
})

test('RFB provisório: links das aulas antigas no assunto, sem gravar ou ativar edital',()=>{
 const r=app();
 r("var p=plan();p.name='Receita Federal · Analista-Tributário · provisório 2026';p.ref='RFB · programa provisório Analista-Tributário 2026';p.officialATRFB=false;var seg={id:'segu',name:'2. Direito Previdenciário. › 2.2. Seguridade Social.',group:'Direito Tributário e Previdenciário',subject:'Direito Tributário e Previdenciário'};p.ids.push(seg.id);var orig=JSON.stringify(state)");
 assert.match(r('Mentor.link(seg,null,true)'),/244727\/aulas\/2289996/);
 assert.match(r('Mentor.link(seg,null,true)'),/244727\/aulas\/2290005/);
 assert.match(r('Mentor.rowMaterial(seg)'),/244727\/aulas\/2289996/);
 assert.ok(r('orig===JSON.stringify(state)'));
 assert.doesNotMatch(r("Mentor.link({...seg,name:'Código de Defesa do Contribuinte LC 225/2026'},null,true)"),/\/aulas\/|\/ldi\//);
 r("p.materials={'t:segu':{url:'https://example.org/aula'}}");
 assert.match(r('Mentor.rowMaterial(seg)'),/example\.org\/aula/);
 assert.doesNotMatch(r('Mentor.rowMaterial(seg)'),/estrategia(?:concursos)?\.com/);
 r("delete p.materials;p.hideCourseSuggestions=true");
 assert.doesNotMatch(r('Mentor.rowMaterial(seg)'),/estrategia(?:concursos)?\.com/);
 r("p.hideCourseSuggestions=false;p.name='Outro concurso';p.ref='Outro edital'");
 assert.doesNotMatch(r('Mentor.rowMaterial(seg)'),/estrategia(?:concursos)?\.com/);
});

test('RFB provisório informa 21/03/2027 e não inicia descanso nem descarta atraso em 01/03',()=>{
 const r=app();
 r("var p=plan(),id=p.ids[0];p.name='Receita Federal · Analista-Tributário · provisório 2026';p.ref='RFB · programa provisório Analista-Tributário 2026';p.officialATRFB=false;p.priorityConfig={mode:'intensive',deadline:'2027-02-28',coverage:85,unknownShare:50};p.week={days:[{date:'2027-02-26',slots:[{id,min:30,requested:true}]}]};");
 assert.ok(r("var z=Mentor.cycle(p,localDay('2027-03-01'));z.phase==='pre'&&!z.exam&&z.announced==='2027-03-21'"));
 assert.match(r('Mentor.phaseText(z)'),/21\/03\/2027/);
 assert.doesNotMatch(r('Mentor.phaseText(z)'),/28\/02\/2027/);
 assert.equal(r("Mentor.overdue(p,'2027-03-01').find(x=>x.id===id)?.min"),30);
 assert.ok(r("makeWeek(localDay('2027-03-01'),[],null,{cfg:{minutes:Array(7).fill(90),block:30,auto:false}})[0].slots.length>0"));
 assert.equal(r("p.priorityConfig.deadline"),'2027-02-28');
 const real=app();
 real("var p=Mentor.update26(state);p.priorityConfig.deadline='2027-02-28';");
 assert.ok(real("Mentor.cycle(p,localDay('2027-03-01')).exam==='2027-03-21'&&Mentor.cycle(p,localDay('2027-03-01')).phase==='post'"));
});
test('Mapa usa as 766 entradas oficiais, não a numeração ou o curso provisórios',()=>{
 const r=app();r("Mentor.update26(state);var a=syllabusTopics();");
 assert.equal(r('a.length'),766);
 assert.equal(r("a.filter(t=>Mentor.link(t).includes('/app/dashboard/cursos/')).length"),563);
 assert.match(r("Mentor.link(a.find(t=>/Origem e evolu[cç][aã]o legislativa no Brasil/i.test(t.name)&&t.group==='Direito Tributário e Previdenciário'))"),/244727\/aulas\/2290005/);
 assert.doesNotMatch(r("Mentor.link(a.find(t=>/Exigência de Salvaguardas/i.test(t.name)&&t.group==='Legislação Aduaneira'))"),/\/aulas\/|\/ldi\//);
});

test('ciclo genérico distingue sem data, estimativa pré-edital e edital vigente',()=>{
 const r=app();r("var p=plan(),today=localDay('2026-12-18');p.name='Concurso de teste';p.ref='Referência de teste';p.priorityConfig={deadline:''}");
 assert.ok(r("Mentor.cycle(p,today).phase==='pre'&&!Mentor.cycle(p,today).exam"));
 assert.ok(r("p.name='Concurso de teste · Pré-edital';p.priorityConfig.deadline='2027-02-28';Mentor.cycle(p,today).phase==='pre'&&!Mentor.cycle(p,today).exam"));
 assert.ok(r("p.name='Concurso de teste';p.edital={examDay:'2027-03-21'};var c=Mentor.cycle(p,today);c.phase==='post'&&c.exam==='2027-03-21'"));
});
test('data passada sem confirmação não cria um descanso fictício',()=>{
 const r=app();r("var p=plan();p.name='Concurso de teste';p.ref='Edital anterior';p.priorityConfig={deadline:'2026-12-17'};p.edital={examDay:'2026-12-17'};");
 assert.ok(r("var c=Mentor.cycle(p,localDay('2026-12-18'));c.phase==='pre'&&!c.exam&&!c.resume"));
});
test('pós-edital reaproveita somente conclusões com correspondência exata e não multiplica registros',()=>{
 const r=app();
 r("var p=Mentor.update26(state),g='Direito Tributário e Previdenciário',items=syllabusTopics(),block=items.filter(x=>x.group===g&&/^2\\.2(?:\\.[1-3])?\\. /.test(x.name));var old='teste-anterior';p.ids.push(old);p.practiceOnly.push(old);p.stages={[old]:2};p.edital.bindings[old]={group:g,subject:g,name:'2. Direito Previdenciário. › '+block.map(t=>t.name).join(' '),inc:null,source:'Dados fictícios'};p.focusHistory=[{id:old,ms:60000,ended:1}];var before=JSON.stringify([state.logs,state.cards,p.focusHistory,p.edital])");
 assert.equal(r("block.length"),4);
 assert.equal(r("Mentor.completionCarry(p).length"),1);
 assert.equal(r("Mentor.reuseCompletion(p)"),4);
 assert.equal(r("Mentor.reuseCompletion(p)"),0);
 assert.ok(r("block.every(t=>p.stages[t.id]===2)&&before===JSON.stringify([state.logs,state.cards,p.focusHistory,p.edital])"));
 assert.ok(r("p.edital.bindings[old].name+=' Conteúdo diferente';p.stages={[old]:2};Mentor.reuseCompletion(p)===0"));
});
test('retomada depois da prova usa o mesmo objetivo e mantém pendências de estudo',()=>{
 const r=app();r("var p=Mentor.update26(state),id=studyItems()[0].id;p.capacity={minutes:Array(7).fill(90),block:30};p.week={start:'2027-03-15',days:[{date:'2027-03-19',slots:[{id,min:25,requested:true},{id,min:30,discursive:true,requested:true}]}]};var before=JSON.stringify(state)");
 assert.ok(r("var c=Mentor.cycle(p,localDay('2027-03-23'));c.phase==='pre'&&Mentor.phaseText(c).includes('sem aquele prazo')&&makeWeek(localDay('2027-03-23'))[0].slots.length>0"));
 assert.ok(r("Mentor.overdue(p,'2027-03-23').some(x=>x.id===id&&x.min===25)&&!Mentor.overdue(p,'2027-03-23').some(x=>x.discursive)&&JSON.stringify(state)===before"));
});
test('prioridade usa amostra comparável e não confunde incidência com peso da disciplina',()=>{
 const r=app();r(`var p=plan(),items=[
 {id:'a2',name:'Separação silábica',group:'Português',subject:'Português',source:'Provas compatíveis',inc:null},
 {id:'a20',name:'Interpretação',group:'Português',subject:'Português',source:'Provas compatíveis',inc:null},
 {id:'b5',name:'Aduana',group:'Aduaneira',subject:'Aduaneira',source:'Provas compatíveis',inc:null},
 {id:'b3',name:'Outro tema',group:'Aduaneira',subject:'Aduaneira',source:'Provas compatíveis',inc:null}];
 p.weights={'Português':10,'Aduaneira':44};p.examWeights={};p.unknown=[];state.logs=[];
 p.incidence=Object.fromEntries(items.map((t,i)=>[t.id,{value:[2,20,5,3][i],source:'Amostra compatível',sampleId:'t1',priority:1,scope:'materia',sampleGroup:t.group}]));
 var today=localDay('2026-12-19'),ctx=planningContext(items,p,+today);`);
 assert.equal(r("Mentor.studySelection(items,p,today,3,ctx).keep.map(t=>t.id).join(',')"),'b5,a20,b3');
 assert.ok(r("var cut=Mentor.studySelection(items,p,today,1,ctx);!cut.fits&&!cut.allow"));
 assert.ok(r("var before=JSON.stringify(p);Mentor.studySelection(items,p,today,3,ctx);before===JSON.stringify(p)"));
});
test('recorte conserva revisão, respeita pré-requisito e não é acionado por só uma data manual',()=>{
 const r=app();r(`var p=plan(),items=syllabusTopics().slice(0,4),today=localDay('2026-12-19');p.stages={[items[3].id]:2};
 p.mentor={unit:60,reserve:20,prioritize:true};p.priorityConfig={deadline:'2027-03-21'};
 p.incidence={[items[1].id]:{value:50,source:'Teste',priority:2,scope:'materia',prerequisites:[items[0].name]}};
 var ctx=planningContext(items,p,+today),cut=Mentor.studySelection(items,p,today,1,ctx)`);
 assert.ok(r("cut.keep[0].id===items[0].id&&cut.review[0].id===items[3].id&&cut.later.length===2"));
 assert.equal(r("Mentor.savedSelection(items,p,today,scheduleConfig(),null,ctx)"),null);
});
test('ISS: mapa antigo abre a aula em Hoje e Assuntos, com fallback sem fingir link direto',()=>{
 const r=app();r(`state=initial();render=queueDrive=()=>{};var d=contestPresetDraft(Mentor.nitConfig(),'iss.json');var imp=makePlan(d,false);applyPreset(imp,d.preset);state.topics=imp.created;state.plans=[imp.plan];state.active=0;var x=syllabusTopics(),iss=x.find(t=>/Código Tributário de Niterói/.test(t.name)),other=x.find(t=>/Periféricos/.test(t.name))`);
 assert.equal(r('x.length'),126);
 assert.equal(r("x.filter(t=>Mentor.link(t).includes('/app/dashboard/cursos/')).length"),119);
 assert.match(r('Mentor.rowMaterial(iss)'),/303146\/aulas\/(2859351|2859352|2859356)/);
 assert.match(r('Mentor.rowMaterial(other)'),/sem aula direta confirmada/);
 assert.ok(r("plan().hideCourseSuggestions=true;!Mentor.link(iss).includes('estrategia')"));
});

test('orçamento comum começa hoje, respeita folga e não desconta o mesmo bloco e sessão duas vezes',()=>{
 const r=app();
 assert.deepEqual(JSON.parse(r(`var p=plan(),today=localDay('2027-03-20'),stamp=dayKey(today),t=studyItems()[0],u=studyItems()[1];
 p.focusHistory=[{id:t.id,date:stamp,ms:40*60000,ended:+today-60000},{id:u.id,date:stamp,ms:12*60000,ended:+today-60000}];
 p.timer={id:t.id,date:stamp,ms:5*60000,since:0};
 const old=[{date:stamp,slots:[{id:t.id,min:30,done:true},{id:t.id,min:20,done:false}]}];
 var w=makeWeek(today,old,null,{cfg:{minutes:[150,150,150,150,150,150,150],auto:false,block:20}});
 JSON.stringify({charged:Mentor.committedMinutes(p,stamp,old[0].slots,today),remaining:w[0].slots.slice(2).reduce((s,x)=>s+x.min,0),pause:Mentor.dayCapacity(today,[150,150,150,150,150,150,150],{start:stamp,end:stamp})})`)),{charged:62,remaining:88,pause:0})
})

test('véspera entra no Mentor mas o teto diário não promete uma passagem impossível por todas as matérias',()=>{
 const r=app();
 r(`var p=plan();Mentor.update26(state);p=plan();
 const today=localDay('2027-03-20'),deadline='2027-03-21',items=studyItems();
 var cfg={minutes:Array(7).fill(150),auto:false,block:30},ctx=planningContext(items,p,+today);
 var preview=Mentor.selectedFor(items,p,today,cfg,null,ctx,{unit:30,reserve:0,deadline});
 var w=makeWeek(today,[],null,{cfg});`);
 // Simulado e discursiva ocupam os dois lugares de carga alta: não prometer teoria nova.
 assert.ok(r('preview.keep.length===0 && !preview.fits && preview.allow===null'));
 assert.ok(r('w[0].slots.filter(Mentor.isHighSlot).length===2 && w[0].slots.every(s=>s.activity!=="theory")'));
 assert.ok(r("new Set(w[0].slots.filter(x=>!x.mixed&&!x.discursive).map(x=>items.find(t=>t.id===x.id).subject)).size<=2 && w.slice(1).every(d=>d.slots.length===0)"));
 assert.deepEqual(JSON.parse(r(`JSON.stringify([119,120,240].map(m=>[Mentor.theoryLimit(m,'pre'),Mentor.theoryLimit(m,'post')]))`)), [[2,2],[2,2],[3,3]]);
})

test('recorte aprovado usa os mesmos IDs após mudança de disponibilidade e não vale para outro prazo',()=>{
 const r=app();
 r(`Mentor.update26(state);
 var p=plan(),today=localDay('2027-03-09'),cfg={minutes:Array(7).fill(150),auto:false,block:30},items=studyItems(),ctx=planningContext(items,p,+today);
 var a=items[0].id,b=items[1].id;
 p.mentor={unit:30,reserve:10,prioritize:true};`);
 assert.ok(r('Mentor.savedSelection(items,p,today,cfg,null,ctx)===null'));
 r(`p.mentor.cut={exam:ctx.cycle.exam,ids:[a,b]};
 cfg.minutes.fill(40);`);
 assert.ok(r('Mentor.savedSelection(items,p,today,cfg,null,ctx).allow.size===2'));
 assert.ok(r('Mentor.savedSelection(items,p,today,cfg,null,ctx).allow.has(b)'));
 r("p.mentor.cut.exam='2027-03-22'");
 assert.ok(r('Mentor.savedSelection(items,p,today,cfg,null,ctx)===null'));
})

test('a projeção reserva obrigações conhecidas sem somá-las à mesma margem percentual',()=>{
 const r=app();
 assert.equal(r(`Mentor.projection(localDay('2027-03-20'),'2027-03-21',Array(7).fill(150),null,1,20,
  new Map([['2027-03-20',30]]),new Map([['2027-03-20',40]]))[0].net`),80)
})
test('matriz integrada usa o edital ativo e não aumenta o peso da mesma fraqueza em matéria menor',()=>{
 const r=app();
 r(`Mentor.update26(state);const fixtureTime=localDay('2027-02-10'),matrixTopics=studyItems();
 var lowMat=matrixTopics.find(t=>t.group==='Direito Administrativo'&&t.name.includes('Lei de Licitações'));
 var highMat=matrixTopics.find(t=>t.group==='Legislação Aduaneira');
 state.logs=[lowMat,highMat].flatMap(t=>[1,2].map(d=>({id:t.id,time:+dayPlus(fixtureTime,-d),n:20,ok:6,fresh:true})));
 var snapMatrix=JSON.stringify(state),matrixCtx=planningContext(matrixTopics,plan(),+fixtureTime);
 `);
 assert.equal(r('matrixCtx.entries.get(lowMat.id).decision.action'),'Investimento seletivo');
 assert.equal(r('matrixCtx.entries.get(highMat.id).decision.action'),'Recuperação prioritária');
 assert.equal(r('matrixCtx.entries.get(lowMat.id).decision.factor'),1);
 assert.ok(r('matrixCtx.entries.get(highMat.id).decision.factor>1'));
 assert.ok(r('priorityReason(lowMat,matrixCtx).includes("Investimento seletivo")&&JSON.stringify(state)===snapMatrix'));
});
test('peso manual unitário vira pontos; outra matéria sem peso fica com a quantidade de questões',()=>{
 const r=app();
 r(`const topicsPeso=[{id:'a',group:'Matéria A'},{id:'b',group:'Matéria B'}];
 const planPeso={name:'Teste',ref:'Fonte',unknown:['Matéria A'],weights:{'Matéria A':1,'Matéria B':15},examWeights:{'Matéria A':{questions:10},'Matéria B':{questions:5,basis:'pontos'}}};
 var gotPeso=resolveExamWeights(planPeso,topicsPeso);`);
 assert.equal(r("gotPeso.weights.get('Matéria A').value"),10);
 assert.equal(r("gotPeso.weights.get('Matéria B').value"),15);
 r(`Object.assign(plan(),planPeso);studyItems=()=>topicsPeso;var submitPeso;
 modal=(_title,html,save)=>{if(!html.includes('Peso por questão'))throw Error('campo ausente');submitPeso=save};
 weights();var valsPeso={ref:'Fonte manual',w0:'',q0:'10',w1:'15',q1:'5',pw1:'4',h0:'',h1:'',hs0:'',hs1:''};
 submitPeso({get:k=>valsPeso[k]??''});gotPeso=resolveExamWeights(plan(),topicsPeso);`);
 assert.equal(r("gotPeso.weights.get('Matéria B').value"),20);
 assert.equal(r("gotPeso.weights.get('Matéria A').value"),10);
 assert.equal(r("plan().examWeights['Matéria B'].basis"),'pontos');
});
test('novidade oficial usa parte de um bloco real sem aumentar tempo nem duplicar tópico',()=>{
 const r=app();
 r(`var np=Mentor.update26(state),nowN=localDay('2027-02-10'),allN=studyItems();
 var newN=allN.find(t=>t.name.includes('Código de Defesa do Contribuinte')),ordinaryN=allN.find(t=>t.group===newN.group&&t.subject===newN.subject&&/^1\\.17\\. /.test(t.name));
 var policyN=allN.find(t=>t.name.includes('647/2026')&&t.group==='Fluência em Dados');
 var fullN=planningContext(allN,np,+nowN);
 studyItems=()=>[ordinaryN,newN];adaptiveRank=xs=>xs.filter(t=>t.id===ordinaryN.id);
 var cfgN={auto:false,block:45,minutes:Array(7).fill(45)},originalN=JSON.stringify(state);
 var weekN=makeWeek(nowN,[],null,{cfg:cfgN});`);
 assert.ok(r('fullN.entries.get(newN.id).earlyNovelty&&fullN.entries.get(policyN.id).novelty'));
 assert.equal(r('weekN.flatMap(d=>d.slots).filter(s=>s.id===newN.id).length'),1);
 assert.equal(r('weekN.flatMap(d=>d.slots).find(s=>s.id===newN.id).min'),15);
 assert.ok(r('weekN.every(d=>d.slots.reduce((n,s)=>n+s.min,0)===45)&&JSON.stringify(state)===originalN'));
 assert.ok(r('priorityReason(newN,fullN).includes("Novo no edital")'));
 r('(np.stages??={})[newN.id]=1;weekN=makeWeek(nowN,[],null,{cfg:cfgN})');
 assert.ok(r('!weekN.some(d=>d.slots.some(s=>s.id===newN.id))'));
});
test('Receita com 4 conclusões e nenhuma questão inédita separa os dois indicadores',()=>{
 const r=app();
 assert.ok(r(`var p=Mentor.update26(state),items=syllabusTopics();p.stages=Object.fromEntries(items.slice(0,4).map(t=>[t.id,2]));
 const m=Mentor.facts(p,items,new Date());m.current.complete===4&&m.current.total===766&&m.pending===762&&m.current.questions===0&&syllabusProgress(items,questionActivity()).done===4`));
});

test('Retomada da Receita respeita risco eliminatório de simulado registrado retroativamente',()=>{
 const r=app();
 const result=JSON.parse(r(`var p=Mentor.update26(state),items=studyItems(),d=localDay('2026-12-21'),cfg={auto:true,minutes:Array(7).fill(60),block:30};
 function group(w){return items.find(t=>t.id===w[0].slots[0].id).group}
 var old=makeWeek(dayPlus(d,-1),[],null,{cfg}),same=makeWeek(d,old,null,{cfg});
 var mock={id:'simulado1',name:'Teste',date:'2026-12-18',penalty:0,weighted:true,rows:Object.keys(p.weights).map((subject,i)=>({subject,total:p.examWeights[subject].questions,weight:i<7?1:2,correct:i===0?0:p.examWeights[subject].questions,wrong:0}))};
 p.externalMocks={simulado1:mock};
 var fresh=makeWeek(d,[],null,{cfg}),resume=makeWeek(d,old,null,{cfg}),ctx=planningContext(items,p,+d);
 p.dayChange={date:'2026-12-20',resume:dayKey(d),minutes:0,order:[old[0].slots[0].id],at:+dayPlus(d,-1)};
 var manual=makeWeek(d,old,null,{cfg});
 JSON.stringify([group(old),group(same),group(fresh),group(resume),group(manual),ctx.entries.get(fresh[0].slots[0].id).measuredMinimumRisk,!!resume[0].slots[0].automatic])`));
 assert.deepEqual(result,['Legislação Aduaneira','Legislação Aduaneira','Português','Português','Português',true,false]);
});

test('Resumo agrupa só para exibição e preserva exportação, IDs, tempos curtos e homônimos',()=>{
 const r=app();
 r(`var namesQA=['Contabilidade Geral','Contabilidade geral','Português','Língua Portuguesa','Direito Tributário','Direito tributário','Previdenciário',...Array.from({length:27},(_,i)=>'Disciplina '+i)];
 state=initial();state.topics=namesQA.map((group,i)=>({id:'t'+i,group,subject:group,name:'Mesmo nome',inc:null,source:'Teste'}));
 var qPlan=plan(),syncedQA={days:[],synced:true};
 Object.assign(qPlan,{own:true,setupOnly:false,ids:state.topics.map(t=>t.id),weights:Object.fromEntries(namesQA.map(n=>[n,1])),focusHistory:[]});
 var rowsQA=()=>pilotReport(qPlan,syncedQA,true).materias;
 `);
 assert.equal(r('rowsQA().length'),31);
 assert.equal(r('pilotReport(qPlan,syncedQA).materias.length'),34);
 r(`qPlan.focusHistory=[{id:'t0',ended:Date.now()-2,ms:6300000},{id:'t1',ended:Date.now()-1,ms:10000},{id:'t6',ended:Date.now()-3,ms:10000}];var beforeQA=JSON.stringify(state)`);
 assert.equal(r('rowsQA().filter(m=>m.hasTime).length'),2);
 assert.equal(r('rowsQA().filter(m=>!m.hasTime).length'),29);
 assert.equal(r('rowsQA().find(m=>m.nome==="Previdenciário").hasTime'),true);
 assert.equal(r('rowsQA()[0].minutos'),105);
 assert.equal(r('JSON.stringify(state)'),r('beforeQA'));
});
test('Painel mostra o denominador de tempo e trata disponibilidade zero',()=>{
 const r=app();r(`plan().capacity={auto:false,minutes:Array(7).fill(0),block:30}`);
 assert.match(r('dashboardOverview()'),/Sem disponibilidade definida/);
 r('plan().capacity.minutes[0]=45');
 assert.match(r('dashboardOverview()'),/tempo disponível na semana \(45min\)/);
});

test('26/30 sobrevive a reenvio legado, JSON reordenado e restauração sem apagar linhas',()=>{
 const r=app();
 r(`var q=studyItems()[0],l={id:q.id,n:30,ok:26,fresh:true,time:Date.now()-5000},again=Object.fromEntries(Object.entries(l).reverse());
 state.logs=driveMerge([], [l],[again],'estudos.logs')`);
 assert.equal(r('state.logs.length'),1);
 r('state.logs=[l,again];state=validate(JSON.parse(JSON.stringify(state)))');
 assert.equal(r('state.logs.length'),2);
 assert.equal(r('stats(q.id).n'),30);
 assert.equal(r('questionActivity().get(q.id).ok'),26);
 assert.equal(r('Mentor.records(studyItems(),Date.now()).get(q.id).n'),30);
 r('state.logs.push({...l,time:l.time+1})');
 assert.equal(r('stats(q.id).n'),60);
 r("state.logs=[{...l,eventId:'a'},{...l,eventId:'b'}]");
 assert.equal(r('stats(q.id).ok'),52);
 r("state.logs=[l,{...l,gap:'Outro registro'}]");
 assert.equal(r('stats(q.id).n'),60);
});
test('Um formulário aceita uma sessão e dois formulários geram eventos diferentes',()=>{
 const r=app();r(`var t=studyItems()[0],f=new Map([['n','30'],['ok','26'],['kind','Inéditas'],['q',''],['a',''],['uncertain','']]);study(t.id);onSave(f);onSave(f)`);
 assert.equal(r('state.logs.length'),1);assert.equal(r('stats(t.id).ok'),26);
 r('study(t.id);onSave(f)');
 assert.ok(r('state.logs[0].eventId&&state.logs[0].eventId!==state.logs[1].eventId&&stats(t.id).n===60'));
});
test('Painel identifica duas sessões da matéria, sem duplicar IDs nem confundir com última sessão',()=>{
 const r=app();r(`state=initial();Object.assign(plan(),{name:'Analista Tributário Receita Federal',ref:'Receita Federal'});var p=Mentor.update26(state);
 var a=studyItems().filter(t=>t.group==='Direito Tributário e Previdenciário').slice(0,2);
 state.logs=a.map((t,i)=>({id:t.id,time:Date.now()-1000-i,n:30,ok:26,fresh:true}));p.ids.push(a[0].id);var html=dashboard()`);
 assert.match(r('html'),/Total de 2 sessões · 87% · 52\/60/);
 assert.equal(r("html.split('26/30').length-1"),2);
 assert.equal(r('Mentor.evidence26(p,Date.now())[8].latest.n'),30);
});
test('Mapa Analista 2026 é apenas consulta, independente dos IDs e separado da incidência própria',()=>{
 const r=app();r(`state=initial();Object.assign(plan(),{name:'Analista Tributário Receita Federal',ref:'Receita Federal'});var p=Mentor.update26(state),items=studyItems(),snapshot=JSON.stringify(state),refs=analystReferences(p,items);
 var sample=items.find(t=>t.name==='2.2. Seguridade Social.'),tax=items.find(t=>t.name.startsWith('1.18. Código de Defesa')),rank=historicalReferenceEntries()`);
 assert.equal(r('items.length'),766);
 assert.equal(r('refs.size'),546);
 assert.equal(r('[...refs.values()].filter(x=>Number.isFinite(x.value)).length'),474);
 assert.equal(r('[...refs.values()].filter(x=>x.value===0).length'),14);
 assert.equal(r('refs.get(sample.id).value'),33.09);
 assert.ok(r('!refs.has(tax.id)&&items.every(t=>effectiveInc(t)===null)&&JSON.stringify(state)===snapshot'));
 assert.ok(r('items.every(t=>!refs.has(t.id)||rank.some(row=>JSON.stringify(row)===JSON.stringify(refs.get(t.id))))'));
 assert.equal(r("analystReferences(p,items.map((t,i)=>({...t,id:'other'+i}))).size"),546);
 assert.equal(r("analystReferences(p,[{...sample,name:'2.2. Texto diferente.'}]).size"),0);
 assert.equal(r("analystReferences(p,[sample,{...sample,id:'other'}]).size"),0);
 assert.equal(r("analystReferences({...p,ref:'Outro edital'},items).size"),0);
 assert.match(r('analystPanel(items,refs)'),/Confiança limitada para Analista/);
});
test('O resultado guarda a sessão, a matéria, o assunto e o aparelho e rejeita troca antes ou depois do envio',()=>{
 const r=app();
 r(`var a=studyItems()[0],b=studyItems()[1],sid=crypto.randomUUID(),alerts=[],alert=m=>alerts.push(m),f=new Map([['n','35'],['ok','28'],['kind','Inéditas'],['q',''],['a',''],['uncertain','']]);
 plan().focusHistory=[{id:a.id,sessionId:sid,ms:1000,ended:Date.now(),scoreTopic:{id:a.id,name:a.name,subject:a.subject}}]`);
 assert.equal(r("study(b.id,sid)"),false);
 r('study(a.id,sid);plan().focusHistory[0].id=b.id;onSave(f)');
 assert.equal(r("state.logs.length"),0);
 r('plan().focusHistory[0].id=a.id;study(a.id,sid);onSave(f);var saved=structuredClone(state.logs[0])');
 assert.ok(r("saved.sessionId===sid&&saved.deviceId&&saved.eventId&&saved.createdAt===saved.time&&saved.subject===a.subject&&saved.topicName===a.name&&stats(a.id).ok===28"));
 assert.equal(r('study(a.id,sid)'),false);
 for(const patch of ["{id:b.id}","{subject:'Outra'}","{topicName:'Outro'}","{sessionId:crypto.randomUUID()}","{activity:null}"]){
  assert.ok(r("state.logs=[{...saved,..."+patch+"}];state=validate(JSON.parse(JSON.stringify(state)));!Mentor.planLogs(plan()).length&&scorePanel(plan()).includes('Fora dos totais')"))
 }
 r("state.logs=[saved];plan().focusHistory[0].scoreTopic.subject='Mudou'");
 assert.equal(r("stats(a.id).n"),0)
});
test('Suspensões paralelas não são anuladas por uma decisão antiga nem por troca de ordem no Drive',()=>{
 const r=app();
 r(`var row={id:studyItems()[0].id,time:100,n:30,ok:26,fresh:true},one={id:'1',at:1,reason:'A',row},two={...one,id:'2'},undo={...one,id:'3',undo:['1']};
 state.logs=[row];var left={scoreActions:[one,undo]},right={scoreActions:[two]};
 state.scoreActions=driveMerge({},left,right).scoreActions`);
 assert.ok(r("equalStudy(state.scoreActions,driveMerge({},right,left).scoreActions)&&!Mentor.planLogs(plan()).length"));
 assert.equal(r("state.scoreActions.push({...one,id:'4',undo:['2']});Mentor.planLogs(plan()).length"),1)
});
test('Recuperação unitária preserva o histórico, bloqueia assunto alterado e não reaplica o arquivo',async()=>{
 const r=app();
 r(`var a=studyItems()[0],copy=structuredClone(state),l={id:a.id,time:500,n:30,ok:27,fresh:true},checkpoint=0;copy.logs=[l];
 createStudyCheckpoint=async()=>checkpoint++;commitStudyReplacement=async x=>state=validate(x)`);
 await r('recoverScore(copy,l)');
 assert.ok(r('checkpoint===1&&stats(a.id).ok===27&&scoreRecovery(copy).length===0'));
 await assert.rejects(r('recoverScore(copy,l)'));
 assert.throws(()=>r("copy.logs=[{...l,time:501}];copy.plans[copy.active].edital={bindings:{[a.id]:{name:'Alterado'}}};scoreRecovery(copy)"),/divergente/)
});
