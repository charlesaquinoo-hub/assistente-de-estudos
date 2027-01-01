'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const extract=name=>{
 const m=new RegExp('^ *(?:async )?function '+name+'\\s*\\(','m').exec(source);assert.ok(m,name);
 for(let i=source.indexOf('\n',m.index);i!==-1;i=source.indexOf('\n',i+1)){const code=source.slice(m.index,i);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}throw Error(name)
};
const c=vm.createContext({structuredClone,equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b),digest:async x=>crypto.createHash('sha256').update(x).digest('hex')});
vm.runInContext(['weekFactRows','weekRequestRows','weekFactQueue','projectWeekRequests','derivedWeekRecheck','weekFactSignature','weekUnprovenMarkRemoval','normalizeWeekMarkAliases','mergeDerivedWeek','mergeMentor28','mergeSyncReviews','withSyncReviews','reviewGroups','syncReviewIdentity','syncReviewSlice','syncReviewProject','syncReviewTimerSafe','syncReviewRouteSafe','isolateCloudHistory','syncReviewHeads','weekReviewFacts','weekReviewDispute','weekReviewOutcome','weekReviewAlternativesKey','weekReviewKey','projectWeekDecision','syncReviewIndex','replayWeekDecisions','syncReviewUiIndex','syncReviewPending','syncReviewWeekMix','syncReviewRebase','mergeReviewedDrive','driveMerge','canonicalFocusOrder','mergeCloudHistory','pausedBankUnion','auditCloudConflicts'].map(extract).join('\n'),c);
const copy=x=>JSON.parse(JSON.stringify(x)),ids=['a','b','c'],slot=(id,extra={})=>({id,min:30,done:false,activity:'theory',...extra});
const week=()=>({start:'2026-12-30',sig:JSON.stringify(['week23-revisoes','base']),days:Array.from({length:7},(_,i)=>({date:new Date(Date.parse('2026-12-30T12:00Z')+86400000*i).toISOString().slice(0,10),slots:i===0?[slot('a'),slot('a')]:[slot('b')]})),offers:[],backlog:[]});
const state=()=>({topics:[],plans:[{name:'QA',ids,week:week(),stages:{a:2},focusHistory:[{id:'b',date:'2026-12-29',ms:1000,ended:50,sessionId:'synthetic'}],timer:{id:'c',date:'2026-12-30',block:null,ms:2000,since:0}}],logs:[],cards:[],active:0});
function fixture(){const b=state(),l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[0].slots[1].done=true;l.logs=[{id:'a',time:1,n:2,ok:1,fresh:true,eventId:'local'}];r.logs=[{id:'b',time:2,n:3,ok:2,fresh:true,eventId:'remote'}];return [b,l,r]}
const isolate=async (b,l,r)=>copy(await c.isolateCloudHistory(b,l,r));

