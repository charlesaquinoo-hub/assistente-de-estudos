#!/usr/bin/env node
'use strict';
// Chromium with the actual app, actual IndexedDB and a shared, synthetic Neon
// RPC. No external accounts, network writes or personal history.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.QA_ROOT||path.join(__dirname,'..');
const topics=['A','B','C','D'].map((label,i)=>({id:'topic'+i,name:'Assunto fictício '+label,subject:'Matéria fictícia',group:'Matéria fictícia',inc:null,source:'Amostra fictícia'}));
const ids=topics.map(t=>t.id);
const seed={topics,plans:[{name:'Objetivo fictício',own:true,ids,localIds:ids,weights:{'Matéria fictícia':1},ref:'Dados fictícios',capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.map(id=>[id,1]))}],active:0,onboarded:true,logs:[],notes:[],cards:[],myQuestions:[]};
if(process.env.QA_IDENTITY||process.env.QA_PAUSE){
 const labels=['Legislação Aduaneira','Legislação Tributária','Contabilidade Geral','Direito Tributário e Previdenciário','Prática'];
 seed.plans[0].weights=Object.fromEntries(labels.map(l=>[l,1]));
 topics.push({...topics[0],id:'topic4'});ids.push('topic4');
 topics.forEach((t,i)=>{t.subject=t.group=labels[i]});
 seed.plans[0].practiceOnly=['topic4'];
 seed.logs=[{id:'topic4',time:1,n:20,ok:15,fresh:true},...(process.env.QA_PAUSE?[]:[200001,200002].map(time=>({id:'topic3',time,n:30,ok:26,fresh:true})))]
}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',file=path.resolve(root,name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)
});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 let rejectNext401=false,rejected401=0;
 let revision=0,manifest=[],focusRev=0,focusEvents={},blocks=new Map(),rpcCount=0;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const errors=[];
 async function setup(viewport,mobile){
  const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',timezoneId:'America/Sao_Paulo'});
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin===origin)return route.continue();
   if(!url.pathname.endsWith('/rpc/mentor_sync94'))return route.abort();
   assert.equal(req.method(),'POST');rpcCount++;
   if(rejectNext401){rejectNext401=false;rejected401++;return route.fulfill({status:401,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},body:'{}'})}
   const {op,arg}=req.postDataJSON();let value;
   switch(op){
    case 'head':value={revision,delta:revision===arg.known?{}:{manifest:JSON.stringify(manifest)}};break;
    case 'focus':{
     if(Object.keys(arg.changes).length){
      if(arg.known!==focusRev){value={accepted:false,revision:focusRev};break}
      Object.assign(focusEvents,arg.changes);focusRev++
     }
     value={accepted:true,revision:focusRev,delta:arg.known===focusRev?{}:{...focusEvents}};break
    }
    case 'put':blocks.set(arg.id,arg.body);value={id:arg.id};break;
    case 'get':value={body:blocks.get(arg.id)};break;
    case 'commit':{
     if(arg.known!==revision){value={accepted:false,revision};break}
     manifest=arg.ids;revision++;value={accepted:true,revision};break
    }
    default:throw Error(op)
   }
   await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},contentType:'application/json',body:JSON.stringify(value)})
  });
  await context.addInitScript(({seed,origin})=>{
   if(location.origin!==origin)return;
   const user={id:'qa-completion-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
   window.qaOnline=sessionStorage.getItem('qa-offline')!=='1';Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.qaOnline});
   window.qaAuthRefreshes=0;window.qaTokenExpired=false;
   const expired='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000-3600})).replace(/=+$/,'')+'.x';
   window.mentorAuth={getSession:async()=>({data:{user,session:{token:window.qaTokenExpired?expired:token}}}),token:async()=>{window.qaAuthRefreshes++;window.qaTokenExpired=false;return {data:{token}}}};
   if(!localStorage.getItem('qa-seeded')){
    localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','1');
    localStorage.setItem('estudos-comemoracoes','off');localStorage.setItem('mentor-connected-v1','yes');localStorage.setItem('mentor-connected-owner-v1',user.id)
   }
  },{seed,origin});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  await page.goto(origin);await page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
  const nav=async label=>{
   if(mobile&&!['Painel','Hoje','Flashcards','Praticar'].includes(label)){
    await page.locator('.studyMobileNav [data-act="navMore"]').click();await page.locator('#studyMoreDialog [data-act="nav"]').filter({hasText:label}).click()
   }else await page.locator((mobile?'.studyMobileNav':'.navGroup')+' [data-act="nav"][data-id="'+label+'"]').click();
  };
  return {page,context,nav}
 }
 const synced=page=>page.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.dataset.status==='ok',{},{timeout:90000});
 const result=p=>p.evaluate(()=>({questions:(state.myQuestions||[]).map(q=>[q.id,q.q,q.topic]),logs:state.logs.map(x=>[x.id,x.time,x.n,x.ok]),cards:state.cards.map(x=>[x.id,x.q,x.a]),sessions:(plan().focusHistory||[]).map(x=>[x.sessionId,x.ms]),stage:plan().stages}));
 const measure=async(label,fn)=>{const t=Date.now();await fn();console.log(label,Date.now()-t);return {label,ms:Date.now()-t}};
 const times=[];
 let A,B;
 times.push(await measure('open-A',async()=>{A=await setup({width:390,height:844},true);await synced(A.page)}));
 times.push(await measure('open-B',async()=>{B=await setup({width:1365,height:900},false);await synced(B.page)}));
 if(process.env.QA_INCREMENTAL){
  const page=B.page;
  await page.addInitScript(()=>{
   window.snapshots=0;
   const send=Worker.prototype.postMessage;
   Worker.prototype.postMessage=function(data){if(data.op==='snapshot')window.snapshots++;return send.apply(this,arguments)}
  });
  const receipt=()=>page.evaluate(async()=>{
   const read=k=>studyCheckpointRead('mentor.neon.s94.'+k);
   const c=await read('cursor');
   return {snapshots,clean:c?.rev===studyRev&&!await read('dirty')&&!!await read('verified'),history:c?.history}
  });
  const reload=async()=>{await page.reload();await synced(page);return receipt()};
  const clean=await reload();
  assert.deepEqual(clean,{snapshots:0,clean:true,history:revision});
  await page.evaluate(()=>new Promise((resolve,reject)=>{
   const tx=studyDB.transaction('records','readwrite');
   tx.objectStore('records').put('corrupt','mentor.neon.s94.verified');tx.oncomplete=resolve;tx.onabort=reject
  }));
  const repaired=await reload();assert.ok(repaired.snapshots>0&&repaired.clean);
  const before=revision;
  // Lose the receipt after the simulated server has committed, then restart.
  const pending=await page.evaluate(async()=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(value,k){
    const q=put.apply(this,arguments);
    if(k==='mentor.neon.s94.cursor'){
     const tx=this.transaction;
     tx.addEventListener('abort',()=>{window.interrupted=true});
     q.onsuccess=()=>{window.qaOnline=false;tx.abort()}
    }
    return q
   };
   plan().hideCourseSuggestions=!plan().hideCourseSuggestions;
   const write=persist(true),status=document.querySelector('#mentorSyncBadge').dataset.status;
   await write;return status
  });
  assert.equal(pending,'pending');
  await page.waitForFunction(()=>window.interrupted);
  assert.equal(revision,before+1);
  assert.equal((await receipt()).clean,false);
  assert.notEqual(await page.locator('#mentorSyncBadge').getAttribute('data-status'),'ok');
  const recovered=await reload();
  assert.ok(recovered.snapshots>0&&recovered.clean);assert.equal(recovered.history,before+1);assert.equal(revision,before+1);
  assert.deepEqual(await reload(),{snapshots:0,clean:true,history:revision});
  console.log('incremental', {clean,repaired,recovered});assert.deepEqual(errors,[]);return
 }
 if(process.env.QA_LIVE){
  const phone=A.page,book=B.page;
  const sample=p=>p.evaluate(()=>{const t=plan().timer,m=mentorCloud.activeMirror(),v=m?.v||t;
   return {sid:v?.sessionId,ms:v?.ms,since:v?.since,step:v?.liveStep,epoch:v?.liveEpoch||0,owner:!!t&&!m&&!timerPending(t),view:document.querySelector('.timerBox')?.innerText,rows:plan().focusHistory?.length||0,status:document.querySelector('#mentorSyncBadge')?.textContent}
  });
  const mirror=async(p,paused)=>p.waitForFunction(stopped=>{const m=mentorCloud.activeMirror();return m&&!m.v.since===stopped&&!!document.querySelector('#mirrorClock')},paused,{timeout:15000});
  const settle=async(p,since,ms)=>{await p.waitForFunction(([running,ms])=>{
   const t=plan().timer;
   return !!t&&!!t.since===running&&t.ms===ms&&document.querySelector('#mentorSyncBadge')?.dataset.status==='ok'
  },[since,ms],{timeout:90000})};
  const t0=Date.now();
  await book.evaluate(()=>{const original=Date.now,when=original()-178000;Date.now=()=>when;try{startFocus('topic0')}finally{Date.now=original}});
  await mirror(phone,false);console.log('start ms',Date.now()-t0,await sample(phone));
  const sid=(await sample(book)).sid;
  async function pause(from,to,label){
   const start=Date.now();await from.getByRole('button',{name:'Pausar',exact:true}).click();
   const one=await sample(from);
   await mirror(to,true);
   const duration=Date.now()-start,two=await sample(to);
   console.log(label,{duration,one,two});
   assert.equal(one.ms,two.ms);assert.equal(two.since,0);assert.equal(two.sid,sid);
   assert.ok(two.view.includes('Pausada em '+await to.evaluate(n=>clock(n),one.ms)));
   assert.equal(two.view.includes('Conferir tempo'),false);
   await Promise.all([settle(from,false,one.ms),settle(to,false,one.ms)]);
   assert.equal((await sample(to)).ms,one.ms);assert.equal((await sample(from)).ms,one.ms);
   return one.ms
  }
  async function take(to,from,label){
   const before=await sample(to),at=Date.now();await to.locator('[data-act=takeLiveTimer]').click();
   await to.locator('#focusClock').waitFor({timeout:15000});
   await mirror(from,false);
   const after=await sample(to),other=await sample(from);
   console.log(label,{duration:Date.now()-at,before,after,other});
   assert.ok(after.owner&&!other.owner);assert.equal(after.sid,sid);assert.equal(other.sid,sid);
   assert.equal(before.ms,after.ms);assert.equal(after.since,other.since);
   if(before.since)assert.equal(after.since,before.since);
   await Promise.all([settle(to,true,after.ms),settle(from,true,after.ms)])
  }
  await pause(book,phone,'Chromebook -> celular');
  await take(phone,book,'Retomar no celular');
  await pause(phone,book,'Celular -> Chromebook');
  await take(book,phone,'Retomar no Chromebook');
  await take(phone,book,'Transferência em andamento');
  const total=await pause(phone,book,'Pausa após transferência');
  await phone.getByRole('button',{name:'Parar e salvar',exact:true}).click();
  for(const p of [phone,book]){
   await p.waitForFunction(()=>!plan().timer&&plan().focusHistory?.length===1&&document.querySelector('#mentorSyncBadge')?.dataset.status==='ok',null,{timeout:90000});
   const rows=(await result(p)).sessions;assert.deepEqual(rows,[[sid,total]]);console.log('final',await sample(p),rows)
  }
  assert.deepEqual(errors,[]);console.log('LIVE PASS',{revision,focusRev,errors});
  await A.context.close();await B.context.close();return
 }
 if(process.env.QA_PAUSE){
  const P=[A.page,B.page];
  const online=(p,v)=>p.evaluate(v=>{window.qaOnline=v;sessionStorage.setItem('qa-offline',v?'0':'1');window.dispatchEvent(new Event(v?'online':'offline'))},v);
  const snapshot=p=>p.evaluate(()=>({logs:state.logs.map(l=>[l.id,l.n,l.ok,l.eventId,l.sessionId]).sort(),focus:(plan().focusHistory||[]).map(f=>[f.id,f.sessionId,f.ms]).sort(),pause:driveRecoveryBlocked(),sum:sums(Mentor.planLogs(plan()).filter(l=>l.id!=='topic4'))}));
  const before=revision;
  for(const p of P)await online(p,false);
  if(process.env.QA_PAUSE!=='normal')await A.page.evaluate(()=>drivePauseSync(true));
  for(const [j,p] of P.entries())await p.evaluate(async j=>{
   for(const i of (j?[1,2]:[0])){
    const id='topic'+i,sessionId=crypto.randomUUID();(plan().focusHistory??=[]).push({id,ms:94000,ended:Date.now(),date:dayKey(new Date()),sessionId});
    study(id,sessionId);const f=document.querySelector('#form');f.elements.n.value=i===2?'35':'30';f.elements.ok.value=i===2?'28':'26';f.requestSubmit();await studyQueue;
   }
  },j);
  if(process.env.QA_PAUSE==='block')await A.page.evaluate(async()=>{state.logs=state.logs.filter(l=>l.id!=='topic4');await persist(true);await studyQueue});
  const pausedLocal=await snapshot(A.page);
  await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);assert.deepEqual(await snapshot(A.page),pausedLocal);
  if(process.env.QA_PAUSE==='BA'){await online(B.page,true);await synced(B.page)}
  if(process.env.QA_PAUSE==='both')await Promise.all(P.map(p=>online(p,true)));else await online(A.page,true);
  await A.page.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.dataset.status==='ok'||document.querySelector('#mentorSyncBadge')?.title.includes('Drive')||document.querySelector('#mentorCloudDiagnostic'),{},{timeout:6000});
  console.log('paused source after reconnect',await snapshot(A.page),'revision',before,revision,'focusRev',focusRev,await A.page.locator('#mentorSyncBadge').getAttribute('title'));
  if(['diagnose','block'].includes(process.env.QA_PAUSE)){
   await A.page.waitForSelector('#mentorCloudDiagnostic');
   const held=await snapshot(A.page),heldRevision=revision;
   const dialogPromise=A.page.waitForEvent('dialog');
   await A.page.locator('#mentorCloudDiagnostic').click();
   const dialog=await dialogPromise;const diagnostic=JSON.parse(dialog.message()); // existing page dialog handler accepts it
   assert(['combine','paused-proof'].includes(diagnostic.reason));
   assert.deepEqual(Object.keys(diagnostic).sort(),['build','reason','localGeneration','remoteRevision','sessionConflict'].sort());
   for(let i=0;i<3;i++)await A.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await A.page.waitForTimeout(6500);
   assert.deepEqual(await snapshot(A.page),held);assert.equal(revision,heldRevision);
   assert.equal(revision,before,'full history blocked while Drive paused');assert.equal(focusRev,1);assert.equal((await snapshot(B.page)).sum.n,65);await A.context.close();await B.context.close();return
  }
  await synced(A.page);
  await online(B.page,true);await synced(B.page);
  await A.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  for(const p of P){await p.waitForFunction(()=>sums(Mentor.planLogs(plan()).filter(l=>l.id!=='topic4')).n===95,{},{timeout:15000});await synced(p)}
  const x=await snapshot(A.page),y=await snapshot(B.page);
  assert.deepEqual(x.sum,{ok:80,n:95});assert.deepEqual(y.sum,x.sum);assert.deepEqual(x.logs,y.logs);assert.deepEqual(x.focus,y.focus);assert.equal(x.pause,process.env.QA_PAUSE!=='normal');assert.equal(y.pause,false);if(x.pause)assert.equal(await A.page.locator('#mentorSyncBadge').innerText(),'Banco OK · Drive pausado');
  const rev=revision;for(const p of P){await p.reload();await p.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await synced(p);assert.deepEqual((await snapshot(p)).sum,x.sum)}assert.equal(revision,rev);
  console.log('pause safe additive sync',JSON.stringify({x,y,revision,focusRev,rpcCount}));assert.deepEqual(errors,[]);await A.context.close();await B.context.close();return
 }
 if(process.env.QA_IDENTITY){
  const devices=[A.page,B.page],order=process.env.QA_IDENTITY==='BA'?[B.page,A.page]:devices;
  const online=async(p,value)=>p.evaluate(v=>{window.qaOnline=v;sessionStorage.setItem('qa-offline',v?'0':'1');window.dispatchEvent(new Event(v?'online':'offline'))},value);
  const pull=async(p,n)=>{
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await p.waitForFunction(n=>state.logs.length===6&&(state.scoreActions||[]).length===n,n,{timeout:25000});await synced(p)
  };
  const check=async(p,label,total=81,n=95)=>{
   const r=await p.evaluate(()=>{
    const rows=Mentor.planLogs(plan()).filter(l=>l.time>100000);
    return {sum:sums(rows),subjects:rows.filter(l=>l.eventId).map(l=>[l.subject,l.ok,l.n]).sort(),old:state.logs.filter(l=>l.time===1&&l.ok===15&&l.n===20).length}
   });
   assert.deepEqual(r.sum,{ok:total,n});assert.equal(r.old,1);
   assert.deepEqual(r.subjects,[['Contabilidade Geral',28,35],['Legislação Aduaneira',26,30],['Legislação Tributária',27,30]]);
   console.log(process.env.QA_IDENTITY,label,r.sum)
  };
  for(const p of devices)await online(p,false);
  for(const [j,p] of devices.entries())await p.evaluate(async j=>{
   for(const i of (j?[1]:[0,2])){
    const id='topic'+i,sessionId=crypto.randomUUID();
    (plan().focusHistory??=[]).push({id,ms:94000,ended:Date.now(),date:dayKey(new Date()),sessionId});
    if(study('topic3',sessionId)!==false)throw Error('Aceitou troca de matéria');
    study(id,sessionId);
    const f=document.querySelector('#form');f.elements.n.value=i===2?'35':'30';f.elements.ok.value=String(26+i);
    f.requestSubmit();await studyQueue
   }
  },j);
  for(const p of order){await online(p,true);await synced(p)}
  for(const p of devices){await pull(p,0);await check(p,'antes da suspensão',133,155)}
  const copy=await A.page.evaluate(()=>JSON.parse(JSON.stringify(state)));
  // This pre-suspension copy predates the latest score as well.
  copy.logs=copy.logs.filter(l=>l.id!=='topic2');
  for(const p of devices)await online(p,false);
  for(const [i,p] of devices.entries())await p.evaluate(async i=>{
   await reviewScore(scoreKey(state.logs.find(l=>l.time===200001+i)),'Lançamento questionado')
  },i);
  for(const p of order){await online(p,true);await synced(p)}
  for(const p of devices){
   await pull(p,2);await check(p,'suspensão sincronizada');
   await p.reload();await p.waitForFunction(()=>storageMode==='IndexedDB');await synced(p);await check(p,'reabertura')
  }
  const diag=await B.context.newPage();let calls=0;diag.on('request',r=>{if(r.url().includes('/rpc/'))calls++});await diag.goto(origin+'/conferir.html');
  await diag.getByText('Histórico local',{exact:true}).waitFor({timeout:5000});
  assert.match(await diag.locator('main').innerText(),/28\/35/);
  const [download]=await Promise.all([diag.waitForEvent('download'),diag.getByText('Baixar cópia completa').first().click()]);
  assert.equal(JSON.parse(fs.readFileSync(await download.path())).logs.length,6);
  assert.equal(calls,0);await diag.close();
  for(let i=0;i<2;i++){
   await online(B.page,false);
   await B.page.evaluate(async copy=>{await restoreStudyBackup(copy);await studyQueue},copy);
   await check(B.page,'cópia antiga');
   await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB');
   await check(B.page,'cópia reaberta');
   // Only the sandbox RPC is reachable. Simulate reconciliation after inspection.
   await B.page.evaluate(()=>drivePauseSync(false));await online(B.page,true);
   await pull(B.page,2);await pull(A.page,2);
   for(const p of devices)await check(p,'reenvio '+i)
  }
  for(const [i,p] of devices.entries()){
   await p.evaluate(async()=>reviewScore(scoreKey(state.logs.find(l=>l.time===200001)),'Conferido'));
   await synced(p);
   for(const q of devices){await pull(q,3+i);await check(q,i?'suspender novamente':'desfazer',i?81:107,i?95:125)}
  }
  assert.deepEqual(errors,[]);await A.context.close();await B.context.close();return
 }
 let combined;
 if(process.env.QA_SIMPLE!=='1'){
 const offline=async(page,value)=>page.evaluate(v=>{window.qaOnline=!v;sessionStorage.setItem('qa-offline',v?'1':'0');window.dispatchEvent(new Event(v?'offline':'online'))},value);
 // Separate immutable history rows on two devices, persisted through actual app IndexedDB.
 const write=async(page,device)=>page.evaluate(async (device)=>{
  const i=device==='A'?0:1,id='topic'+i;
  state.logs.push({id,n:10,ok:7,fresh:true,time:Date.now()+i});
  state.cards.push({id,q:'Cartão '+device,a:'Resposta '+device,due:Date.now(),step:0});
  state.myQuestions.push({id:'qa-'+device,topic:id,q:'Enunciado '+device,answers:['Correta','Errada'],why:'Explicação '+device},{id:'qa-shared',topic:'topic0',q:'Questão comum',answers:['Correta','Errada'],why:'Explicação comum'});
  (plan().focusHistory??=[]).push({id,ms:94000,ended:Date.now(),sessionId:device==='A'?'39429816-0aa1-4aca-9dfb-89b136825b10':'78809ac1-222a-4cb7-a431-87c381d0e6df',date:dayKey(new Date())});
  await persist(true);await studyQueue;
 },device);
 await offline(A.page,true);await offline(B.page,true);
 await write(A.page,'A');await write(B.page,'B');
 assert.equal((await result(A.page)).logs.length,1);assert.equal((await result(B.page)).logs.length,1);
 const beforeReload=await result(A.page);
 await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
 assert.deepEqual(await result(A.page),beforeReload,'local pending data survives reload');
 times.push(await measure('online-A',async()=>{await offline(A.page,false);await synced(A.page)}));
 times.push(await measure('online-B',async()=>{await offline(B.page,false);await B.page.waitForFunction(()=>state.logs.length===2&&state.cards.length===2&&state.myQuestions.length===3&&plan().focusHistory?.length===2,{},{timeout:30000});await synced(B.page)}));
 times.push(await measure('return-A',async()=>{await A.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await A.page.waitForFunction(()=>state.logs.length===2&&state.cards.length===2&&state.myQuestions.length===3&&plan().focusHistory?.length===2,{},{timeout:6000}).catch(async e=>{console.log('A failure',await result(A.page),await A.page.locator('#mentorSyncBadge').getAttribute('title'));throw e});await synced(A.page)}));
 const normalize=x=>({questions:x.questions.sort((a,b)=>a[0].localeCompare(b[0])),logs:x.logs.sort((a,b)=>a[0].localeCompare(b[0])),cards:x.cards.sort((a,b)=>a[0].localeCompare(b[0])),sessions:x.sessions.sort(),stage:x.stage});
 combined=normalize(await result(A.page));assert.deepEqual(normalize(await result(B.page)),combined);
 for(const [p,label] of [[A.page,'A'],[B.page,'B']]){times.push(await measure('reopen-'+label,async()=>{await p.reload();await p.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await synced(p)}));assert.deepEqual(normalize(await result(p)),combined)}
 const revBefore=revision;
 for(let i=0;i<3;i++)for(const p of [A.page,B.page]){const count=rpcCount;await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.waitForTimeout(600);assert.ok(rpcCount>count);await synced(p);assert.deepEqual(normalize(await result(p)),combined)}
 console.log('revision stability',revBefore,revision);assert.equal(revision,revBefore,'read/retry must not rewrite history');
 }else {times.push(await measure('reopen-A',async()=>{await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await synced(A.page)}))}
 times.push(await measure('save-normal',async()=>{await A.page.evaluate(async()=>{state.notes.push({topic:'topic0',id:'qa-note-normal',file:'mock.pdf',hash:'abc',quote:'x',body:'test',page:1});await persist(true);await studyQueue});await synced(A.page)}));
 times.push(await measure('save-expired-token',async()=>{await A.page.evaluate(async()=>{window.qaTokenExpired=true;state.notes.push({topic:'topic0',id:'qa-note-expired',file:'mock.pdf',hash:'abc',quote:'x',body:'test',page:1});await persist(true);await studyQueue});await synced(A.page)}));
 assert.equal(await A.page.evaluate(()=>qaAuthRefreshes),1,'expired JWT silently renewed by existing provider session');
 // New standalone save, with a server 401 injected on next actual RPC; verified auth must recover silently.
 rejectNext401=true;const t=Date.now();await A.page.evaluate(async()=>{state.notes.push({topic:'topic0',id:'qa-note',file:'mock.pdf',hash:'abc',quote:'x',body:'test',page:1});await persist(true);await studyQueue});await synced(A.page);times.push({label:'save-401-recovery',ms:Date.now()-t});
 assert.equal(rejected401,1);assert.equal(await A.page.locator('#mentorSign').count(),0,'no login form in this view');
 assert.equal(await A.page.evaluate(()=>smallGet('mentor-connected-v1')),'yes');
 assert.equal(Object.keys(focusEvents).length,process.env.QA_SIMPLE==='1'?0:2);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({times,combined,rpcCount,revision,focusRev,rejected401,errors},null,2));
 // A single form must not count twice after retries, reopening and JSON restore.
 const checkScore=async(page,phase)=>{
  const score=await page.evaluate(()=>stats('topic2'));
  assert.deepEqual(score,{n:30,ok:26});console.log(phase,score);
 };
 await A.page.evaluate(async()=>{
  study('topic2');
  const form=document.querySelector('#form');
  form.elements.n.value='30';form.elements.ok.value='26';
  form.requestSubmit();await studyQueue
 });
 await synced(A.page);await checkScore(A.page,'gravação');
 await B.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await B.page.waitForFunction(()=>stats('topic2').n>0,null,{timeout:25000});
 await synced(B.page);await checkScore(B.page,'segundo perfil');
 for(const p of [A.page,B.page]){
  await p.reload();await p.waitForFunction(()=>storageMode==='IndexedDB');await synced(p);
  await checkScore(p,'reabertura');
 }
 await B.page.evaluate(async()=>{
  const copy=JSON.parse(JSON.stringify(state)),row=copy.logs.find(l=>l.id==='topic2');
  if(!row.eventId)throw Error('Evento sem ID');
  copy.logs.push(Object.fromEntries(Object.entries(row).reverse()));
  await restoreStudyBackup(copy);await studyQueue
 });
 await checkScore(B.page,'importação com repetição');
 await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB');
 await checkScore(B.page,'reabertura da importação');
 assert.equal(await B.page.evaluate(()=>state.logs.filter(l=>l.id==='topic2').length),2);
 assert.deepEqual(errors,[]);
 await A.context.close();await B.context.close()
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
