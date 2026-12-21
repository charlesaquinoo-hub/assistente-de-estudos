'use strict';
// Real application declarations, synthetic histories, transactional storage and offline HTTP.
// No browser, credentials, Google account or external requests are used.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto'),{gunzipSync}=require('node:zlib');
const source=fs.readFileSync(process.env.STUDY_APP_HTML||path.join(__dirname,'..','index.html'),'utf8');
const clone=structuredClone,json=x=>JSON.parse(JSON.stringify(x));
function extract(name){
 const match=new RegExp('^(?:async )?function '+name+'\\s*\\(','m').exec(source);assert.ok(match,name);
 for(let end=source.indexOf('\n',match.index);end!==-1;end=source.indexOf('\n',end+1)){
  const code=source.slice(match.index,end);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}
 }
 throw Error('Incomplete '+name);
}
function fixture(names=[]){return {topics:[{id:'t',name:'Synthetic topic',group:'G',subject:'G',source:'Test fixture',inc:null}],plans:[{name:'Synthetic objective',ids:['t'],weights:{G:1},ref:'Test fixture',own:true}],active:0,logs:[],reviewDays:[],cards:names.map((q,i)=>({id:'t',q,a:'Synthetic answer',due:0,step:0,...(i<4407?{ankiKey:'synthetic:'+q}:{})}))}}
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
function fakeDB(initial){
 const data=new Map(initial||[]),events=[],hooks={};let tail=Promise.resolve();
 const db={data,events,hooks,close(){},idle:()=>tail,transaction(name,mode){
  assert.equal(name,'records');const ops=[],writes=[];let aborted=false,finished=false;
  const tx={error:null,abort(){aborted=true},objectStore(){return {
   get(key){const req={};ops.push(()=>{req.result=clone(staged.get(key));req.onsuccess?.()});return req},
   put(value,key){assert.equal(mode,'readwrite');const copy=clone(value);ops.push(()=>staged.set(key,copy));writes.push(key)},
   delete(key){assert.equal(mode,'readwrite');ops.push(()=>staged.delete(key));writes.push(key)}
  }}};let staged;
  const run=async()=>{
   staged=new Map(data);
   try{
    while(ops.length&&!aborted){ops.shift()();await Promise.resolve()}
    if(!aborted&&mode==='readwrite'&&hooks.beforeCommit)await hooks.beforeCommit({tx,staged,writes});
    if(aborted){events.push({type:'abort',writes});tx.onabort?.();return}
    if(mode==='readwrite'){data.clear();for(const [k,v]of staged)data.set(k,v);events.push({type:'commit',writes})}
    finished=true;tx.oncomplete?.();
   }catch(error){tx.error=error;aborted=true;events.push({type:'abort',writes});tx.onabort?.()}
  };
  tail=tail.then(run);return tx;
 }};return db;
}
function fakeDocument(){
 const map=new Map(),listeners=new Map();
 function node(tag='div'){
  const children=new Map();return {tagName:tag.toUpperCase(),inert:false,hidden:false,textContent:'',innerHTML:'',open:false,isConnected:true,dataset:{},children,
   setAttribute(){},addEventListener(type,handler){this.listeners??={};this.listeners[type]=handler},
   querySelector(selector){if(!children.has(selector))children.set(selector,node());return children.get(selector)},
   close(){this.open=false},click(){this.clicked=true},closest(){return null}
  };
 }
 const main=node('main'),status=node(),field={value:'synthetic-client.apps.googleusercontent.com'};map.set('main',main);map.set('#status',status);map.set('#driveClient',field);
 return {main,map,listeners,body:{insertBefore(value){map.set('#'+value.id,value)}},createElement:node,
  querySelector:selector=>map.get(selector)||null,
  querySelectorAll:selector=>selector==='main,dialog[open]'?[main,...[...map.values()].filter(n=>n.tagName==='DIALOG'&&n.open)]:[...map.values()].filter(n=>n.tagName==='DIALOG'&&n.open),
  addEventListener(type,handler){listeners.set(type,handler)}
 };
}
const validation=['dayKey','rememberReviewDay','preserveReviewDays','journeyValidClosures','installOfficialProgram','validate'];
const storageFunctions=['smallGet','smallSet','showStorage','lockStudyEditing','protectStudyEvent','updateStorageProtection','dbRead','dbWrite','scheduleSave','commitStudyReplacement','writeStudyLegacyMarker','preserveLegacyStudy','initStorage','persist','downloadStudyFile','downloadStudySnapshot'];
const checkpointFunctions=['retainedStudyCheckpoints','checkpointStatus','checkpointStoreError','studyCheckpointRead','listStudyCheckpoints','checkpointDigest','decodeStudyCheckpoint','writeStudyCheckpoint','createStudyCheckpoint','autoStudyCheckpoint','loadStudyCheckpoint','driveRecoverySummary'];
function harness(options={}){
 const state=clone(options.state||fixture(['Local'])),db=options.db||fakeDB([['history',{state:clone(state),base:options.base||'',rev:7}]]),local=options.local||new Map(),doc=fakeDocument();
 const renders=[],messages=[],localWrites=[],timers=new Map();let timerId=0;
 const ctx=vm.createContext({console,Date,Blob,Response,URL,URLSearchParams,AbortSignal,CompressionStream,DecompressionStream,DOMException,TextEncoder,structuredClone,crypto:webcrypto,
  state,initial:()=>fixture(),seed:[],officialTopics:[],challenges:[],key:'assistente-estudos-v1',studyDB:options.noDB?null:db,studyRev:7,driveBase:options.base||'',studyQueue:Promise.resolve(),pendingWrites:0,storageBlocked:false,storageMode:'IndexedDB',storageError:'',studyReplacementBusy:false,legacyStudyRaw:'',studyLegacyMarkerKey:'study-legacy-source-v1',
  studyCheckpointKey:'study-checkpoint-index-v1',studyCheckpointPolicy:{recent:8,daily:7,weekly:4,interval:1800000},studyCheckpointQueue:Promise.resolve(),studyCheckpointLast:Date.now(),studyCheckpointPending:false,studyCheckpointMessage:'',
  RotacaoDrive:require('../rotacao-drive.js'),driveRotationView:null,driveOfflineAccount:async token=>token,driveLoadRotationIndexes:async()=>[],driveToken:options.token??'synthetic-A',driveBusy:false,driveClock:0,driveMessage:'',driveEdit:0,driveCache:new Map(),drivePauseKey:'pause',driveSyncPaused:false,driveConflict:false,driveLoginPending:false,driveLoginGeneration:0,driveName:'estudos-revisao-v1',driveAPI:'https://www.googleapis.com/drive/v3/files',driveScope:'synthetic-scope',
  followScope:'synthetic-follow',followBusy:false,followGranted:false,followReady:'',followView:null,followCan:()=>false,followEnabled:()=>false,
  window:{CompressionStream:true,Worker:true},navigator:{onLine:true},location:{protocol:'https:',reload(){}},document:doc,
  localStorage:{getItem:k=>local.get(k)??null,setItem(k,v){localWrites.push({key:k,value:v});local.set(k,v)},removeItem:k=>local.delete(k)},
  equalStudy:(a,b)=>JSON.stringify(a)===JSON.stringify(b),render(){renders.push(clone(ctx.state))},refreshDriveView(){renders.push(clone(ctx.state))},
  updateDriveRecovery(){},driveStatus(message){ctx.driveMessage=message;messages.push(message)},confirm:()=>true,
  setTimeout(fn){const id=++timerId;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),
  queueDrive(){ctx.queued=(ctx.queued||0)+1},openStudyDB:async()=>{if(options.noDB)throw Error('Simulated IndexedDB unavailable');return db},
  fetch(){throw Error('External network access forbidden in tests')}
 });
 const run=code=>vm.runInContext(code,ctx,{timeout:4000}),load=(...names)=>{for(const name of names.flat())run(extract(name))};
 load(validation,storageFunctions,checkpointFunctions);
 return {ctx,db,local,doc,renders,messages,localWrites,timers,run,load,async idle(){await ctx.studyQueue;await ctx.studyCheckpointQueue;await db.idle()}};
}

