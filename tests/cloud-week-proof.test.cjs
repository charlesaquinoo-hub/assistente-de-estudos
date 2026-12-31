'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const extract=name=>{
 const m=new RegExp('^ *function '+name+'\\s*\\(','m').exec(source);assert.ok(m,name);
 for(let i=source.indexOf('\n',m.index);i!==-1;i=source.indexOf('\n',i+1)){const code=source.slice(m.index,i);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}}throw Error(name)
};
const c=vm.createContext({structuredClone,equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(['weekFactRows','weekRequestRows','weekFactQueue','projectWeekRequests','derivedWeekRecheck','weekFactSignature','weekUnprovenMarkRemoval','normalizeWeekMarkAliases','weekReviewFacts','weekReviewDispute','weekReviewOutcome','weekReviewAlternativesKey','weekReviewKey','projectWeekDecision','syncReviewIndex','replayWeekDecisions','mergeDerivedWeek','mergeMentor28','driveMerge','canonicalFocusOrder','mergeCloudHistory','pausedBankUnion','combineFailure','auditCloudConflicts'].map(extract).join('\n'),c);
const withoutSig=w=>{const {sig,...rest}=w;return rest};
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
 ['invalid timer reference',(l,r)=>l.plans[0].timer={id:'b',ms:30,since:0,block:{sig:'missing',index:0,key:'invalid'}},'timer'],
 ['unknown state',(l,r)=>l.plans[0].week.extra='x','schema']
])test('refuses '+name,()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','local')),r=state(agenda('c','remote'));mutate(l,r);
 const before=JSON.stringify([b,l,r]);assert.throws(()=>merge(b,l,r),e=>{const d=c.combineFailure(e);return d.phase==='merge'&&d.field==='week'&&d.weekBlock===reason});assert.equal(JSON.stringify([b,l,r]),before)
});
test('independent explicit restudy requests join without a conflict or duplicated request',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);l.plans[0].week.backlog=[{id:'b',min:30,requested:true}];r.plans[0].week.backlog=[{id:'c',min:30,requested:true}];const n=merge(b,l,r);assert.deepEqual(n.plans[0].week.backlog.map(x=>x.id).sort(),['b','c']);assert.deepEqual(n,merge(b,r,l))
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
test('duplicate generated shape: choose the intact route already containing the unique one-sided mark',()=>{
 const b=state(agenda('a','base'));b.plans[0].week.days[0].slots.push(slot('a'));
 const l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].done=true;
 r.plans[0].week.days[1].slots[0].min=31;
 const n=merge(b,l,r);assert.deepEqual(withoutSig(n.plans[0].week),withoutSig(l.plans[0].week));assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));
});
test('a new explicit mark or request can be preserved in its intact route with no rival mark',()=>{
 for(const extra of [{done:true},{requested:true},{recovered:true},{partId:'p'}]){
  const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
  Object.assign(l.plans[0].week.days[0].slots[0],extra);
  if(extra.partId)l.plans[0].focusHistory=[{id:'b',partId:extra.partId,date:'2026-12-30',ms:1000,ended:1}];
  const n=merge(b,l,r);assert.deepEqual(withoutSig(n.plans[0].week),withoutSig(l.plans[0].week));assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));
 }
});
test('new unmatched partial shape without a session receipt is not adopted',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 l.plans[0].week.days[0].slots[0].partId='orphan';assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='explicit-part-unbacked');
});
test('same dated partial identity with actual session proof survives planner resizing verbatim',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 for(const x of [b,l,r]){x.plans[0].week.days[0].slots[0].partId='p';x.plans[0].focusHistory=[{id:'a',partId:'p',date:'2026-12-30',ms:7000,ended:1}]}
 l.plans[0].week.days[0].slots[0].min=25;r.plans[0].week.days[0].slots[0].min=31;
 const n=merge(b,l,r);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));assert.deepEqual(n.plans[0].focusHistory,b.plans[0].focusHistory);assert.ok([25,31].includes(n.plans[0].week.days[0].slots[0].min));assert.equal(n.plans[0].week.days[0].slots[0].partId,'p');
});
test('competing marks on indistinguishable occurrences remain blocked even on exact same route',()=>{
 const b=state(agenda('a','base'));b.plans[0].week.days[0].slots.push(slot('a'));
 const l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[0].slots[1].done=true;
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='explicit-concurrent-marks');
 r.plans[0].week.days[1].slots[0].min=31;
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='explicit-concurrent-marks');
});
test('derived replacement cannot erase an earlier explicit mark',()=>{
 const b=state(agenda('a','base'));b.plans[0].week.days[0].slots[0].done=true;
 const l=copy(b),r=copy(b);l.plans[0].week.days[0].slots=[slot('b')];r.plans[0].week.days[1].slots[0].min=31;
 const n=merge(b,l,r);assert.ok(n.plans[0].week.days[0].slots.some(s=>s.id==='a'&&s.done));assert.deepEqual(n,merge(b,r,l));
});
test('independent explicit facts survive different generated routes without a user choice',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 l.plans[0].week.days[0].slots[0].done=true;r.plans[0].week.days[0].slots[0].requested=true;
 const n=merge(b,l,r),slots=n.plans[0].week.days[0].slots;assert.equal(slots.filter(s=>s.id==='b'&&s.done).length,1);assert.equal(c.weekFactQueue(n.plans[0].week).length,1);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(n,n,n));
});
test('a dated session preserves its offered route without creating a block identity',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 l.plans[0].focusHistory=[{id:'b',date:'2026-12-30',ms:1000,ended:1}];
 const n=merge(b,l,r);assert.deepEqual(withoutSig(n.plans[0].week),withoutSig(l.plans[0].week));assert.deepEqual(n.plans[0].focusHistory,l.plans[0].focusHistory);
});
test('legacy missing date cannot be assigned to a current suggestion',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 l.plans[0].focusHistory=[{id:'b',ms:1000,ended:1}];
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].focusHistory,l.plans[0].focusHistory);assert.equal(n.plans[0].focusHistory[0].date,undefined);assert.ok(n.plans[0].week.days.every(d=>d.slots.every(s=>!s.partId&&!s.done)));
});
test('pre-block timer pending-list proof cannot silently switch completion target',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 for(const x of [b,l,r])x.plans[0].timer={id:'b',date:'2026-12-30',ms:1000,since:0};
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='legacy-timer-route-incompatible');
});
test('all known historical signature families admit only proven routes',()=>{
 for(const tag of ['week2','week3','week4','week5-prioridades','week7-revisao','week8-matriz','week9-roteiro-revisao','week10-global-roteiro','week11-global-roteiro','week12-global-roteiro','week13-global-roteiro','week14-global-roteiro','week15-global-roteiro','week16-global-roteiro','week17-evidencia','week18-pratica','week19-piloto','week21-piloto','week22-piloto','week23-revisoes']){
  const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
  b.plans[0].week.sig=JSON.stringify([tag,{}]);delete b.plans[0].week.backlog;delete b.plans[0].week.offers;delete l.plans[0].week.backlog;
  assert.deepEqual(merge(b,l,r),merge(b,r,l));
 }
});
test('unknown signature still vetoes incompatible planner generations',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));b.plans[0].week.sig='["future-unrecognized"]';
 assert.throws(()=>merge(b,l,r),/week.schema/);
});
test('exact chain-proof1 absent+ambiguous diagnosis, no other conflict; new candidate retains same session and one route',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 for(const x of [b,l,r]){
  x.plans[0].week.days[0].slots=[slot('a',{min:25}),slot('a'),slot('a')];
  x.plans[0].focusHistory=[{id:'a',date:'2026-12-30',ms:5000,ended:1}];
  x.plans[0].timer=timer('d',null);
 }
 l.plans[0].week.days[1].slots[0].id='b';r.plans[0].week.days[0].slots[0].min=31;
 const oldSource=fs.readFileSync(path.join(__dirname,'fixtures/week-merge-7567df9.js'),'utf8');
 // The contracts workflow deliberately uses a shallow checkout. The fixture
 // is the verbatim extracted historical source, pinned by digest; the real
 // Chromium integration also uses git show of the original deployed HTML.
 assert.equal(require('node:crypto').createHash('sha256').update(oldSource).digest('hex'),'c5e6132dbc5a3d71a78757d4c0f281f9bec1bc26f519cdb824b25b2740167ea8');
 const oldCtx=vm.createContext({structuredClone,equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
 vm.runInContext(oldSource,oldCtx);
 assert.throws(()=>oldCtx.mergeCloudHistory(copy(b),copy(l),copy(r),true),e=>oldCtx.combineFailure(e).weekDetail==='protected-shape-absent');
 const audit=copy(oldCtx.auditCloudConflicts(b,l,r));assert.deepEqual(audit,{auditStatus:'independent-only-full-merge-blocked',independentFields:['week'],weekFacts:['protected-shape-absent','protected-shape-ambiguous'],integrityFlags:[]});
 const n=merge(b,l,r);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));assert.deepEqual(n,merge(n,n,n));
 assert.deepEqual(n.plans[0].focusHistory,b.plans[0].focusHistory);assert.deepEqual(n.plans[0].timer,b.plans[0].timer);
 assert.ok([l,r].some(x=>JSON.stringify(withoutSig(x.plans[0].week))===JSON.stringify(withoutSig(n.plans[0].week))));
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

test('independently assigning the same partial identity to two slots cannot be joined',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);l.plans[0].week.days[0].slots[0].partId='p';r.plans[0].week.days[1].slots[0].partId='p';
 assert.throws(()=>merge(b,l,r),e=>c.combineFailure(e).weekDetail==='explicit-part-duplicate');
});

