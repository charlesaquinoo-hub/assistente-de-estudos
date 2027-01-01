'use strict';
// Actual old/new workers and HTML on disposable localhost, no external accounts.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright');
const root=path.join(__dirname,'..');
const previous=process.env.QA_SHELL_PREVIOUS==='1';
const timerPrevious=process.env.QA_SHELL_PREVIOUS_TIMER==='1';
const chainPrevious=process.env.QA_SHELL_PREVIOUS_CHAIN==='1';
const legacyPrevious=process.env.QA_SHELL_PREVIOUS_LEGACY==='1';
const isolatedPrevious=process.env.QA_SHELL_PREVIOUS_ISOLATED==='1',canonicalPrevious=process.env.QA_SHELL_PREVIOUS_CANONICAL==='1';
const legacy=canonicalPrevious?'51267b552058ad2257b2c75aef4a2774a7d5555c':isolatedPrevious?'0fa7b3210db514d0518a82e7232afcfeb8c9e1d8':legacyPrevious?'3379d7a80c9c6a400804b7be633d083551270925':chainPrevious?'7567df9aa9b58800fdf309b9a0cebf6839409f2a':timerPrevious?'a18cde8f1eb8a238b56ee00b8b2379b2944fbf0a':previous?'cbc4fc2f481cba610822113aa71a1c5de16e08cf':'8d3f24c6c70d4a3b9ad30f55a47bc0d10cce18f3';
const old=Object.fromEntries(['index.html','sw.js','mentor.js','study-review.js'].map(f=>[f,execFileSync('git',['show',legacy+':'+f],{cwd:root,maxBuffer:20*1024*1024})]));
const oldVersion=canonicalPrevious?'assistente-estudos-shell-20261231-week-canonical1':isolatedPrevious?'assistente-estudos-shell-20261230-isolated-review1':legacyPrevious?'assistente-estudos-shell-20261230-week-legacy-proof1':chainPrevious?'assistente-estudos-shell-20261230-chain-proof1':timerPrevious?'assistente-estudos-shell-20261230-timer-proof1':previous?'assistente-estudos-shell-20261230-combine-proof1':'assistente-estudos-shell-20261230-diagnostic1',newVersion=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const VERSION='([^']+)'/)[1];
let offered='old',broken=false,browser;
const reqs=[];
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),name=u.pathname.slice(1)||'index.html',file=path.resolve(root,name);
 reqs.push({name,query:u.search,offered,broken});
 if(broken&&name==='icon-512.png'){res.writeHead(503);return res.end('synthetic failure')}
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});
 if(offered==='old'&&old[name])return res.end(old[name]);
 if(['mentor.js','study-review.js'].includes(name)&&!u.search.includes('20270101-denominator1'))return res.end(old[name]);
 fs.createReadStream(file).pipe(res)
});
const topics=Array.from({length:766},(_,i)=>({id:'qa-'+i,name:'Tema fictício '+i,subject:'Matéria fictícia',group:'Matéria fictícia',inc:null,source:'Teste'}));
const ids=topics.map(t=>t.id);
const plan={name:'Objetivo fictício',own:true,ids,localIds:ids,weights:{'Matéria fictícia':1},ref:'Teste',capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.map((id,i)=>[id,i<9?2:0]))};
const seed={topics,plans:[plan],active:0,onboarded:true,logs:[{id:ids[0],n:138,ok:121,time:Date.now()-20000,fresh:true},{id:ids[1],n:20,ok:15,time:Date.now()-10000,fresh:true}],notes:[],cards:[],myQuestions:['q-a','q-b'].map(id=>({id,topic:ids[0],q:'Pergunta '+id,why:'Teste',answers:['Correta','Errada'],quizOnly:true}))};
if(isolatedPrevious||canonicalPrevious){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 const w={start:day,sig:JSON.stringify(['week23-revisoes',false]),days:Array.from({length:7},(_,i)=>({date:new Date(Date.parse(day+'T12:00Z')+i*86400000).toISOString().slice(0,10),slots:[{id:ids[10],min:30,done:i===0}]})),offers:[],backlog:[]};
 plan.week=w;
 const other=structuredClone(w);other.days[0].slots[0].done=false;
 const payload={group:'week',identity:[{name:plan.name,ids:plan.ids}],base:{root:{},plans:[{week:w}]},alternatives:[{root:{},plans:[{week:w}]},{root:{},plans:[{week:other}]}]};
 seed.syncReviews=[{id:require('node:crypto').createHash('sha256').update(JSON.stringify(payload)).digest('hex'),kind:'capture',payload,provisional:0}];
 if(canonicalPrevious){
  const chosen=seed.syncReviews[0],capture=p=>({id:require('node:crypto').createHash('sha256').update(JSON.stringify(p)).digest('hex'),kind:'capture',payload:p,provisional:0});
  const repeated=structuredClone(payload);repeated.alternatives[0].plans[0].week.days[2].slots[0].min=55;
  const future=structuredClone(w);future.days[3].slots[0].min=70;
  seed.syncReviews.push({id:'00000000-0000-4000-8000-000000000042',kind:'decision',captureId:chosen.id,parents:[],action:'apply',before:payload.alternatives[1],after:payload.alternatives[0]},capture(repeated),capture({...payload,alternatives:[payload.alternatives[0],{root:{},plans:[{week:future}]}]}));
 }

}