test('compatibilidade indisponível: duas abas ficam em recuperação e não escrevem snapshot nem base',async()=>{
 const old=JSON.stringify(fixture(['Preserved legacy'])),local=new Map([['assistente-estudos-v1',old],['estudos-base-drive','old-base']]);
 const a=harness({noDB:true,local}),b=harness({noDB:true,local});
 for(const h of [a,b]){
  await h.ctx.initStorage();assert.equal(h.ctx.storageBlocked,true);assert.equal(h.doc.main.inert,true);
  assert.match(h.ctx.storageMode,/somente leitura/);assert.ok(h.doc.map.has('#storageProtectionPanel'));
  let prevented=false,stopped=false;h.ctx.protectStudyEvent({target:{closest:()=>null},preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true}});
  assert.equal(prevented,true);assert.equal(stopped,true);
  await assert.rejects(h.ctx.scheduleSave(fixture(['Must not be written']),'new-base'),/proteção/);
  await h.idle();assert.equal(h.localWrites.length,0);
 }
 assert.equal(local.get('assistente-estudos-v1'),old);assert.equal(local.get('estudos-base-drive'),'old-base');
});

test('proteção mantém as ações de exportação acessíveis e impede submit de edição',()=>{
 const h=harness();h.ctx.storageBlocked=true;let blocked=0;
 const event=inside=>({target:{closest:()=>inside?{}:null},preventDefault(){blocked++},stopImmediatePropagation(){blocked++}});
 h.ctx.protectStudyEvent(event(false));assert.equal(blocked,2);
 h.ctx.protectStudyEvent(event(true));assert.equal(blocked,2,'Recovery export is not captured as a forbidden edit');
});

