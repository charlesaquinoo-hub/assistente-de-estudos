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