(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:395,height:850},isMobile:true,hasTouch:true,serviceWorkers:'allow',timezoneId:'America/Sao_Paulo'}),errors=[];
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await c.addInitScript(({origin,seed})=>{
  if(location.origin!==origin)return;
  sessionStorage.setItem('qa-loads',String(Number(sessionStorage.getItem('qa-loads')||0)+1));
  const update=ServiceWorkerRegistration.prototype.update;
  ServiceWorkerRegistration.prototype.update=function(...args){
   sessionStorage.setItem('qa-updates',String(Number(sessionStorage.getItem('qa-updates')||0)+1));
   return update.apply(this,args)
  };
  if(!localStorage.getItem('qa-seeded')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','yes')}
 },{origin,seed});
 const attach=async()=>{const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());return p};
 const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert,{},{timeout:45000});
 const poll=async(p,fn,arg,timeout=45000)=>{const end=Date.now()+timeout;while(Date.now()<end){try{if(await p.evaluate(fn,arg))return}catch{}await new Promise(r=>setTimeout(r,150))}throw Error('Expected service worker state not reached')};
 const cachesAre=async p=>p.evaluate(async()=> (await caches.keys()).filter(k=>k.startsWith('assistente-estudos-shell-')).sort());
 const read=async p=>p.evaluate(()=>dbRead());
 const p=await attach();await p.goto(origin);await ready(p);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
 assert.deepEqual(await cachesAre(p),[oldVersion]);
 // Preserve a real IndexedDB record created by the old shell, including two actual quiz answers.
 await p.locator('.studyMobileNav [data-act="nav"][data-id="Praticar"]').click();
 await p.getByRole('button',{name:'Jogar rodada mista'}).click();
 for(let i=0;i<2;i++){await p.locator('button[data-act="quizPick"]').filter({hasText:'Correta'}).click();await p.locator('button[data-act="quizNext"]').click()}
 await p.evaluate(()=>studyQueue);
 const baseline=await read(p);
 assert.equal(baseline.state.plans[0].quizHistory.length,1);
 assert.equal(baseline.state.plans[0].quizHistory[0].total,2);
 assert.equal(baseline.state.plans[0].quizHistory[0].ok,2);
 assert.equal(baseline.state.plans[0].ids.length,766);
 assert.equal(Object.values(baseline.state.plans[0].stages).filter(x=>x===2).length,9);
 assert.deepEqual(baseline.state.logs.map(x=>[x.ok,x.n]),[[121,138],[15,20]]);
 const initialLoads=await p.evaluate(()=>Number(sessionStorage.getItem('qa-loads')));
 offered='new';broken=true;
 // Candidate install fails; old worker and its offline shell remain usable.
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update().catch(()=>{})});
 await poll(p,async()=>{const r=await navigator.serviceWorker.getRegistration();return !r.installing&&!r.waiting});
 assert.ok((await cachesAre(p)).includes(oldVersion));
 assert.ok(reqs.some(r=>r.name==='icon-512.png'&&r.broken),'asset failure was exercised');
 await c.setOffline(true);await p.reload();await ready(p);
 assert.equal(await p.locator('#shellUpdater').count(),(previous||timerPrevious||chainPrevious||legacyPrevious||isolatedPrevious||canonicalPrevious)?1:0,'old shell offline fallback after failed install');
 assert.deepEqual((await read(p)).state,baseline.state);
 // The preceding released updater can activate on the online event when
 // this old page is the only fresh window. Hold an actual app busy veto
 // in this fixture so we deterministically exercise the waiting/second-window path.
 if(previous||timerPrevious||chainPrevious||legacyPrevious||isolatedPrevious||canonicalPrevious)await p.evaluate(()=>{studyReplacementBusy=true});
 broken=false;await c.setOffline(false);
 // Old document can find the waiting worker but cannot command activation.
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
 await poll(p,async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
 const anchor=await attach();await anchor.goto(origin+'/?atualizar=qa');await ready(anchor);
 // New online index now runs under the legacy worker. Multiple tabs veto activation.
 assert.equal(await anchor.locator('#shellUpdater').count(),1);
 await anchor.waitForTimeout(1500);
 assert.ok(await anchor.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting));
 assert.ok((await cachesAre(anchor)).includes(oldVersion));
 await anchor.evaluate(()=>{studyReplacementBusy=true});
 await p.close();
 await anchor.bringToFront();await anchor.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await anchor.waitForTimeout(1200);
 assert.ok(await anchor.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting),'busy local transaction must veto activation');
 assert.equal(await anchor.evaluate(()=>Number(sessionStorage.getItem('qa-loads'))),1);
 await anchor.evaluate(()=>{studyReplacementBusy=false});
 // Focus event, no user input or live session, now single client. Waiting worker can activate.
 await anchor.bringToFront();await anchor.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await poll(anchor,async version=>{
  const r=await navigator.serviceWorker.getRegistration();
  return !!r?.active&&!r.waiting&&!r.installing&&(await caches.keys()).filter(k=>k.startsWith('assistente-estudos-shell-')).join('')===version&&sessionStorage.getItem('estudos.shell.reload.v1')===version&&Number(sessionStorage.getItem('qa-loads'))===2
 },newVersion,65000);
 await ready(anchor);assert.deepEqual((await read(anchor)).state,baseline.state);
 // Bursts of resume events must not reload twice or update the network repeatedly.
 await anchor.waitForFunction(()=>Number(sessionStorage.getItem('qa-updates'))>=2);
 const before=await anchor.evaluate(()=>Number(sessionStorage.getItem('qa-updates')));
 await anchor.evaluate(()=>{for(let i=0;i<8;i++){window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('online'))}});
 await anchor.waitForTimeout(1500);
 assert.equal(await anchor.evaluate(()=>Number(sessionStorage.getItem('qa-loads'))),2);
 const explicitChecksAfterBurst=await anchor.evaluate(()=>Number(sessionStorage.getItem('qa-updates')))-before;
 assert.equal(explicitChecksAfterBurst,0);
 assert.deepEqual(await cachesAre(anchor),[newVersion]);
 // New shell works offline and its reload guard does not loop.
 await c.setOffline(true);await anchor.reload();await ready(anchor);
 assert.equal(await anchor.locator('#shellUpdater').count(),1);
 assert.deepEqual((await read(anchor)).state,baseline.state);
 assert.equal(await anchor.evaluate(()=>Number(sessionStorage.getItem('qa-loads'))),3);
 assert.deepEqual(errors,[]);
 if(isolatedPrevious||canonicalPrevious){
  await anchor.locator('.studyMobileNav [data-act="navMore"]').click();
  await anchor.locator('#studyMoreDialog [data-act="nav"][data-id="Semana"]').click();
  assert.ok(await anchor.locator('#weekReviewNotice').isVisible());
  if(canonicalPrevious){
   assert.equal(await anchor.evaluate(()=>syncReviewPending(state).length),0);
   assert.equal(await anchor.locator('#weekReviewNotice [data-act="syncReviewOpen"]').count(),0);
   assert.equal(await anchor.locator('#weekReviewNotice [data-act="syncReviewUndo"]').count(),1);
  }
  const actual=await anchor.evaluate(()=>({week:plan().week,archive:state.syncReviews}));
  assert.deepEqual(actual.week,baseline.state.plans[0].week);assert.deepEqual(actual.archive,baseline.state.syncReviews);
 }
 console.log(JSON.stringify({test:(canonicalPrevious?'51267b5 week-canonical1 chosen + repeated planning':isolatedPrevious?'0fa7b32 isolated-review1':legacyPrevious?'3379d7a week-legacy-proof1':chainPrevious?'7567df9 chain-proof1':timerPrevious?'a18cde8 timer-proof1':previous?'cbc4fc2 combine-proof1':'legacy diagnostic1')+' > failed install > offline legacy > waiting with old tab > new active, exactly one automatic navigation > offline new',initialLoads,autoLoads:1,counts:[9,766,121,138,15,20,2],explicitChecksAfterBurst,errors},null,2));
 await c.close()
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
