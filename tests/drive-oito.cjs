'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../rotacao-drive.js');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {driveMerge,readOfflineDriveBase,makeOfflineDriveBase}=new Function(
 'const validate=x=>x,equalStudy=(x,y)=>JSON.stringify(x)===JSON.stringify(y);'+
 part('function driveMerge(','function driveWorkerMain(')+
 part('async function makeOfflineDriveBase','async function storeOfflineDriveBase')+
 part('function parents(file)','function heads(files)')+part('function ancestors(','function commonDriveAncestor(')+
 html.match(/async function checkpointDigest[^\n]+/)[0]+
 ';return {driveMerge,readOfflineDriveBase,makeOfflineDriveBase}')();
function file(n){return {id:'v'+n,headRevisionId:'rev'+n,createdTime:new Date(1700000000000+n*1000).toISOString(),appProperties:n>1?{p:'v'+(n-1)}:{}}}
const owner='conta';
function fixture(n){
 const live=Array.from({length:n},(_,i)=>file(i+1)),indexes=[],removed=[];
 let seq=0;
 const port={
  clean:()=>true,listLive:async()=>structuredClone(live),listIndexes:async()=>structuredClone(indexes),
  verify:async f=>assert.ok(live.some(x=>x.id===f.id)),
  writeIndex:async record=>{const id='idx'+(++seq);indexes.push({file:{id},record:structuredClone(record)});return id},
  readIndex:async id=>structuredClone(indexes.find(x=>x.file.id===id).record),
  remove:async(f,index)=>{const list=index?indexes:live,i=list.findIndex(x=>(index?x.file:x).id===f.id);assert.ok(i>=0);list.splice(i,1);removed.push(f.id)}
 };
 const run=()=>R.rotate({owner,head:live.at(-1).id,port});
 return {live,indexes,removed,port,run,view:()=>R.reconstruct(live,indexes.map(x=>x.record),owner)};
}
for(const n of [1,7,8,9,83])test(n+' versões no mesmo dia',async()=>{
 const x=fixture(n),expected=x.live.slice(-8);
 await x.run();await x.run();
 assert.deepEqual(x.live,expected);assert.equal(x.indexes.length,Number(n>8));
});
test('200 gravações sucessivas e repetição sem alterações',async()=>{
 const x=fixture(8);
 for(let i=9;i<=208;i++){x.live.push(file(i));await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1)}
 assert.equal(await x.run(),0);assert.equal(x.live[0].id,'v201');
});
test('migra delta r1 e compactadas, sem copiar conteúdo para o índice',async()=>{
 const x=fixture(83);x.live[2].appProperties.packed='1';x.live.splice(1,1);
 x.indexes.push({file:{id:'antigo'},record:{kind:'estudos-rotacao-r1',owner,entries:[{id:'v2',parents:['v1'],version:'rev2',anchor:'v1',value:{anchor:'v1',secret:'conteudo'}}]}});
 await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1);assert.equal(x.view().files.length,83);assert.ok(!JSON.stringify(x.indexes).includes('conteudo'));assert.equal(x.removed[0],'v3');
});
test('base compactada entre as oito impede remoção',async()=>{
 const x=fixture(10);x.live[4].appProperties.packed='1';await x.run();assert.equal(x.removed.length,0);
});
test('falha no meio do lote e retomada',async()=>{
 const x=fixture(83);x.port.clean=()=>x.removed.length<11;
 await assert.rejects(x.run);assert.equal(x.view().files.length,83);
 x.port.clean=()=>true;await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1);
});
test('outro dispositivo grava durante a conferência',async()=>{
 const x=fixture(12);x.port.verify=async()=>{if(x.live.length===12)x.live.push(file(13))};
 await assert.rejects(x.run);assert.equal(x.removed.length,0);
});
test('índice ilegível ou cópia inválida',async()=>{
 for(const op of ['readIndex','verify']){
  const x=fixture(10);x.port[op]=async()=>{throw Error('falha')};await assert.rejects(x.run);assert.equal(x.removed.length,0);
 }
});
test('ramos pendentes, depois conciliados',async()=>{
 const x=fixture(14);x.live.at(-1).appProperties.p='v12';await assert.rejects(x.run);assert.equal(x.removed.length,0);
 const join=file(15);join.appProperties.q='v13';x.live.push(join);await x.run();assert.equal(x.live.length,8);assert.equal(x.view().files.length,15);
});
test('retorno offline após 75 remoções com 10 mil cartões, outra conta e base corrompida',async()=>{
 const x=fixture(83);await x.run();const map=new Map(x.view().files.map(f=>[f.id,f]));
 const worker={run:async(op,v)=>op==='encode'?new Blob([JSON.stringify(v)]):JSON.parse(await v.text())};
 const base={cards:Array.from({length:10000},(_,id)=>({id,q:'q'+id})),logs:[]};
 const proof=await makeOfflineDriveBase('v1',owner,base,worker);
 const read=o=>readOfflineDriveBase(proof,'v1',o,['v83'],map,worker);
 assert.equal(await read('outra'),null);
 const merged=driveMerge(await read(owner),{...base,logs:[{id:'celular'}]},{...base,logs:[{id:'pc'}]});
 assert.equal(merged.cards.length,10000);assert.deepEqual(merged.logs.map(x=>x.id),['celular','pc']);
 proof.digest='inválido';await assert.rejects(read(owner));
});

