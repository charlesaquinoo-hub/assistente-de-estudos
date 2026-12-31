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
test('explicit concurrent marks: preserve both calendars and base, merge unrelated history and timer once',async()=>{
 const [b,l,r]=fixture(),old=JSON.stringify([b,l,r]);
 assert.throws(()=>c.mergeCloudHistory(copy(b),copy(l),copy(r),true),/explicit-concurrent-marks/);
 const next=await isolate(b,l,r);
 assert.equal(JSON.stringify([b,l,r]),old);
 assert.equal(next.logs.length,2);assert.equal(next.logs.reduce((n,x)=>n+x.n,0),5);
 assert.deepEqual(next.plans[0].timer,l.plans[0].timer);assert.deepEqual(next.plans[0].focusHistory,l.plans[0].focusHistory);
 assert.equal(next.syncReviews.length,1);const row=next.syncReviews[0];
 assert.equal(row.payload.group,'week');assert.deepEqual(row.payload.base.plans[0].week,b.plans[0].week);
 assert.deepEqual(new Set(row.payload.alternatives.map(a=>JSON.stringify(a.plans[0].week))),new Set([JSON.stringify(l.plans[0].week),JSON.stringify(r.plans[0].week)]));
 assert.equal(c.syncReviewPending(next).length,1);
 assert.deepEqual(next,await isolate(b,r,l),'commutative capture and working projection');
 assert.deepEqual(next,copy(c.mergeCloudHistory(copy(next),copy(next),copy(next),true)));
 assert.equal(c.pausedBankUnion(b,l,r,next),false,'paused Drive proof not bypassed');
});
test('lost response: old base and original local, remote contains atomic capture, archive not duplicated',async()=>{
 const [b,l,r]=fixture(),next=await isolate(b,l,r);
 let retry;try{retry=copy(c.mergeCloudHistory(copy(b),copy(l),copy(next),true))}catch{retry=await isolate(b,l,next)}
 assert.deepEqual(retry.syncReviews,next.syncReviews);
 assert.deepEqual(retry.logs,next.logs);assert.deepEqual(retry.plans[0].timer,next.plans[0].timer);
});
test('independent practice and settings conflicts: isolate dependency groups, preserve new notes and both values',async()=>{
 const [b,l,r]=fixture();b.cards=[{id:'a',q:'q',a:'base'}];l.cards=[{id:'a',q:'q',a:'left'}];r.cards=[{id:'a',q:'q',a:'right'}];
 b.plans[0].studyGoalMinutes=30;l.plans[0].studyGoalMinutes=31;r.plans[0].studyGoalMinutes=32;l.notes=[{id:'n',topic:'a'}];
 const n=await isolate(b,l,r);
 assert.deepEqual(n.syncReviews.map(x=>x.payload.group).sort(),['practice','settings','week']);
 assert.deepEqual(n.notes,l.notes);assert.equal(n.logs.length,2);
 assert.deepEqual(new Set(n.syncReviews.find(x=>x.payload.group==='practice').payload.alternatives.map(x=>x.root.cards[0].a)),new Set(['left','right']));
});
test('same-session duration conflict requires provisional history group, no duplicate active event',async()=>{
 const b=state(),l=copy(b),r=copy(b);l.plans[0].focusHistory[0].ms=2000;r.plans[0].focusHistory[0].ms=3000;
 l.notes=[{id:'n',topic:'a'}];const n=await isolate(b,l,r),record=n.syncReviews[0];
 assert.equal(record.payload.group,'history');assert.equal(n.plans[0].focusHistory.length,1);
 assert.deepEqual(new Set(record.payload.alternatives.map(x=>x.plans[0].focusHistory[0].ms)),new Set([2000,3000]));
 assert.deepEqual(n.notes,l.notes);
});
test('incompatible structures and unproven fields do not publish fabricated projections',async()=>{
 const [b,l,r]=fixture();l.plans[0].ids=['a'];await assert.rejects(isolate(b,l,r),/identidade/);
 const [x,y,z]=fixture();x.future=1;y.future=2;z.future=3;await assert.rejects(isolate(x,y,z),/dependência/);
});
test('block chooser only changes explicitly selected slots; immutable decision heads support undo and concurrent review',async()=>{
 const [b,l,r]=fixture(),n=await isolate(b,l,r),row=n.syncReviews[0],current=copy(c.syncReviewSlice(n,'week'));
 const mixed=copy(c.syncReviewWeekMix(current,row.payload.alternatives,{'0|2026-12-30|1':'1'}));
 assert.deepEqual(mixed.plans[0].week.days[0].slots[0],current.plans[0].week.days[0].slots[0]);
 assert.deepEqual(mixed.plans[0].week.days[0].slots[1],row.payload.alternatives[1].plans[0].week.days[0].slots[1]);
 assert.throws(()=>c.syncReviewWeekMix(current,row.payload.alternatives,{'0|2026-12-30|99':'1'}),/mudou/);
 const event={id:'decision-1',kind:'decision',captureId:row.id,parents:[],action:'apply',before:current,after:mixed};
 n.syncReviews=copy(c.mergeSyncReviews(n.syncReviews,[event]));assert.equal(c.syncReviewPending(n).length,0);
 const undo={id:'decision-2',kind:'decision',captureId:row.id,parents:[event.id],action:'undo',before:mixed,after:current};
 n.syncReviews=copy(c.mergeSyncReviews(n.syncReviews,[undo]));assert.equal(c.syncReviewPending(n).length,1);
 assert.deepEqual(copy(c.mergeSyncReviews(n.syncReviews,[])),n.syncReviews);
 assert.throws(()=>c.mergeSyncReviews(n.syncReviews,[{...undo,action:'keep'}]),/divergente/);
});