test('future-only archives never request a choice; bytes are retained',()=>{
 const snapshot=state(),base=copy(snapshot),left=copy(snapshot),right=copy(snapshot);
 left.plans[0].week.days[1].slots[0].min=45;right.plans[0].week.days[1].slots[0].id='c';
 snapshot.syncReviews=[{id:'capture',kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(base),base:c.syncReviewSlice(base,'week'),alternatives:[c.syncReviewSlice(left,'week'),c.syncReviewSlice(right,'week')]},provisional:0}];
 const before=JSON.stringify(snapshot);assert.equal(c.syncReviewPending(snapshot).length,0);assert.equal(JSON.stringify(snapshot),before);
});
test('a prior decision covers duplicate captures differing only in future planning',()=>{
 const [b,l,r]=fixture(),slice=x=>copy(c.syncReviewSlice(x,'week'));
 const capture={id:'one',kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(b),base:slice(b),alternatives:[slice(l),slice(r)]},provisional:0};
 const duplicate=copy(capture);duplicate.id='two';duplicate.payload.alternatives[0].plans[0].week.days[2].slots[0].min=50;
 const snapshot=copy(l);snapshot.syncReviews=[capture,{id:'decision',kind:'decision',captureId:'one',parents:[],action:'apply',before:slice(b),after:slice(l)},duplicate];
 const before=JSON.stringify(snapshot);assert.equal(c.syncReviewPending(snapshot).length,0);assert.equal(JSON.stringify(snapshot),before);
 snapshot.syncReviews.push({id:'undo',kind:'decision',captureId:'one',parents:['decision'],action:'undo',before:slice(l),after:slice(b)});
 assert.ok(c.syncReviewPending(snapshot).length>0,'explicit undo of real mark conflict remains visible');
});
test('new genuine fact conflict is not covered by a choice for a different fact',()=>{
 const [b,l,r]=fixture(),slice=x=>copy(c.syncReviewSlice(x,'week'));
 const row={id:'one',kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(b),base:slice(b),alternatives:[slice(l),slice(r)]},provisional:0};
 const next=copy(row);next.id='two';next.payload.alternatives[0].plans[0].week.days[1].slots[0].done=true;
 const s=copy(l);s.syncReviews=[row,{id:'d',kind:'decision',captureId:'one',parents:[],action:'apply'},next];
 assert.deepEqual(copy(c.syncReviewPending(s)).map(x=>x.id),['two']);
});
test('many resolved records do not repeatedly traverse the decision graph',()=>{
 const s=state(),slice=copy(c.syncReviewSlice(s,'week'));s.syncReviews=[];
 for(let i=0;i<500;i++)s.syncReviews.push({id:'c'+i,kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(s),base:slice,alternatives:[slice,slice]}},{id:'d'+i,kind:'decision',captureId:'c'+i,parents:[],action:'keep'});
 const original=c.syncReviewHeads;c.syncReviewHeads=()=>{throw Error('Repeated archive scan')};
 try{assert.equal(c.syncReviewPending(s).length,0)}finally{c.syncReviewHeads=original}
});

