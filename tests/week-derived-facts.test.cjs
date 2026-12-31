'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const extract=name=>{
 const m=new RegExp('^ *(?:async )?function '+name+'\\s*\\(','m').exec(source);assert.ok(m,name);
 for(let i=source.indexOf('\n',m.index);i!==-1;i=source.indexOf('\n',i+1)){const code=source.slice(m.index,i);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}throw Error(name)
};
const c=vm.createContext({structuredClone,equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b),digest:async x=>crypto.createHash('sha256').update(x).digest('hex')});
vm.runInContext(['weekFactRows','weekFactSignature','mergeDerivedWeek','mergeMentor28','mergeSyncReviews','withSyncReviews','reviewGroups','syncReviewIdentity','syncReviewSlice','syncReviewProject','syncReviewTimerSafe','syncReviewRouteSafe','isolateCloudHistory','syncReviewHeads','syncReviewPending','syncReviewWeekMix','syncReviewRebase','mergeReviewedDrive','driveMerge','canonicalFocusOrder','mergeCloudHistory','pausedBankUnion','auditCloudConflicts'].map(extract).join('\n'),c);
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
