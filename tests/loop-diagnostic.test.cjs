const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const helper=html.slice(html.indexOf(" const syncBuild="),html.indexOf("\n function retrySoon",html.indexOf(" const syncBuild=")));
const classifier=html.slice(html.indexOf(' function combineFailure('),html.indexOf(' // A foreground pause',html.indexOf(' function combineFailure(')));
const branch=html.slice(html.indexOf("   try{\n    rawRemote=shared?decoded"),html.indexOf("   if(driveRecoveryBlocked()!==pausedBank)",html.indexOf("   try{\n    rawRemote=shared?decoded")));
for(const mode of ['normal','combine','paused-proof','worker'])test(mode+' after two synthetic practice records',async()=>{
 const nodes={},alerts=[];let attempts=0,scheduled=0;
 const state={pln:9,total:766,declared:[121,138],legacy:[15,20],answers:[]};
 const c={Number,JSON,Error,structuredClone,clearTimeout(){},setTimeout(){scheduled++},alert:x=>alerts.push(JSON.parse(x)),document:{getElementById:id=>nodes[id],createElement:()=>({style:{}}),body:{appendChild:b=>nodes[b.id]=b}},status(){},state};
 vm.createContext(c);
 vm.runInContext('let loopStopped=false,clock,waiting=false,confirmed=null,partialProof=null,studyRev=1;'+classifier+helper,c);
 // A successful initial generation followed by two unique local answers.
 state.answers.push({id:'synthetic-a'},{id:'synthetic-b'});
 vm.runInContext('studyRev=3',c);const before=JSON.stringify(state);
 Object.assign(c,{shared:true,decoded:state,remote:{revision:7},saved:{revision:6},local:state,base:state,pausedBank:true,session:{events:{},conflict:false},focusSaved:{events:{}},validate:x=>x,correctionOnly:async()=>false,combine:async()=>{attempts++;if(mode==='combine'||mode==='worker')throw Error(mode==='worker'?'sync-worker':'synthetic-conflict');return state},cpu:{run:async op=>op==='paused-proof'?mode!=='paused-proof':op==='audit-conflicts'?{auditStatus:'independent-only-full-merge-blocked',independentFields:['week','SECRET'],weekFacts:['distinct-partial-identities','SECRET'],integrityFlags:[]}:state},waitSyncQuiet:async()=>{},steady:()=>true,stable:()=>true});
 vm.runInContext('async function sync(){if(loopStopped)return;let rawRemote,cloud,next;'+branch+'return "normal"}',c);
 const result=await c.sync();
 if(mode==='normal'){assert.equal(result,'normal');assert.equal(nodes.mentorCloudDiagnostic,undefined)}
 else{
  for(let i=0;i<60;i++){await c.sync();vm.runInContext('schedule(100)',c)}
  nodes.mentorCloudDiagnostic.onclick();assert.equal(attempts,1);assert.equal(scheduled,0);
  assert.equal(alerts[0].reason,mode);const expected=['build','localGeneration','reason','remoteRevision','sessionConflict'];
  if(mode==='combine'){expected.push('combinePhase','combineField','baseRevision','drivePaused','auditStatus','independentFields','weekFacts','integrityFlags');assert.deepEqual(alerts[0].independentFields,['week']);assert.deepEqual(alerts[0].weekFacts,['distinct-partial-identities']);assert.equal(alerts[0].combinePhase,'merge');assert.equal(alerts[0].combineField,'unknown');assert.equal(alerts[0].baseRevision,6);assert.equal(alerts[0].drivePaused,true)}
  assert.deepEqual(Object.keys(alerts[0]).sort(),expected.sort());
 }
 assert.equal(JSON.stringify(state),before);
});
test('Drive transport and replacement unchanged; only derived Week worker routing/settings/actions differ',()=>{
 const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
 const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 assert.equal(hash(take("function driveMerge(","function mergeReviewedDrive(").replace(/ \/\/ BEGIN discursive annotation union\n[\s\S]*? \/\/ END discursive annotation union\n/,"")),'a7f7a01f9c0167f76afe7b44beaa6a779c20fab5b7fc6913aeebcd8d5f1d7616');
 assert.equal(hash(take("function driveWorkerMain(","async function driveSync(").replace("const merged=mergeReviewedDrive(base,left,right);","const merged=[base,left,right].some(x=>x?.syncReviews?.length)?mergeReviewedDrive(base,left,right):driveMerge(base,left,right);").replace("[weekFactRows,weekRequestRows,weekFactQueue,projectWeekRequests,derivedWeekRecheck,weekFactSignature,weekUnprovenMarkRemoval,normalizeWeekMarkAliases,weekReviewFacts,weekReviewDispute,weekReviewOutcome,weekReviewAlternativesKey,weekReviewKey,projectWeekDecision,syncReviewIndex,replayWeekDecisions,mergeDerivedWeek,mergeSyncReviews,","[mergeSyncReviews,")),'ae557382072d5908c33ab7ed75195ac164cf09361e908616ab99d081c0b9eed2');
 assert.equal(hash(take("async function driveSync(","function driveBankPriority(").replace("async function driveSync(background=false)","async function driveSync()").replace(" if(background===true&&driveBankPriority()){deferBackgroundDrive(true);return}\n","").replace(" if(background===true&&driveBankPriority()&&head===(heads(files)[0]||'')){deferBackgroundDrive(true);return}\n if(background===true||background==='fallback')driveBankWait=0;\n","")),'e4b40136629f071e4a5a372934add2cacfbbb4bba7b1ff7440d1ae0e4f867324');
 assert.equal(hash(take("function showStorage(","function dbWrite(")),'57911675142d16bd632735c3c652f98275636df8ed3ccee941a4a37427905de4');
 assert.equal(hash(take("async function commitStudyReplacement(","function validate(x){")),'3e08552b8de65d3021b61d8ecf5f28e599a94e0fc0b618fc44ec7ead4350f93c');
 assert.ok(html.includes(" if(p.weekCalendarZone!==undefined){if(typeof p.weekCalendarZone!=='string'||p.weekCalendarZone.length>100)throw Error('Fuso da Semana inv\u00e1lido.');try{new Intl.DateTimeFormat('en-US',{timeZone:p.weekCalendarZone})}catch{throw Error('Fuso da Semana inv\u00e1lido.')}}\n if(p.weekDistribution!==undefined&&!['anterior','alternada'].includes(p.weekDistribution))throw Error('Distribui\u00e7\u00e3o da Semana inv\u00e1lida.');\n"));
 assert.ok(html.includes("  const mode=weekDistributionMode(plan())==='anterior'?'alternada':'anterior';\n  plan().weekDistribution=mode;smallSet('mentor-distribuicao',mode);persist();return\n"));
 assert.ok(html.includes("&&p.week?.start===weekCalendarDay(p)){\n   persistCanonicalDisplayedWeek(p);\n"));
 // Assessments add one optional validator and dispatch. Studied-contact display
 // adds four exact fragments; every other byte remains bound to the original hash.
 const contactView=source=>source
  // Normalize only the exact read-only UI relocation, collapsed attribute and help text; keep the original digest for every other byte.
  .replace("<details data-declared-scores>","<details open data-declared-scores>")
  .replace(" if(tab==='Objetivos'&&!welcome&&state.declaredScores?.length)html+=declaredScorePanel(p);\n","")
  .replace("return '<details data-scores>","return (state.declaredScores?.length?declaredScorePanel(p):'')+'<details data-scores>")
  .replace("Para desfazer, abra Correções declaradas em Objetivos e ajustes.","Desfaça pelo painel da correção declarada.")
  .replace("topics=()=>{\n const p=plan(),included=new Set(p.ids),local=p.own?new Set(p.localIds||[]):null;\n return state.topics.filter(t=>included.has(t.id)).map(t=>p.edital?.bindings?.[t.id]?{...t,...p.edital.bindings[t.id]}:local&&!local.has(t.id)?{...t,inc:null,source:'Sem referência de incidência para este objetivo'}:t)\n}","topics=()=>state.topics.filter(t=>plan().ids.includes(t.id)).map(t=>plan().edital?.bindings?.[t.id]?{...t,...plan().edital.bindings[t.id]}:plan().own&&!(plan().localIds||[]).includes(t.id)?{...t,inc:null,source:'Sem referência de incidência para este objetivo'}:t)")
  .replace(",contacted=studiedContactIds(p);",";")
  .replace("const visible=t=>!studied||studiedTopic(t.id,practiced,contacted)","const visible=t=>!studied||practiced.has(t.id)||stage(t.id,practiced)>0")
  .replace("+studyContactNote(t.id,practiced,contacted)+stagePicker","+stagePicker")
  .replace("registra tempo finalizado, questões ou atualiza a situação","registra questões ou atualiza a situação");
 assert.equal(hash(contactView(take(" if(x?.declaredScores!==undefined)validateDeclaredScores(x);"," case 'weekEdit':weekEditor();return;")).replace(" if(p.discursiveAssessments!==undefined&&!validDiscursiveAssessments(p.discursiveAssessments))throw Error('Avaliações de discursiva inválidas.');\n","").replace(" case 'discursiveAssessment':openDiscursiveAssessment(id);return;\n","").replace("&&p.week?.start===weekCalendarDay(p)){\n   persistCanonicalDisplayedWeek(p);\n","&&p.week?.start===displayedDay){\n").replace(" if(p.weekCalendarZone!==undefined){if(typeof p.weekCalendarZone!=='string'||p.weekCalendarZone.length>100)throw Error('Fuso da Semana inv\u00e1lido.');try{new Intl.DateTimeFormat('en-US',{timeZone:p.weekCalendarZone})}catch{throw Error('Fuso da Semana inv\u00e1lido.')}}\n if(p.weekDistribution!==undefined&&!['anterior','alternada'].includes(p.weekDistribution))throw Error('Distribui\u00e7\u00e3o da Semana inv\u00e1lida.');\n","").replace("  const mode=weekDistributionMode(plan())==='anterior'?'alternada':'anterior';\n  plan().weekDistribution=mode;smallSet('mentor-distribuicao',mode);persist();return\n","  const mode=smallGet('mentor-distribuicao')==='anterior'?'alternada':'anterior';\n  smallSet('mentor-distribuicao',mode);\n  if(smallGet('mentor-distribuicao')!==mode)alert('N\u00e3o foi poss\u00edvel salvar neste aparelho.');\n  render();return\n")),'628a2a7e71ebcbad5eabd5b22ac5065a1afc7f70bc73f680afcf046a9e13c68e');
 assert.ok(html.includes(" if(day.date!==weekCalendarDay(plan()))return;\n"));
 // The indicator-only functions below have their own semantic tests.
 // The rest of this historical range, including every follow authorization,
 // transport and replacement function, must remain byte-identical to the
 // published base after the previous Week-specific normalizations.
 const withoutIndicators=source=>{
  // Keep the published digest, allowing only the precise 30-minute planner
  // expressions. The real limiter is also exercised by the scheduling tests.
  const writing='||open.find(s=>s.discursive&&s.min<=room)';
  const duration='s?.review||s?.discursive?s.min:cfg.block||50';
  assert.ok(source.includes(writing)&&source.includes(duration));
  source=source.replace(writing,'').replace(duration,'s?.review?s.min:cfg.block||50');
  for(const [a,b] of [['function followMetrics(','function followHM('],['function followPdf(','function followStatus('],['function followScreen(','async function followRequest(']]){
   const start=source.indexOf(a),end=source.indexOf(b,start);
   assert.ok(start>=0&&end>start);
   source=source.slice(0,start)+a+'[indicator-only]\n'+source.slice(end);
  }
  return source;
 };
 assert.equal(hash(withoutIndicators(take(" case 'weekEdit':weekEditor();return;","window.mentorCloud=").replace(" if(day.date!==weekCalendarDay(plan()))return;\n"," if(day.date!==dayKey(new Date()))return;\n").replace(" const anchors=weekMarkAnchors(slots),fixed=slots.filter(s=>s.done||s.partId||anchors.has(s)||s===active);"," const fixed=slots.filter(s=>s.done||s===active);"))),'192fc00d11edae2bd38b3ba96e7824039ddf2a4d96a1b4facf8b7b9c3ad52c6b');
});
test('SW contains no HTML patch substitutions',()=>assert(!fs.readFileSync('sw.js','utf8').includes('patchLoop')));

