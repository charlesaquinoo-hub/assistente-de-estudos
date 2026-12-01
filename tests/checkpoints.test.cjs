'use strict';
// Local recovery copies: real application code + a transactional IndexedDB double.
// No credentials, remote requests or personal records.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(process.env.STUDY_APP_HTML||path.join(__dirname,'..','index.html'),'utf8');
const clone=structuredClone;
function extract(name){
 const match=new RegExp('^(?:async )?function '+name+'\\s*\\(','m').exec(source);assert.ok(match,name);
 for(let end=source.indexOf('\n',match.index);end!==-1;end=source.indexOf('\n',end+1)){
  const text=source.slice(match.index,end);try{new vm.Script('('+text+'\n)');return text}catch(e){if(!(e instanceof SyntaxError))throw e}
 }
 throw Error('Incomplete '+name);
}
function fixture(cards=3){return {topics:[{id:'topic',name:'A',group:'A',subject:'A',source:'Fixture',inc:null}],plans:[{name:'Analista fixture',ref:'Fixture',ids:['topic'],weights:{A:1},focusHistory:[{id:'topic',ms:120000,ended:1700000000000}]}],active:0,logs:[{id:'topic',time:1700000000000,n:4,ok:3,fresh:true}],cards:Array.from({length:cards},(_,i)=>({id:'topic',q:'Synthetic card '+i,a:'Synthetic answer '+i,step:1,due:1700000000000,...(i<4407?{ankiKey:'synthetic-'+i}:{})})),reviewDays:[{id:'topic',day:'2026-11-29'}]}}
function database(){
 const data=new Map(),events=[];let failCommit=false;
 return {data,events,set failCommit(value){failCommit=value},transaction(name,mode){
  assert.equal(name,'records');const staged=new Map(data);let aborted=false,done=false;
  const tx={error:null,abort(){if(done||aborted)return;aborted=true;queueMicrotask(()=>tx.onabort?.())},objectStore(){return {
   get(key){const req={};queueMicrotask(()=>{if(aborted)return;req.result=clone(staged.get(key));try{req.onsuccess?.()}catch(e){tx.error=e;tx.abort()}
    queueMicrotask(()=>{if(aborted||done)return;if(mode==='readwrite'&&failCommit){failCommit=false;tx.error=new DOMException('No space','QuotaExceededError');tx.abort();return}if(mode==='readwrite'){data.clear();for(const [k,v]of staged)data.set(k,v);events.push({kind:'commit',keys:[...data.keys()]})}done=true;tx.oncomplete?.()})
   });return req},
   put(value,key){assert.equal(mode,'readwrite');staged.set(key,clone(value));events.push({kind:'put',key})},
   delete(key){assert.equal(mode,'readwrite');staged.delete(key);events.push({kind:'delete',key})}
  }}};return tx;
 }};
}
function harness(options={}){
 let now=Date.parse('2026-12-01T12:00:00Z');class ClockDate extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}}
 const db=database(),status=[];
 const ctx=vm.createContext({console,Date:ClockDate,Blob,Response,CompressionStream,DecompressionStream,structuredClone,crypto:webcrypto,DOMException,
  state:fixture(),studyDB:options.noDB?null:db,storageBlocked:false,
  studyCheckpointKey:'study-checkpoint-index-v1',studyCheckpointPolicy:{recent:8,daily:7,weekly:4,interval:1800000},
  studyCheckpointQueue:Promise.resolve(),studyCheckpointLast:0,studyCheckpointPending:false,studyCheckpointMessage:'',
  equalStudy:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
  validate(value){assert.ok(Array.isArray(value.cards));assert.ok(value.plans[0]);return value},
  document:{querySelector(){return null}},
 });
 const run=code=>vm.runInContext(code,ctx,{timeout:3000});
 for(const name of ['retainedStudyCheckpoints','checkpointStatus','checkpointStoreError','studyCheckpointRead','listStudyCheckpoints','checkpointDigest','decodeStudyCheckpoint','writeStudyCheckpoint','createStudyCheckpoint','autoStudyCheckpoint','loadStudyCheckpoint','driveRecoverySummary'])run(extract(name));
 return {ctx,db,run,setTime(value){now=value},async create(reason='automatica',snapshot){ctx.snapshot=snapshot||ctx.state;return run('createStudyCheckpoint('+JSON.stringify(reason)+',snapshot)')},async list(){return clone(await run('listStudyCheckpoints()'))}};
}

test('cópia compactada conserva 4.415 cartões sintéticos, dias, sessões e objetivo',async()=>{
 const h=harness(),original=fixture(4415),id=await h.create('antes-importacao',original);
 const restored=clone(await h.run('loadStudyCheckpoint('+JSON.stringify(id)+')'));
 assert.deepEqual(restored,original);assert.equal(restored.cards.filter(c=>c.ankiKey).length,4407);assert.equal(restored.cards.length,4415);
 const metadata=(await h.list())[0];assert.equal(metadata.reason,'antes-importacao');assert.equal(metadata.summary.cards,4415);
 assert.equal(h.db.data.get('study-checkpoint:'+id).encoding,'gzip');
 assert.ok(metadata.size<JSON.stringify(original).length/2,'Fixture was actually compressed');
 assert.equal(h.ctx.driveToken,undefined,'Checkpoint needs no Drive identity');
});