test('completed choice survives stale original alternative even when chosen marks equal common base',async()=>{
 const [b,l,r]=fixture(),captured=await isolate(b,l,r),row=captured.syncReviews[0],chosen=copy(captured);
 chosen.plans[0].week=copy(b.plans[0].week); // explicitly reject both ambiguous marks
 const decision={id:'chosen',kind:'decision',captureId:row.id,parents:[],action:'apply',before:copy(c.syncReviewSlice(captured,'week')),after:copy(c.syncReviewSlice(chosen,'week'))};
 chosen.syncReviews.push(decision);
 const stale=copy(r);stale.plans[0].week.days[2].slots[0].min=55;stale.plans[0].focusHistory.push({id:'c',date:'2026-12-30',ms:300000,ended:200,manualId:'constitution'});
 const next=copy(c.mergeCloudHistory(copy(b),copy(chosen),copy(stale),true));
 assert.deepEqual(next.plans[0].week.days[0].slots.map(s=>s.done),[false,false]);
 assert.equal(next.plans[0].focusHistory.filter(f=>f.manualId==='constitution').length,1);
 assert.deepEqual(next.syncReviews,chosen.syncReviews);assert.equal(c.syncReviewPending(next).length,0);
 const again=copy(c.mergeCloudHistory(copy(b),copy(stale),copy(next),true));
 assert.deepEqual(again.plans[0].week.days[0].slots.map(s=>s.done),[false,false]);assert.deepEqual(again.syncReviews,chosen.syncReviews);
 assert.deepEqual(again.plans[0].focusHistory,next.plans[0].focusHistory);
});
test('recurrent exact factual dispute respects stored after-image, not initial provisional',async()=>{
 const [b,l,r]=fixture(),n=await isolate(b,l,r),row=n.syncReviews[0];
 const after=copy(row.payload.alternatives[1-row.provisional]);
 const event={id:'choice',kind:'decision',captureId:row.id,parents:[],action:'apply',before:copy(c.syncReviewSlice(n,'week')),after};
 l.syncReviews=copy([...n.syncReviews,event]);r.syncReviews=copy([...n.syncReviews,event]);
 const resolved=await isolate(b,l,r);
 assert.equal(c.weekReviewFacts(c.syncReviewSlice(resolved,'week')),c.weekReviewFacts(after));
 assert.equal(resolved.syncReviews.length,2);assert.equal(c.syncReviewPending(resolved).length,0);
});
test('different offline decisions about same real marks are one visible fact conflict, not covered',()=>{
 const [b,l,r]=fixture(),slice=x=>copy(c.syncReviewSlice(x,'week'));
 const capture={id:'x',kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(b),base:slice(b),alternatives:[slice(l),slice(r)]},provisional:0};
 const duplicate=copy(capture);duplicate.id='y';duplicate.payload.alternatives[0].plans[0].week.days[1].slots[0].min=79;
 const s=copy(l);s.syncReviews=[capture,duplicate,
 {id:'dx',kind:'decision',captureId:'x',parents:[],action:'apply',before:slice(b),after:slice(l)},
 {id:'dy',kind:'decision',captureId:'y',parents:[],action:'apply',before:slice(b),after:slice(r)}];
 assert.equal(c.syncReviewPending(s).length,1);
 assert.equal(c.syncReviewIndex(s).resolvedFor(capture.payload),null);
 s.syncReviews.push({id:'dx2',kind:'decision',captureId:'x',parents:['dx'],action:'apply',before:slice(l),after:slice(r)});
 assert.equal(c.syncReviewPending(s).length,0);
});
test('request resized or moved by V5 is the same intention, not a different factual mark',()=>{
 const b=state(),l=copy(b),r=copy(b);
 l.plans[0].week.days[1].slots.push(slot('c',{requested:true,recovered:true,min:30}));
 r.plans[0].week.days[4].slots.push(slot('c',{requested:true,recovered:true,min:45}));
 assert.equal(c.weekFactSignature(l.plans[0].week),c.weekFactSignature(r.plans[0].week));
 const result=copy(c.mergeCloudHistory(copy(b),copy(l),copy(r),true));
 assert.equal(c.weekFactQueue(result.plans[0].week).length,1);
 assert.equal(c.syncReviewPending(result).length,0);
});
test('Drive worker path also reconciles pure future differences without touching other facts',()=>{
 const b=state(),l=copy(b),r=copy(b);l.plans[0].week.days[1].slots[0].min=35;r.plans[0].week.days[1].slots[0].id='c';
 l.notes=[{id:'note',topic:'a'}];r.plans[0].focusHistory.push({id:'c',date:'2026-12-30',ms:300000,ended:200,manualId:'constitution'});
 const result=copy(c.mergeReviewedDrive(b,l,r));
 assert.deepEqual(result.notes,l.notes);assert.deepEqual(result.plans[0].focusHistory,r.plans[0].focusHistory);
 assert.equal(c.syncReviewPending(result).length,0);
});
test('wire cache does not resend future-only route or root field order but sends factual mark and real metadata',()=>{
 vm.runInContext(['reuseDerivedWeekCache','reuseWireRoot'].map(extract).join('\n'),c);
 const b=state(),l=copy(b),k='a/plans/0';l.plans[0].week.days[1].slots[0].min=99;
 const previous={[k]:JSON.stringify(b.plans[0]),root:JSON.stringify({meta:{active:0,onboarded:true},arrays:[['plans',1]]})};
 const target={[k]:JSON.stringify(l.plans[0]),root:JSON.stringify({meta:{onboarded:true,active:0},arrays:[['plans',1]]})};
 assert.deepEqual(copy(c.reuseWireRoot(c.reuseDerivedWeekCache(target,previous),previous)),previous);
 l.plans[0].week.days[0].slots[0].done=true;target[k]=JSON.stringify(l.plans[0]);assert.notEqual(c.reuseDerivedWeekCache(target,previous)[k],previous[k]);
 target.root=JSON.stringify({meta:{onboarded:false,active:0},arrays:[['plans',1]]});assert.notEqual(c.reuseWireRoot(target,previous).root,previous.root);
});