test('cache offline inclui o mesmo módulo de rotação que a página',()=>{
 const sw=require('node:fs').readFileSync(require('node:path').join(__dirname,'../sw.js'),'utf8');
 assert.ok(sw.includes("'"+html.match(/src="(rotacao-drive\.js[^"]+)"/)[1]+"'"));
});

// Drive in memory only. Exercise multipart uploads, gzip, revision reads and removal.
function memoryDrive(){
 const files=new Map(),payloads=new Map();let seq=0;
 async function request(url,{method,body,headers}={}){
  const u=new URL(url),id=u.pathname.split('/').pop(),q=u.searchParams;
  if(id==='about')return Response.json({user:{permissionId:'teste'}});
  if(method==='POST'){
   const bytes=Buffer.from(await body.arrayBuffer()),boundary=headers['Content-Type'].split('boundary=')[1];
   const meta=JSON.parse(bytes.toString('utf8',0,bytes.indexOf('\r\n--')).split('\r\n\r\n')[1]);
   const data=new Blob([bytes.subarray(bytes.indexOf(Buffer.from([31,139])),bytes.lastIndexOf('\r\n--'+boundary))]);
   const key='f'+(++seq);
   files.set(key,{...meta,id:key,createdTime:new Date(1700000000000+seq*1000).toISOString(),headRevisionId:'r'+seq,size:String(data.size)});
   payloads.set(key,data);return Response.json({id:key});
  }
  if(id==='files')return Response.json({files:[...files.values()].filter(f=>q.get('q').includes("'"+f.name+"'"))});
  if(!files.has(id))throw Error('Arquivo ausente '+id);
  if(method==='DELETE'){
   assert.equal(u.pathname,'/drive/v2/files/'+id);
   assert.equal(headers['If-Match'],'"'+id+'"');
   files.delete(id);payloads.delete(id);return new Response(null,{status:204});
  }
  if(q.has('alt'))return new Response(payloads.get(id));
  assert.equal(u.pathname,'/drive/v2/files/'+id);
  const f=files.get(id),properties=Object.entries(f.appProperties||{}).map(([key,value])=>({key,value,visibility:'PRIVATE'}));
  return Response.json({id,title:f.name,headRevisionId:f.headRevisionId,fileSize:f.size,labels:{trashed:!!f.trashed},properties,etag:'"'+id+'"'});
 }
 return {request,files,count:()=>[...files.values()].filter(f=>f.name==='estudos-revisao-v1').length};
}
function device(drive,seed,quota={}){
 const records=new Map();
 const studyDB={transaction(){
  const tx={objectStore:()=>({get(key){
   const r={result:structuredClone(records.get(key))};
   queueMicrotask(()=>{r.onsuccess();tx.oncomplete?.()});return r;
  },put:(v,k)=>{if(!quota.full||k==='history')records.set(k,structuredClone(v))}})};return tx;
 }};
 return new Function('fetch','RotacaoDrive','studyDB','seed',
  part('const driveAPI=','function openDriveWorker(')+
  part('const driveOfflineBaseKey=', 'function chooseDriveRecovery(')+
  part('async function driveSync(background=false)', 'function queueDrive(')+
  part('function studyCheckpointRead(', 'async function listStudyCheckpoints(')+
  part('function validate(x){','function persist()')+
  html.match(/async function checkpointDigest[^\n]+/)[0]+
  `
  const self={},window={Worker:true,CompressionStream},navigator={onLine:true},document={querySelector:()=>null};
  const initial=()=>structuredClone(seed),installOfficialProgram=x=>x,preserveReviewDays=x=>x;
  const studyQueue=Promise.resolve(),driveRecoveryBlocked=()=>false,followCan=()=>false;
  const updateDriveRecovery=()=>{},refreshDriveView=()=>{},driveConflictMessage=()=>'',driveStatus=m=>driveMessage=m;
  let state=initial(),driveBase='',storageBlocked=false,studyReplacementBusy=false,pendingWrites=0,followReady='';
  driveToken='teste';
  async function scheduleSave(s,id){driveBase=id;studyDB.transaction().objectStore().put({base:id,state:structuredClone(s)},'history')}
  function openDriveWorker(){
   driveWorkerMain();
   return {close(){},run(operation,...args){return new Promise((ok,fail)=>{
    self.postMessage=({error,value})=>error?fail(Error(error)):ok(structuredClone(value));
    self.onmessage({data:{operation,args:structuredClone(args)}});
   })}};
  }
  return {get data(){return state},get base(){return driveBase},async sync(){
   await driveSync();return driveHistoryMeasure?.error||driveMessage;
  }};
  `)(drive.request,R,studyDB,seed);
}
const studySeed={topics:[{id:'t',name:'Tema',group:'G',subject:'S',source:'F',inc:null}],
 plans:[{name:'A',ref:'A',ids:['t'],weights:{}}],active:0,logs:[],cards:[]};
const session=time=>({id:'t',time,n:10,ok:7,fresh:true});
test('driveSync de dois aparelhos, 83 versões, reconexão e repetição sem duplicação',async()=>{
 const drive=memoryDrive(),pc=device(drive,studySeed),phone=device(drive,studySeed);
 const sync=async d=>assert.match(await d.sync(),/^Sincronizado/);
 await sync(pc);await sync(phone);
 const old=phone.base;phone.data.logs.push(session(99));
 for(let i=1;i<=82;i++){pc.data.logs.push(session(i));await sync(pc)}
 assert.equal(drive.files.has(old),false);assert.equal(drive.count(),8);
 await sync(phone);await sync(pc);
 const head=pc.base;
 await sync(phone);await sync(pc);
 assert.equal(phone.base,head);assert.equal(pc.base,head);
 assert.deepEqual(pc.data,phone.data);assert.equal(pc.data.logs.length,83);
 assert.deepEqual(pc.data.logs.map(l=>l.time).sort((a,b)=>a-b),[...Array.from({length:82},(_,i)=>i+1),99]);
 assert.equal(drive.count(),8);assert.equal(drive.files.size,9);
});
test('falha ao guardar a base offline suspende a limpeza e permite retomada',async()=>{
 const drive=memoryDrive(),quota={},pc=device(drive,studySeed,quota);
 for(let i=1;i<=8;i++){pc.data.logs.push(session(i));assert.match(await pc.sync(),/^Sincronizado/)}
 quota.full=true;pc.data.logs.push(session(9));
 assert.match(await pc.sync(),/base offline/i);
 assert.equal(drive.count(),9);
 quota.full=false;assert.match(await pc.sync(),/^Sincronizado/);
 assert.equal(drive.count(),8);assert.equal(pc.data.logs.length,9);
});
test('migração de 78 antigas e 5 recentes mantém as oito últimas e todos os estudos',async()=>{
 const drive=memoryDrive(),quota={full:true},pc=device(drive,studySeed,quota);
 for(let i=1;i<=83;i++){
  pc.data.logs.push(session(i));assert.match(await pc.sync(),/base offline/i);
  if(i<=78)delete drive.files.get(pc.base).appProperties.rotacao;
 }
 assert.equal(drive.count(),83);
 quota.full=false;assert.match(await pc.sync(),/^Sincronizado/);
 assert.equal(drive.count(),8);
 assert.deepEqual([...drive.files.keys()].slice(0,8),Array.from({length:8},(_,i)=>'f'+(76+i)));
 const other=device(drive,studySeed);assert.match(await other.sync(),/^Sincronizado/);
 assert.deepEqual(other.data.logs,pc.data.logs);assert.equal(other.data.logs.length,83);
});
test('base offline só é usada se todos os ramos vierem da mesma origem',async()=>{
 const worker={run:async(op,v)=>op==='encode'?new Blob([JSON.stringify(v)]):JSON.parse(await v.text())};
 const proof=await makeOfflineDriveBase('v1',owner,studySeed,worker);
 const map=new Map([file(1),file(2),{id:'b',appProperties:{p:'v1'}},{id:'outro'}].map(f=>[f.id,f]));
 const read=tips=>readOfflineDriveBase(proof,'v1',owner,tips,map,worker);
 assert.deepEqual(await read(['v2','b']),studySeed);
 assert.equal(await read(['v2','outro']),null);
 assert.equal(await read([]),null);
});
for(const mode of ['ausente','fraco','412'])test('exclusão protegida com ETag '+mode,async()=>{
 const drive=memoryDrive(),send=drive.request;
 let attempts=0;
 drive.request=async(url,opts)=>{
  if(opts.method==='DELETE'){
   attempts++;
   assert.equal(opts.headers['If-Match'],'"f1"');
   return new Response(null,{status:412});
  }
  const response=await send(url,opts);
  if(url.includes('/f1?fields=')){
   const file=await response.json();
   if(mode==='ausente')delete file.etag;
   if(mode==='fraco')file.etag='W/"f1"';
   return Response.json(file,{headers:{etag:'"ignorar"'}});
  }
  return response;
 };
 const pc=device(drive,studySeed);
 for(let i=1;i<=9;i++)pc.data.logs.push(session(i)),await pc.sync();
 assert.match(await pc.sync(),mode==='412'?/412/:/exclusão segura/);
 assert.equal(attempts,mode==='412'?2:0);
 assert.equal(drive.count(),9);assert.ok(drive.files.has('f1'));
 assert.equal(drive.files.size,mode==='412'?10:9);
 if(mode!=='412'){
  pc.data.logs.push(session(10));
  assert.match(await pc.sync(),/exclusão segura/);
  assert.equal(drive.files.size,drive.count());
  assert.equal(attempts,0);
 }
});
test('índice limitado após 1000 gravações e migração de r2 sem novas gravações',async()=>{
 const x=fixture(1008);
 x.indexes.push({file:{id:'legacy'},record:{owner,kind:'estudos-vinculos-r2',
  entries:x.live.splice(0,1000).map(f=>({id:f.id,parents:f.appProperties.p?[f.appProperties.p]:[]}))}});
 await x.run();
 for(let n=1009;n<=2008;n++){
  x.live.push(file(n));await x.run();
  assert.equal(x.live.length,8);assert.equal(x.indexes.length,1);
  const r=x.indexes[0].record;
  assert.equal(r.entries.length,1);assert.equal(r.cuts.length,1);
  assert.ok(JSON.stringify(r).length<180);
 }
});
test('migração grande em lotes limitados com interrupção no segundo lote',async()=>{
 const x=fixture(310),save=x.port.writeIndex;
 x.port.writeIndex=r=>{assert.ok(r.entries.length<=96&&r.cuts.length<=208);return save(r)};
 x.port.clean=()=>x.removed.length<112;
 await assert.rejects(x.run);x.port.clean=()=>true;await x.run();
 assert.equal(x.live.length,8);assert.equal(x.live[0].id,'v303');assert.equal(x.indexes.length,1);
});
test('ETag oculto no índice existente não multiplica índices e permite retomar a limpeza',async()=>{
 const drive=memoryDrive(),pc=device(drive,studySeed),phone=device(drive,studySeed);
 const sync=async d=>assert.match(await d.sync(),/^Sincronizado/);
 for(let i=1;i<=9;i++){pc.data.logs.push(session(i));await sync(pc)}
 await sync(phone);phone.data.logs.push(session(99));
 const indexes=()=>[...drive.files.values()].filter(f=>f.name!=='estudos-revisao-v1').map(f=>f.id);
 const original=indexes();assert.equal(original.length,1);
 const send=drive.request;
 let hidden=true,deletes=0;
 drive.request=async(url,opts)=>{
  if(opts.method==='DELETE')deletes++;
  const response=await send(url,opts);
  if(hidden&&url.includes('/'+original[0]+'?fields=')){const file=await response.json();delete file.etag;return Response.json(file)}
  return response;
 };
 // A newly connected device receives metadata without an ETag.
 const other=device(drive,studySeed);
 await sync(other);
 for(let i=10;i<=29;i++){
  other.data.logs.push(session(i));
  assert.match(await other.sync(),/exclusão segura/);
  assert.deepEqual(indexes(),original);
 }
 assert.equal(deletes,0);assert.equal(drive.count(),28);
 hidden=false;await sync(other);await sync(phone);await sync(other);await sync(phone);
 assert.equal(drive.count(),8);assert.equal(indexes().length,1);
 assert.deepEqual(phone.data,other.data);
 assert.deepEqual(phone.data.logs.map(l=>l.time).sort((a,b)=>a-b),[...Array.from({length:29},(_,i)=>i+1),99]);
});

test('driveSync mantém exatamente a atual e as sete anteriores a cada gravação sem ETag HTTP',async()=>{
 const drive=memoryDrive(),pc=device(drive,studySeed),history=[];
 for(let i=1;i<=32;i++){
  pc.data.logs.push(session(i));
  assert.match(await pc.sync(),/^Sincronizado/);
  history.push(pc.base);
  const copies=[...drive.files.values()].filter(f=>f.name==='estudos-revisao-v1');
  assert.deepEqual(copies.map(f=>f.id),history.slice(-8));
  assert.equal(drive.files.size-copies.length,i>8?1:0);
 }
 const fresh=device(drive,studySeed);
 assert.match(await fresh.sync(),/^Sincronizado/);
 assert.deepEqual(fresh.data,pc.data);
 assert.equal(fresh.data.logs.length,32);
});

const reduce28=new Function(part('function mergeMentor28(','function driveWorkerMain(')+';return mergeMentor28')();
function date28(age=0){const d=new Date();d.setDate(d.getDate()-age);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function sample28(at,marks,age=0){
 const route=[['t',60,'Teoria'],['t',60,'Questões']];
 return {rev:1,uid:'12345678-1234-4321-8321-123456789012',days:{[date28(age)]:{first:at,last:at,original:route,route,marks,capacity:120,currentCapacity:120,edits:[]}}};
}
test('28 dias • três aparelhos, edições simultâneas, base rotacionada e retorno sem duplicar',async()=>{
 const drive=memoryDrive(),devices=[0,1,2].map(()=>device(drive,studySeed)),[pc,phone,note]=devices;
 const sync=async d=>assert.match(await d.sync(),/^Sincronizado/);
 const goal=d=>d.data.plans[0];
 const add=(d,m,age=0)=>{(goal(d).focusHistory??=[]).push({id:'t',sessionId:crypto.randomUUID(),ms:m*60000,date:date28(age),ended:Date.now()-age*86400000})};
 goal(pc).mentor28=sample28(1,[0,0]);await sync(pc);await sync(note);await sync(phone);
 const old=note.base;
 add(pc,60);add(phone,45);add(note,15,1);
 goal(pc).mentor28=sample28(2,[2,0]);goal(phone).mentor28=sample28(3,[0,3]);
 goal(note).mentor28=reduce28(goal(note).mentor28,sample28(4,[4,0],1));
 await Promise.all([pc.sync(),phone.sync()]);await sync(pc);await sync(phone);
 for(let i=1;i<=12;i++){pc.data.logs.push(session(i));await sync(pc)}
 assert.equal(drive.files.has(old),false);
 await sync(note);await sync(phone);await sync(pc);
 const head=pc.base;
 for(const d of devices){
  await sync(d);assert.equal(d.base,head);assert.deepEqual(d.data,pc.data);
  assert.equal(goal(d).focusHistory.reduce((n,v)=>n+v.ms,0),120*60000);
  assert.equal(goal(d).focusHistory.length,3);
  assert.deepEqual(goal(d).mentor28.days[date28()].marks,[2,3]);
  assert.equal(Object.keys(goal(d).mentor28.days).length,2);
  assert.equal(d.data.logs.length,12);
 }
 assert.equal(drive.count(),8);
 goal(phone).mentor28={rev:2,off:true};await sync(phone);
 add(note,5);await sync(note);await sync(pc);
 assert.deepEqual(goal(pc).mentor28,{rev:2,off:true});assert.equal(goal(pc).focusHistory.length,4);
 assert.equal(drive.count(),8);
});
test('28 dias • revogação, nova autorização, choque de identidade e versão antiga',()=>{
 const a=sample28(1,[1,0]),b=sample28(2,[0,2]),off={rev:2,off:true},next={...b,uid:crypto.randomUUID(),rev:3,after:'2'};
 assert.deepEqual(reduce28(a,b),reduce28(b,a));assert.deepEqual(reduce28(off,b),off);
 assert.deepEqual(reduce28(next,a),next);assert.deepEqual(reduce28(next,off),next);
 assert.equal(reduce28(a,{...next,rev:1}).off,true);
 const old=structuredClone(studySeed),newer=structuredClone(studySeed);
 old.logs.push(session(9));newer.plans[0].mentor28=a;
 const mix=driveMerge(studySeed,old,newer);
 assert.equal(mix.logs.length,1);assert.deepEqual(mix.plans[0].mentor28,a);
 const bad=structuredClone(old);bad.plans[0].mentor28={rev:1,uid:a.uid,days:{[date28()]:{route:4}}};
 const safe=driveMerge(studySeed,bad,newer);
 assert.equal(safe.logs.length,1);assert.deepEqual(safe.plans[0].mentor28,a);
});
test('28 dias • 101 datas, repetição, desmarcação e objetivos idênticos',()=>{
 let x;for(let i=100;i>=0;i--)x=reduce28(x,sample28(3,[3,0],i));
 assert.equal(Object.keys(x.days).length,28);assert.ok(x.days[date28(27)]);assert.ok(!x.days[date28(28)]);
 assert.deepEqual(reduce28(x,x),x);
 const y=sample28(4,[-4,0]);assert.equal(reduce28(x,y).days[date28()].marks[0],-4);
 const base=structuredClone(studySeed);base.plans.push(structuredClone(base.plans[0]));
 const a=structuredClone(base),b=structuredClone(base);a.plans[0].mentor28=x;b.plans[1].mentor28={...y,uid:crypto.randomUUID()};
 const r=driveMerge(base,a,b);assert.deepEqual(r.plans[0].mentor28,x);assert.deepEqual(r.plans[1].mentor28,b.plans[1].mentor28);
});
test('28 dias • transporte isolado da ficha, renomeação antiga, ordem e arquivamento',()=>{
 const {pack,unpack}=new Function(part('function packMentor28(','function driveWorkerMain(')+';return {pack:packMentor28,unpack:unpackMentor28}')();
 const a=structuredClone(studySeed);a.plans[0].mentor28=sample28(1,[0,0]);
 a.plans.push({...structuredClone(a.plans[0]),mentor28:{rev:2,off:true}});
 const wire=pack(a);assert.ok(!wire.plans.some(p=>'mentor28' in p));
 assert.deepEqual(unpack(structuredClone(wire)),a);
 const old=structuredClone(wire);old.plans[0].name='Renomeado';old.plans[0].ids.unshift('extra');
 const disabled=structuredClone(a);disabled.plans[0].mentor28={rev:2,off:true};
 const received=unpack(driveMerge(wire,old,pack(disabled)));
 assert.equal(received.plans[0].name,'Renomeado');assert.equal(received.plans[0].mentor28.off,true);
 const archived=structuredClone(a);
 archived.plans.forEach(p=>p.archived=true);archived.plans.unshift({name:'Novo',setupOnly:true,ids:[]});
 const both=driveMerge(a,archived,disabled);
 assert.ok(!both.plans[0].mentor28);assert.equal(both.plans[1].mentor28.off,true);
});

test('28 dias • reativação não confirmada perde para a desativação nas duas ordens',()=>{
 const off={rev:2,off:true,stop:crypto.randomUUID()},stale={...sample28(9,[0,0]),rev:3};
 for(const attempt of [stale,{...stale,rev:5},{...stale,after:crypto.randomUUID()}]){
  const blocked=reduce28(off,attempt);
  assert.equal(blocked.off,true);assert.deepEqual(blocked,reduce28(attempt,off));
  assert.equal(reduce28(blocked,attempt).off,true);
 }
 const valid={...stale,after:off.stop};
 assert.deepEqual(reduce28(off,valid),valid);assert.deepEqual(reduce28(valid,off),valid);
 const conflict=reduce28(sample28(1,[0,0]),{...sample28(2,[0,0]),uid:crypto.randomUUID()});
 assert.equal(conflict.conflict,true);assert.deepEqual(reduce28(conflict,conflict),conflict);
 assert.equal(reduce28(conflict,off).conflict,undefined);
});