test('partial ledger continues once per id while full merge stays paused',async()=>{
 const nodes={};let merges=0,writes=0;
 const state={pln:9,total:766,declared:[121,138],legacy:[15,20],answers:[{id:'practice-a'},{id:'practice-b'}]};
 const bank=new Map(),rows=[{id:'correction-1'}],before=JSON.stringify(state);
 const c={Number,JSON,Error,structuredClone,clearTimeout(){},setTimeout(){},alert(){},status(){},document:{getElementById:id=>nodes[id],createElement:()=>({style:{}}),body:{appendChild:b=>nodes[b.id]=b}}};
 vm.createContext(c);vm.runInContext('let loopStopped=false,clock,waiting=false,confirmed=null,partialProof=null,studyRev=3;'+classifier+helper,c);
 Object.assign(c,{shared:true,decoded:state,remote:{revision:7},saved:{revision:6},local:state,base:state,pausedBank:true,session:{events:{},conflict:false},focusSaved:{events:{}},validate:x=>x,combine:async()=>{merges++;throw Error('conflict')},cpu:{run:async()=>true},waitSyncQuiet:async()=>{},steady:()=>true,stable:()=>true,correctionOnly:async()=>{for(const r of rows)if(!bank.has(r.id)){bank.set(r.id,r);writes++}vm.runInContext("stopHistorySync('declared-only',{remoteRevision:7})",c);return true}});
 vm.runInContext('async function sync(){if(loopStopped)return;let rawRemote,cloud,next;'+branch+'}',c);
 await c.sync();
 for(let i=0;i<60;i++)await c.sync();
 nodes.mentorCloudDiagnostic.onclick();
 assert.equal(merges,1);assert.equal(writes,1);assert.equal(JSON.stringify(state),before);
 rows.push({id:'undo-1'});await c.sync();await c.sync();
 assert.equal(merges,1);assert.equal(writes,2);assert.equal(bank.size,2);assert.equal(JSON.stringify(state),before);
});
test('history-only retry requires changed evidence, not time, focus or button',()=>{
 const c={Number,JSON,Error,clearTimeout(){},setTimeout(){},alert(){},status(){},document:{getElementById(){},createElement(){return {style:{}}},body:{appendChild(){}}}};
 vm.createContext(c);vm.runInContext('let loopStopped=false,clock,waiting=false,confirmed=null,partialProof=null,studyRev=172,driveEdit=7;'+classifier+helper,c);
 vm.runInContext("stopHistorySync('declared-only',{remoteRevision:49,paused:true})",c);
 for(let i=0;i<70;i++)assert.equal(vm.runInContext('retryHistory(49,true)',c),false);
 assert.equal(vm.runInContext('retryHistory(50,true)',c),true);
 assert.equal(vm.runInContext('retryHistory(49,false)',c),true);
 assert.equal(vm.runInContext('studyRev++;retryHistory(49,true)',c),true)
});

