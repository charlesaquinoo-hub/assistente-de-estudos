#!/usr/bin/env node
'use strict';
// Local Chromium only; all Auth and Data API requests mocked, no real accounts.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.QA_ROOT||path.join(__dirname,'..'), now=Date.now(), receiving=process.env.QA_RECEIVE==='1', running=process.env.QA_RUNNING==='1';
const topics=Array.from({length:153},(_,i)=>({id:'t'+i,name:'Assunto fictício '+i,subject:'Matéria '+Math.floor(i/17),group:'Matéria '+Math.floor(i/17),inc:null,source:'Amostra fictícia'}));
const ids=topics.map(t=>t.id),date=new Date(now).toISOString().slice(0,10),sessionId='e0fd9358-5b28-46ea-9139-035ee2461dc3';
const seed={topics,plans:[{name:'Objetivo fictício',own:true,ids,localIds:ids,weights:Object.fromEntries(topics.map(t=>[t.group,1])),ref:'Dados fictícios',capacity:{auto:false,minutes:[60,60,60,60,60,60,60],block:30},timer:{id:'t0',sessionId,ms:94000,since:0,pausedAt:now,date,dailyMs:{[date]:94000}}}],active:0,onboarded:true,logs:[],notes:[],cards:Array.from({length:4415},(_,i)=>({id:ids[i%ids.length],q:'Pergunta fictícia '+i+' '+('ABC '.repeat(30)),a:'Resposta fictícia '+i+' '+('XYZ '.repeat(30)),due:now+20*86400000,step:0}))};
const paused=seed.plans[0].timer;if(receiving)delete seed.plans[0].timer;
assert.ok(!(receiving&&running),'choose one benchmark scenario');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const file=path.join(root,req.url.split('?')[0]==='/'?'index.html':req.url.split('?')[0]);if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 let startTime=0,serverCommitMs=null,serverFocusMs=null;
 let revision=0,manifest=[],focusRev=receiving?1:0,focusEvents=receiving?{[sessionId]:JSON.stringify({plan:'Objetivo fictício',done:false,v:paused})}:{},blocks=new Map(),rpcCount=0,gate=true,openGate;
 const hold=new Promise(ok=>openGate=ok);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:1020,height:738},serviceWorkers:'block',timezoneId:'America/Sao_Paulo'});
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin===origin)return route.continue();
  if(!url.pathname.endsWith('/rpc/mentor_sync94'))return route.abort();
  assert.equal(req.method(),'POST');rpcCount++;
  if(gate){await hold}
  // Explicit simulated server latency; retry protocol still runs normally.
  await new Promise(ok=>setTimeout(ok,8));
  const {op,arg}=req.postDataJSON();let value;
  switch(op){
   case 'head':value={revision,delta:revision===arg.known?{}:{manifest:JSON.stringify(manifest)}};break;
   case 'focus':{if(Object.keys(arg.changes).length){if(arg.known!==focusRev){value={accepted:false,revision:focusRev};break}Object.assign(focusEvents,arg.changes);focusRev++;if(startTime&&serverFocusMs===null)serverFocusMs=Date.now()-startTime}value={accepted:true,revision:focusRev,delta:arg.known===focusRev?{}:{...focusEvents}};break}
   case 'put':blocks.set(arg.id,arg.body);value={id:arg.id};break;
   case 'get':value={body:blocks.get(arg.id)};break;
   case 'commit':{if(arg.known!==revision){value={accepted:false,revision};break}manifest=arg.ids;revision++;if(startTime&&serverCommitMs===null)serverCommitMs=Date.now()-startTime;value={accepted:true,revision};break}
   default:throw Error(op)
  }
  await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},contentType:'application/json',body:JSON.stringify(value)});
 });
 await context.addInitScript(({seed,origin})=>{
  if(location.origin!==origin)return;
  // Fake provider identity with unverified JWT signature: no request leaves test network.
  const user={id:'qa-scroll-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
  window.mentorAuth={getSession:async()=>({data:{user,session:{token}}}),token:async()=>({data:{token}})};
  window.qaOnline=!localStorage.getItem('qa-offline');Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.qaOnline});
  if(!localStorage.getItem('qa-seeded')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','1');localStorage.setItem('estudos-comemoracoes','off')}
 },{seed,origin});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const ready=()=>page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
 await page.goto(origin);await ready();await page.evaluate(()=>studyCheckpointQueue);await page.evaluate(()=>{smallSet('mentor-connected-v1','yes');smallSet('mentor-connected-owner-v1','qa-scroll-owner');smallSet('qa-offline','1')});
 await page.reload();await ready();
 await page.locator('.navGroup [data-act="nav"][data-id="Assuntos"]').click();
 if(running){await page.locator('[data-act="timerToggle"]').click();await page.evaluate(()=>studyQueue)}
 await page.evaluate(()=>document.querySelectorAll('details[data-subject-group]').forEach(d=>d.open=true));
 const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.QA_CPU||4)});await page.waitForTimeout(600);
 await page.evaluate(()=>{window.qaMetrics={frames:[],long:[],scroll:0,scrolls:[],start:performance.now(),running:true};let last=performance.now();const m=window.qaMetrics;new PerformanceObserver(l=>m.long.push(...l.getEntries().map(x=>x.duration))).observe({type:'longtask',buffered:false});addEventListener('scroll',()=>{m.scroll++;m.scrolls.push(performance.now())},{passive:true});const loop=t=>{m.frames.push(t-last);last=t;if(m.running)requestAnimationFrame(loop)};requestAnimationFrame(loop)});
 const scrollEnd=await page.evaluate(()=>document.scrollingElement.scrollHeight-innerHeight);
 assert.ok(scrollEnd>1000,'scrollable screen');
 if(process.env.QA_PROFILE){await cdp.send('Profiler.enable');await cdp.send('Profiler.start')}
 const clockBefore=await page.evaluate(()=>document.querySelector('#focusClock')?.textContent||null);const t=Date.now();startTime=t;gate=false;openGate();await page.evaluate(()=>{window.qaOnline=true;window.dispatchEvent(new Event('online'))});
 let complete=false,syncMs;
 const receive=page.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.dataset.status==='ok',{},{timeout:90000}).then(()=>{complete=true;syncMs=Date.now()-t});
 // Real wheel input at cadence while the sync exchange completes, at least 2 s.
 let turn=1,wheels=0;
 while(Date.now()-t<2000){if(wheels%16===15)turn=-turn;await page.mouse.move(900,600);await page.mouse.wheel(0,turn*220);wheels++;await new Promise(ok=>setTimeout(ok,35));if(Date.now()-t>90000)throw Error('timeout')}
 const duration=Date.now()-t;const scrollFinished=await page.evaluate(()=>{const m=window.qaMetrics;return {long:m.long.slice(),frames:m.frames.slice(),scroll:m.scroll,clock:document.querySelector('#focusClock')?.textContent||null}});await receive;
 if(process.env.QA_PROFILE){const p=await cdp.send('Profiler.stop');fs.writeFileSync(process.env.QA_PROFILE,JSON.stringify(p.profile))}
 const metrics=await page.evaluate(()=>{const m=window.qaMetrics;m.running=false;return {long:m.long,frames:m.frames,scroll:m.scroll,scrolls:m.scrolls,scrollY,stop:performance.now(),timerMs:state.plans[0].timer.ms,cards:state.cards.length,topics:state.plans[0].ids.length,receipt:document.querySelector('#mentorSyncBadge')?.title}});
 assert.equal(metrics.timerMs,94000);assert.equal(metrics.cards,4415);assert.equal(metrics.topics,153);if(!running)assert.equal(JSON.parse(focusEvents[sessionId]).v.ms,94000);if(running){assert.ok(scrollFinished.clock&&clockBefore&&scrollFinished.clock!==clockBefore,'running clock advanced while scrolling');assert.ok(await page.evaluate(()=>state.plans[0].timer.since>0),'timer continues')} assert.ok(revision>0);assert.ok(metrics.scroll>0);assert.deepEqual(errors,[]);
 const rounded=x=>Math.round(x*10)/10;
 console.log(JSON.stringify({scenario:receiving?'receive':running?'running':'send',cpuThrottle:Number(process.env.QA_CPU||4),fixtureBytes:Buffer.byteLength(JSON.stringify(seed)),cards:metrics.cards,topics:metrics.topics,syncMs,serverCommitMs,serverFocusMs,syncAndMinScrollMs:duration,maxFrameMs:rounded(Math.max(...scrollFinished.frames)),maxLongTaskMs:rounded(Math.max(0,...scrollFinished.long)),longTasks:scrollFinished.long.map(rounded),maxFrameEntireSyncMs:rounded(Math.max(...metrics.frames)),maxLongTaskEntireSyncMs:rounded(Math.max(0,...metrics.long)),wheelEvents:wheels,scrollEvents:scrollFinished.scroll,clockBefore,clockAfterScroll:scrollFinished.clock,revision,focusRev,rpcCount,receipt:metrics.receipt,errors},null,2));
 await context.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