test('retorno do IndexedDB preserva 4.415 cartões divergentes em cópia identificada sem escolher o legado como ativo',async()=>{
 const legacy=fixture(Array.from({length:4415},(_,i)=>'Legacy card '+i)),raw=JSON.stringify(legacy),local=new Map([['assistente-estudos-v1',raw],['estudos-base-drive','legacy-base']]);
 const h=harness({state:fixture(['Current IndexedDB']),base:'current-base',local});await h.ctx.initStorage();await h.idle();
 assert.deepEqual(h.ctx.state.cards.map(c=>c.q),['Current IndexedDB']);assert.equal(h.ctx.driveBase,'current-base');assert.equal(h.ctx.storageBlocked,false);
 const copies=await h.ctx.listStudyCheckpoints();assert.equal(copies.length,1);assert.equal(copies[0].reason,'legado-recuperado');
 const recovered=await h.ctx.loadStudyCheckpoint(copies[0].id);assert.deepEqual(json(recovered),legacy);
 assert.equal(recovered.cards.filter(c=>c.ankiKey).length,4407);assert.equal(local.get('assistente-estudos-v1'),raw);assert.equal(h.ctx.legacyStudyRaw,raw);
 assert.match(h.ctx.storageError,/não foi substituído/);
 const again=harness({db:h.db,local});await again.ctx.initStorage();await again.idle();assert.equal((await again.ctx.listStudyCheckpoints()).length,1,'The same retained legacy source is recognized, not copied every boot');
});

test('legado alterado por versão antiga depois da migração volta a ser detectado e preservado',async()=>{
 const first=fixture(['Migration source']),local=new Map([['assistente-estudos-v1',JSON.stringify(first)]]),db=fakeDB();
 const migrated=harness({db,local});migrated.ctx.studyRev=0;await migrated.ctx.initStorage();await migrated.idle();
 assert.deepEqual(json(db.data.get('history').state),first);assert.ok(db.data.has('study-legacy-source-v1'));
 migrated.ctx.state.cards.push(...fixture(['Later IndexedDB card']).cards);await migrated.ctx.persist();await migrated.idle();
 const previousApp=fixture(['Legacy-only edit']);local.set('assistente-estudos-v1',JSON.stringify(previousApp));
 const reopened=harness({db,local});await reopened.ctx.initStorage();await reopened.idle();
 assert.deepEqual(reopened.ctx.state.cards.map(c=>c.q),['Migration source','Later IndexedDB card']);
 const copies=await reopened.ctx.listStudyCheckpoints();assert.equal(copies.length,1);assert.deepEqual(json(await reopened.ctx.loadStudyCheckpoint(copies[0].id)),previousApp);
});