test('rolling to later week preserves independently corroborated old mark in theory ledger without a review',()=>{
 const b=state(),l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].done=true;l.plans[0].theoryDays={a:{'2026-12-30':true}};
 const d='2027-01-06';r.plans[0].week.start=d;r.plans[0].week.days.forEach((day,i)=>{day.date=new Date(Date.parse(d+'T12:00Z')+i*86400000).toISOString().slice(0,10)});r.plans[0].week.days[0].slots[0].done=true;r.plans[0].theoryDays={a:{[d]:true}};
 const result=copy(c.mergeCloudHistory(copy(b),copy(l),copy(r),true));
 assert.equal(result.plans[0].week.start,d);assert.deepEqual(result.plans[0].theoryDays,{a:{'2026-12-30':true,[d]:true}});
 assert.equal(result.plans[0].week.days[0].slots[0].done,true);assert.equal(c.syncReviewPending(result).length,0);
});
test('same factual dispute plus common later mark reuses old choice while preserving the new mark',async()=>{
 const [b,l,r]=fixture(),n=await isolate(b,l,r),row=n.syncReviews[0];
 const after=copy(row.payload.alternatives[1-row.provisional]);
 const event={id:'selected',kind:'decision',captureId:row.id,parents:[],action:'apply',before:copy(c.syncReviewSlice(n,'week')),after};
 for(const x of [b,l,r]){x.plans[0].week.days[3].slots[0].done=true}
 l.syncReviews=copy([...n.syncReviews,event]);r.syncReviews=copy([...n.syncReviews,event]);
 const resolved=await isolate(b,l,r);
 assert.equal(resolved.plans[0].week.days[3].slots[0].done,true);
 assert.deepEqual(resolved.plans[0].week.days[0].slots.map(s=>s.done),after.plans[0].week.days[0].slots.map(s=>s.done));
 assert.equal(resolved.syncReviews.length,2);assert.equal(c.syncReviewPending(resolved).length,0);
});
test('old peer carrying the decision can mechanically reapply new duplicate provisional; new engine reuses receipt, not that provisional',async()=>{
 const [b,l,r]=fixture(),n=await isolate(b,l,r),capture=n.syncReviews[0],chosen=copy(n);
 const after=copy(capture.payload.alternatives[1-capture.provisional]);
 c.syncReviewProject(chosen,'week',after);
 const decision={id:'selected-once',kind:'decision',captureId:capture.id,parents:[],action:'apply',before:copy(c.syncReviewSlice(n,'week')),after};
 chosen.syncReviews.push(decision);
 const base=copy(chosen),stale=copy(chosen),duplicate=copy(capture);duplicate.id='duplicate-generated';
 // The later merge has a different common base, plus a new future suggestion.
 duplicate.payload.base=copy(after);duplicate.payload.alternatives[capture.provisional].plans[0].week.days[3].slots[0].min=65;
 c.syncReviewProject(stale,'week',duplicate.payload.alternatives[capture.provisional]);
 stale.syncReviews.push(duplicate);
 stale.plans[0].focusHistory.push({id:'c',date:'2026-12-30',ms:300000,ended:300,manualId:'constitutional'});
 const result=copy(c.mergeCloudHistory(copy(base),copy(chosen),copy(stale),true));
 assert.deepEqual(result.plans[0].week.days[0].slots.map(s=>s.done),after.plans[0].week.days[0].slots.map(s=>s.done));
 assert.equal(result.plans[0].focusHistory.filter(f=>f.manualId==='constitutional').length,1);
 assert.equal(result.syncReviews.filter(e=>e.captureId===duplicate.id&&e.sourceDecision===decision.id).length,1);
 assert.equal(c.syncReviewPending(result).length,0);
 const again=copy(c.mergeCloudHistory(copy(base),copy(result),copy(stale),true));
 assert.deepEqual(again.syncReviews,result.syncReviews);assert.equal(c.syncReviewPending(again).length,0);
});


