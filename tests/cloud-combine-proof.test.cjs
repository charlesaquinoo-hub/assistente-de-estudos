'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const m=new RegExp('^ *function '+name+'\\s*\\(','m').exec(src);assert.ok(m,name);
 for(let end=src.indexOf('\n',m.index);end!==-1;end=src.indexOf('\n',end+1)){const code=src.slice(m.index,end);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}
 throw Error('Incomplete '+name)
}
const ctx=vm.createContext({equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(['weekFactRows','weekRequestRows','weekFactQueue','projectWeekRequests','derivedWeekRecheck','weekFactSignature','weekUnprovenMarkRemoval','normalizeWeekMarkAliases','weekReviewFacts','weekReviewDispute','weekReviewOutcome','weekReviewAlternativesKey','weekReviewKey','projectWeekDecision','syncReviewIndex','replayWeekDecisions','mergeDerivedWeek','mergeMentor28','driveMerge','canonicalFocusOrder','mergeCloudHistory','pausedBankUnion','combineFailure'].map(extract).join('\n'),ctx);
const state=(days,logs=[])=>({plans:[{name:'Objetivo fictício',ids:['x'],...(days===undefined?{}:{trialQuizDays:days})}],active:0,topics:[],cards:[],logs});
const clone=x=>JSON.parse(JSON.stringify(x));
const merged=(b,l,r,real=true)=>clone(ctx.mergeCloudHistory(clone(b),clone(l),clone(r),real));
const d0='2026-12-28',d1='2026-12-29',d2='2026-12-30';
test('proves old combine blocked when independent dates first appear; bank joins exactly without modifying Drive',()=>{
 const b=state(),l=state([d2]),r=state([d1]);
 assert.throws(()=>ctx.driveMerge(clone(b),clone(l),clone(r)),/trialQuizDays/);
 const n=merged(b,l,r);
 assert.deepEqual(n.plans[0].trialQuizDays,[d1,d2]);
 assert.equal(ctx.pausedBankUnion(b,l,r,n),true);
 assert.deepEqual(merged(b,l,n),n);
 assert.deepEqual(merged(n,n,n),n);
});
test('nonprefix distinct dates with exact prior set converge without duplication',()=>{
 const b=state([d0,d1]),l=state([d2,d1,d0]),r=state([d1,d0]);
 const n=merged(b,l,r);assert.deepEqual(n.plans[0].trialQuizDays,[d0,d1,d2]);
 assert.equal(ctx.pausedBankUnion(b,l,r,n),true);
});
for(const [name,b,l,r,real] of [
 ['unknown base',undefined,[d2],[d1],false],
 ['prior day removed',[d0,d1],[d0,d2],[d1,d0],true],
 ['invalid date',undefined,['2026-02-30'],[d1],true],
 ['duplicate dates',undefined,[d1,d1],[d2],true]
])test('no new union for '+name,()=>{
 const states=[state(b),state(l),state(r)];
 let n;try{n=merged(...states,real)}catch{return}
 assert.equal(ctx.pausedBankUnion(...states,n),false);
});
const row=(eventId,time,n=10,ok=9)=>({eventId,id:'x',time,n,ok,fresh:true});
test('immutable log order and independent append: all event IDs exactly once, no count change',()=>{
 const a=row('a',1),b=row('b',2),c=row('c',3),d=row('d',4);
 const before=state(undefined,[a,b]),local=state(undefined,[b,a,c]),remote=state(undefined,[a,b,d]);
 assert.throws(()=>ctx.driveMerge(clone(before),clone(local),clone(remote)),/logs/);
 const n=merged(before,local,remote);
 assert.deepEqual(n.logs,[a,b,c,d]);
 assert.deepEqual(merged(before,local,n),n);
 assert.equal(n.logs.reduce((sum,l)=>sum+l.n,0),40);
});
test('same new event ID different result is conflict; no new counting rule',()=>{
 const a=row('a',1),b=row('b',2);
 assert.throws(()=>merged(state(undefined,[a]),state(undefined,[a,b]),state(undefined,[a,{...b,ok:8}])),/logs.eventId/);
});
test('privacy-safe field classification discards actual path keys and content',()=>{
 const x=clone(ctx.combineFailure(Error('Alterações incompatíveis em estudos.data.plans[12].trialQuizDays. chave privada: exemplo')));
 assert.deepEqual(x,{phase:'merge',field:'trialQuizDays'});
 assert.deepEqual(clone(ctx.combineFailure(Error('private token: invented'), 'validate')),{phase:'validate',field:'unknown'});
 assert.deepEqual(clone(ctx.combineFailure(Error('different'))),{phase:'base',field:'plans'});
});
