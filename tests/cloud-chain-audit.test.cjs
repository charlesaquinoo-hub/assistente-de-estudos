// Synthetic pure-merge branch probes; full schema/semantic validation is
// separately exercised through Chromium. No user's records or credentials.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function extract(name){const m=new RegExp('^ *function '+name+'\\s*\\(','m').exec(source);assert.ok(m);for(let i=source.indexOf('\n',m.index);i!==-1;i=source.indexOf('\n',i+1)){const code=source.slice(m.index,i);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}throw Error(name)}
const ctx=vm.createContext({structuredClone,equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(['weekFactRows','weekRequestRows','weekFactQueue','projectWeekRequests','derivedWeekRecheck','weekFactSignature','weekUnprovenMarkRemoval','normalizeWeekMarkAliases','weekReviewFacts','weekReviewDispute','weekReviewOutcome','weekReviewAlternativesKey','weekReviewKey','projectWeekDecision','syncReviewIndex','replayWeekDecisions','mergeDerivedWeek','mergeMentor28','driveMerge','canonicalFocusOrder','mergeCloudHistory','combineFailure','auditCloudConflicts'].map(extract).join('\n'),ctx);
const state=()=>({plans:[{name:'QA',ids:['a','b'],ref:'QA',weights:{qa:1}}],active:0,topics:[],logs:[],cards:[]});
const copy=x=>JSON.parse(JSON.stringify(x));
function probe(level,field,values){const inputs=values.map(value=>{const s=state();(level==='root'?s:s.plans[0])[field]=value;return s});return inputs}
function run(inputs){return copy(ctx.mergeCloudHistory(...inputs.map(copy),true))}
const row=(id,v)=>({id,value:v});
const genericConflict=[
 ['root','cards',[[{id:'a',q:'q',a:'base'}],[{id:'a',q:'q',a:'L'}],[{id:'a',q:'q',a:'R'}]]],
 ['root','ankiMedia',[{'fake.png':'a'},{'fake.png':'b'},{'fake.png':'c'}]],
 ['root','topics',[[{id:'a',name:'base'}],[{id:'a',name:'left'}],[{id:'a',name:'right'}]]],
 ['root','myQuestions',[[row('q','base')],[row('q','left')],[row('q','right')]]],
 ['root','myPairs',[[row('p','base')],[row('p','left')],[row('p','right')]]],
 ['root','notes',[[row('n','base')],[row('n','left')],[row('n','right')]]],
 ['root','freeTimer',[{ms:100},{ms:200},{ms:300}]],
 ['root','freeFocusHistory',[[row('session',100)],[row('session',200)],[row('session',300)]]],
 ['plan','externalMocks',[{m:{correct:1}},{m:{correct:2}},{m:{correct:3}}]],
 ['plan','materials',[{'t:a':{title:'a'}},{'t:a':{title:'b'}},{'t:a':{title:'c'}}]],
 ['plan','resumePoints',[{'t:a':{text:'a'}},{'t:a':{text:'b'}},{'t:a':{text:'c'}}]],
 ['plan','edital',[{ref:'a'},{ref:'b'},{ref:'c'}]],
 ['plan','stages',[{a:0},{a:1},{a:2}]],
 ['plan','declaredReceipts',[{r:{topic:'a'}},{r:{topic:'b'}},{r:{topic:'c'}}]],
 ['plan','timer',[{ms:100},{ms:200},{ms:300}]],
 ['plan','capacity',[{block:25},{block:30},{block:40}]],
 ['plan','priorityConfig',[{mode:'original'},{mode:'adaptive'},{mode:'intensive'}]],
 ['plan','incidence',[{a:{value:1}},{a:{value:2}},{a:{value:3}}]],
 ['plan','studyGoalMinutes',[30,40,50]],
 ['plan','journey',[{mode:'legacy'},{mode:'new'},{mode:'continue'}]],
 ['plan','ids',[['a','b'],['a'],['b']]],
 ['root','scoreActions',[[{id:'x',at:1,row:{id:'a'},reason:'base'}],[{id:'x',at:1,row:{id:'a'},reason:'left'}],[{id:'x',at:1,row:{id:'a'},reason:'right'}]]],
 ['root','logs',[[{id:'a',time:1,eventId:'same',ok:1,n:4}],[{id:'a',time:1,eventId:'same',ok:2,n:4}],[{id:'a',time:1,eventId:'same',ok:3,n:4}]]],
 ['plan','focusHistory',[[{id:'a',ended:1,sessionId:'s',ms:1}],[{id:'a',ended:1,sessionId:'s',ms:2}],[{id:'a',ended:1,sessionId:'s',ms:3}]]],
];
for(const [level,field,values] of genericConflict)test('protect competing merge edits: '+field,()=>{const inputs=probe(level,field,values),before=JSON.stringify(inputs);assert.throws(()=>run(inputs));assert.equal(JSON.stringify(inputs),before)});
const safe=[
 ['root','myQuestions',[[],[row('q1',1)],[row('q2',2)]],2],
 ['root','myPairs',[[],[row('p1',1)],[row('p2',2)]],2],
 ['root','notes',[[],[row('n1',1)],[row('n2',2)]],2],
 ['root','cards',[[],[{id:'a',q:'q1',a:'a'}],[{id:'a',q:'q2',a:'b'}]],2],
 ['root','reviewDays',[[],[{id:'a',day:'2026-12-29'}],[{id:'a',day:'2026-12-30'}]],2],
 ['plan','externalMocks',[{}, {m1:{correct:1}}, {m2:{correct:2}}],2],
 ['plan','quizExposures',[{}, {'1':true}, {'2':true}],2],
 ['plan','trialQuizDays',[[],['2026-12-29'],['2026-12-30']],2],
 ['plan','studyReviewDays',[{}, {a:{'2026-12-29':true}}, {b:{'2026-12-30':true}}],2],
 ['plan','theoryDays',[{}, {a:{'2026-12-29':true}}, {b:{'2026-12-30':true}}],2],
 ['plan','sessionChecks',[{}, {a:{theory:true}}, {b:{practice:true}}],2],
 ['plan','readingMaterials',[{}, {a:true}, {b:true}],2],
 ['plan','materials',[{}, {'t:a':{title:'a'}}, {'t:b':{title:'b'}}],2],
 ['plan','resumePoints',[{}, {'t:a':{text:'a'}}, {'t:b':{text:'b'}}],2],
];
for(const [level,field,values,size] of safe)test('disjoint independent edits: '+field,()=>{const inputs=probe(level,field,values),n=run(inputs),v=(level==='root'?n:n.plans[0])[field];assert.equal(Object.keys(v).length,size);assert.deepEqual(run([n,n,n]),n)});

test('prevent positional merge from synthesizing an edited quiz round',()=>{
 const b={ids:[1],missed:[],form:0,total:1,ok:1},l={...b,missed:[1],ok:0},r={...b,form:1};
 const inputs=probe('plan','quizHistory',[[b],[l],[r]]);
 assert.throws(()=>run(inputs),/quizHistory.nonappend/);
 const report=copy(ctx.auditCloudConflicts(...inputs));assert.ok(report.integrityFlags.includes('quiz-history-nonappend'));assert.ok(report.independentFields.includes('quizHistory'));
});

test('bank-only declared conflict stops explicitly instead of undefined worker handler',()=>{
 const inputs=probe('root','declaredScores',[[{id:'same',value:1}],[{id:'same',value:2}],[{id:'same',value:3}]]);
 assert.throws(()=>run(inputs),/estudos.data.declaredScores/);
 assert.ok(copy(ctx.auditCloudConflicts(...inputs)).independentFields.includes('declaredScores'))
});
test('independent scan detects later fields without returning identifiers or contents',()=>{
 const inputs=probe('root','cards',[[{id:'a',q:'SENSITIVE',a:'b'}],[{id:'a',q:'SENSITIVE',a:'secret1'}],[{id:'a',q:'SENSITIVE',a:'secret2'}]]);
 inputs.forEach((s,i)=>{s.plans[0].studyGoalMinutes=30+i; s.plans[0]['private-field']={value:i}});
 const report=copy(ctx.auditCloudConflicts(...inputs));
 assert.deepEqual(report.independentFields,['cards','plan-other','studyGoalMinutes']);
 assert.ok(!JSON.stringify(report).match(/SENSITIVE|secret|private-field/));
 assert.equal(report.auditStatus,'independent-only-full-merge-blocked')
});
test('worker-unavailable fallback preserves original snapshots even if merge normalizes before throwing',async()=>{
 const c=vm.createContext({structuredClone,URL:{createObjectURL:()=> 'blob:synthetic',revokeObjectURL(){}},Blob:class {},Worker:class{constructor(){throw Error('worker unavailable')}},yieldSyncUi:async()=>{}});
 vm.runInContext('const cpuPrepared=undefined; const equalStudy=(a,b)=>a===b; function digest(){} function encode(){} function decodeRaw(){} function reuseDerivedWeekCache(){} function reuseWireRoot(){} function diff(){} function pack(){} function unpackBodies(){} function mergeMentor28(){} function mergeSyncReviews(){} function withSyncReviews(){} function reviewGroups(){} function syncReviewIdentity(){} function syncReviewSlice(){} function syncReviewProject(){} function syncReviewTimerSafe(){} function syncReviewRouteSafe(){} function isolateCloudHistory(){} function driveMerge(){} function canonicalFocusOrder(){} function weekFactRows(){} function weekRequestRows(){} function weekFactQueue(){} function projectWeekRequests(){} function derivedWeekRecheck(){} function weekFactSignature(){} function weekUnprovenMarkRemoval(){} function normalizeWeekMarkAliases(){} function weekReviewFacts(){} function weekReviewDispute(){} function weekReviewOutcome(){} function weekReviewAlternativesKey(){} function weekReviewKey(){} function projectWeekDecision(){} function syncReviewIndex(){} function replayWeekDecisions(){} function mergeDerivedWeek(){} function mergeCloudHistory(){} function pausedBankUnion(){} function auditCloudConflicts(){} async function cpuOperation(op,args){args[0].plans[0].week.done=true;throw Error("later conflict")}',c);
 vm.runInContext(extract('openCloudCpu'),c);
 const original={plans:[{week:{done:false}}]};
 await assert.rejects(c.openCloudCpu().run('merge',original,original,original,true),/later conflict/);
 assert.deepEqual(original,{plans:[{week:{done:false}}]});
});
