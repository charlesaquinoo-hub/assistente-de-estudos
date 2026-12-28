'use strict';
// Reproduce a live version transition on a disposable localhost origin. No real accounts.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {execFileSync}=require('node:child_process'),os=require('node:os');
const root=path.join(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'mentor-cache-qa-'));
const versions=['7dcf2cf','b5fa9a1','cda6153','candidata'];
for(const tag of versions.slice(0,-1)){const dst=path.join(tmp,tag);fs.mkdirSync(dst);execFileSync('bash',['-c','git archive "$1" | tar -x -C "$2"','bash',tag,dst],{cwd:root})}
const oldInspector=execFileSync('git',['show','cda6153:conferir.html'],{cwd:root});
let served=versions[0],browser;
const requests=[];
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),base=served===versions.at(-1)?root:path.join(tmp,served),name=url.pathname.slice(1)||'index.html',file=path.resolve(base,name);
 if(name==='conferir-antigo-qa.html'){requests.push([served,url.pathname,url.search]);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(oldInspector)}
 if(!file.startsWith(base+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 requests.push([served,url.pathname,url.search]);res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css':name.endsWith('.webmanifest')?'application/manifest+json':'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)
});
const topic={id:'qa',name:'Tema fictício',subject:'Contabilidade Geral',group:'Contabilidade Geral',inc:null,source:'Teste'};
const goal={name:'Objetivo fictício',own:true,ids:['qa'],localIds:['qa'],weights:{'Contabilidade Geral':1},ref:'Teste',capacity:{auto:false,minutes:Array(7).fill(60),block:30}};
const seed={topics:[topic],plans:[goal],active:0,onboarded:true,logs:[],notes:[],cards:[]};
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:1100,height:900},serviceWorkers:'allow',timezoneId:'America/Sao_Paulo'}),errors=[];
 await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await c.addInitScript(({origin,seed})=>{if(location.origin===origin&&!localStorage.getItem('qa-seeded')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','yes')}},{origin,seed});
 const attach=async()=>{const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());return p};
 const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert,{},{timeout:30000});
 const waitAsync=async(p,fn,arg)=>{const until=Date.now()+30000;while(Date.now()<until){if(await p.evaluate(fn,arg))return;await new Promise(r=>setTimeout(r,100))}throw Error('Service worker não atingiu o estado esperado')};
 const workerState=p=>p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();return {shell:document.querySelector('script[src*="mentor.js"]').getAttribute('src'),current:!!navigator.serviceWorker.controller,waiting:!!reg?.waiting,caches:await caches.keys(),identity:typeof scoreCheck==='function'}});
 const anchor=await attach();await anchor.goto(origin);await ready(anchor);await anchor.evaluate(()=>navigator.serviceWorker.ready);await anchor.reload();await ready(anchor);await anchor.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const p=await attach();await p.goto(origin);await ready(p);const old=await workerState(p);assert.match(old.shell,/20261226-s94/);
 // Use the visible timer controls in old app; synthetic elapsed 94 s.
 await p.locator('.navGroup [data-act="nav"][data-id="Assuntos"]').click();const group=p.locator('details[data-subject-group]').first();if(!await group.evaluate(d=>d.open))await group.locator('summary').click();
 await p.locator('[data-act=focus][data-id=qa]').click();await p.evaluate(()=>{plan().timer.since=Date.now()-94000});await p.getByRole('button',{name:'Pausar',exact:true}).click();await p.evaluate(()=>studyQueue);
 const paused=await p.evaluate(()=>structuredClone(plan().timer));assert.ok(paused.ms>=94000&&paused.ms<96000);
 const proofs=[];
 for(const version of versions.slice(1)){
  served=version;await p.reload();await ready(p);
  const view=await workerState(p),timer=await p.evaluate(()=>structuredClone(plan().timer));assert.equal(timer.sessionId,paused.sessionId);assert.equal(timer.ms,paused.ms);
  if(version==='b5fa9a1')assert.match(view.shell,/20261228-q1/);else assert.equal(view.identity,true);
  await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
  const expected=fs.readFileSync(path.join(version===versions.at(-1)?root:path.join(tmp,version),'sw.js'),'utf8').match(/const VERSION='([^']+)'/)[1];
  await waitAsync(p,async expected=>{const r=await navigator.serviceWorker.getRegistration();return !!r?.waiting&&!r.installing&&(await caches.keys()).includes(expected)},expected);
  proofs.push({online:version,view,timerMs:timer.ms});
 }
 // New additive score metadata survives an old write, but the old UI does not
 // understand the suspension; this is a concrete compatibility limitation.
 const held=await p.evaluate(async()=>{const now=Date.now(),eventId=crypto.randomUUID(),sid='manual:'+eventId,row={id:'qa',n:30,ok:26,fresh:true,time:now,createdAt:now,scoreVersion:1,eventId,deviceId:'qa',sessionId:sid,subject:'Contabilidade Geral',topicName:'Tema fictício',origin:'manual',activity:{session:sid,topic:'qa',subject:'Contabilidade Geral',name:'Tema fictício',origin:'manual'}};state.logs.push(row);state.scoreActions=[{id:crypto.randomUUID(),at:now,reason:'Suspensão fictícia',row}];await persist(true);return {row,action:state.scoreActions[0],visible:Mentor.planLogs(plan()).length}});assert.equal(held.visible,0);
 // Older cached shell may legitimately boot offline while old tab still holds its worker.
 await c.setOffline(true);await p.reload();await ready(p);const offline=await workerState(p);assert.match(offline.shell,/20261226-s94/);assert.equal(offline.identity,false);assert.equal(await p.evaluate(()=>Mentor.planLogs(plan()).length),1);assert.deepEqual(await p.evaluate(()=>state.logs[0]),held.row);
 assert.deepEqual(await p.evaluate(()=>[plan().timer.sessionId,plan().timer.ms,!!plan().timer.since]),[paused.sessionId,paused.ms,false]);
 // The same old session may be resumed (pause controls are local); no reset/storage clearing.
 await p.locator('.navGroup [data-act="nav"][data-id="Hoje"]').click();await p.getByRole('button',{name:'Retomar',exact:true}).click();await p.evaluate(()=>{plan().timer.since=Date.now()-2000});await p.getByRole('button',{name:'Pausar',exact:true}).click();await p.evaluate(()=>studyQueue);
 const after=await p.evaluate(()=>structuredClone(plan().timer));assert.equal(after.sessionId,paused.sessionId);assert.ok(after.ms>paused.ms);
 await c.setOffline(false);await anchor.close();await p.close();
 // Wait for worker activation after all previous clients close; check new cache and preservation.
 const next=await attach();await next.goto(origin);await ready(next);const candidateCache=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const VERSION='([^']+)'/)[1];await waitAsync(next,async expected=>{const r=await navigator.serviceWorker.getRegistration();return !!r?.active&&!r.installing&&!r.waiting&&(await caches.keys()).filter(k=>k.startsWith('assistente-estudos-shell-')).join('')===expected},candidateCache);const updated=await workerState(next);assert.equal(updated.identity,true);assert.deepEqual(await next.evaluate(()=>[state.logs[0],state.scoreActions[0],Mentor.planLogs(plan()).length]),[held.row,held.action,0]);
 assert.deepEqual(await next.evaluate(()=>[plan().timer.sessionId,plan().timer.ms]),[after.sessionId,after.ms]);
 // Add synthetic raw result rows and bindings that demonstrate inspector ambiguity.
 const raw=await next.evaluate(async()=>{
  const now=Date.now(),old=structuredClone(plan());old.name='Outro objetivo fictício';old.edital={bindings:{qa:{name:'Outro tema',subject:'Legislação Tributária',group:'Legislação Tributária'}}};old.weights={'Legislação Tributária':1};delete old.timer;state.plans.push(old);
  state.logs.push({id:'qa',n:35,ok:28,time:now-1000,fresh:true},{id:'qa',n:30,ok:27,time:now,fresh:true,subject:'Legislação Tributária',topicName:'Outro tema',origin:'manual'});
  await persist(true);await studyQueue;
  return {row:await dbRead(),rev:studyRev}
 });
 await next.close();
 const priorInspector=await attach();await priorInspector.goto(origin+'/conferir-antigo-qa.html');await priorInspector.getByText('Histórico local',{exact:true}).waitFor();const wrong=await priorInspector.locator('body').innerText();assert.match(wrong,/28\/35 · Contabilidade Geral/);assert.doesNotMatch(wrong,/Matéria\/assunto ambíguos/);await priorInspector.close();
 const inspector=await attach(),startReq=requests.length,external=[];inspector.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url())});
 await inspector.goto(origin+'/conferir.html');await inspector.getByText('Histórico local',{exact:true}).waitFor();
 const text=await inspector.locator('body').innerText();assert.match(text,/Matéria\/assunto ambíguos/);assert.match(text,/Legislação Tributária · Outro tema/);assert.match(text,/Identidade gravada no lançamento/);assert.match(text,/Sem recibo local; não confirma sincronização/);
 await inspector.getByText(/Cronômetros e sessões registradas/).click();assert.match(await inspector.locator('body').innerText(),/Pausada/);
 const beforeAfter=await inspector.evaluate(async()=>{const db=await new Promise((ok,no)=>{const q=indexedDB.open('assistente-estudos-local-v2');q.onsuccess=()=>ok(q.result);q.onerror=no});return await read(db,'history')});
 assert.deepEqual(beforeAfter,raw.row);assert.deepEqual(requests.slice(startReq).filter(x=>x[1].includes('rpc')),[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({old,proofs,offline,updated,pausedMs:paused.ms,afterMs:after.ms,compatibility:'nova suspensão invisível nas métricas cda, visível no shell antigo; metadados preservados na gravação antiga e retomada cda',inspector:'base errava rótulo 28/35; candidata declara ambiguidade e identidade gravada; pausa; histórico intocado, nenhum RPC',requests:requests.slice(startReq),errors},null,2));assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close();fs.rmSync(tmp,{recursive:true,force:true})});
