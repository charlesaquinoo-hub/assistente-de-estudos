'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const extract=name=>{
 const m=new RegExp('^ *function '+name+'\\s*\\(','m').exec(source);assert.ok(m,name);
 for(let i=source.indexOf('\n',m.index);i!==-1;i=source.indexOf('\n',i+1)){const code=source.slice(m.index,i);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}throw Error(name)
};
const c=vm.createContext({equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(['mergeMentor28','driveMerge','canonicalFocusOrder','mergeCloudHistory','pausedBankUnion','combineFailure'].map(extract).join('\n'),c);
const copy=x=>JSON.parse(JSON.stringify(x)),ids=['a','b','c','d'];
const slot=(id,extra={})=>({id,min:30,done:false,activity:'theory',...extra});
const agenda=(id,sig,start='2026-12-30',extra={})=>({start,sig:JSON.stringify(['week23-revisoes',sig]),days:Array.from({length:7},(_,i)=>({date:new Date(Date.parse(start+'T12:00Z')+86400000*i).toISOString().slice(0,10),slots:[slot(id)]})),offers:[],backlog:[],...extra});
const state=week=>({topics:[],plans:[{name:'QA',ids,stages:{a:2},...(week?{week}:{})}],logs:[],cards:[],active:0});
const merge=(b,l,r,real=true)=>copy(c.mergeCloudHistory(copy(b),copy(l),copy(r),real));
test('week different generated routes, same durable evidence: original generic merge rejects; bank resolves commutatively, idempotently',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','local')),r=state(agenda('c','remote'));
 assert.throws(()=>c.driveMerge(copy(b),copy(l),copy(r)),/week/);
 const n=merge(b,l,r);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));assert.deepEqual(n,merge(n,n,n));
 assert.equal(n.plans[0].week.days.length,7);assert.ok(n.plans[0].week.days.every(d=>d.slots.length===1&&d.slots[0].min===30));
 assert.equal(c.pausedBankUnion(b,l,r,n),false,'Drive pause proof remains strict');
});
test('first generated agenda on real base only; synthetic base remains rejected',()=>{
 const b=state(),l=state(agenda('a','left')),r=state(agenda('b','right'));
 assert.ok(merge(b,l,r).plans[0].week);assert.throws(()=>merge(b,l,r,false),/week/);
});
test('rolling date with exact preserved offers and no protected loss',()=>{
 const b=state(agenda('a','base','2026-12-28')),l=state(agenda('b','left','2026-12-29')),r=state(agenda('c','right','2026-12-30'));
 l.plans[0].week.offers=[{date:'2026-12-27',slots:[{id:'a',min:30}]}];
 r.plans[0].week.offers=[{date:'2026-12-28',slots:[{id:'b',min:30}]}];
 const n=merge(b,l,r).plans[0].week;assert.equal(n.start,'2026-12-30');assert.deepEqual(n.offers.map(d=>d.date),['2026-12-27','2026-12-28'])
});
test('same stable route: independent completion and partial-block ID retained, no duplicated slots',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.sig=agenda('a','left').sig;r.plans[0].week.sig=agenda('a','right').sig;
 l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[1].slots[0].partId='partial';
 const n=merge(b,l,r);assert.equal(n.plans[0].week.days[0].slots[0].done,true);assert.equal(n.plans[0].week.days[1].slots[0].partId,'partial');assert.deepEqual(n,merge(b,r,l))
});
for(const [name,mutate,reason] of [
 ['different completed block',(l,r)=>l.plans[0].week.days[0].slots[0].done=true,'protected'],
 ['different partial block',(l,r)=>l.plans[0].week.days[0].slots[0].partId='p','protected'],
 ['different requested block',(l,r)=>l.plans[0].week.days[0].slots[0].requested=true,'protected'],
 ['different recovered slot',(l,r)=>l.plans[0].week.days[0].slots[0].recovered=true,'protected'],
 ['focus evidence',(l,r)=>l.plans[0].focusHistory=[{id:'b',date:'2026-12-30',ms:1000,ended:1}],'protected'],
 ['different recovery queue',(l,r)=>l.plans[0].week.backlog=[{id:'a',min:15,requested:true}],'backlog'],
 ['invalid timer reference',(l,r)=>l.plans[0].timer={id:'b',ms:30,since:0,block:{sig:'missing',index:0,key:'invalid'}},'timer'],
 ['offer collision',(l,r)=>{l.plans[0].week.offers=[{date:'2026-12-29',slots:[{id:'a',min:30}]}];r.plans[0].week.offers=[{date:'2026-12-29',slots:[{id:'b',min:30}]}]},'offers'],
 ['unknown state',(l,r)=>l.plans[0].week.extra='x','schema']
])test('refuses '+name,()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','local')),r=state(agenda('c','remote'));mutate(l,r);
 const before=JSON.stringify([b,l,r]);assert.throws(()=>merge(b,l,r),e=>{const d=c.combineFailure(e);return d.phase==='merge'&&d.field==='week'&&d.weekBlock===reason});assert.equal(JSON.stringify([b,l,r]),before)
});
test('same days with distinct backlog/offer edits is not overwritten by a shortcut',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);l.plans[0].week.backlog=[{id:'b',min:30,requested:true}];r.plans[0].week.backlog=[{id:'c',min:30,requested:true}];assert.throws(()=>merge(b,l,r),/week.backlog/)
});