test('rotação retém recentes, diárias e semanais sem ultrapassar 19 cópias',async()=>{
 const h=harness(),now=Date.parse('2026-12-01T12:00:00Z');
 h.ctx.entries=Array.from({length:300},(_,i)=>({id:'copy-'+String(i).padStart(3,'0'),created:now-i*6*3600000}));
 const kept=clone(h.run('retainedStudyCheckpoints(entries)'));
 assert.ok(kept.length<=19);assert.ok(kept.length>=8);
 for(let i=0;i<8;i++)assert.ok(kept.some(e=>e.id===h.ctx.entries[i].id));
 for(let days=0;days<7;days++){const bucket=Math.floor(now/86400000)-days;assert.ok(kept.some(e=>Math.floor(e.created/86400000)===bucket))}
 for(let week=0;week<4;week++){const bucket=Math.floor(now/(7*86400000))-week;assert.ok(kept.some(e=>Math.floor(e.created/(7*86400000))===bucket))}
 assert.deepEqual(clone(h.run('retainedStudyCheckpoints([])')),[]);
});

test('quota após preparar exclusões reverte toda a transação e preserva a cópia recuperável',async()=>{
 const h=harness();for(let i=0;i<10;i++){h.setTime(Date.parse('2026-12-01T12:00:00Z')+i*1000);await h.create()}
 const before=clone([...h.db.data]),latest=(await h.list())[0].id;
 h.db.failCommit=true;await assert.rejects(h.create('antes-restauracao'),/espaço disponível/);
 const after=[...h.db.data];assert.deepEqual(after.map(([k,v])=>[k,v instanceof Blob?v.size:JSON.stringify(v)]),before.map(([k,v])=>[k,v instanceof Blob?v.size:JSON.stringify(v)]));
 assert.deepEqual(clone(await h.run('loadStudyCheckpoint('+JSON.stringify(latest)+')')),fixture());
 assert.equal((await h.list()).length,8);
});

test('falha na primeira cópia nunca grava índice nem apaga o histórico principal',async()=>{
 const h=harness();h.db.data.set('history',{state:fixture(5),rev:12,base:'offline-base'});
 h.db.failCommit=true;await assert.rejects(h.create());
 assert.equal(h.db.data.size,1);assert.equal(h.db.data.get('history').rev,12);assert.equal(h.db.data.get('history').base,'offline-base');
 assert.equal(h.db.data.get('history').state.cards.length,5);
});

test('índice corrompido interrompe rotação sem apagar cópias anteriores',async()=>{
 const h=harness(),id=await h.create();h.db.data.set('study-checkpoint-index-v1',{unexpected:true});
 await assert.rejects(h.create(),/Índice/);assert.ok(h.db.data.has('study-checkpoint:'+id));
 await assert.rejects(h.list(),/índice/);
});

test('corrupção do conteúdo é detectada antes de restaurar',async()=>{
 const h=harness(),id=await h.create(),key='study-checkpoint:'+id;
 h.db.data.set(key,{...h.db.data.get(key),data:new Blob(['changed bytes'])});
 await assert.rejects(h.run('loadStudyCheckpoint('+JSON.stringify(id)+')'),/corrompida/);
 assert.deepEqual(clone(h.ctx.state),fixture());
});

test('dois pedidos simultâneos guardam snapshots capturados antes da espera',async()=>{
 const h=harness(),before=fixture(2),later=fixture(4);
 const first=h.create('antes-importacao',before),second=h.create('antes-restauracao',later);
 before.cards=[];later.plans[0].name='changed after invocation';
 const [a,b]=await Promise.all([first,second]);assert.notEqual(a,b);assert.equal((await h.list()).length,2);
 assert.equal((await h.run('loadStudyCheckpoint('+JSON.stringify(a)+')')).cards.length,2);
 assert.equal((await h.run('loadStudyCheckpoint('+JSON.stringify(b)+')')).plans[0].name,'Analista fixture');
});

test('cópias automáticas são limitadas a uma a cada 30 minutos e respeitam bloqueio',async()=>{
 const h=harness();await Promise.all([h.run('autoStudyCheckpoint(state)'),h.run('autoStudyCheckpoint(state)')]);
 assert.equal((await h.list()).length,1);
 await h.run('autoStudyCheckpoint(state)');assert.equal((await h.list()).length,1);
 h.setTime(Date.parse('2026-12-01T12:31:00Z'));await h.run('autoStudyCheckpoint(state)');assert.equal((await h.list()).length,2);
 h.ctx.storageBlocked=true;h.setTime(Date.parse('2026-12-01T13:02:00Z'));await h.run('autoStudyCheckpoint(state)');assert.equal((await h.list()).length,2);
 await assert.rejects(h.create('antes-importacao'));
});

test('modo sem IndexedDB recusa alteração protegida com orientação legível',async()=>{
 const h=harness({noDB:true});await assert.rejects(h.create('antes-importacao'),/Exporte seus estudos/);
 assert.equal(h.db.data.size,0);assert.deepEqual(clone(h.ctx.state),fixture());
});

test('sem CompressionStream a cópia JSON continua validada e recuperável',async()=>{
 const h=harness();h.ctx.CompressionStream=undefined;const id=await h.create();
 assert.equal(h.db.data.get('study-checkpoint:'+id).encoding,'json');
 assert.deepEqual(clone(await h.run('loadStudyCheckpoint('+JSON.stringify(id)+')')),fixture());
});


test('ajuste do relógio para trás conserva a nova cópia de segurança no índice',async()=>{
 const h=harness();for(let i=0;i<10;i++){h.setTime(Date.parse('2026-12-01T12:00:00Z')+i*1000);await h.create()}
 h.setTime(Date.parse('2026-12-01T11:00:00Z'));const id=await h.create('antes-importacao');
 assert.ok((await h.list()).some(e=>e.id===id));assert.ok((await h.list()).length<=19);
 assert.deepEqual(clone(await h.run('loadStudyCheckpoint('+JSON.stringify(id)+')')),fixture());
});