test('regenerated unmarked occurrence does not undo a prior explicit mark; exact occurrence can be unticked',()=>{
 const b=state(),l=copy(b),r=copy(b);
 b.plans[0].week.days[0].slots=[slot('a',{min:40,done:true})];
 l.plans[0].week.days[0].slots=[slot('a',{min:25})];
 r.plans[0].week.days[0].slots=[slot('a',{min:40,done:true})];
 const plans=[b,l,r].map(x=>x.plans[0]),ws=plans.map(p=>p.week);
 const w=copy(c.mergeDerivedWeek(...ws,plans));
 assert.deepEqual(w.days[0].slots.filter(s=>s.done).map(s=>s.min),[40]);
 for(const merge of [c.mergeCloudHistory,c.mergeReviewedDrive]){
  const result=copy(merge(copy(b),copy(l),copy(r),true));
  assert.deepEqual(result.plans[0].week.days[0].slots.filter(s=>s.done).map(s=>s.min),[40]);
 }
 l.plans[0].week.days[0].slots=[slot('a',{min:40})];
 assert.equal(c.mergeDerivedWeek(...plans.map(p=>p.week),plans).days[0].slots.some(s=>s.done),false);
});
test('independent explicit marks of distinct original occurrences cannot collapse into one planning row',async()=>{
 const b=state(),l=copy(b),r=copy(b);
 for(const [s,slots] of [[b,[]],[l,[slot('a',{min:40,done:true})]],[r,[slot('a',{min:25,done:true})]]])s.plans[0].week.days[0].slots=slots;
 const plans=[b,l,r].map(x=>x.plans[0]);
 assert.throws(()=>c.mergeDerivedWeek(...plans.map(p=>p.week),plans),/protected.facts/);
 const out=await isolate(b,l,r);
 assert.equal(c.syncReviewPending(out).length,1);
 const cap=out.syncReviews.find(e=>e.kind==='capture');
 assert.deepEqual(cap.payload.alternatives.map(v=>v.plans[0].week.days[0].slots[0].min).sort((a,b)=>a-b),[25,40]);
});
test('an old resolved alias never hides factual conflict for a different objective',()=>{
 const [b,l,r]=fixture(),slice=x=>copy(c.syncReviewSlice(x,'week'));
 const cap={id:'A',kind:'capture',payload:{group:'week',identity:c.syncReviewIdentity(b),base:slice(b),alternatives:[slice(l),slice(r)]},provisional:0};
 const second=copy(cap);second.id='B';second.payload.identity[0].name='Outra meta';
 const s=copy(l);s.syncReviews=[cap,{id:'done-A',kind:'decision',captureId:'A',parents:[],action:'apply',after:slice(l)},second];
 assert.deepEqual(copy(c.syncReviewPending(s)).map(e=>e.id),['B']);
 s.syncReviews.push({id:'left-B',kind:'decision',captureId:'B',parents:[],action:'apply',after:slice(l)},{id:'right-B',kind:'decision',captureId:'B',parents:[],action:'apply',after:slice(r)});
 assert.deepEqual(copy(c.syncReviewPending(s)).map(e=>e.id),['B']);
});