test('historical simple slot without activity and later enriched suggestions do not identify extra study',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 b.plans[0].week.sig=JSON.stringify(['week2',{}]);delete b.plans[0].week.offers;delete b.plans[0].week.backlog;
 b.plans[0].week.days[0].slots=[{id:'a',min:25,done:false},{id:'a',min:25,done:false}];
 l.plans[0].week.days[0].slots=[slot('a',{min:30})];r.plans[0].week.days[0].slots=[slot('a',{min:31}),slot('a',{min:31})];
 for(const x of [b,l,r])x.plans[0].focusHistory=[{id:'a',date:'2026-12-30',ms:5000,ended:1}];
 const n=merge(b,l,r);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));assert.deepEqual(n.plans[0].focusHistory,b.plans[0].focusHistory);
});
test('optional false flags and property ordering are equivalent for mark proof, but source serialization stays intact',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 l.plans[0].week.days[0].slots[0]={activity:'theory',review:false,min:30,done:true,id:'a'};
 r.plans[0].week.days[1].slots[0].min=31;
 const n=merge(b,l,r);assert.deepEqual(withoutSig(n.plans[0].week),withoutSig(l.plans[0].week));assert.deepEqual(n,merge(b,r,l));
});
test('new audit reports which copy has a missing or ambiguous shape, never private data',()=>{
 const b=state(agenda('a','base')),l=copy(b),r=copy(b);
 b.plans[0].week.days[0].slots=[slot('a',{done:true,distribution:'PRIVATE-STRING'}),slot('a'),slot('a')];
 l.plans[0].week.days[0].slots=[slot('b'),slot('a'),slot('a')];
 r.plans[0].week.days[0].slots=[slot('a',{done:true,distribution:'PRIVATE-STRING'}),slot('a'),slot('a')];r.plans[0].week.days[1].slots[0].min=31;
 for(const x of [b,l,r])x.plans[0].focusHistory=[{id:'a',date:'2026-12-30',ms:5000,ended:1}];
 const a=copy(c.auditCloudConflicts(b,l,r));assert.ok(a.weekFacts.includes('local-shape-absent'));assert.ok(a.weekFacts.includes('base-shape-ambiguous'));assert.ok(a.weekFacts.includes('explicit-mark-shape-difference'));assert.ok(a.weekFacts.includes('inferred-focus-alias'));assert.ok(!JSON.stringify(a).includes('PRIVATE-STRING'));
});

test('planning offer collision is derived, one-sided explicit request remains a fact',()=>{
 const b=state(agenda('a','base')),l=state(agenda('b','left')),r=state(agenda('c','right'));
 l.plans[0].week.offers=[{date:'2026-12-29',slots:[{id:'a',min:30}]}];r.plans[0].week.offers=[{date:'2026-12-29',slots:[{id:'b',min:30}]}];
 l.plans[0].week.backlog=[{id:'a',min:15,requested:true}];
 const n=merge(b,l,r);assert.deepEqual(n.plans[0].week.backlog,l.plans[0].week.backlog);assert.deepEqual(n,merge(b,r,l));assert.deepEqual(n,merge(b,l,n));
});
