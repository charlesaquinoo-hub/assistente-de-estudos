'use strict';
// Actual app and real IndexedDB; no real account, Drive, or external requests.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),fixed='2026-12-30T12:00:00Z';
const topics=Array.from({length:766},(_,i)=>({id:'qa-'+String(i).padStart(3,'0'),name:'Tema fictício '+i,subject:'Matéria '+(i%6),group:'Matéria '+(i%6),inc:null,source:'Teste'}));
const ids=topics.map(t=>t.id),base={topics,plans:[{name:'Objetivo fictício',own:true,ref:'Cadastro manual',ids,localIds:ids,weights:Object.fromEntries(topics.map(t=>[t.group,1])),capacity:{auto:false,minutes:[0,180,180,180,180,180,120],block:60},stages:Object.fromEntries(ids.map((id,i)=>[id,i<9?2:0])),focusHistory:[{id:ids[10],ms:60000,ended:Date.parse('2026-12-30T16:10:00Z'),date:'2026-12-30'}],quizHistory:[{ids:['q-a','q-b'],missed:[],form:0,total:2,ok:2}]}],active:0,onboarded:true,logs:[{id:ids[10],time:Date.parse('2026-12-30T16:00:00Z'),n:138,ok:121,fresh:true},{id:ids[11],time:Date.parse('2026-12-30T02:00:00Z'),n:20,ok:15,fresh:true}],notes:[],cards:[],myQuestions:['q-a','q-b'].map(id=>({id,topic:ids[10],q:'Questão '+id,why:'Teste',answers:['Correta','Errada'],quizOnly:true}))};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),file=path.resolve(root,url.pathname.slice(1)||'index.html');
 if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'}[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});fs.createReadStream(file).pipe(res)
});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const errors=[];
 async function open({timezoneId,locale,now,reverse=false,profileZone,localMode=false}){
  const c=await browser.newContext({timezoneId,locale,viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const seed=structuredClone(base);
  if(profileZone)seed.plans[0].weekCalendarZone=profileZone;
  if(reverse){seed.topics.reverse();seed.logs.reverse();seed.plans[0].focusHistory.reverse();seed.plans[0].weights=Object.fromEntries(Object.entries(seed.plans[0].weights).reverse())}
  await c.addInitScript(({seed,origin,localMode})=>{if(location.origin!==origin)return;localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));if(localMode){localStorage.setItem('mentor-distribuicao','anterior');localStorage.setItem('estudos-roteiro-v1:'+JSON.stringify([seed.plans[0].name,seed.plans[0].ref,null,seed.plans[0].ids[0]]),JSON.stringify({date:'2026-12-29',order:[seed.plans[0].ids[45]],done:false,automatic:true}))}},{seed,origin,localMode});
  const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date(now));await page.goto(origin);
  await page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
  const before=await page.evaluate(()=>JSON.stringify({logs:state.logs,focus:plan().focusHistory,stages:plan().stages,quiz:plan().quizHistory,cards:state.cards}));
  await page.locator('.studyMobileNav [data-act="navMore"]').click();
  await page.locator('#studyMoreDialog [data-act="nav"][data-id="Semana"]').click();
  await page.locator('#weekTimePlan').waitFor();
  const evaluated=await page.evaluate(()=>{
   const current=plan().week,week=JSON.stringify(current),after=JSON.stringify({logs:state.logs,focus:plan().focusHistory,stages:plan().stages,quiz:plan().quizHistory,cards:state.cards}),again=weekly();
   const fields=withCanonicalWeek(plan(),current.start,p=>canonicalWeekInputs(p,scheduleConfig(p),p.mentor?.pause,current));
   return {week,fields,review:weekReviewPlan(plan(),again).rows,after,identical:plan().week===current,counts:[plan().ids.filter(id=>plan().stages[id]===2).length,plan().ids.length],build:document.getElementById('mentorSyncBadge')?.textContent||''}
  });
  assert.equal(evaluated.after,before);assert.ok(evaluated.identical);assert.deepEqual(evaluated.counts,[9,766]);
  await page.evaluate(()=>studyQueue);await page.waitForFunction(()=>pendingWrites===0);
  const stored=await page.evaluate(async()=>{const saved=await dbRead();return {week:JSON.stringify(saved.state.plans[saved.state.active].week),rev:saved.rev}});
  assert.equal(stored.week,evaluated.week);
  await page.evaluate(()=>{render();render();render()});await page.evaluate(()=>studyQueue);
  assert.equal(await page.evaluate(async()=>(await dbRead()).rev),stored.rev);

  return {c,page,...evaluated}
 }
 const a=await open({timezoneId:'UTC',locale:'en-US',now:fixed});
 const b=await open({timezoneId:'Asia/Tokyo',locale:'ja-JP',now:'2026-12-30T20:00:00Z',reverse:true,localMode:true});
 const c=await open({timezoneId:'America/New_York',locale:'pt-BR',now:'2026-12-31T01:00:00Z'});
 for(const [name,other] of [['B',b],['C',c]])if(a.week!==other.week){const canon=x=>JSON.stringify(x);for(const k of new Set([...Object.keys(a.fields),...Object.keys(other.fields)]))if(canon(a.fields[k])!==canon(other.fields[k]))console.log('FIELD DIFF',name,k,canon(a.fields[k])?.slice(0,300),canon(other.fields[k])?.slice(0,300))}
 assert.equal(a.week,b.week);assert.equal(a.week,c.week);assert.deepEqual(a.review,b.review);assert.deepEqual(a.review,c.review);
 assert.equal(JSON.parse(a.week).start,'2026-12-30');
 console.log(JSON.stringify({test:'canonical-week three real browser profiles',bytes:a.week.length,counts:a.counts,timezoneIndependent:true,storageUntouched:true}));
 const d=await open({timezoneId:'America/Sao_Paulo',locale:'pt-BR',now:'2026-12-30T20:00:00Z',profileZone:'Asia/Tokyo'});
 const e=await open({timezoneId:'UTC',locale:'en-US',now:'2026-12-30T20:00:00Z',profileZone:'Asia/Tokyo'});
 assert.equal(d.week,e.week);assert.equal(JSON.parse(d.week).start,'2026-12-31');
 assert.deepEqual(errors,[]);
 for(const x of [a,b,c,d,e])await x.c.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();server.close()});