test('falha ao criar cópia do legado conserva os bytes originais para download e mantém o histórico IndexedDB',async()=>{
 const raw=JSON.stringify(fixture(['Recoverable legacy'])),local=new Map([['assistente-estudos-v1',raw]]),h=harness({local});
 h.db.hooks.beforeCommit=({writes})=>{if(writes.includes('study-checkpoint-index-v1'))throw new DOMException('No space','QuotaExceededError')};
 await h.ctx.initStorage();await h.idle();
 assert.equal(h.ctx.legacyStudyRaw,raw);assert.equal(local.get('assistente-estudos-v1'),raw);assert.deepEqual(h.ctx.state.cards.map(c=>c.q),['Local']);
 assert.equal(h.db.data.has('study-legacy-source-v1'),false);assert.match(h.ctx.storageError,/continua preservada/);
});

test('IndexedDB continua protegendo a gravação concorrente de outra aba e guarda estado/base atomicamente',async()=>{
 const db=fakeDB([['history',{state:fixture(),base:'old',rev:7}]]),a=harness({db}),b=harness({db});
 await a.ctx.scheduleSave(fixture(['A']),'base-A');await assert.rejects(b.ctx.scheduleSave(fixture(['B']),'base-B'),/Outra aba/);await b.idle();
 assert.deepEqual(json(db.data.get('history')),{rev:8,state:fixture(['A']),base:'base-A'});assert.equal(b.ctx.storageBlocked,true);assert.equal(b.doc.main.inert,true);
});

test('candidato só aparece depois do commit; durante a espera a interface e submits estão bloqueados',async()=>{
 const h=harness(),before=h.ctx.state,next=fixture(['Replacement']),entered=deferred(),release=deferred();
 h.db.hooks.beforeCommit=async({writes})=>{if(writes.includes('history')){entered.resolve();await release.promise}};
 const task=h.ctx.commitStudyReplacement(next,{previous:before,edit:0});await entered.promise;
 assert.equal(h.ctx.state,before);assert.equal(h.doc.main.inert,true);assert.equal(h.ctx.studyReplacementBusy,true);assert.equal(h.renders.length,0);
 release.resolve();assert.equal(await task,true);await h.idle();
 assert.deepEqual(json(h.ctx.state),next);assert.deepEqual(json(h.db.data.get('history').state),next);assert.equal(h.ctx.driveEdit,1);assert.equal(h.doc.main.inert,false);assert.equal(h.ctx.studyReplacementBusy,false);assert.equal(h.renders.length,1);
});

test('falha do commit da restauração conserva em memória o estado anterior e o checkpoint de 4.415 cartões',async()=>{
 const original=fixture(Array.from({length:4415},(_,i)=>'Original card '+i)),h=harness({state:original});
 h.load('drivePauseSync','restoreStudyBackup');h.db.hooks.beforeCommit=({writes})=>{if(writes.includes('history'))throw new DOMException('Quota','QuotaExceededError')};
 const before=h.ctx.state;await assert.rejects(h.ctx.restoreStudyBackup(fixture([])),/Gravação local interrompida/);await h.idle();
 assert.equal(h.ctx.state,before);assert.deepEqual(json(h.ctx.state),original);assert.deepEqual(json(h.db.data.get('history').state),original);
 const copies=await h.ctx.listStudyCheckpoints();assert.equal(copies[0].reason,'antes-restauracao');assert.deepEqual(json(await h.ctx.loadStudyCheckpoint(copies[0].id)),original);
 assert.equal(h.ctx.driveSyncPaused,true);assert.equal(h.ctx.storageBlocked,true);assert.equal(h.doc.main.inert,true);assert.equal(h.ctx.studyReplacementBusy,false);
});

test('restauração bem-sucedida mantém pausa e só publica a cópia após transação confirmada',async()=>{
 const h=harness(),before=json(h.ctx.state),next=fixture(['Restored']);h.load('drivePauseSync','restoreStudyBackup');
 assert.equal(await h.ctx.restoreStudyBackup(next),true);await h.idle();
 assert.deepEqual(json(h.ctx.state),next);assert.deepEqual(json(h.db.data.get('history').state),next);assert.equal(h.ctx.driveSyncPaused,true);
 const copies=await h.ctx.listStudyCheckpoints();assert.deepEqual(json(await h.ctx.loadStudyCheckpoint(copies[0].id)),before);
});