test('old hybrid planner moving a previously selected completed block forward does not create a second completion',()=>{
 const b=state(),l=copy(b),r=copy(b);b.plans[0].week.days[0].slots=[slot('a',{min:31}),slot('a',{min:30,done:true}),slot('a',{min:30})];
 l.plans[0].week=copy(b.plans[0].week);r.plans[0].week=copy(b.plans[0].week);
 l.plans[0].week.days[0].slots=[slot('a',{min:30,done:true}),slot('a',{min:30})];
 l.plans[0].focusHistory.push({id:'c',manualId:'out-of-order',ms:300000,ended:300,date:'2026-12-30'});
 const next=copy(c.mergeCloudHistory(copy(b),copy(l),copy(r),true));
 assert.equal(c.weekFactSignature(next.plans[0].week),c.weekFactSignature(b.plans[0].week));
 assert.equal(next.plans[0].focusHistory.filter(f=>f.manualId==='out-of-order').length,1);
});


test('the same durable choice outweighs an old rebased ordinal even if both peers already carry the receipt',async()=>{
 const [b,l,r]=fixture(),captured=await isolate(b,l,r),row=captured.syncReviews[0];
 const selected=copy(captured);selected.plans[0].week.days[0].slots=[slot('a',{min:31}),slot('a',{min:30,done:true}),slot('a')];
 const event={id:'selected-durable',kind:'decision',captureId:row.id,parents:[],action:'apply',before:copy(c.syncReviewSlice(captured,'week')),after:copy(c.syncReviewSlice(selected,'week'))};selected.syncReviews.push(event);
 const stale=copy(selected);stale.plans[0].week.days[0].slots=[slot('a',{min:30,done:true}),slot('a',{min:23,activity:'practice'})];
 stale.plans[0].focusHistory.push({id:'c',manualId:'constitution',ms:300000,ended:300,date:'2026-12-30'});
 selected.plans[0].focusHistory=copy(stale.plans[0].focusHistory);
 const result=copy(c.mergeCloudHistory(copy(stale),copy(stale),copy(selected),true));
 assert.equal(c.weekFactSignature(result.plans[0].week),c.weekFactSignature(selected.plans[0].week));
 assert.equal(result.plans[0].focusHistory.filter(f=>f.manualId==='constitution').length,1);
 assert.deepEqual(result.syncReviews,selected.syncReviews);assert.equal(c.syncReviewPending(result).length,0);
});


test('a proven stable partial ID is the fact even if planning resizes the associated block',()=>{
 const b=state(),l=copy(b),r=copy(b),partId='part-synthetic';
 for(const [s,min] of [[b,30],[l,25],[r,45]]){
  s.plans[0].week.days[0].slots=[slot('a',{partId,min})];
  s.plans[0].focusHistory.push({id:'a',date:'2026-12-30',partId,ms:60000,ended:200,sessionId:'partial-session'});
 }
 assert.equal(c.weekFactSignature(l.plans[0].week),c.weekFactSignature(r.plans[0].week));
 const next=copy(c.mergeCloudHistory(copy(b),copy(l),copy(r),true));
 assert.equal(next.plans[0].week.days[0].slots.filter(s=>s.partId===partId).length,1);
 assert.equal(next.plans[0].focusHistory.filter(s=>s.partId===partId).length,1);
 assert.equal(c.syncReviewPending(next).length,0);
});


