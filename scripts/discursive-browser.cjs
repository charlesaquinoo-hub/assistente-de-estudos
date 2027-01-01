#!/usr/bin/env node
'use strict';
// Chromium with the actual app, actual IndexedDB and a shared, synthetic Neon
// RPC. No external accounts, network writes or personal history.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const topics=Array.from({length:766},(_,i)=>({id:'topic'+i,name:'Assunto fictício '+i,subject:'Matéria fictícia',group:'Matéria fictícia',inc:null,source:'Amostra fictícia'}));
const ids=topics.map(t=>t.id),sid='a1000000-0000-4000-8000-000000000001',sid2='a1000000-0000-4000-8000-000000000002';
const past=Date.now()-14*86400000,date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(past));
const seed={topics,plans:[{name:'Objetivo fictício',own:true,ids,localIds:ids,weights:{'Matéria fictícia':1},ref:'Dados fictícios',examRules:{nonZero:false,modules:[],discursive:{points:30,minimum:50,groups:['Matéria fictícia']}},capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.map((id,i)=>[id,i<10?2:0])),focusHistory:[{id:ids[0],sessionId:sid,ms:1800000,ended:past,date,discursive:true},{id:ids[1],sessionId:sid2,ms:2400000,ended:past+1000,date,discursive:true}]}],active:0,onboarded:true,logs:[{id:ids[0],time:past,n:200,ok:167,fresh:true}],notes:[],cards:[]};
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',file=path.resolve(root,name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)
});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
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
   const user={id:'qa-discursive-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
   window.mentorAuth={getSession:async()=>({data:{user,session:{token}}}),token:async()=>({data:{token}})};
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
 const A=await setup({width:390,height:844},true);await synced(A.page);console.log('A initial sync OK');
 const B=await setup({width:1365,height:900},false);await synced(B.page);console.log('B initial sync OK');
 const {page}=A;
 const snapshot=p=>p.evaluate(()=>({score:getGlobalCoverageSummary().all,progress:getGlobalCoverageSummary().progress,history:plan().focusHistory,stages:plan().stages,records:plan().discursiveAssessments||{},tips:discursiveSummary(plan()).rows.map(r=>({key:r.key,tips:r.tips.map(x=>x.id).sort(),score:r.assessment?.score??null})),time:discursiveSummary(plan()).minutes}));
 const before=await snapshot(page);
 assert.deepEqual([before.score.ok,before.score.n,before.progress.done,before.progress.n],[167,200,10,766]);
 // Use the actual scheduled writing block and same timer (including an anticipated day).
 await A.nav('Semana');const writing=page.locator('.weekSlot').filter({hasText:'Treino de discursiva'}).first();
 await writing.locator('[data-act=focus]').click();
 assert.equal(await page.getByRole('checkbox',{name:'Concluir assunto ao salvar'}).count(),0);
 assert.ok(await page.evaluate(()=>!!(plan().timer.block?.discursive||plan().timer.ahead?.discursive)));
 await page.evaluate(()=>{plan().timer.since=Date.now()-2*60000});
 await page.getByRole('button',{name:'Pausar',exact:true}).click();await page.evaluate(()=>studyQueue);
 await page.getByRole('button',{name:'Parar e salvar',exact:true}).click();await page.evaluate(()=>studyQueue);
 await page.waitForFunction(()=>pendingWrites===0&&!plan().timer);
 const afterTimer=await snapshot(page);assert.equal(afterTimer.history.length,before.history.length+1);assert.equal(afterTimer.history.at(-1).discursive,true);
 assert.deepEqual(afterTimer.stages,before.stages);assert.deepEqual(afterTimer.score,before.score);
 const newSid=afterTimer.history.at(-1).sessionId;
 // Real receipt must expose evaluation, not objective questions.
 await page.locator('#sessionReceipt [data-act=discursiveAssessment]').waitFor({timeout:10000});
 assert.equal(await page.locator('#sessionReceipt [data-act=study],#sessionReceipt [data-act=scoreReceipt]').count(),0);
 await page.locator('#sessionReceipt [data-act=discursiveAssessment]').click();
 const fill=async(p,score)=>{
  const form=p.locator('#form');
  await form.locator('[name=produced]').check();await form.locator('[name=corrected]').check();
  await form.locator('[name=issue_technical]').check();await form.locator('[name=comparable]').check();
  await form.locator('[name=score]').fill(String(score));await form.locator('[name=max]').fill('30');await form.locator('[name=source]').selectOption('external');
  await form.getByRole('button',{name:'Salvar',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('dialog[open]'));await p.evaluate(()=>studyQueue);
 };
 await fill(page,12);await synced(page);
 const initial=await snapshot(page);assert.equal(Object.keys(initial.records).length,1);assert.equal(initial.tips.find(t=>t.key===newSid).score,12);
 await B.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await B.page.waitForFunction(()=>Object.keys(plan().discursiveAssessments||{}).length===1,{},{timeout:90000});await synced(B.page);
 assert.deepEqual(await snapshot(B.page),initial);
 const evaluate=async(device,key,score)=>{
  await device.nav('Painel');const x=device.page;await x.getByText('Treino e evolução de discursiva',{exact:true}).click();
  await x.locator('summary').filter({hasText:'Sessões e avaliações'}).click();
  await x.locator('[data-act=discursiveAssessment][data-id="'+key+'"]').click();await fill(x,score);
 };
 // Two offline corrections of the very same session. No remote RPC allowed until reconnection.
 await A.context.setOffline(true);await B.context.setOffline(true);
 if(process.env.QA_WRITING_PAUSE)await A.page.evaluate(()=>drivePauseSync(true));
 await evaluate(A,newSid,15);await evaluate(B,newSid,17);
 assert.equal(Object.keys((await snapshot(A.page)).records).length,2);assert.equal(Object.keys((await snapshot(B.page)).records).length,2);
 await A.context.setOffline(false);await A.page.evaluate(()=>window.dispatchEvent(new Event('online')));await synced(A.page);
 await B.context.setOffline(false);await B.page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await B.page.waitForFunction(()=>Object.keys(plan().discursiveAssessments||{}).length===3,{},{timeout:90000});await synced(B.page);
 await A.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await A.page.waitForFunction(()=>Object.keys(plan().discursiveAssessments||{}).length===3,{},{timeout:90000});await synced(A.page);
 const parallel=await snapshot(A.page);assert.equal(parallel.tips.find(t=>t.key===newSid).tips.length,2);assert.equal(parallel.tips.find(t=>t.key===newSid).score,null);
 assert.deepEqual(parallel.history,initial.history);assert.deepEqual(parallel.stages,before.stages);assert.deepEqual(parallel.score,before.score);
 // Explicitly register one new assessment referencing both prior tips.
 // Close/reopen navigation details are freshly rendered on the receiving device.
 await evaluate(B,newSid,18);await synced(B.page);
 await A.page.evaluate(()=>window.dispatchEvent(new Event('focus')));await A.page.waitForFunction(()=>Object.keys(plan().discursiveAssessments||{}).length===4,{},{timeout:90000});await synced(A.page);
 const final=await snapshot(A.page);assert.equal(final.tips.find(t=>t.key===newSid).score,18);assert.equal(final.tips.find(t=>t.key===newSid).tips.length,1);
 assert.deepEqual(final.history,initial.history);assert.deepEqual(final.stages,before.stages);assert.deepEqual(final.score,before.score);
 assert.deepEqual(await snapshot(B.page),final);
 await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);await synced(B.page);
 assert.deepEqual(await snapshot(B.page),final,'reopen retains all four assessments and same facts');
 if(process.env.QA_WRITING_PAUSE){
  assert.equal(await A.page.evaluate(()=>driveRecoveryBlocked()),true,'Drive stays paused');
  assert.equal(await A.page.locator('#mentorSyncBadge').innerText(),'Banco OK · Drive pausado');
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'discursiva: real app + IndexedDB + two offline profiles with synthetic RPC',score:final.score,coverage:[final.progress.done,final.progress.n],sessions:final.history.length,assessments:Object.keys(final.records).length,parallelTips:2,resolvedScore:18,drivePaused:!!process.env.QA_WRITING_PAUSE,rpcCount,revision,focusRev,errors}));
 await A.context.close();await B.context.close()
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
