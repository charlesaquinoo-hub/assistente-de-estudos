#!/usr/bin/env node
'use strict';
// Chromium with the actual app, actual IndexedDB and a shared, synthetic Neon
// RPC. No external accounts, network writes or personal history.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const topics=['A','B','C','D'].map((label,i)=>({id:'topic'+i,name:'Assunto fictício '+label,subject:'Matéria fictícia',group:'Matéria fictícia',inc:null,source:'Amostra fictícia'}));
const ids=topics.map(t=>t.id);
const seed={topics,plans:[{name:'Objetivo fictício',own:true,ids,localIds:ids,weights:{'Matéria fictícia':1},ref:'Dados fictícios',capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.map(id=>[id,1]))}],active:0,onboarded:true,logs:[],notes:[],cards:[]};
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
   const user={id:'qa-completion-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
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
 const {page}=A;await A.nav('Assuntos');
 const select=id=>page.locator('[data-stage="'+id+'"]');
 const checkbox=page.getByRole('checkbox',{name:'Concluir assunto ao salvar'});
 const snapshots=[];
 async function session(id,minutes,mode,expected){
  const row=select(id).locator('xpath=ancestor::*[contains(@class,"topicProgress")]');
  const group=page.locator('details[data-subject-group]').first();if(!await group.evaluate(g=>g.open))await group.locator('summary').click();
  await row.locator('[data-act=focus]').click();
  await checkbox.waitFor();assert.equal(await checkbox.isChecked(),false);
  // Set deterministic elapsed time; pause/save/checkbox and persistence are user actions.
  await page.evaluate(minutes=>{plan().timer.since=Date.now()-minutes*60000},minutes);
  await page.getByRole('button',{name:'Pausar',exact:true}).click();
  await page.evaluate(()=>studyQueue);assert.equal(await checkbox.isChecked(),false);
  if(mode!=='unchecked'){
   await checkbox.check();
   assert.equal(await page.evaluate(id=>plan().stages[id],id),1,'draft must not write the canonical stage');
   if(mode==='toggle-off')await checkbox.uncheck()
   else {await page.evaluate(()=>render());assert.equal(await checkbox.isChecked(),true,'rerender retains draft')}
  }
  const before=await page.evaluate(()=>({history:plan().focusHistory?.length||0,ms:plan().timer.ms}));
  await page.getByRole('button',{name:'Parar e salvar',exact:true}).click();
  if(mode==='short-confirmed'){
   await page.locator('#fields [name=minutes]').fill('0');await page.locator('#fields [name=seconds]').fill('40');
   assert.equal(await page.evaluate(id=>plan().stages[id],id),1);
   await page.locator('#form button.primary').click();await page.evaluate(()=>studyQueue);
   assert.equal(await checkbox.isChecked(),true,'draft persists through the time confirmation modal');
   before.ms=40000;await page.getByRole('button',{name:'Parar e salvar',exact:true}).click();
  }
  await page.evaluate(()=>studyQueue);
  await page.waitForFunction(()=>pendingWrites===0&&!plan().timer);
  const actual=await page.evaluate(id=>({stage:plan().stages[id],history:plan().focusHistory.length,ms:plan().focusHistory.at(-1).ms,sid:plan().focusHistory.at(-1).sessionId}),id);
  assert.equal(actual.stage,expected);assert.equal(actual.history,before.history+1);assert.equal(actual.ms,before.ms);
  assert.equal(await select(id).inputValue(),String(expected));
  const receipt=await page.locator('#sessionReceipt').textContent();
  if(expected===2)assert.match(receipt,/Assunto concluído/);else assert.doesNotMatch(receipt,/Assunto concluído/);
  snapshots.push({mode,id,...actual,receipt:receipt.trim()});
  await synced(page);console.log(mode+' OK: '+actual.ms+' ms, stage '+actual.stage)
 }
 await session(ids[0],2,'unchecked',1);
 await session(ids[1],3,'toggle-off',1);
 await session(ids[2],4,'checked',2);
 await session(ids[3],0.5,'short-confirmed',2);
 const result=p=>p.evaluate(()=>({stages:plan().stages,sessions:plan().focusHistory.map(f=>[f.sessionId,f.ms]),coverage:syllabusProgress(syllabusTopics(),questionActivity()),total:plan().focusHistory.reduce((n,f)=>n+f.ms,0)}));
 const a=await result(page);
 assert.equal(a.coverage.done,2);assert.equal(a.coverage.n,4);
 assert.equal(await page.locator('.coverage h2').innerText(),'2 de 4 assuntos concluídos');
 // Trigger normal return-to-app sync and verify real UI on the second profile.
 await B.page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await B.page.waitForFunction(()=>plan().stages?.topic2===2&&plan().stages?.topic3===2&&plan().focusHistory?.length===4,{},{timeout:90000});
 await synced(B.page);const b=await result(B.page);assert.deepEqual(b,a);
 await B.nav('Assuntos');
 assert.deepEqual(await B.page.locator('[data-stage]').evaluateAll(nodes=>nodes.map(n=>n.value)),['1','1','2','2']);
 assert.equal(await B.page.locator('.coverage h2').innerText(),'2 de 4 assuntos concluídos');
 // Verify the exact public Mentor screen, not only the data model.
 await B.nav('Painel');await B.page.locator('[data-act=mentorOpen]').click();
 await B.page.locator('.mentorSheet summary').filter({hasText:'Dados, critérios e descanso'}).click();
 const mentor=await B.page.locator('.mentorSheet').innerText();
 assert.match(mentor,/Assuntos concluídos\s*2 de 4/);assert.match(mentor,/2 assuntos sem conclusão/);
 await B.page.keyboard.press('Escape');
 await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);await synced(B.page);assert.deepEqual(await result(B.page),a,'reopen/retry does not duplicate');
 const remote=Object.values(focusEvents).map(s=>JSON.parse(s));
 assert.equal(remote.length,4);assert.ok(remote.every(f=>f.done));
 assert.deepEqual(remote.map(f=>f.v.ms).sort((a,b)=>a-b),a.sessions.map(s=>s[1]).sort((a,b)=>a-b));
 assert.equal(new Set(a.sessions.map(s=>s[0])).size,4);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({test:'session completion; actual app + IndexedDB + isolated two-profile mocked Neon RPC',flows:snapshots,source:a,destination:b,mentor:'Assuntos concluídos 2 de 4',coverage:'2 de 4 assuntos concluídos',rpcCount,revision,focusRev,serverSessions:remote.map(f=>({sid:f.v.sessionId,ms:f.v.ms,done:f.done})),errors},null,2));
 await A.context.close();await B.context.close()
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