function retiredReviewFixture(){
 const s=state(),a=copy(s),b=copy(s),date=a.plans[0].week.start;
 a.plans[0].week.days[0].slots=[slot('a',{review:true,done:true,min:25})];
 b.plans[0].week.start='2026-12-31';b.plans[0].week.days.shift();
 s.plans[0].week=copy(b.plans[0].week);s.plans[0].studyReviewDays={a:{[date]:true}};
 delete s.plans[0].timer;
 s.syncReviews=[{id:'retired',kind:'capture',payload:{group:'week',identity:copy(c.syncReviewIdentity(s)),base:copy(c.syncReviewSlice(state(),'week')),alternatives:[a,b].map(x=>copy(c.syncReviewSlice(x,'week')))},provisional:1}];
 return s;
}
test('retired review already in durable ledger is not a pending choice; every byte remains',()=>{
 const s=retiredReviewFixture(),before=JSON.stringify(s);assert.equal(c.syncReviewPending(s).length,0);assert.equal(JSON.stringify(s),before);
});
test('retired review needs exact objective, date and positive ledger proof',()=>{
 for(const change of [s=>delete s.plans[0].studyReviewDays,s=>s.plans[0].studyReviewDays.a['2026-12-30']=false,s=>s.plans[0].studyReviewDays={a:{'2026-12-29':true}},s=>s.plans[0].name='Other']){
  const s=retiredReviewFixture();change(s);assert.equal(c.syncReviewPending(s).length,1);
 }
});
test('in-window untick and duration conflict cannot be hidden by review ledger',()=>{
 const s=retiredReviewFixture(),cap=s.syncReviews[0],left=cap.payload.alternatives[0];
 cap.payload.alternatives[1]=copy(left);cap.payload.alternatives[1].plans[0].week.days[0].slots[0].done=false;
 assert.equal(c.syncReviewPending(s).length,1);
 cap.payload.alternatives[1].plans[0].week.days[0].slots[0].done=true;cap.payload.alternatives[1].plans[0].week.days[0].slots[0].min=40;
 assert.equal(c.syncReviewPending(s).length,1);
});
test('partial, theory, duplicate occurrence, current window and timer remain protected',()=>{
 const edits=[s=>s.syncReviews[0].payload.alternatives[0].plans[0].week.days[0].slots[0].partId='partial',s=>s.syncReviews[0].payload.alternatives[0].plans[0].week.days[0].slots[0].review=false,s=>s.syncReviews[0].payload.alternatives[0].plans[0].week.days[0].slots.push(slot('a',{review:true})),s=>s.plans[0].week=copy(s.syncReviews[0].payload.alternatives[0].plans[0].week),s=>s.plans[0].timer={id:'a',date:'2026-12-30'}];
 for(const edit of edits){const s=retiredReviewFixture();edit(s);assert.equal(c.syncReviewPending(s).length,1)}
});
test('explicit undo and conflicting decisions cannot be retired automatically',()=>{
 const s=retiredReviewFixture();s.syncReviews.push({id:'undo',kind:'decision',captureId:'retired',parents:[],action:'undo'});assert.equal(c.syncReviewPending(s).length,1);
});
test('UI memo rechecks ledger when archive has not changed',()=>{
 const s=retiredReviewFixture();c.state=s;vm.runInContext('var syncReviewUiMemo=new WeakMap()',c);
 assert.equal(c.syncReviewPending(s).length,0);s.plans[0].studyReviewDays.a['2026-12-30']=false;assert.equal(c.syncReviewPending(s).length,1);
 s.plans[0].studyReviewDays.a['2026-12-30']=true;assert.equal(c.syncReviewPending(s).length,0);delete c.state;
});


test('retired review isolated from an identical unrelated objective',()=>{
 const s=retiredReviewFixture(),cap=s.syncReviews[0],identical=copy(s.plans[0]);
 identical.name='Other objective';identical.week.days[0].slots=[slot('b',{done:true,min:25})];
 s.plans.unshift(identical);cap.payload.identity=copy(c.syncReviewIdentity(s));
 for(const v of [cap.payload.base,...cap.payload.alternatives])v.plans.unshift({week:copy(identical.week)});
 assert.equal(c.syncReviewPending(s).length,0);
 const before=JSON.stringify(s);assert.equal(c.syncReviewPending(s).length,0);assert.equal(JSON.stringify(s),before)
});
test('UI memo rechecks a restored objective identity without replacing the archive',()=>{
 const s=retiredReviewFixture(),name=s.plans[0].name;s.plans[0].name='Temporary different objective';
 c.state=s;vm.runInContext('var syncReviewUiMemo=new WeakMap()',c);
 assert.equal(c.syncReviewPending(s).length,1);s.plans[0].name=name;assert.equal(c.syncReviewPending(s).length,0);delete c.state
});