test('stable route plus active block keeps its exact reference while unrelated flags merge',()=>{
 const b=state(agenda('a','base'));b.plans[0].timer={id:'a',date:'2026-12-30',block:{sig:b.plans[0].week.sig,index:0,key:JSON.stringify(['a',30,false,false,false,false,'theory'])},ms:2000,since:0};
 const l=copy(b),r=copy(b);l.plans[0].week.days[1].slots[0].done=true;r.plans[0].week.days[2].slots[0].done=true;
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].timer,b.plans[0].timer);assert.deepEqual(n.plans[0].week.days[0],b.plans[0].week.days[0]);assert.ok(n.plans[0].week.days[1].slots[0].done&&n.plans[0].week.days[2].slots[0].done);
 l.plans[0].week.days[0].slots[0].done=true;assert.throws(()=>merge(b,l,r),/week.timer/)
});

const timer=(id='a',block=null)=>({id,date:'2026-12-30',sessionId:'synthetic-session',ms:120000,since:0,liveStep:2,liveEpoch:1,runKey:'synthetic-run',dailyMs:{'2026-12-30':120000},block});
const bound=w=>timer('a',{sig:w.sig,index:0,key:JSON.stringify(['a',30,false,false,false,false,'theory'])});
test('unbound timer survives generated route/signature differences byte for byte, no sum',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 for(const x of [b,l,r]){x.plans[0].timer=timer();x.plans[0].focusHistory=[{id:'d',sessionId:'past',date:'2026-12-20',ms:5000,ended:1}]}
 const original=JSON.stringify([b,l,r]),n=merge(b,l,r);
 assert.deepEqual(n.plans[0].timer,l.plans[0].timer);assert.deepEqual(n.plans[0].focusHistory,l.plans[0].focusHistory);
 assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));assert.deepEqual(n,merge(n,n,n));assert.equal(JSON.stringify([b,l,r]),original);
});
test('bound timer chooses compatible signature even if deterministic unconstrained rank prefers another',()=>{
 const b=state(agenda('a','base')),l=state(agenda('a','aaa')),r=state(agenda('a','zzz'));
 l.plans[0].timer=bound(l.plans[0].week);
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].timer,l.plans[0].timer);assert.equal(n.plans[0].week.sig,l.plans[0].week.sig);
 assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));
});
test('linked timer permits changes only to unrelated future suggestions',()=>{
 const b=state(agenda('a','base')),l=state(agenda('a','aaa')),r=state(agenda('a','zzz'));
 l.plans[0].week.days[1].slots=[slot('b')];r.plans[0].week.days[1].slots=[slot('c')];
 l.plans[0].timer=bound(l.plans[0].week);
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].timer,l.plans[0].timer);assert.deepEqual(n.plans[0].week.days[0],l.plans[0].week.days[0]);
 assert.deepEqual(n,merge(b,r,l));
});
test('two incompatible live block signatures stay protected',()=>{
 const b=state(agenda('a','base')),l=state(agenda('a','left')),r=state(agenda('a','right'));
 l.plans[0].timer=bound(l.plans[0].week);r.plans[0].timer=bound(r.plans[0].week);
 assert.throws(()=>merge(b,l,r),/week.timer/);
});
test('unbound timer true concurrent duration edits still conflict, no max or addition introduced',()=>{
 const b=state(agenda('a','base')),l=state(agenda('a','left')),r=state(agenda('a','right'));
 for(const x of [b,l,r])x.plans[0].timer=timer();
 l.plans[0].timer.ms=150000;r.plans[0].timer.ms=180000;
 assert.throws(()=>merge(b,l,r),/timer/);assert.equal(l.plans[0].timer.ms,150000);assert.equal(r.plans[0].timer.ms,180000);
});
test('running unbound timer preserves since, run identity and accumulated time',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 for(const x of [b,l,r]){x.plans[0].timer=timer();x.plans[0].timer.since=1798632000000}
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].timer,l.plans[0].timer);
});

test('same unique protected block survives independent generated route difference, no extra slots',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0].done=true;
 r.plans[0].week.days[1].slots[0].min=31;
 const n=merge(b,l,r);
 assert.ok(n.plans[0].week.days[0].slots[0].done);
 assert.equal(n.plans[0].week.days[0].slots.length,1);
 assert.deepEqual(n,merge(b,r,l));
 assert.deepEqual(n,merge(b,l,n));
 assert.deepEqual(n,merge(n,n,n));
});
test('both branches change identity of same partial block: identical diagnostic, no safe atom',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0].partId='part-left';
 r.plans[0].week.days[0].slots[0].partId='part-right';
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='distinct-partial-identities');
});
test('duplicate slot shape, independent route changes: cannot infer which completion is intended',()=>{
 const b=state(agenda('a','base'));b.plans[0].week.days[0].slots.push(slot('a'));
 const l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].done=true;
 r.plans[0].week.days[1].slots[0].min=31;
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='protected-shape-ambiguous');
});
test('an explicit new request cannot be replaced by a generated suggestion',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0].requested=true;
 r.plans[0].week.days[1].slots[0].min=31;
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='protected-shape-absent');
});
test('after safe week resolution, incompatible flashcard answer is still protected',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[1].slots[0].min=31;
 b.cards=[{id:'a',q:'Synthetic',a:'base',step:0}];l.cards=[{...b.cards[0],a:'left'}];r.cards=[{...b.cards[0],a:'right'}];
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).field==='cards');
});
test('after safe week resolution, incompatible simulado score cannot be guessed',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[1].slots[0].min=31;
 b.plans[0].externalMocks={synthetic:{correct:1,total:10}};
 l.plans[0].externalMocks={synthetic:{correct:2,total:10}};
 r.plans[0].externalMocks={synthetic:{correct:3,total:10}};
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).field==='externalMocks');
});