test('V5.1.1 • a cópia para validação isola planos, tópicos e dias sem alterar cartões, decisões ou ordem das chaves',()=>{
 const c=vm.createContext({structuredClone});
 vm.runInContext(helper,c);
 for(const archive of [false,true]){
  const raw={cards:[{id:'a',step:3}],plans:[{ids:['a'],timer:{ms:1000}}],topics:[{id:'a'}],reviewDays:[{id:'a',day:'2027-01-01'}]};
  if(archive)raw.syncReviews=[{id:'d',kind:'decision',action:'apply'}];
  const before=JSON.stringify(raw),copy=c.validationCopy(raw);
  assert.equal(JSON.stringify(copy),before);
  assert.equal(copy.cards,raw.cards);
  assert.equal(copy.syncReviews,raw.syncReviews);
  copy.plans[0].timer.ms=0;copy.plans[0].ids.push('b');copy.topics.push({id:'b'});copy.reviewDays.push({});
  assert.equal(JSON.stringify(raw),before);
 }
});
test('V5.1.1 • comparar com o instantâneo original detecta alteração de conteúdo mesmo com totais iguais',async()=>{
 const c=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf(' async function cpuOperation('),html.indexOf(' const yieldSyncUi=')),c);
 const x={cards:[{id:'a',step:1}],logs:[{id:'a',n:3,ok:2}],plans:[{ids:['a'],focusHistory:[{id:'a',ms:9000}]}]};
 const before=JSON.stringify(x);
 assert.equal(await c.cpuOperation('matchesSnapshot',[structuredClone(x),before]),true);
 for(const change of [y=>y.cards[0].step++,y=>y.logs[0].id='b',y=>y.plans[0].focusHistory[0].ms++]){
  const y=structuredClone(x);change(y);
  assert.equal(await c.cpuOperation('matchesSnapshot',[y,before]),false);
 }
});

test('V5.1.1 • só reordenar metadados da raiz não exige regravar, toda diferença nas coleções exige',async()=>{
 const c=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf(' async function cpuOperation('),html.indexOf(' const yieldSyncUi=')),c);
 const x={plans:[{ids:['a','b']}],active:0,logs:[{n:2,ok:1},{n:1,ok:0}],cards:[],onboarded:true};
 const same=y=>c.cpuOperation('matchesSnapshot',[y,JSON.stringify(x)]);
 assert.equal(await same({active:x.active,onboarded:true,plans:x.plans,logs:x.logs,cards:x.cards}),true);
 for(const y of [{...x,active:1},{...x,logs:x.logs.slice().reverse()},{...x,logs:[{ok:1,n:2},x.logs[1]]},
  {...x,extra:null},{plans:x.plans,logs:x.logs,cards:x.cards,active:0},{...x,plans:[{ids:['b','a']}]},
  {active:x.active,plans:x.plans,cards:x.cards,logs:x.logs,onboarded:true}])assert.equal(await same(y),false);
});