// Regression of the class of 12 legacy captures described in the prior
// audit. Synthetic, not a reconstruction of unavailable personal/RC1 data.
// Explicit independent marks cannot be treated as naturally expired offers.
test('12 historical captures with 50 independent marks stay accessible and are never cleared by elapsed time alone',()=>{
 const s=state(),p=s.plans[0],topicIds=Array.from({length:50},(_,i)=>'synthetic-mark-'+i);
 p.ids=topicIds;p.stages={};p.focusHistory=[];delete p.timer;
 const date=i=>new Date(Date.UTC(2026,10,1+i,12)).toISOString().slice(0,10);
 const route=(start,marks=[],offer=[])=>({start:date(start),sig:JSON.stringify(['week23-revisoes','synthetic']),days:Array.from({length:7},(_,i)=>({date:date(start+i),slots:i===0?marks:[]})),offers:offer,backlog:[]});
 p.week=route(70);
 const slice=w=>({plans:[{week:w}]});
 s.syncReviews=[];let seen=0;
 for(let i=0;i<12;i++){
  const n=i===11?3:2,offset=i*4,left=[],right=[];
  for(const [start,marks] of [[offset,left],[offset+1,right]])for(let j=0;j<n;j++){
   const id=topicIds[seen++],min=25+j;
   marks.push(slot(id,{done:true,min}));
   p.focusHistory.push({id,date:date(start),ms:min*60000,ended:+new Date(date(start)+'T12:00Z'),sessionId:'session-'+id});
  }
  s.syncReviews.push({id:'capture-'+i,kind:'capture',payload:{group:'week',identity:copy(c.syncReviewIdentity(s)),base:slice(route(offset-1)),alternatives:[slice(route(offset,left)),slice(route(offset+1,right))]},provisional:0});
 }
 assert.equal(seen,50);
 const before=JSON.stringify(s),duration=p.focusHistory.reduce((n,r)=>n+r.ms,0);
 const marks=s.syncReviews.flatMap(cap=>cap.payload.alternatives.flatMap(a=>c.weekFactRows(a.plans[0].week).filter(f=>f.marked).map(f=>f.key)));
 assert.equal(new Set(marks).size,50);
 assert.equal(c.syncReviewPending(s).length,12,'time alone does not prove the done mark was retired');
 assert.equal(c.syncReviewPending(s).length,12,'second read idempotent');
 assert.equal(JSON.stringify(s),before);
 assert.equal(p.focusHistory.reduce((n,r)=>n+r.ms,0),duration);
 const reopened=copy(s);
 assert.equal(c.syncReviewPending(reopened).length,12);
 assert.equal(JSON.stringify(reopened),before);
});
test('12 legacy captures differing exclusively in offered planning are not factual conflicts',()=>{
 const s=state(),p=s.plans[0],beforeWeeks=[];
 delete p.timer;s.syncReviews=[];
 for(let i=0;i<12;i++){
  const a=copy(p.week),b=copy(p.week),base=copy(p.week);
  const date=new Date(Date.parse('2026-12-29T12:00Z')-i*86400000).toISOString().slice(0,10);
  a.offers=[{date,slots:[slot('a')]}];b.offers=[{date,slots:[slot('b',{min:45})]}];
  s.syncReviews.push({id:'offers-'+i,kind:'capture',payload:{group:'week',identity:copy(c.syncReviewIdentity(s)),base:{plans:[{week:base}]},alternatives:[{plans:[{week:a}]},{plans:[{week:b}]}]},provisional:0});
 }
 const before=JSON.stringify(s);assert.equal(c.syncReviewPending(s).length,0);assert.equal(c.syncReviewPending(copy(s)).length,0);assert.equal(JSON.stringify(s),before);
});
