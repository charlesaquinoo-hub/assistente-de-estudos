'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const base='http://localhost:8101/',root=process.env.QA_ROOT||process.cwd(),output=process.env.QA_OUTPUT,check=!process.env.BASELINE;
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
 try{
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo'});
 const errs=[];let calls=0;
 await c.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.hostname==='generativelanguage.googleapis.com')return r.fulfill({status:++calls===1?503:200,json:{ok:true},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
 if(u.pathname.endsWith('/rpc/mentor_sync94'))return r.fulfill({json:{revision:0,delta:{},accepted:true},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
 if(u.origin+'/'!==base)return r.abort();
 const f=path.resolve(root,u.pathname.slice(1)||'index.html');return f.startsWith(path.resolve(root)+'/')&&fs.existsSync(f)?r.fulfill({path:f}):r.abort();
 });
 const page=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.dismiss());return p};
 const shot=async(p,n)=>{if(output)await p.screenshot({path:output+'/'+n+'.png'})};
 const p=await page();await p.goto(base);await p.waitForFunction(()=>storageMode==='IndexedDB'&&!document.querySelector('main').inert);
 const audit=await p.evaluate(async()=>{
 const noKey=await gemini(':generateContent',{}).catch(e=>e.message);
 const blank=document.querySelector('#screen').innerText.slice(0,80);
 state=initial();Object.assign(plan(),{name:'Analista Tributário Receita Federal',ref:'Receita Federal'});
 const o=Mentor.update26(state),rank=historicalReferenceEntries(),text=h=>{const el=document.createElement('div');el.innerHTML=h;return el.textContent};
 const incidence=text(viewPriorityRanking()).slice(0,390),reference=text(referenceRanking()).slice(0,250);
 const cargo={topics:studyItems().length,known:studyItems().filter(t=>Number.isFinite(effectiveInc(t))).length,rank:rank.length,withRate:rank.filter(t=>t.value!==null).length,allowed:historicalReferenceAllowed(o)};
 const names=['Contabilidade Geral','Contabilidade geral','Português','Língua Portuguesa','Direito Tributário','Direito tributário'];
 const topics2=names.map((subject,i)=>({id:'t'+i,subject,group:subject,name:'Tema '+i,inc:null,source:'Teste'}));
 const now=Date.now(),ids=topics2.map(t=>t.id);
 const pl={name:'Objetivo fictício',own:true,ids,localIds:ids,ref:'Teste local',weights:Object.fromEntries(names.map(n=>[n,1])),capacity:{auto:false,minutes:[360,360,360,360,360,0,0],block:30},focusHistory:[{id:'t0',ended:now-1,ms:6300000},{id:'t1',ended:now-2,ms:10000}]};
 state={...initial(),topics:topics2,plans:[pl],logs:[{id:'t0',fresh:true,n:125,ok:106,time:now-100}]};
 const rows=pilotReport(pl,{days:[],synced:true}).materias;
 const views=[];
 for(const name of [...studyNavPrimary,...studyNavSecondary]){
 tab=name;render();const el=document.querySelector('#screen');views.push([name,el.innerText.length,document.documentElement.scrollWidth]);
 }
 tab='Painel';render();
 const panel=document.querySelector('.dashTime').innerText,score=text(dashboardOverview()).includes('85%');
 const raw=JSON.stringify(state),chart=text(dashboard());
 const stable=raw===JSON.stringify(state);
 return {noKey,blank,cargo,incidence,reference,rows,views,panel,score,stable,chart:chart.slice(0,370),ids:plan().ids.length};
 });
 console.log(JSON.stringify(audit,null,2));
 await p.locator('.dashTime').scrollIntoViewIfNeeded();await shot(p,'painel');
 const ai=await p.evaluate(async()=>{const r=await tutorGeminiFetch(':generateContent',{method:'GET'});return r.r.status});assert.equal(ai,200);assert.equal(calls,2);
 console.log('Gemini fictício 503 → 200, chamadas',calls);
 if(check){
  await p.evaluate(()=>{
   const hang=()=>new Promise(()=>{});
   window.mentorAuth={emailOtp:{sendVerificationOtp:hang},signIn:{emailOtp:hang}};
   document.querySelector('#screen').innerHTML=mentorCloud.panel();
   const f=document.querySelector('#mentorSign');f.elements.email.value='qa@example.invalid';f.requestSubmit();
  });
  const restored=()=>p.waitForFunction(()=>document.querySelector('#syncLabel').innerText.includes('demorou')&&!document.querySelector('#mentorSign button').disabled,null,{timeout:13000});
  await restored();
  await p.evaluate(()=>{const f=document.querySelector('#mentorSign');f.elements.code.hidden=false;f.elements.code.value='000000';f.requestSubmit()});
  await restored();console.log('2 timeouts no formulário fictício, botão liberado');
 }
 await p.close();
 for(const f of ['reparar-drive.html','ajuste-sessao-curta.html','limpeza-drive.html','demo/missoes-fuga-submersa.html','recuperacao/assistente-estudo-exemplo.html']){
 const a=await page();await a.goto(base+f);await a.waitForTimeout(150);console.log(f,(await a.locator('body').innerText()).slice(0,80));await a.close();
 }
 const q=await page();
 await q.addInitScript(()=>{localStorage.setItem('mentor-connected-v1','yes');localStorage.setItem('mentor-connected-owner-v1','qa');
 const user={id:'qa',emailVerified:true},token='e30.'+btoa(JSON.stringify({sub:user.id,exp:Date.now()/1000+3600})).replace(/=+$/,'')+'.x';
 window.mentorAuth={getSession:async()=>({data:{user,session:{token}}})}});
 await q.goto(base);await q.waitForFunction(()=>document.querySelector('#mentorSyncBadge').title.includes('sem histórico'),null,{timeout:12000});
 const badge=()=>q.locator('#mentorSyncBadge').evaluate(e=>[e.dataset.status,e.innerText,e.title]);
 console.log('empty',await badge());await shot(q,'sincronizacao');
 if(check)assert.equal((await badge())[0],'ok');
 await q.evaluate(()=>{window.mentorAuth.getSession=()=>new Promise(()=>{});window.dispatchEvent(new Event('focus'))});
 await q.waitForFunction(()=>document.querySelector('#mentorSyncBadge').title.includes('demorou'),null,{timeout:15000});console.log('timeout',await badge());
 assert.equal((await badge())[0],'pending');
 await q.waitForFunction(()=>document.querySelector('#mentorSyncBadge').dataset.status==='busy',null,{timeout:4000});console.log('retry',await badge());
 console.log({errs});assert.deepEqual(errs,[]);
 if(check){
 assert.equal(audit.ids,6);
 assert.match(audit.chart,/Contabilidade Geral85% · 106\/12501:45:10/);
 assert.doesNotMatch(audit.chart,/Contabilidade geral/);
 assert.equal(audit.rows.length,6);
 assert.equal(audit.cargo.withRate,289);assert.equal(audit.cargo.known,0);
 assert.match(audit.noKey,/Configure a chave/);assert.ok(audit.stable&&audit.score);
 assert.match(audit.panel,/6%.*30h/);assert.match(audit.panel,/01:45:10/);
 assert.equal(audit.views.length,10);assert.ok(audit.views.every(v=>v[1]>0&&v[2]<=390));
 assert.match(audit.reference,/onfiança/);assert.match(audit.incidence,/sem dados/i);
 assert.equal(audit.cargo.allowed,false);assert.equal(audit.cargo.rank,318);assert.equal(audit.cargo.topics,766);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
