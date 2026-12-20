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
  part('async function driveSync()', 'function queueDrive(')+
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
