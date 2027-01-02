#!/usr/bin/env node
'use strict';
// Chromium with the actual app, actual IndexedDB and a shared, synthetic Neon
// RPC. No external accounts, network writes or personal history.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.env.QA_ROOT||path.join(__dirname,'..');
const labels=[
 ['ir','Imposto sobre a Renda','Legislação Tributária'],
 ['cdc','Código de Defesa do Consumidor','Direito do Consumidor'],
 ['conta1','Patrimônio','Contabilidade Geral'],
 ['conta2','Demonstrações contábeis','Contabilidade Geral'],
 ['adu','Regras aduaneiras','Legislação Aduaneira'],
 ['seg','Seguridade Social','Direito Tributário e Previdenciário'],
 ['practice','Prática separada','Prática']
];
const topics=labels.map(([id,name,subject])=>({id,name,subject,group:subject,inc:null,source:'Amostra fictícia'}));
const midnightProbe=process.env.QA_WEEK_MIDNIGHT==='1';
const ids=topics.map(t=>t.id),now=Date.now(),referenceDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(now));
const logs=[{id:'adu',time:now-7000,n:30,ok:26,fresh:true},{id:'cdc',time:now-6000,n:30,ok:26,fresh:true},{id:'seg',time:now-5000,n:30,ok:26,fresh:true},{id:'practice',time:now-4000,n:20,ok:15,fresh:true}];
const sessions=[{id:'adu',sessionId:'a1c00c51-720f-4710-a280-5b9ba365643f',ms:94000,ended:now-7000,date:referenceDate}];
const chainCase=['compatible','ambiguous','legacy','explicit'].includes(process.env.QA_CHAIN_CASE)?process.env.QA_CHAIN_CASE:null;
const derivedWeek=process.env.QA_DERIVED_WEEK==='1',derivedStale=process.env.QA_DERIVED_STALE==='1',derivedOldShell=process.env.QA_DERIVED_OLD_SHELL==='1';
const timerLoop=process.env.QA_WEEK_TIMER==='1';
const weekLoop=process.env.QA_WEEK_LOOP==='1'||timerLoop||!!chainCase;
const unrelated=process.env.QA_UNRELATED==='1',combineLoop=process.env.QA_COMBINE_LOOP==='1',practiceLoop=process.env.QA_PRACTICE_LOOP==='1'||combineLoop||weekLoop,stateAudit=process.env.QA_STATE_AUDIT==='1';
const historyRef=(chainCase==='explicit'?'3379d7a80c9c6a400804b7be633d083551270925':chainCase==='legacy'?'7567df9aa9b58800fdf309b9a0cebf6839409f2a':chainCase?'a18cde8f1eb8a238b56ee00b8b2379b2944fbf0a':timerLoop?'eccaf33827e125f978bd9335074a8b6dddc05d53':weekLoop?'cbc4fc2f481cba610822113aa71a1c5de16e08cf':combineLoop?'18180935f0310ec45399c26fb4d0ce29880250f4':'8d3f24c6c70d4a3b9ad30f55a47bc0d10cce18f3');
const historyFile=f=>require('node:child_process').execFileSync('git',['show',historyRef+':'+f],{cwd:root,maxBuffer:20*1024*1024});
let oldShell=practiceLoop?historyFile('index.html'):null;
const historicDeps=practiceLoop?Object.fromEntries(['mentor.js','study-review.js'].map(f=>[f,historyFile(f)])):{};
const candidateBuild=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/syncBuild='([^']+)'/)?.[1];assert.ok(candidateBuild,'candidate shell version');
const seed={topics,plans:[{name:'Objetivo fictício',own:true,ids,localIds:ids,weights:Object.fromEntries(topics.map(t=>[t.group,1])),ref:'Dados fictícios',practiceOnly:['practice'],capacity:{auto:false,minutes:Array(7).fill(60),block:30},stages:Object.fromEntries(ids.map(id=>[id,1])),focusHistory:sessions}],active:0,onboarded:true,logs,notes:[],cards:unrelated?[{id:'ir',q:'Cartão fictício',a:'Original',due:0,step:0}]:[],myQuestions:[]};
const bundle={id:'2e67f884-24a1-4426-ac98-d46190448309',source:'Declaração fictícia de teste',referenceDate,planName:seed.plans[0].name,rows:[
 {id:'04f8476f-b0d0-4afc-90f3-67097d91ca6c',subject:'Legislação Tributária',topicId:'ir',topicName:'Imposto sobre a Renda',ok:41,n:45},
 {id:'df423691-8b13-4d9e-b2b4-c7fba7a072d6',subject:'Direito do Consumidor',topicId:'cdc',topicName:'Código de Defesa do Consumidor',ok:26,n:28},
 {id:'78d084c8-47b7-40c0-b3af-4e8a25210eaa',subject:'Contabilidade Geral',topicId:null,topicName:null,ok:28,n:35}
],suspend:[logs[1],logs[2]]};
const undo={id:bundle.id+':undo',undo:bundle.id};
if(weekLoop){
 const earlier=now-(chainCase==='explicit'?0:chainCase==='legacy'?2:14)*86400000;sessions[0].ended=earlier;sessions[0].date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(earlier));
}
if(practiceLoop){
 // All synthetic. Preserve the actual reported aggregate counts, not user data.
 const p=seed.plans[0];
 if(timerLoop||chainCase)p.timer={id:'practice',date:new Date(now).toISOString().slice(0,10),sessionId:'35f7462e-4150-4f35-9164-07713a7f82a2',ms:120000,since:0,...(chainCase?{block:null}:{})};
 for(let i=0;i<760;i++){const id='fixture-'+i;topics.push({id,name:'Assunto de teste '+i,subject:'Matéria fictícia',group:'Matéria fictícia',inc:null,source:'Teste'});ids.push(id);p.stages[id]=i<9?2:0}
 p.weights['Matéria fictícia']=1;
 seed.myQuestions=['q-a','q-b'].map(id=>({id,topic:'practice',q:'Pergunta '+id,why:'Teste',answers:['Correta','Errada'],quizOnly:true}));
}
if(derivedWeek){const t=topics.find(t=>t.id==='fixture-20');t.name='Direitos fundamentais fictícios';t.subject=t.group='Direito Constitucional';seed.plans[0].weights[t.group]=1}
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),name=u.pathname.slice(1)||'index.html',file=path.resolve(root,name);
 if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});if(oldShell&&name==='index.html'){res.end(oldShell);return}if(historicDeps[name]&&u.searchParams.get('v')!==candidateBuild){res.end(historicDeps[name]);return}fs.createReadStream(file).pipe(res)
});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 let rejectNext401=false,rejected401=0,rejectNext503=false,rejected503=0;
 let revision=0,manifest=[],focusRev=0,focusEvents={},blocks=new Map(),rpcCount=0;
 let faultArmed=false,lostCommitResponse=0,failedPostCommitHead=0,fullCommits=0,gotReadAfterFault=false;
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
   if(rejectNext503){rejectNext503=false;rejected503++;return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},body:'{}'})}
   const {op,arg}=req.postDataJSON();let value;
   if(faultArmed&&mobile&&op==='head'&&lostCommitResponse&&!failedPostCommitHead){
    failedPostCommitHead++;
    const mode=await route.request().frame().page().evaluate(()=>document.querySelector('#mentorSyncBadge')?.dataset.status);
    assert.notEqual(mode,'ok','must not report verified while confirmation head fails');
    return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},body:'{}'})
   }
   if(faultArmed&&mobile&&op==='head'&&failedPostCommitHead)gotReadAfterFault=true;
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
     if(process.env.QA_TRACE_COMMIT&&revision>=49){
       const unpack=ids=>{const out={};let chunks=[];for(const id of ids){const body=blocks.get(id);if(body[0]==='s'&&chunks.length){Object.assign(out,JSON.parse(require('node:zlib').gunzipSync(Buffer.concat(chunks))));chunks=[]}chunks.push(Buffer.from(body.slice(1),'base64'))}if(chunks.length)Object.assign(out,JSON.parse(require('node:zlib').gunzipSync(Buffer.concat(chunks))));return out};
       const old=unpack(manifest),next=unpack(arg.ids);
       const diff=Object.keys({...old,...next}).filter(k=>old[k]!==next[k]);
       console.log('TRACE',mobile?'A':'B',revision,'->',revision+1,diff,'root',JSON.parse(next.root).arrays.map(a=>a[0]));
       for(const k of diff.filter(k=>k.startsWith('a/plans/'))){const a=JSON.parse(old[k]),b=JSON.parse(next[k]);console.log('plan fields',Object.keys({...a,...b}).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])))}
      }
      manifest=arg.ids;revision=weekLoop&&!revision?(chainCase?43:45):revision+1;value={accepted:true,revision};
     if(faultArmed&&revision>=50){
      fullCommits++;
      if(!lostCommitResponse){
       lostCommitResponse++;
       const mode=await route.request().frame().page().evaluate(()=>document.querySelector('#mentorSyncBadge')?.dataset.status);
       assert.notEqual(mode,'ok','must not report verified before commit acknowledgement');
       return route.abort('failed');
      }
     }
     break
    }
    default:throw Error(op)
   }
   await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},contentType:'application/json',body:JSON.stringify(value)})
  });
  await context.addInitScript(({seed,origin,midnightProbe})=>{
   if(location.origin!==origin)return;
   const user={id:'qa-completion-owner',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+(midnightProbe?172800:3600)})).replace(/=+$/,'')+'.x';
   window.qaOnline=sessionStorage.getItem('qa-offline')!=='1';Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>window.qaOnline});
   window.qaAuthRefreshes=0;window.qaTokenExpired=false;
   const expired='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000-3600})).replace(/=+$/,'')+'.x';
   window.mentorAuth={getSession:async()=>({data:{user,session:{token:window.qaTokenExpired?expired:token}}}),token:async()=>{window.qaAuthRefreshes++;window.qaTokenExpired=false;return {data:{token}}}};
   if(!localStorage.getItem('qa-seeded')){
    localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa-seeded','1');
    localStorage.setItem('estudos-comemoracoes','off');localStorage.setItem('mentor-connected-v1','yes');localStorage.setItem('mentor-connected-owner-v1',user.id)
   }
  },{seed,origin,midnightProbe});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{if(process.env.QA_TRACE_COMMIT)console.log('DIALOG',d.message());d.accept()});
  await page.goto(origin);await page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
  const nav=async label=>{
   if(mobile&&!['Painel','Hoje','Flashcards','Praticar'].includes(label)){
    await page.locator('.studyMobileNav [data-act="navMore"]').click();await page.locator('#studyMoreDialog [data-act="nav"]').filter({hasText:label}).click()
   }else await page.locator((mobile?'.studyMobileNav':'.navGroup')+' [data-act="nav"][data-id="'+label+'"]').click();
  };
  return {page,context,nav}
 }
 const synced=page=>page.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.dataset.status==='ok',{},{timeout:90000});
 const measure=async(label,fn)=>{const t=Date.now();await fn();const ms=Date.now()-t;times.push({label,ms});console.log(label,ms)};
 const times=[];let A,B;
 await measure('open-A',async()=>{A=await setup({width:390,height:844},true);await synced(A.page)});
 await measure('open-B',async()=>{B=await setup({width:1365,height:900},false);await synced(B.page)});
 const P=[A.page,B.page];
 const online=(p,v)=>p.evaluate(v=>{window.qaOnline=v;sessionStorage.setItem('qa-offline',v?'0':'1');window.dispatchEvent(new Event(v?'online':'offline'))},v);
 const stored=p=>p.evaluate(()=>({logs:state.logs,focus:plan().focusHistory,corrections:state.declaredScores||[],pause:driveRecoveryBlocked()}));
 const initial=await stored(A.page);
 assert.deepEqual(initial.logs,logs);assert.deepEqual(initial.focus,sessions);assert.deepEqual((await stored(B.page)).logs,logs);
 const append=(p,event)=>p.evaluate(async event=>{
  (state.declaredScores??=[]).push(event);await persist(true);await studyQueue;
 },event);
 const returnToApp=p=>p.evaluate(()=>window.dispatchEvent(new Event('focus')));
 const contains=(p,id)=>p.waitForFunction(id=>state.declaredScores?.some(e=>e.id===id),id,{timeout:30000});
 const verify=async(p,label,expectedActive,total)=>{
  const data=await stored(p);assert.deepEqual(data.logs,logs,label+' raw logs must not be changed');assert.deepEqual(data.focus,sessions,label+' time must not be changed');
  const result=await p.evaluate(async()=>{
   const p=plan(),rows=declaredScoreRows(p),held=scoreCheck(p).held;
   const plain=html=>{const node=document.createElement('div');node.innerHTML=html;return node.textContent};
   const before=period;period='all';const node=document.createElement('div');node.innerHTML=dashboard();const details=node.textContent;
   const charts=[...node.querySelectorAll('.chartRow')].map(r=>({subject:r.querySelector('strong')?.textContent,score:r.querySelector('div>span')?.textContent?.match(/(\d+)\/(\d+)/)?.slice(1).map(Number)})).filter(r=>r.score);
   period='week';const week=plain(dashboard());period=before;
   const follow=followMetrics(),pdf=typeof getGlobalCoverageSummary==='function'?await followPdf(follow).text():null;
   return {rows,held:[...held.keys()],overview:plain(dashboardOverview()),details,charts,week,follow,pdf,real:Mentor.planLogs(p),pause:driveRecoveryBlocked()};
  });
  assert.equal(result.rows.length,expectedActive?3:0,label+' projected rows');
  if(expectedActive){
   assert.deepEqual(result.rows.map(r=>[r.ok,r.n]).sort((a,b)=>a[1]-b[1]),[[26,28],[28,35],[41,45]]);
   assert.equal(result.held.length,2,label+' suspended raw results');
   assert.equal(result.real.filter(r=>r.id==='cdc'||r.id==='seg').length,0,'held originals excluded');
   assert.equal(result.real.some(r=>r.id==='conta1'||r.id==='conta2'),false,'subject-only correction must not create per-topic evidence');
  }else assert.equal(result.held.length,0,'undo releases originals');
  assert.equal(result.real.filter(r=>r.id==='practice'&&r.n===20&&r.ok===15).length,1,'old practice separate retained');
  const [ok,n]=total;
  assert.match(result.overview,new RegExp(ok+' acertos em '+n+' quest'),'painel overview: '+result.overview);
  if(!practiceLoop&&!derivedOldShell){
   assert.equal(result.follow.questionScope,'objective-all',label+' scope');
   assert.deepEqual([result.follow.correct,result.follow.questions],[ok,n],label+' acompanhamento same aggregate');
   assert.match(result.pdf,new RegExp(ok+'/'+n+' \| '+Math.round(100*ok/n)+'%'),label+' acompanhamento PDF');
  }
  const chartTotal=result.charts.reduce((a,r)=>[a[0]+r.score[0],a[1]+r.score[1]],[0,0]);assert.deepEqual(chartTotal,[ok,n],label+' painel detalhado: '+JSON.stringify(result.charts));
  assert.match(result.week,new RegExp(ok+' de '+n+' (?:inéditas )?corretas'),label+' painel semana: '+result.week);
  if(expectedActive){
   assert.deepEqual(result.charts.find(r=>r.subject==='Contabilidade Geral')?.score,[28,35],'subject-only projection in subject chart');
   assert.deepEqual(result.charts.find(r=>r.subject==='Legislação Aduaneira')?.score,[26,30],'raw Aduaneira unchanged');
   assert.equal(result.charts.some(r=>r.subject==='Direito Tributário e Previdenciário'&&r.score[1]>0),false,'suspension hides incorrect Seguridade');
  }
  console.log(label,ok+'/'+n,'rows',result.rows.length,'pause',result.pause);return result;
 };
 await verify(A.page,'raw A',false,[78,90]);await verify(B.page,'raw B',false,[78,90]);
 if(stateAudit){
  // All writes go to the synthetic RPC; every scenario goes through the
  // actual UI followed by a persisted read on a second browser context.
  const form=A.page.locator('#form'),save=async()=>{await form.getByRole('button',{name:'Salvar',exact:true}).click();await A.page.waitForFunction(()=>!document.querySelector('dialog[open]'))};
  const view=p=>p.evaluate(()=>({myQuestions:state.myQuestions||[],myPairs:state.myPairs||[],cards:state.cards,reviewDays:state.reviewDays||[],externalMocks:plan().externalMocks||{},logs:state.logs,topics:state.topics,ids:plan().ids,focus:plan().focusHistory,declared:state.declaredScores||[]}));
  const cross=async label=>{
   await A.page.evaluate(()=>studyQueue);await synced(A.page);
   const expected=await view(A.page);
   await returnToApp(B.page);
   await B.page.waitForFunction(expected=>{
    const current={myQuestions:state.myQuestions||[],myPairs:state.myPairs||[],cards:state.cards,reviewDays:state.reviewDays||[],externalMocks:plan().externalMocks||{},logs:state.logs,topics:state.topics,ids:plan().ids,focus:plan().focusHistory,declared:state.declaredScores||[]};
    return equalStudy(current,expected);
   },expected,{timeout:90000});await synced(B.page);assert.deepEqual(await view(B.page),expected);
   const rev=revision;await returnToApp(A.page);await returnToApp(B.page);await A.page.waitForTimeout(300);
   assert.equal(revision,rev,label+' repeated focus writes');console.log('UI + IDB + bank + segundo aparelho:',label);return expected;
  };
  await append(A.page,bundle);await synced(A.page);await returnToApp(B.page);await contains(B.page,bundle.id);await synced(B.page);
  await A.nav('Praticar');await A.page.locator('[data-act="newQuestion"]').click();
  await form.locator('[name=topic]').selectOption('practice');await form.locator('[name=prompt]').fill('Questão fictícia auditada');
  await form.locator('[name=correct]').fill('Resposta');await form.locator('[name=wrong]').fill('Outra');await form.locator('[name=why]').fill('Explicação fictícia');await save();
  let result=await cross('criar questão');assert.equal(result.myQuestions.length,1);
  await A.page.locator('[data-act="newPair"]').click();await form.locator('[name=topic]').selectOption('practice');
  for(const [name,val] of [['left','Conceito fictício'],['right','Par fictício'],['why','Explicação fictícia']])await form.locator('[name='+name+']').fill(val);
  await save();result=await cross('cadastrar par');assert.equal(result.myPairs.length,1);
  await A.nav('Praticar');await A.page.locator('.switcher [data-act="practiceTab"][data-id="mock"]').click();
  for(let i=1;i<=5;i++){
   await A.page.locator('[data-act="mockNew"]').first().click();
   const d=A.page.getByRole('dialog',{name:'Adicionar simulado'});
   await d.locator('[name=title]').fill('Simulado fictício '+i);await d.locator('[name=subject]').fill('Matéria fictícia');await d.locator('[name=correct]').fill(String(4+i));await d.locator('[name=total]').fill('10');
   await d.getByRole('button',{name:'Salvar simulado'}).click();await A.page.waitForFunction(()=>!document.querySelector('dialog[open]'));
   result=await cross('registrar simulado '+i);assert.equal(Object.keys(result.externalMocks).length,i);
  }
  assert.deepEqual(Object.values(result.externalMocks).map(r=>r.rows[0].correct).sort((a,b)=>a-b),[5,6,7,8,9]);
  // Synthetic receipt only, from the same storage function used by an
  // already verified Drive upload. Does NOT exercise OAuth or file bytes.
  await A.page.evaluate(async()=>{const p=plan(),r=Object.values(p.externalMocks).find(x=>x.name==='Simulado fictício 5');await storeExternalMock(p,r.id,{...r,attachment:{id:'fake-drive-file',name:'prova-ficticia.pdf'}})});
  result=await cross('referência de anexo sem binário');assert.equal(Object.keys(result.externalMocks).length,5);
  assert.deepEqual(Object.values(result.externalMocks).find(x=>x.name==='Simulado fictício 5').attachment,{id:'fake-drive-file',name:'prova-ficticia.pdf'});
  await A.nav('Flashcards');await A.page.locator('.deckManage summary').click();await A.page.locator('[data-act="card"]').click();
  await form.locator('[name=topic]').selectOption('practice');await form.locator('[name=q]').fill('Cartão fictício');await form.locator('[name=a]').fill('Resposta fictícia');await save();
  result=await cross('criar flashcard');assert.equal(result.cards.length,1);
  await A.nav('Flashcards');await A.page.locator('[data-act="deckPersonal"]').click();await A.page.locator('.face.front [data-act="flip"]').click();await A.page.locator('[data-act="deckGood"]').click();
  result=await cross('revisar flashcard');assert.ok(result.cards[0].lastReview>0);assert.ok(result.reviewDays.length);
  await A.nav('Assuntos');await A.page.locator('#topicSearch').fill('Imposto sobre a Renda');await A.page.locator('[data-act="study"][data-id="ir"]').first().click();
  await form.locator('[name=n]').fill('3');await form.locator('[name=ok]').fill('2');
  await save();result=await cross('registrar questões manuais');assert.equal(result.logs.length,logs.length+1);assert.equal(result.logs.at(-1).n,3);assert.equal(result.logs.at(-1).ok,2);
  assert.equal(result.declared.length,1);assert.deepEqual(result.focus,sessions);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({test:'audit-state-ui',functions:6,simulados:5,revision,rpcCount,errors}));
  await A.context.close();await B.context.close();return
 }
 if(practiceLoop){
  const counts=p=>p.evaluate(()=>({completed:plan().ids.filter(id=>!plan().practiceOnly.includes(id)&&plan().stages[id]===2).length,total:plan().ids.filter(id=>!plan().practiceOnly.includes(id)).length,quiz:plan().quizHistory||[],exposures:plan().quizExposures||{},days:plan().trialQuizDays||[],logs:state.logs}));
  if(weekLoop){
   // Genuine prior route generated by the real planner and saved to the bank.
   await A.page.clock.setFixedTime(chainCase==='explicit'?now:now-3*86400000);
   await A.nav('Semana');await A.nav('Painel');
   await A.page.evaluate(async legacy=>{
    if(legacy){const w=plan().week,f=plan().focusHistory[0],d=w.days.find(day=>day.date===f.date);if(!d)throw Error('fixture session outside base window');d.slots=[25,30,30].map(min=>({id:f.id,min,done:false,activity:'theory'}))}
    await persist(true);await studyQueue
   },['legacy','explicit'].includes(chainCase));
   await A.page.clock.setFixedTime(now);await synced(A.page);
  }
  await append(A.page,bundle);await synced(A.page);await returnToApp(B.page);await contains(B.page,bundle.id);await synced(B.page);
  if(weekLoop)assert.equal(revision,chainCase?46:48,'shared bank base revision');
  await verify(A.page,'before quiz',true,[121,138]);
  const timerBefore=timerLoop||chainCase?await A.page.evaluate(()=>structuredClone(plan().timer)):null;
  let markedSlot;const before=await counts(A.page);assert.equal(before.completed,9);assert.equal(before.total,766);
  await online(A.page,false);
  if(!weekLoop)await A.page.evaluate(()=>drivePauseSync(true));
  if(chainCase){
   const baseWeek=await A.page.evaluate(()=>structuredClone(plan().week));
   const mutate=(p,side)=>p.evaluate(async ({side,chainCase,baseWeek})=>{
    const w=structuredClone(baseWeek);
    // Stable unique first slot; only a different day's generated suggestion
    // is changed in the compatible branch.
    const d=w.days.findIndex(d=>d.slots.length&&d.slots.filter(s=>JSON.stringify(s)===JSON.stringify(d.slots[0])).length===1);
    const other=w.days.findIndex((day,i)=>i!==d&&day.slots.length);
    if(d<0||other<0)throw Error('fixture route unavailable');
    if(chainCase==='explicit'){
     const f=plan().focusHistory[0],day=w.days.find(day=>day.date===f.date);if(!day||day.slots.length!==3)throw Error('explicit base missing');
     if(side==='local'){day.slots[0].min=26;day.slots[0].done=true;day.slots[1].done=true}else{day.slots[0].min=31;day.slots[2].done=true}
    }else if(chainCase==='legacy'){
     const f=plan().focusHistory[0],day=w.days.find(day=>day.date===f.date);if(!day||day.slots.length!==3)throw Error('legacy fixture base not preserved');
     if(side==='remote')day.slots[0].min=31;
     else {const d=w.days.find(day=>day.date!==f.date&&day.slots.length);d.slots[0].min+=1}
    }else if(chainCase==='compatible'){
     if(side==='local')w.days[d].slots[0].done=true;
     else w.days[other].slots[0].min+=1;
    }else {
     w.days[d].slots[0].partId=side==='local'?'11111111-1111-4111-8111-111111111111':'22222222-2222-4222-8222-222222222222';
    }
    plan().week=w;
    // Persist directly to avoid the current-date screen regenerating this
    // precise historical synthetic fixture; real UI is used for Praticar.
    await persist(true);await studyQueue;
   },{side,chainCase,baseWeek});
   await mutate(B.page,'remote');await synced(B.page);assert.equal(revision,47);
   for(const goal of [31,32]){
    await B.page.evaluate(async goal=>{plan().studyGoalMinutes=goal;await persist(true);await studyQueue},goal);
    await synced(B.page);
   }
   assert.equal(revision,49,'remote revision');
   await mutate(A.page,'local');
   if(chainCase==='compatible')markedSlot=await A.page.evaluate(()=>{for(const d of plan().week.days)for(const slot of d.slots)if(slot.done)return {date:d.date,slot};throw Error('marked slot missing')});
   if(chainCase==='ambiguous')await A.page.evaluate(async()=>{plan().studyGoalMinutes=33;await persist(true);await studyQueue});
  }else if(weekLoop){
   const baseWeek=await A.page.evaluate(()=>plan().week);
   await B.page.clock.setFixedTime(now-86400000);await B.nav('Semana');await B.nav('Painel');
   await B.page.evaluate(async()=>{await persist(true);await studyQueue});
   await B.page.clock.setFixedTime(now);await synced(B.page);assert.equal(revision,49,'remote revision');
   await A.page.clock.setFixedTime(now-2*86400000);await A.nav('Semana');await A.nav('Painel');
   await A.page.clock.setFixedTime(now);
   const left=await A.page.evaluate(()=>plan().week),right=await B.page.evaluate(()=>plan().week);
   assert.notDeepEqual(left,baseWeek);assert.notDeepEqual(right,baseWeek);assert.notDeepEqual(left,right);
   assert.ok(left.start!==right.start);
  }
  if(combineLoop){
   // Other device answered a question on a different day after the common base.
   // Real UI on both devices; B did not finish the round, so there is only one
   // completed two-question round, on A. Fix Date only, not interval scheduling.
   const yesterday=Date.now()-86400000;
   await B.page.clock.setFixedTime(yesterday);
   await B.nav('Praticar');await B.page.getByRole('button',{name:'Jogar rodada mista'}).click();
   await B.page.locator('button[data-act="quizPick"]').filter({hasText:'Correta'}).click();
   await B.page.evaluate(()=>studyQueue);await synced(B.page);
   await B.page.clock.setFixedTime(Date.now());
   await B.nav('Painel');
   assert.equal((await counts(B.page)).days.length,1);assert.equal((await counts(B.page)).quiz.length,0);
  }
  await A.nav('Praticar');
  await A.page.getByRole('button',{name:'Jogar rodada mista'}).click();
  for(let i=0;i<2;i++){await A.page.locator('button[data-act="quizPick"]').filter({hasText:'Correta'}).click();await A.page.locator('button[data-act="quizNext"]').click()}
  await A.page.evaluate(()=>studyQueue);
  const after=await counts(A.page);assert.equal(after.quiz.length,1);assert.equal(after.quiz[0].total,2);assert.equal(after.quiz[0].ok,2);assert.deepEqual(after.logs,before.logs);
  if(weekLoop)await A.page.evaluate(async generation=>{
   // The local generation is a synthetic IndexedDB counter, independent
   // from CAS revision. No real account/storage is involved.
   await studyQueue;await new Promise((ok,no)=>{const tx=studyDB.transaction('records','readwrite'),store=tx.objectStore('records'),q=store.get('history');q.onsuccess=()=>store.put({...q.result,rev:generation},'history');tx.oncomplete=ok;tx.onabort=no});studyRev=generation
  },chainCase?172:315);
  await online(A.page,true);
  await A.page.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.textContent.includes('Correções OK')&&document.querySelector('#mentorSyncBadge')?.textContent.includes('histórico pendente'),{},{timeout:90000});
  const blockedRevision=revision,localOnly=structuredClone(after);
  if(weekLoop){
   const diagnostic=await A.page.evaluate(()=>{const prev=window.alert;let out;window.alert=x=>out=JSON.parse(x);try{document.getElementById('mentorCloudDiagnostic').onclick();return out}finally{window.alert=prev}});
   if(chainCase){
    if(chainCase==='explicit'){
     assert.equal(diagnostic.build,'20261230-week-legacy-proof1');assert.equal(diagnostic.localGeneration,172);assert.equal(diagnostic.remoteRevision,49);assert.equal(diagnostic.baseRevision,46);assert.equal(diagnostic.weekDetail,'explicit-concurrent-marks');assert.deepEqual(diagnostic.independentFields,['week']);assert.deepEqual(diagnostic.integrityFlags,[]);assert.ok(diagnostic.weekFacts.includes('protected-shape-absent'));assert.ok(diagnostic.weekFacts.includes('protected-shape-ambiguous'));assert.ok(diagnostic.weekFacts.includes('explicit-mark-shape-difference'))
    }else if(chainCase==='legacy')assert.deepEqual(diagnostic,{build:'20261230-chain-proof1',reason:'declared-only',localGeneration:172,remoteRevision:49,sessionConflict:false,blockedBy:'combine',combinePhase:'merge',combineField:'week',baseRevision:46,drivePaused:false,weekBlock:'protected',weekDetail:'protected-shape-absent',auditStatus:'independent-only-full-merge-blocked',independentFields:['week'],weekFacts:['protected-shape-absent','protected-shape-ambiguous'],integrityFlags:[]});
    else assert.deepEqual(diagnostic,{build:'20261230-timer-proof1',reason:'declared-only',localGeneration:172,remoteRevision:49,sessionConflict:false,blockedBy:'combine',combinePhase:'merge',combineField:'week',baseRevision:46,drivePaused:false,weekBlock:'protected'});
    console.log('a18cde8 exact synthetic diagnostic',chainCase,JSON.stringify(diagnostic));
   }else {
   assert.deepEqual(diagnostic,{build:timerLoop?'20261230-week-proof1':'20261230-combine-proof1',reason:'declared-only',localGeneration:315,remoteRevision:49,sessionConflict:false,blockedBy:'combine',combinePhase:'merge',combineField:'week',baseRevision:48,drivePaused:false,...(timerLoop?{weekBlock:'timer'}:{})});
   console.log('cbc4fc2 exact synthetic diagnostic:',JSON.stringify(diagnostic));
   }
  }
  if(combineLoop){
   const dialog=A.page.waitForEvent('dialog');await A.page.locator('#mentorCloudDiagnostic').click();const diagnostic=JSON.parse((await dialog).message());
   assert.equal(diagnostic.reason,'declared-only');assert.equal(diagnostic.blockedBy,'combine');assert.equal(diagnostic.sessionConflict,false);
   const b=await counts(B.page);after.days=[...new Set([...after.days,...b.days])].sort();assert.equal(after.days.length,2);
   console.log('18180935 reproduced declared-only/combine;',blockedRevision)
  }else if(!weekLoop)console.log('8d3f24c reproduced declared-only;',blockedRevision);
  oldShell=null;
  if(combineLoop||weekLoop)await online(A.page,false);
  await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);
  if(combineLoop||weekLoop){
   assert.deepEqual(await counts(A.page),localOnly,'offline candidate must preserve exact local studies');
   assert.equal(revision,blockedRevision);
   rejectNext503=true;
   faultArmed=['compatible','legacy','ambiguous','explicit'].includes(chainCase);
   await online(A.page,true)
  }
  if(faultArmed){
   const until=Date.now()+90000;while((!lostCommitResponse||!failedPostCommitHead)&&Date.now()<until)await new Promise(ok=>setTimeout(ok,50));
   assert.equal(lostCommitResponse,1);assert.equal(failedPostCommitHead,1);
   await online(A.page,false);
   assert.deepEqual(await counts(A.page),localOnly,'lost commit and failed confirmation must preserve local data');
   assert.equal(revision,blockedRevision+1);
   await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);
   assert.deepEqual(await counts(A.page),localOnly,'reopening during network failure must preserve local data');
   await online(A.page,true)
  }
  await synced(A.page);
  if(combineLoop||weekLoop)assert.equal(rejected503,1,'transient RPC failure exercised before successful recovery');
  await returnToApp(B.page);await B.page.waitForFunction(()=>plan().quizHistory?.length===1,{},{timeout:90000});await synced(B.page);
  for(const p of P){assert.deepEqual(await counts(p),after);await verify(p,'quiz preserved',true,[121,138])}
  assert.equal(revision,blockedRevision+1,'exactly one full-history commit');
  if(faultArmed){assert.equal(fullCommits,1);assert.equal(lostCommitResponse,1);assert.equal(failedPostCommitHead,1);assert.ok(gotReadAfterFault);console.log('CAS accepted 49->50, response lost, head 503, reopened offline, confirmation recovered, one commit only')}
  if(timerLoop||chainCase)for(const p of P)assert.deepEqual(await p.evaluate(()=>plan().timer),timerBefore,'timer bytes preserved across full sync');
  assert.equal((await stored(A.page)).pause,!weekLoop);
  if(weekLoop){
   // The common week survives receipt, then the real current-date planner
   // is allowed to regenerate its ordinary suggestions on both devices.
   const savedWeeks=await Promise.all(P.map(p=>p.evaluate(async()=>{const row=await dbRead();return row.state.plans[row.state.active].week})));
   assert.deepEqual(savedWeeks[0],savedWeeks[1]);
   if(markedSlot){const key=s=>JSON.stringify(Object.entries(s).sort(([a],[b])=>a.localeCompare(b)));assert.ok(savedWeeks[0].days.find(d=>d.date===markedSlot.date)?.slots.some(s=>key(s)===key(markedSlot.slot)),'protected completion retained exactly')}
   // The old peer has already received the exact shared history above.
   // A byte-for-byte generator assertion requires the same motor version,
   // not a cached historical implementation with a different signature.
   await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);
   await synced(B.page);
   assert.deepEqual(await counts(B.page),after);
   assert.deepEqual(await B.page.evaluate(async()=>{const row=await dbRead();return row.state.plans[row.state.active].week}),savedWeeks[1]);
   await A.nav('Semana');await B.nav('Semana');
   const displayed=await Promise.all(P.map(p=>p.evaluate(()=>plan().week)));
   assert.deepEqual(displayed[0],displayed[1],'same merged records and canonical engine generate same agenda');
   await A.nav('Painel');await B.nav('Painel');
   await synced(A.page);await synced(B.page);
   for(const p of P)assert.deepEqual(await counts(p),after);
  }
  if(['ambiguous','explicit'].includes(chainCase)){
   // Both originals survive the atomic state write and the old peer receives them.
   const captures=await A.page.evaluate(()=>state.syncReviews.filter(c=>c.kind==='capture'));
   assert.equal(captures.filter(c=>c.payload.group==='week').length,1);
   assert.equal(captures.filter(c=>c.payload.group==='settings').length,chainCase==='ambiguous'?1:0);
   assert.deepEqual(await B.page.evaluate(()=>state.syncReviews),await A.page.evaluate(()=>state.syncReviews));
   await A.nav('Semana');assert.ok(await A.page.locator('#weekReviewNotice').isVisible());
   assert.ok((await A.page.locator('#mentorSyncBadge').textContent()).includes('pendente'));
   const capture=captures.find(c=>c.payload.group==='week');
   if(chainCase==='explicit'){
    const driveProof=await A.page.evaluate(async()=>{
     const current=structuredClone(state),record=current.syncReviews.find(c=>c.kind==='capture'&&c.payload.group==='week');
     const base=structuredClone(current),older=structuredClone(current);delete base.syncReviews;delete older.syncReviews;
     syncReviewProject(base,'week',record.payload.base);
     syncReviewProject(older,'week',record.payload.alternatives[1-record.provisional]);
     older.notes=[...(older.notes||[]),{id:'qa-archive-drive-note',topic:plan().ids[0],file:'qa.pdf',hash:'qa',quote:'QA',body:'QA',page:1}];
     const worker=openDriveWorker();try{
      const next=validate((await worker.run('mergeLocal',base,current,older)).merged);
      return {archive:equalStudy(next.syncReviews,current.syncReviews),week:equalStudy(next.plans[0].week,current.plans[0].week),timer:equalStudy(next.plans[0].timer,current.plans[0].timer),note:next.notes.some(n=>n.id==='qa-archive-drive-note')}
     }finally{worker.close()}
    });
    assert.deepEqual(driveProof,{archive:true,week:true,timer:true,note:true});
    console.log('Drive worker synthetic: exact archived legacy version and independent note preserved')
   }

   await A.page.locator('#weekReviewNotice [data-act="syncReviewOpen"]').click();
   const form=A.page.locator('dialog form');
   assert.ok(await form.getByText('Versão A',{exact:true}).first().isVisible());
   await form.locator('[name="reviewChoice"]').selectOption('later');
   await form.getByRole('button',{name:'Salvar',exact:true}).click();
   assert.equal(await A.page.evaluate(()=>state.syncReviews.filter(c=>c.kind==='decision').length),0);
   if(chainCase==='explicit'){
    if(derivedStale)await online(B.page,false);
    const beforeApply=await A.page.evaluate(()=>({timer:structuredClone(plan().timer),focus:structuredClone(plan().focusHistory),snapshot:structuredClone(state.syncReviews)}));
    await A.page.locator('#weekReviewNotice [data-act="syncReviewOpen"]').click();
    assert.ok(await form.locator('select[name^="block:"]').count()>0);
    await form.locator('select[name^="block:"]').first().selectOption('1');
    await form.locator('[name="reviewChoice"]').selectOption('blocks');
    await form.getByRole('button',{name:'Salvar',exact:true}).click();
    await A.page.waitForFunction(()=>state.syncReviews.some(e=>e.kind==='decision'&&e.action==='apply'));
    await synced(A.page);
    assert.deepEqual(await A.page.evaluate(()=>plan().timer),beforeApply.timer);assert.deepEqual(await A.page.evaluate(()=>plan().focusHistory),beforeApply.focus);
    assert.deepEqual(await counts(A.page),after);
    if(derivedWeek){
     // Normal and worst-case stale-peer paths through the shipped UI.
     // The stale peer is offline BEFORE the first device chooses, and
     // two independent off-order study facts are recorded with skewed clocks.
     if(!derivedStale){await returnToApp(B.page);await B.page.waitForFunction(()=>state.syncReviews?.some(e=>e.kind==='decision'&&e.action==='apply'));await synced(B.page)}
     else assert.equal(await B.page.evaluate(()=>state.syncReviews.some(e=>e.kind==='decision'&&e.action==='apply')),false);
     const archivesBefore=await A.page.evaluate(()=>JSON.stringify(state.syncReviews));
     const factsBefore=await A.page.evaluate(()=>({history:structuredClone(plan().focusHistory),timer:structuredClone(plan().timer),marks:weekFactSignature(plan().week)}));
     await online(A.page,false);
     let oldRoute;
     if(derivedOldShell){
      // Real previous released browser runs after the chosen receipt is
      // stored. Then upgrade the very same IndexedDB, no cleanup/reimport.
      const prev='51267b552058ad2257b2c75aef4a2774a7d5555c',files=Object.fromEntries(['index.html','mentor.js','study-review.js'].map(name=>[name,require('node:child_process').execFileSync('git',['show',prev+':'+name],{cwd:root,maxBuffer:20*1024*1024})]));
      oldRoute=async route=>{const u=new URL(route.request().url()),name=u.pathname.slice(1)||'index.html';if(u.origin===origin&&files[name])return route.fulfill({status:200,contentType:types[path.extname(name)],body:files[name]});return route.fallback()};
      await B.page.route('**/*',oldRoute);await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await synced(B.page);
     }
     async function study(device,id,minutes){
      await device.nav('Hoje');await device.page.locator('[data-act="manualStudy"]').first().click();
      const studyForm=device.page.locator('dialog form');
      await studyForm.locator('[name="topic"]').selectOption(id);
      await studyForm.locator('[name="minutes"]').fill(String(minutes));
      await studyForm.getByRole('button',{name:'Salvar',exact:true}).click();
      await device.page.evaluate(()=>studyQueue);
      return device.page.evaluate(id=>plan().focusHistory.find(f=>f.id===id&&f.manualId),id)
     }
     let second=null;
     if(derivedStale){
      const end=Date.parse(referenceDate+'T03:00:00Z')+86400000,offset=end-now>35*60000?1:-1;
      await A.page.clock.install({time:new Date(now+offset*2*60000)});await B.page.clock.install({time:new Date(now+offset*32*60000)});
      second=await study(A,'fixture-21',3);assert.equal(second.ms,180000)
     }
     const registered=await study(B,'fixture-20',5);assert.equal(registered.ms,300000);if(derivedOldShell&&process.env.QA_TRACE_COMMIT){console.log('old after-study',await B.page.evaluate(()=>plan().week.days[0]));console.log('new prior',await A.page.evaluate(()=>plan().week.days[0]))}
     if(derivedStale){rejectNext503=true;await Promise.all([online(A.page,true),online(B.page,true)]);await Promise.all([returnToApp(A.page),returnToApp(B.page)])}
     else{await synced(B.page);await A.nav('Semana');await online(A.page,true);await returnToApp(A.page);
      if(derivedOldShell){await B.page.unroute('**/*',oldRoute);await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&typeof weekFactSignature==='function')}
     }
     const added=[registered,...(second?[second]:[])],ids=added.map(f=>f.manualId);
     for(const device of [A,B]){
      await device.page.waitForFunction(ids=>ids.every(id=>plan().focusHistory.some(f=>f.manualId===id)),ids,{timeout:90000});await synced(device.page);await device.nav('Semana');await synced(device.page)
     }
     await returnToApp(A.page);await synced(A.page);
     for(const device of [A,B]){
      const facts=await device.page.evaluate(()=>({history:plan().focusHistory,timer:plan().timer,pending:syncReviewPending(state),archive:JSON.stringify(state.syncReviews),marks:weekFactSignature(plan().week)}));
      assert.equal(facts.pending.length,0);assert.equal(facts.archive,archivesBefore);assert.equal(facts.marks,factsBefore.marks,"chosen factual marks survive later study");
      assert.deepEqual(facts.timer,factsBefore.timer);
      for(const f of added)assert.equal(facts.history.filter(x=>x.manualId===f.manualId).length,1);
      assert.deepEqual(facts.history.filter(f=>!ids.includes(f.manualId)),factsBefore.history);
      assert.equal(facts.history.reduce((n,f)=>n+f.ms,0),factsBefore.history.reduce((n,f)=>n+f.ms,0)+added.reduce((n,f)=>n+f.ms,0));
      assert.deepEqual(await counts(device.page),after);
      assert.equal(await device.page.locator('#weekReviewNotice [data-act="syncReviewOpen"]').count(),0);
     }
     const settled=revision;
     if(!derivedStale)await A.page.clock.install();await A.page.clock.fastForward(310000);
     for(let i=0;i<3;i++){await A.nav('Painel');await A.nav('Semana');await returnToApp(A.page);await synced(A.page);await returnToApp(B.page);await synced(B.page)}
     assert.equal(revision,settled,'no repeated planning writes or captures after settling');
     assert.deepEqual(await counts(A.page),after);assert.equal(await A.page.evaluate(()=>syncReviewPending(state).length),0);
     assert.deepEqual(errors,[]);
     console.log(JSON.stringify({test:derivedOldShell?'chosen facts -> actual 51267b5 -> study -> upgrade and return':derivedStale?'stale choice + two offline studies + clock skew/503 -> return':'choose Week -> Constitutional study on other device -> return',counts:[after.completed,after.total],quiz:after.quiz[0].total,elapsedMs:310000,newSessionExactlyOnce:true,timerUnchanged:true,noReopenedChoice:true,noRepeatedCommits:true}));
     await A.context.close();await B.context.close();return;
    }
    await A.page.locator('#weekReviewNotice summary').click();
    await A.page.locator('#weekReviewNotice [data-act="syncReviewUndo"]').click();
    await A.page.waitForFunction(()=>state.syncReviews.some(e=>e.kind==='decision'&&e.action==='undo'));await synced(A.page);
    assert.ok(await A.page.locator('#weekReviewNotice [data-act="syncReviewOpen"]').first().isVisible());
    assert.deepEqual(await A.page.evaluate(()=>state.syncReviews.filter(c=>c.kind==='capture')),beforeApply.snapshot);
    assert.deepEqual(await counts(A.page),after);
   }
   await A.nav('Painel');await synced(A.page);
  }
  const done=revision;
  for(let i=0;i<3;i++){await returnToApp(A.page);await returnToApp(B.page);await synced(A.page);await synced(B.page);await A.page.waitForTimeout(400)}
  // Advance wall-clock in the browser; no payment, data, Drive or backend.
  await A.page.clock.install(midnightProbe?{time:new Date(Date.parse(referenceDate+'T03:00:00Z')+86400000-120000)}:{});await A.page.clock.fastForward(310000);await returnToApp(A.page);await synced(A.page);
  assert.equal(revision,done);if(timerLoop||chainCase)assert.deepEqual(await A.page.evaluate(()=>plan().timer),timerBefore);assert.deepEqual(await counts(A.page),after);assert.equal(await A.page.locator('#mentorCloudDiagnostic').count(),0);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({test:chainCase==='explicit'?'3379d7a explicit-concurrent-marks -> isolated archive + review + undo':chainCase==='legacy'?'7567df9 absent+ambiguous legacy alias -> full sync':chainCase?'a18cde8 protected compatible -> full sync':weekLoop?'cbc4fc2 week conflict -> full sync':combineLoop?'old combine -> monotone days -> full sync':'old declared-only -> new full sync',revision,blockedRevision,counts:[after.completed,after.total],quiz:after.quiz[0].total,virtualElapsedMs:310000}));
  await A.context.close();await B.context.close();return
 }
 if(unrelated){
  const card=p=>p.evaluate(()=>state.cards[0]?.a);
  const correctionBadge=p=>p.waitForFunction(()=>document.querySelector('#mentorSyncBadge')?.textContent.includes('Correções OK')&&document.querySelector('#mentorSyncBadge')?.textContent.includes('histórico pendente'),{},{timeout:30000});
  const assertCard=async()=>{assert.equal(await card(A.page),'Resposta A');assert.equal(await card(B.page),'Resposta B')};
  const bank=()=>{
   const {gunzipSync}=require('node:zlib'),parts={};let chunks=[];
   const flush=()=>{if(chunks.length)Object.assign(parts,JSON.parse(gunzipSync(Buffer.concat(chunks)).toString()));chunks=[]};
   for(const id of manifest){const body=blocks.get(id);assert.ok(body);if(body[0]==='s')flush();chunks.push(Buffer.from(body.slice(1),'base64'))}flush();
   const {meta,arrays}=JSON.parse(parts.root);for(const [k,n] of arrays)meta[k]=Array.from({length:n},(_,i)=>JSON.parse(parts['a/'+k+'/'+i]));return meta;
  };
  await Promise.all(P.map(p=>online(p,false)));await A.page.evaluate(()=>drivePauseSync(true));
  for(const [p,a] of [[A.page,'Resposta A'],[B.page,'Resposta B']])await p.evaluate(async a=>{state.cards[0].a=a;await persist(true);await studyQueue},a);
  await append(A.page,bundle);await verify(A.page,'offline unique A',true,[121,138]);await verify(B.page,'offline B unaffected',false,[78,90]);
  await measure('unrelated B upload first',async()=>{await online(B.page,true);await synced(B.page)});
  assert.equal(bank().cards[0].a,'Resposta B');
  await measure('independent correction A upload',async()=>{await online(A.page,true);await correctionBadge(A.page)});
  await measure('independent correction B receive',async()=>{await returnToApp(B.page);await contains(B.page,bundle.id);await synced(B.page)});
  await assertCard();for(const p of P)await verify(p,'conflict remains, correction converged',true,[121,138]);
  assert.equal(bank().cards[0].a,'Resposta B');assert.equal(bank().declaredScores.length,1);assert.deepEqual(bank().logs,logs);assert.deepEqual(bank().plans[0].focusHistory,sessions);
  await online(B.page,false);await B.nav('Painel');assert.equal(await B.page.locator('details[data-declared-scores]').count(),0,'sem histórico de correções no Painel');await B.nav('Objetivos');const corrections=B.page.locator('details[data-declared-scores]');assert.equal(await corrections.evaluate(el=>el.open),false,'correções recolhidas por padrão');await corrections.locator('summary').click();assert.equal(await corrections.evaluate(el=>el.open),true,'correções acessíveis sob demanda');await B.page.getByRole('button',{name:'Desfazer correção declarada'}).click();await contains(B.page,undo.id);await B.page.evaluate(()=>studyQueue);
  await measure('independent undo B upload',async()=>{await online(B.page,true);await synced(B.page)});
  await measure('independent undo A receive',async()=>{await returnToApp(A.page);await contains(A.page,undo.id);await correctionBadge(A.page)});
  await assertCard();for(const p of P)await verify(p,'conflict preserved, undo converged',false,[78,90]);
  assert.equal(bank().cards[0].a,'Resposta B');assert.equal(bank().declaredScores.length,2);assert.deepEqual(bank().logs,logs);assert.deepEqual(bank().plans[0].focusHistory,sessions);
  await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await correctionBadge(A.page);await assertCard();await verify(A.page,'conflict reopened',false,[78,90]);
  assert.equal((await stored(A.page)).pause,true);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({test:'independent declared ledger amid divergent card history',times,revision,focusRev,rpcCount,errors},null,2));
  await A.context.close();await B.context.close();return
 }
 // A and B independently store the same declaration while offline. A's Drive is paused.
 await Promise.all(P.map(p=>online(p,false)));await A.page.evaluate(()=>drivePauseSync(true));
 await append(A.page,bundle);await append(B.page,structuredClone(bundle));
 await verify(A.page,'offline A',true,[121,138]);await verify(B.page,'offline B',true,[121,138]);
 await A.page.reload();await A.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);
 await verify(A.page,'offline reopen A',true,[121,138]);
 await measure('concurrent reconnect',async()=>{await Promise.all(P.map(p=>online(p,true)));await Promise.all(P.map(synced))});
 for(const p of P){await verify(p,'concurrent',true,[121,138]);assert.equal((await stored(p)).corrections.length,1)}
 // Undo flows independently B → paused A. A must receive tombstone automatically.
 await online(B.page,false);await B.nav('Painel');assert.equal(await B.page.locator('details[data-declared-scores]').count(),0,'sem histórico de correções no Painel');await B.nav('Objetivos');const corrections=B.page.locator('details[data-declared-scores]');assert.equal(await corrections.evaluate(el=>el.open),false,'correções recolhidas por padrão');await corrections.locator('summary').click();assert.equal(await corrections.evaluate(el=>el.open),true,'correções acessíveis sob demanda');await B.page.getByRole('button',{name:'Desfazer correção declarada'}).click();await contains(B.page,undo.id);await B.page.evaluate(()=>studyQueue);await B.page.reload();await B.page.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await verify(B.page,'offline undo B',false,[78,90]);
 await measure('undo B upload',async()=>{await online(B.page,true);await synced(B.page)});
 await measure('undo A receive',async()=>{await returnToApp(A.page);await contains(A.page,undo.id);await synced(A.page)});
 for(const p of P){const d=await stored(p);assert.equal(d.corrections.length,2);await verify(p,'undo propagated',false,[78,90])}
 // A → B after undo, a new independent declaration (same correction values, new IDs).
 const restored=structuredClone(bundle);restored.id='b8654666-33f4-4447-9427-b0fdea34912d';restored.rows=restored.rows.map((r,i)=>({...r,id:['c49d93d4-e8ac-48b1-aaa1-9893abdedc2d','ab567c28-b642-467c-8ab3-15b3f79ba5fb','b9d4bc42-bd2d-4529-911c-a60dc732f841'][i]}));
 await measure('new correction paused A upload',async()=>{await append(A.page,restored);await synced(A.page)});
 await measure('new correction B receive',async()=>{await returnToApp(B.page);await contains(B.page,restored.id);await synced(B.page)});
 for(const p of P){await verify(p,'restored declaration',true,[121,138]);assert.equal((await stored(p)).corrections.length,3)}
 const rev=revision;
 for(let i=0;i<2;i++)for(const p of P){await p.reload();await p.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked);await synced(p);await verify(p,'reopen '+i,true,[121,138])}
 assert.equal(revision,rev,'repeated sync must not create history revisions');assert.equal((await stored(A.page)).pause,true,'Drive pause must stay intact');assert.equal((await stored(B.page)).pause,false);
 assert.deepEqual(errors,[]);assert.equal(Object.keys(focusEvents).length,1,'no invented time or duplicate sessions');
 console.log(JSON.stringify({test:'declared scores two isolated profiles, fake RPC; actual IDB, panel and auth client',total:'121/138',previous:'78/90',practice:'15/20',times,revision,focusRev,rpcCount,errors},null,2));
 await A.context.close();await B.context.close()
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
