#!/usr/bin/env node
'use strict';
// Real application and Chromium. Entire Auth, DB and remote network simulated.
// QA_ROOT points at the checkout to test. No real accounts or production requests.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{chromium}=require('playwright');
const root=path.resolve(process.env.QA_ROOT||path.join(__dirname,'..')),latency=Number(process.env.QA_LATENCY_MS||180),archiveCount=Number(process.env.QA_ARCHIVE_COUNT||60);
const now=Date.now(),date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(now));
const topics=Array.from({length:766},(_,i)=>({id:'t'+i,name:i===20?'Direitos fundamentais fictícios':'Assunto fictício '+i,subject:i===20?'Direito Constitucional':'Matéria '+Math.floor(i/60),group:i===20?'Direito Constitucional':'Matéria '+Math.floor(i/60),inc:null,source:'Amostra fictícia'}));
const ids=topics.map(t=>t.id),owner={name:'Objetivo fictício',own:true,ids,localIds:ids,weights:Object.fromEntries(topics.map(t=>[t.group,1])),ref:'Dados fictícios',capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.slice(0,9).map(i=>[i,2])),focusHistory:[{id:'t0',date,ms:94000,ended:now-120000,sessionId:'e0fd9358-5b28-46ea-9139-035ee2461dc3'}],quizHistory:[{ids:['q-a','q-b'],missed:[],form:0,total:2,ok:2}]};
const seed={topics,plans:[owner],active:0,onboarded:true,logs:[{id:'t0',time:now-30000,n:138,ok:121,fresh:true},{id:'t1',time:now-20000,n:20,ok:15,fresh:true}],notes:[],myQuestions:['q-a','q-b'].map(id=>({id,topic:ids[0],q:'Questão '+id,why:'Teste',answers:['Correta','Errada'],quizOnly:true})),cards:Array.from({length:8509},(_,i)=>({id:ids[i%ids.length],q:'Pergunta fictícia '+i+' '+('ABC '.repeat(8)),a:'Resposta fictícia '+i+' '+('XYZ '.repeat(8)),due:now+20*86400000,step:0})),syncReviews:[]};
const identity=[{name:owner.name,ids:owner.ids}],week=(i,side)=>({start:date,sig:JSON.stringify(['week23-revisoes',i,side]),days:Array.from({length:7},(_,di)=>({date:new Date(Date.parse(date+'T12:00Z')+di*86400000).toISOString().slice(0,10),slots:Array.from({length:3},(_,si)=>({id:ids[(i+di+si+side)%ids.length],min:30+side,done:di===0&&si===0&&side===0,activity:'theory'}))})),offers:[],backlog:[]});
const slice=w=>({root:{},plans:[{week:w}]});
for(let i=0;i<archiveCount;i++){
 const payload={group:'week',identity,base:slice(week(i,0)),alternatives:[slice(week(i,1)),slice(week(i,2))]},id=crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
 seed.syncReviews.push({id,kind:'capture',payload,provisional:0},{id:'qa-decision-'+i,kind:'decision',captureId:id,parents:[],action:'apply',before:payload.base,after:payload.alternatives[0]});
}
seed.syncReviews.sort((a,b)=>a.id<b.id?-1:1);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,u.pathname.slice(1)||'index.html');if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)});
let browser;const errors=[],timeline=[],results=[];let phase='setup',revision=0,manifest=[],focusRev=0,focusEvents={},blocks=new Map(),inFlightPuts=0,faults=0,commitsWhileFaultBatch=0;
const nap=ms=>new Promise(ok=>setTimeout(ok,ms));
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 async function setup(name,initial=seed){
  const c=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block',timezoneId:'America/Sao_Paulo'});
  await c.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());if(u.origin===origin)return route.continue();if(!u.pathname.endsWith('/rpc/mentor_sync94'))return route.abort();
   assert.equal(req.method(),'POST');const {op,arg}=req.postDataJSON(),row={stage:phase,device:name,op,requestBytes:Buffer.byteLength(req.postData()),finished:false,at:Date.now()};timeline.push(row);if(op==='put'){inFlightPuts++;row.concurrentPuts=inFlightPuts}
   await nap(latency);let response;
   switch(op){
    case 'head':response={revision,delta:revision===arg.known?{}:{manifest:JSON.stringify(manifest)}};break;
    case 'focus':if(Object.keys(arg.changes).length){if(arg.known!==focusRev){response={accepted:false,revision:focusRev};break}Object.assign(focusEvents,arg.changes);focusRev++;}response={accepted:true,revision:focusRev,delta:arg.known===focusRev?{}:{...focusEvents}};break;
    case 'put':{
     assert.equal(crypto.createHash('sha256').update(arg.body).digest('hex'),arg.id,'put body hash');if(blocks.has(arg.id))assert.equal(blocks.get(arg.id),arg.body,'immutable block content');
     if(process.env.QA_PUT_FAIL&&!faults){faults++;row.failed=true;row.responseBytes=2;inFlightPuts--;await route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},contentType:'application/json',body:'{}'});row.finished=true;return}
     blocks.set(arg.id,arg.body);response={id:arg.id};break;
    }
    case 'get':response={body:blocks.get(arg.id)};break;
    case 'commit':if(process.env.QA_TRACE_COMMIT&&manifest.length){
      const unpack=ids=>{let out={},chunks=[];const flush=()=>{if(chunks.length)Object.assign(out,JSON.parse(require('node:zlib').gunzipSync(Buffer.concat(chunks))));chunks=[]};for(const id of ids){const b=blocks.get(id);if(b[0]==='s')flush();chunks.push(Buffer.from(b.slice(1),'base64'))}flush();return out};
      const prior=unpack(manifest),next=unpack(arg.ids);const keys=Object.keys({...prior,...next}).filter(k=>prior[k]!==next[k]);console.log('TRACE commit',phase,name,revision,keys);
      if(keys.includes('root'))console.log('TRACE root',JSON.stringify([JSON.parse(prior.root),JSON.parse(next.root)]).slice(0,600));
      for(const k of keys.filter(k=>k.startsWith('a/plans/'))){const a=JSON.parse(prior[k]),b=JSON.parse(next[k]);console.log('TRACE plan',Object.keys({...a,...b}).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])))}
     }assert.ok(arg.ids.every(id=>blocks.has(id)),'manifest refers only to verified stored blocks');if(inFlightPuts>0)commitsWhileFaultBatch++;if(arg.known!==revision){response={accepted:false,revision};break}manifest=arg.ids;revision++;response={accepted:true,revision};break;
    default:throw Error(op)
   }
   const body=JSON.stringify(response);row.responseBytes=Buffer.byteLength(body);if(op==='put')inFlightPuts--;
   await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},contentType:'application/json',body});row.finished=true;
  });
  await c.addInitScript(({origin,seed})=>{
   if(location.origin!==origin)return;
   const user={id:'qa-latency-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
   window.qaOnline=false;Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.qaOnline});
   window.mentorAuth={getSession:async()=>({data:{user,session:{token}}}),token:async()=>({data:{token}})};
   if(!localStorage.getItem('qa-seeded')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','1');localStorage.setItem('estudos-comemoracoes','off');localStorage.setItem('mentor-connected-v1','yes');localStorage.setItem('mentor-connected-owner-v1',user.id)}
  },{origin,seed:initial});
  const p=await c.newPage();const openedAt=Date.now();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>{errors.push('unexpected dialog '+d.message());void d.dismiss()});
  await p.goto(origin);await p.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert,{},{timeout:30000});
  const readyMs=Date.now()-openedAt;await p.evaluate(()=>studyCheckpointQueue);const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.QA_CPU||4)});
  return {c,p,name,readyMs};
 }
 const online=(d,v)=>d.p.evaluate(v=>{window.qaOnline=v;window.dispatchEvent(new Event(v?'online':'offline'))},v);
 const synced=async(d,minRevision=Math.max(1,revision))=>{const until=Date.now()+45000;while(Date.now()<until){const ok=await d.p.evaluate(async min=>document.querySelector('#mentorSyncBadge')?.dataset.status==='ok'&&mentorCloud.shellIdle()&&!pendingWrites&&!studyReplacementBusy&&(await studyCheckpointRead('mentor.neon.s94.cursor'))?.history>=min,minRevision);if(ok)return;await nap(50)}throw Error('Timed out waiting for verified sync: '+d.name+' '+await d.p.locator('#mentorSyncBadge').innerText())};
 async function stage(name,limit,task){
  phase=name;const first=timeline.length,t0=Date.now(),startRev=revision;await task();const durationMs=Date.now()-t0;
  const calls=timeline.slice(first).filter(r=>r.stage===name),byOp={};for(const r of calls){const s=byOp[r.op]??=( {requests:0,requestBytes:0,responseBytes:0});s.requests++;s.requestBytes+=r.requestBytes;s.responseBytes+=r.responseBytes||0}
  const report={phase:name,durationMs,limitMs:limit,requests:calls.length,requestBytes:calls.reduce((a,r)=>a+r.requestBytes,0),responseBytes:calls.reduce((a,r)=>a+(r.responseBytes||0),0),commits:revision-startRev,peakConcurrentPuts:Math.max(0,...calls.map(r=>r.concurrentPuts||0)),byOp};
  results.push(report);console.log(JSON.stringify(report));assert.ok(durationMs<=limit,name+' exceeded '+limit+' ms: '+durationMs);return report
 }
 const A=await setup('A');
 const coldUpload=await stage('cold-upload',30000,async()=>{await online(A,true);await synced(A)});assert.equal(coldUpload.commits,1);if(process.env.QA_EXPECT_PARALLEL_PUTS){assert.ok(coldUpload.peakConcurrentPuts>1);assert.ok(coldUpload.peakConcurrentPuts<=4)}
 const B=await setup('B',await A.p.evaluate(()=>structuredClone(state)));
 const coldReceive=await stage('cold-receive',30000,async()=>{await online(B,true);await synced(B)});if(process.env.QA_EXPECT_REUSE_ROOT)assert.equal(coldReceive.commits,0,'a read of identical facts must not generate a root-order CAS');
 // A genuinely empty authenticated device has no history to display yet.
 // Independently measure first local UI readiness and its full verified read.
 await online(A,false);await online(B,false);
 const blank={topics:[],plans:[{name:'Configure seu objetivo',ids:[],weights:{},ref:'',own:true,setupOnly:true}],active:0,logs:[],cards:[]};
 let C;const firstOpen=await stage('cold-blank-open',30000,async()=>{
  C=await setup('C',blank);await online(C,true);await C.p.waitForFunction(()=>state.cards.length===8509&&plan().ids.length===766,{},{timeout:25000});await synced(C);
 });
 if(process.env.QA_EXPECT_REUSE_ROOT)assert.equal(firstOpen.commits,0,'a new device reads existing facts rather than replacing them');
 assert.deepEqual(await C.p.evaluate(()=>({cards:state.cards.length,topics:plan().ids.length,logs:state.logs,focus:plan().focusHistory,quiz:plan().quizHistory})),await A.p.evaluate(()=>({cards:state.cards.length,topics:plan().ids.length,logs:state.logs,focus:plan().focusHistory,quiz:plan().quizHistory})));
 console.log(JSON.stringify({phase:'first-local-editable-ui',durationMs:C.readyMs}));
 await C.c.close();await online(A,true);
 // Leave only A online to count its unchanged check and exact body sizes.
 await online(B,false);await A.p.evaluate(()=>window.dispatchEvent(new Event('focus')));await synced(A);
 await stage('warm-focus',7500,async()=>{
  const before=timeline.length;await A.p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  const until=Date.now()+7000;while(!timeline.slice(before).some(x=>x.device==='A'&&x.op==='head'&&x.finished)&&Date.now()<until)await nap(25);
  assert.ok(timeline.slice(before).some(x=>x.device==='A'&&x.op==='head'&&x.finished),'authenticated head was checked');await synced(A);
 });
 const warm=results.at(-1);assert.equal(warm.commits,0);assert.equal(warm.byOp.put,undefined);assert.equal(warm.byOp.get,undefined);
 const future=await stage('future-cache-view',15000,async()=>{
  await A.p.locator('.navGroup [data-act="nav"][data-id="Hoje"]').click();await A.p.evaluate(()=>studyQueue);
  await A.p.waitForFunction(async()=>{const cursor=await studyCheckpointRead('mentor.neon.s94.cursor');return !pendingWrites&&mentorCloud.shellIdle()&&cursor?.rev===studyRev&&document.querySelector('#mentorSyncBadge')?.dataset.status==='ok'},{},{timeout:15000});
 });
 if(process.env.QA_EXPECT_REUSE_ROOT){assert.equal(future.commits,0,'viewing derived Week/Today must not create a bank revision');assert.equal(future.byOp.put,undefined)}

 // Both devices will receive the same newly registered factual time, once.
 const before=await A.p.evaluate(()=>({archive:state.syncReviews,logs:state.logs,quiz:plan().quizHistory,focus:plan().focusHistory,cards:state.cards.length,completed:plan().ids.filter(id=>plan().stages?.[id]===2).length,total:plan().ids.length}));
 await A.p.locator('[data-act="manualStudy"]').first().click();const form=A.p.locator('dialog form');await form.locator('[name="topic"]').selectOption('t20');await form.locator('[name="minutes"]').fill('5');
 await stage('warm-study-upload',15000,async()=>{const nextRev=revision+1;await form.getByRole('button',{name:'Salvar',exact:true}).click();await A.p.waitForFunction(()=>plan().focusHistory.some(f=>f.id==='t20'&&f.manualId));await synced(A,nextRev)});
 const session=await A.p.evaluate(()=>plan().focusHistory.find(f=>f.id==='t20'&&f.manualId));assert.equal(session.ms,300000);
 await stage('warm-study-receive',15000,async()=>{await online(B,true);await B.p.waitForFunction(id=>plan().focusHistory.some(f=>f.manualId===id),session.manualId,{timeout:25000});await synced(B)});
 for(const d of [A,B]){
  const actual=await d.p.evaluate(()=>({archive:state.syncReviews,logs:state.logs,quiz:plan().quizHistory,focus:plan().focusHistory,cards:state.cards.length,completed:plan().ids.filter(id=>plan().stages?.[id]===2).length,total:plan().ids.length}));
  assert.deepEqual(actual.archive,before.archive);assert.deepEqual(actual.logs,before.logs);assert.deepEqual(actual.quiz,before.quiz);assert.equal(actual.cards,before.cards);assert.equal(actual.completed,before.completed);assert.equal(actual.total,before.total);assert.equal(actual.focus.filter(x=>x.manualId===session.manualId).length,1);assert.deepEqual(actual.focus.filter(x=>x.manualId!==session.manualId),before.focus);
 }
 assert.deepEqual(errors,[]);assert.equal(commitsWhileFaultBatch,0,'no CAS before put batch finished');assert.equal(faults,process.env.QA_PUT_FAIL?1:0);console.log(JSON.stringify({benchmark:'week-sync-performance',latencyMs:latency,cpuThrottle:Number(process.env.QA_CPU||4),inputBytes:Buffer.byteLength(JSON.stringify(seed)),archiveCaptures:archiveCount,firstLocalReadyMs:C.readyMs,cards:8509,topics:766,results,errors,integrity:true,faults,commitsWhileFaultBatch}));
 await A.c.close();await B.c.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
