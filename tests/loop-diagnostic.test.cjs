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
test('Drive source unchanged outside the explicit immutable review wrapper and validated review actions',()=>{
 // Fixed base 3379d7a digests, including original Drive merge/transport.
 const hash=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
 const reviewWorker=html.slice(html.indexOf('function mergeReviewedDrive('),html.indexOf('function driveWorkerMain('));
 const workerLine='const merged=[base,left,right].some(x=>x?.syncReviews?.length)?mergeReviewedDrive(base,left,right):driveMerge(base,left,right);';
 const workerDeps="[mergeSyncReviews,withSyncReviews,reviewGroups,syncReviewIdentity,syncReviewSlice,syncReviewProject,syncReviewTimerSafe,syncReviewRouteSafe,mergeReviewedDrive].map(f=>f.toString()).join('\\n')+'\\n'+";
 assert.ok(html.includes(workerDeps),'Drive Worker carries every archive dependency');
 const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 assert.equal(hash(take("function driveMerge(","async function commitStudyReplacement(").replace('// The Drive legacy snapshots may still contain the pre-review alternative.\n// Reuse evidence already committed in the bank, only when the other copy\n// has the exact archived value, no review record, and the same objective.\n// Never manufacture a new Drive review or choose over a newer divergent edit.\n'+reviewWorker,'').replace(workerLine,'const merged=driveMerge(base,left,right);').replace(workerDeps,'').replace("\n if(path==='estudos'&&[base,left,right].some(x=>x?.syncReviews)){\n  const strip=x=>{if(!x)return x;const {syncReviews,...rest}=x;return rest};\n  return withSyncReviews(driveMerge(strip(base),strip(left),strip(right)),mergeSyncReviews(base?.syncReviews,left?.syncReviews,right?.syncReviews))\n }\n\n",'\n')),'4b416b4051bca83b438e736e8cdde26ebea33e810c1991da2847dd58a39d1305');
 assert.equal(hash(take("function writeStudyLegacyMarker(","function validate(x){")),'77413f5506c87b8ac8f67490494d018659494a15d12ced06eed13c1343700a6c');
 assert.equal(hash(take(" if(x?.declaredScores!==undefined)validateDeclaredScores(x);"," case 'weekEdit':weekEditor();return;").replace(" case 'syncReviewOpen':syncReviewOpen(id);return;\n case 'syncReviewUndo':void syncReviewUndo(id).catch(e=>alert(e.message));return;\n",'')),'b565222a55982e31f222460b177959ad8300ef012ff2bf5401952c04716712c7');
 assert.equal(hash(take(" case 'weekEdit':weekEditor();return;","window.mentorCloud=")),'881bbe50b760d1421ab9ad973bc8dcb08c690d8f4afeca538c96e8144cfda089');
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