test('both corrupted duplicate partial routes are archived; provisional base remains without duplicate part identity',async()=>{
 const [b,l,r]=fixture();
 for(const x of [l,r])for(const slot of x.plans[0].week.days[0].slots)slot.partId=x===l?'left':'right';
 const n=await isolate(b,l,r);assert.equal(n.syncReviews[0].provisional,2);
 assert.deepEqual(n.plans[0].week,b.plans[0].week);assert.equal(n.logs.length,2);
 assert.equal(c.syncReviewRouteSafe(n),true);
});
test('manual review rebases independent new time records but refuses a later competing edit',()=>{
 const prior={root:{},plans:[{focusHistory:[{id:'a',ended:1,sessionId:'one',ms:2000}]}]};
 const chosen=copy(prior);chosen.plans[0].focusHistory[0].ms=3000;
 const current=copy(prior);current.plans[0].focusHistory.push({id:'b',ended:2,sessionId:'two',ms:4000});
 const next=copy(c.syncReviewRebase(prior,current,chosen,'history'));
 assert.deepEqual(next.plans[0].focusHistory.map(x=>x.ms),[3000,4000]);
 current.plans[0].focusHistory[0].ms=5000;
 assert.throws(()=>c.syncReviewRebase(prior,current,chosen,'history'),/posterior/);
});

test('old Drive snapshot receives exact captured agenda and independent updates without new review or archive loss',async()=>{
 const [b,l,r]=fixture(),n=await isolate(b,l,r),legacy=copy(r);
 legacy.notes=[{id:'synthetic-note',topic:'a'}];
 const merged=copy(c.mergeReviewedDrive(b,n,legacy));
 assert.deepEqual(merged.syncReviews,n.syncReviews);
 assert.deepEqual(merged.plans[0].week,n.plans[0].week);
 assert.deepEqual(merged.notes,legacy.notes);
 assert.deepEqual(merged.logs,n.logs);
 // New edits absent from the archive are never silently projected over.
 legacy.plans[0].week.days[0].slots[0].min=99;legacy.plans[0].week.days[0].slots[1].min=77;
 const next=copy(c.mergeReviewedDrive(b,n,legacy));assert.equal(next.plans[0].week.days[0].slots[0].min,99);
 const changed=copy(n);changed.plans[0].week.days[0].slots[0].min=55;assert.throws(()=>c.mergeReviewedDrive(b,changed,legacy),/week/);
});