test('produtor assíncrono durante o commit impede substituição e conserva sua edição mais recente',async()=>{
 const h=harness();let commits=0;h.db.hooks.beforeCommit=({writes})=>{if(writes.includes('history')&&++commits===1){h.ctx.state.cards.push(...fixture(['Concurrent edit']).cards);h.ctx.driveEdit++}};
 await assert.rejects(h.ctx.commitStudyReplacement(fixture(['Must not become visible'])),/edição mais recente/);await h.idle();
 assert.deepEqual(h.ctx.state.cards.map(c=>c.q),['Local','Concurrent edit']);assert.deepEqual(json(h.db.data.get('history').state),json(h.ctx.state));assert.equal(h.ctx.storageBlocked,false);assert.equal(h.renders.length,0);assert.equal(h.doc.main.inert,false);
});

function driveHarness(options={}){
 const h=harness(options),requests=[],uploads=[],hooks={},callbacks=[],base=fixture(),remote=fixture(['Remote']);
 const accounts=new Map([['synthetic-A',{files:[{id:'B',appProperties:{}},{id:'A-head',appProperties:{p:'B'}}],cloud:new Map([['B',base],['A-head',remote]])}],['synthetic-B',{files:[],cloud:new Map()}]]);
 h.ctx.driveBase=options.base??'B';h.db.data.set('history',{state:clone(h.ctx.state),base:h.ctx.driveBase,rev:7});
 const google={accounts:{oauth2:{initTokenClient(value){callbacks.push(value);return {requestAccessToken(){}}}}}};h.ctx.google=google;h.ctx.window.google=google;
 h.ctx.fetch=async(url,opts)=>{
  const account=opts.headers.Authorization.replace('Bearer ',''),method=opts.method||'GET',record={url,method,account};requests.push(record);
  if(hooks.request)await hooks.request(record);
  const database=accounts.get(account);assert.ok(database,'Only synthetic accounts are allowed');
  if(method==='POST'){
   const bytes=Buffer.from(await opts.body.arrayBuffer()),boundary=opts.headers['Content-Type'].split('boundary=')[1],part=Buffer.from('--'+boundary);
   const metaStart=bytes.indexOf('\r\n\r\n')+4,metaEnd=bytes.indexOf(part,metaStart)-2,metadata=JSON.parse(bytes.subarray(metaStart,metaEnd).toString());
   const gzipStart=bytes.indexOf('\r\n\r\n',metaEnd+2)+4,gzipEnd=bytes.indexOf(part,gzipStart)-2,snapshot=JSON.parse(gunzipSync(bytes.subarray(gzipStart,gzipEnd)));
   const id=account+'-revision-'+(uploads.length+1);uploads.push({id,account,metadata,snapshot});database.files.push({id,appProperties:metadata.appProperties});database.cloud.set(id,snapshot);
   if(hooks.upload)await hooks.upload({id,account,snapshot});
   return new Response(JSON.stringify({id}));
  }
  const parsed=new URL(url);if(parsed.searchParams.get('alt')==='media'){
   const id=decodeURIComponent(parsed.pathname.split('/').at(-1)),snapshot=database.cloud.get(id);assert.ok(snapshot,'Observed revision exists in the selected account');
   return new Response(await new Response(new Blob([JSON.stringify(snapshot)]).stream().pipeThrough(new CompressionStream('gzip'))).blob());
  }
  return new Response(JSON.stringify({files:database.files}));
 };
 h.ctx.openDriveWorker=()=>{let localSnapshot;return {async run(operation,...original){
  const args=clone(original);if(operation==='mergeLocal')localSnapshot=args[1];
  if(hooks.worker)await hooks.worker(operation,args);
  if(operation==='decode')return new Response(args[0].stream().pipeThrough(new DecompressionStream('gzip'))).json();
  if(operation==='encode')return new Response(new Blob([JSON.stringify(args[0])]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  const [before,left,right]=operation==='reconcile'?[localSnapshot,...args]:args,merged=h.ctx.driveMerge(before,left,right);
  return clone({merged,sameLocal:h.ctx.equalStudy(merged,left),sameRemote:h.ctx.equalStudy(merged,right)});
 },close(){}}};
 h.load('parents','heads','ancestors','commonDriveAncestor','assertDriveConnection','driveRequest','listPhysicalDriveFiles','driveFiles','cacheDriveRevision','readRevision','writeRevision','driveMerge','driveRecoveryBlocked','drivePauseSync','driveConflictMessage','queueDrive','driveBaseUnavailable','driveSync','driveConnect');
 return Object.assign(h,{requests,uploads,hooks,callbacks,accounts});
}

test('OAuth tem uma única tentativa pendente e descarta callback antigo após novo pedido',async()=>{
 const h=driveHarness({token:''}),connections=[];h.ctx.driveSync=()=>connections.push(h.ctx.driveToken);
 await h.ctx.driveConnect();await h.ctx.driveConnect();assert.equal(h.callbacks.length,1);assert.equal(h.ctx.driveLoginPending,true);
 h.callbacks[0].error_callback();assert.equal(h.ctx.driveLoginPending,false);
 await h.ctx.driveConnect();assert.equal(h.callbacks.length,2);
 h.callbacks[0].callback({access_token:'synthetic-A',scope:''});assert.equal(h.ctx.driveToken,'');assert.equal(h.ctx.driveLoginPending,true);
 h.callbacks[1].callback({access_token:'synthetic-B',scope:''});assert.deepEqual(connections,['synthetic-B']);assert.equal(h.ctx.driveLoginPending,false);
 h.callbacks[0].callback({access_token:'synthetic-A',scope:''});h.callbacks[1].callback({access_token:'synthetic-A',scope:''});assert.equal(h.ctx.driveToken,'synthetic-B');assert.deepEqual(connections,['synthetic-B']);
});

test('sincronização normal usa identidade fixa, conserva ambos os acervos e grava snapshot/base juntos',async()=>{
 const h=driveHarness();await h.ctx.driveSync();await h.idle();
 assert.equal(h.uploads.length,1);assert.ok(h.requests.every(r=>r.account==='synthetic-A'));
 assert.deepEqual(h.ctx.state.cards.map(c=>c.q),['Local','Remote']);assert.deepEqual(json(h.db.data.get('history').state),json(h.ctx.state));assert.equal(h.db.data.get('history').base,h.uploads[0].id);assert.match(h.ctx.driveMessage,/Estudos sincronizados.*Limpeza suspensa/);
});

for(const changeAt of ['request','mergeLocal','encode'])test('mudança de conexão em '+changeAt+' aborta antes de publicar ou substituir estado',async()=>{
 const h=driveHarness(),before=json(h.ctx.state),stored=clone(h.db.data.get('history'));
 if(changeAt==='request')h.hooks.request=()=>{h.ctx.driveToken='synthetic-B'};
 else h.hooks.worker=operation=>{if(operation===changeAt)h.ctx.driveToken='synthetic-B'};
 await h.ctx.driveSync();await h.idle();assert.equal(h.uploads.length,0);assert.ok(h.requests.every(r=>r.account==='synthetic-A'));
 assert.deepEqual(json(h.ctx.state),before);assert.deepEqual(h.db.data.get('history'),stored);assert.match(h.ctx.driveMessage,/conexão mudou/);assert.equal(h.ctx.followReady,'');
});

test('troca durante POST não envia à outra conta nem confirma vínculo local da operação antiga',async()=>{
 const h=driveHarness(),before=json(h.ctx.state);h.hooks.upload=()=>{h.ctx.driveToken='synthetic-B'};
 await h.ctx.driveSync();await h.idle();assert.equal(h.uploads.length,1);assert.equal(h.uploads[0].account,'synthetic-A');assert.equal(h.accounts.get('synthetic-B').files.length,0);
 assert.deepEqual(json(h.ctx.state),before);assert.equal(h.ctx.driveBase,'B');assert.equal(h.ctx.followReady,'');assert.match(h.ctx.driveMessage,/conexão mudou/);
});

test('401 antigo não desconecta a conta nova; conta vazia não inicia request',async()=>{
 const h=driveHarness();h.ctx.fetch=async()=>{h.ctx.driveToken='synthetic-B';return new Response('',{status:401})};
 await assert.rejects(h.ctx.driveRequest('https://offline.test',{},'synthetic-A'),/conexão mudou/);assert.equal(h.ctx.driveToken,'synthetic-B');
 h.ctx.driveToken='';let called=false;h.ctx.fetch=async()=>{called=true};await assert.rejects(h.ctx.driveRequest('https://offline.test'),/conexão mudou/);assert.equal(called,false);
});

test('merge depois de ramos já combinados encontra o ancestral comum mais recente',async()=>{
 const h=driveHarness(),B=fixture(['Q']),X=clone(B),Y=clone(B);X.cards[0].due=10;Y.logs.push({id:'t',n:1,ok:1,fresh:true,time:1});
 const M=h.ctx.driveMerge(B,X,Y),H=clone(M),T=clone(X);H.cards[0].due=20;T.logs.push({id:'t',n:2,ok:1,fresh:true,time:2});
 const files=[{id:'B',appProperties:{}},{id:'X',appProperties:{p:'B'}},{id:'Y',appProperties:{p:'B'}},{id:'M',appProperties:{p:'X',q:'Y'}},{id:'H',appProperties:{p:'M'}},{id:'T',appProperties:{p:'X'}}],map=new Map(files.map(f=>[f.id,f]));
 assert.equal(h.ctx.commonDriveAncestor('H','T',map),'X');
 h.accounts.set('synthetic-A',{files:clone(files),cloud:new Map(Object.entries({B,X,Y,M,H,T}))});h.ctx.state=clone(H);h.ctx.driveBase='H';h.db.data.set('history',{rev:7,state:clone(H),base:'H'});
 await h.ctx.driveSync();await h.idle();assert.equal(h.ctx.state.cards[0].due,20);assert.equal(h.ctx.state.logs.length,2);assert.equal(h.ctx.driveConflict,false);assert.match(h.ctx.driveMessage,/Estudos sincronizados.*Limpeza suspensa/);
});

test('bases comuns independentes não são escolhidas arbitrariamente e não criam revisão',async()=>{
 const h=driveHarness(),files=[{id:'B',appProperties:{}},{id:'X',appProperties:{p:'B'}},{id:'Y',appProperties:{p:'B'}},{id:'H',appProperties:{p:'X',q:'Y'}},{id:'T',appProperties:{p:'Y',q:'X'}}],map=new Map(files.map(f=>[f.id,f]));
 assert.throws(()=>h.ctx.commonDriveAncestor('H','T',map),/bases comuns independentes/);
 h.accounts.set('synthetic-A',{files:clone(files),cloud:new Map(files.map(f=>[f.id,fixture()]))});
 await h.ctx.driveSync();assert.equal(h.uploads.length,0);assert.equal(h.ctx.driveSyncPaused,true);assert.equal(h.ctx.driveConflict,true);assert.equal(h.ctx.driveBase,'B');
 assert.equal(h.ctx.commonDriveAncestor('unrelated-left','unrelated-right',new Map()),'','Independent roots retain the existing initial-base behavior');
});

test('Painel local preserva a identidade por objetivo e não importa consentimento da cópia',async()=>{
 function panel(opts){
  const h=harness(opts);
  h.run('const pilotIds=new WeakMap();const plan=()=>state.plans[state.active]');
  h.load('pilotBind','pilotNextIds','pilotKey','pilotRead','pilotLocalRead','pilotStart','pilotStop','pilotLegacyKeys','pilotClearLegacy','drivePauseSync','restoreStudyBackup');
  Object.defineProperty(h.ctx.localStorage,'length',{get:()=>h.local.size});
  h.ctx.localStorage.key=i=>[...h.local.keys()][i];
  return h;
 }
 const state=fixture(['preservado']);state.plans[0].ids.push('t2');
 state.topics.push({...state.topics[0],id:'t2',name:'Segundo'});state.plans.push(clone(state.plans[0]));
 const h=panel({state}),{ctx:c,db,local}=h,[a,b]=c.state.plans;
 const legacy='mentor-piloto-v1:'+JSON.stringify(['t',null,a.name,a.ref]);
 local.set(legacy,'{"days":[]}');local.set('mentor-distribuicao','anterior');
 assert.equal(c.pilotRead(a),null);await c.pilotStart(a);
 const key=c.pilotKey(a);assert.ok(key);assert.equal(c.pilotRead(b),null);
 const value='{"days":[{"date":"2026-12-21","route":[]}]}';local.set(key,value);
 assert.deepEqual(json(db.data.get('history').state),state);
 assert.equal(db.data.get('history').rev,7);
 c.state.active=1;await c.pilotStart(b);assert.notEqual(c.pilotKey(b),key);
 a.name='Novo';a.ref='Edital B';a.ids.reverse();c.state.active=0;
 await c.scheduleSave(c.state);await h.idle();
 const fresh=panel({db,local}),f=fresh.ctx;await f.initStorage();await fresh.idle();
 const [first,second]=f.state.plans;
 assert.equal(f.pilotKey(first),key);assert.equal(f.pilotRead(first).days.length,1);
 f.pilotStop(first);first.ref=b.ref;first.name=b.name;first.ids.reverse();
 await f.scheduleSave(f.state);await fresh.idle();
 const reload=panel({db,local}),r=reload.ctx;await r.initStorage();await reload.idle();
 assert.equal(r.pilotRead(r.state.plans[0]),null);assert.equal(local.has(key),false);
 assert.equal(r.pilotKey(r.state.plans[1]),f.pilotKey(second));
 assert.ok(r.pilotRead(r.state.plans[1]));assert.ok(local.has(legacy));
 r.pilotClearLegacy();assert.equal(local.has(legacy),false);
 assert.equal(local.get('mentor-distribuicao'),'anterior');assert.ok(r.pilotRead(r.state.plans[1]));
 await r.restoreStudyBackup(clone(state));await reload.idle();
 assert.equal(r.pilotRead(r.state.plans[1]),null);assert.deepEqual(json(r.state),state);
});

test('28 dias • falha opcional em IndexedDB mantém os estudos graváveis e não envia o resumo',async()=>{
 const h=harness(),c=h.ctx,plan=c.state.plans[0],before=json(c.state);
 h.load('pilotSave28','mergeMentor28');
 h.db.hooks.beforeCommit=()=>{throw new DOMException('Quota','QuotaExceededError')};
 assert.equal(await c.pilotSave28(plan,{rev:1,uid:webcrypto.randomUUID(),days:{}}),false);
 await h.idle();assert.deepEqual(json(c.state),before);assert.equal(c.storageBlocked,false);
 assert.equal(c.pendingWrites,0);assert.equal(c.queued,undefined);
 delete h.db.hooks.beforeCommit;
 c.state.logs.push({id:'t',n:10,ok:7,time:1,fresh:true});
 await c.scheduleSave(c.state);await h.idle();
 assert.equal(h.db.data.get('history').state.logs.length,1);
 assert.equal(h.db.data.get('history').state.plans[0].mentor28,undefined);
});

test('28 dias • falha de envio ou troca de objetivo não autoriza reativação e preserva o resumo local',async()=>{
 const h=harness(),c=h.ctx,p=c.state.plans[0];
 h.run('const pilotIds=new WeakMap();const plan=()=>state.plans[state.active]');
 h.load('pilotBind','pilotKey','pilotLocalRead','pilotRead','pilotStart','pilotStop','pilotCloudToggle','pilotSave28','mergeMentor28');
 await c.pilotStart(p);
 const k=c.pilotKey(p),raw=JSON.stringify({days:[{date:'2026-12-21',route:[]}]});
 h.local.set(k,raw);
 assert.equal(await c.pilotCloudToggle(p,true),true);
 assert.equal(h.local.get(k),raw);
 p.mentor28={rev:1,off:true,conflict:true};
 c.driveSync=async()=>false;
 assert.equal(await c.pilotCloudToggle(p,true),false);
 assert.equal(h.local.get(k),raw);assert.equal(p.mentor28.off,true);
 c.driveSync=async()=>{c.state.plans.push(clone(p));c.state.active=1;return true};
 assert.equal(await c.pilotCloudToggle(p,true),false);
 assert.equal(h.local.get(k),raw);assert.equal(c.state.plans[1].mentor28.off,true);
});
