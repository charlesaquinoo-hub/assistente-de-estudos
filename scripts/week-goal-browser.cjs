#!/usr/bin/env node
'use strict';
// Disposable, fictitious histories; no live network or account.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),output=process.env.QA_WEEK_OUTPUT;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const topics=Array.from({length:30},(_,i)=>({id:'t'+i,name:'Assunto fictício '+String(i+1).padStart(2,'0'),subject:'Matéria fictícia '+(i%5+1),group:'Matéria fictícia '+(i%5+1),inc:null,source:''}));
const iso=day=>new Date(Date.UTC(2026,11,28-day,15)).toISOString().slice(0,10);
const history=topics.map((t,i)=>({id:t.id,ms:1800000,date:i===0?'2026-10-01':iso(6+i),ended:Date.parse((i===0?'2026-10-01':iso(6+i))+'T15:00:00Z'),sessionId:'00000000-0000-4000-8000-'+String(i).padStart(12,'0')}));
const fixture={topics,plans:[{name:'Objetivo fictício – Semana',own:true,ids:topics.map(t=>t.id),localIds:topics.map(t=>t.id),weights:Object.fromEntries(topics.map(t=>[t.group,1])),ref:'Somente dados fictícios',capacity:{auto:false,minutes:Array(7).fill(120),block:30},focusHistory:history,studyReviewDays:Object.fromEntries(topics.slice(1,4).map(t=>[t.id,{'2026-12-24':true}]))}],active:0,onboarded:true,logs:[],notes:[],cards:[]};
async function open(browser,dir){
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html',file=path.resolve(dir,name);
  if(path.dirname(file)!==dir||!fs.existsSync(file)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'text/plain','Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const context=await browser.newContext({viewport:{width:1150,height:940},timezoneId:'America/Sao_Paulo'});
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await context.addInitScript(({seed,origin})=>{
  if(location.origin===origin&&!localStorage.getItem('fictitious-week-seed')){
   localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('fictitious-week-seed','1');
  }
 },{seed:fixture,origin});
 const page=await context.newPage();
 await page.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'));
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{await page.goto(origin);await ready(page);await navigate(page);return {context,page,server,errors}}
 catch(e){await context.close();await new Promise(r=>server.close(r));throw e}
}
async function ready(page){await page.waitForFunction(()=>typeof state!=='undefined'&&storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert)}
async function navigate(page){await page.locator('.navGroup [data-act="nav"][data-id="Semana"]').click();await page.getByRole('heading',{name:'Minha semana'}).waitFor()}
async function shot(page,name){if(output){fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,name+'.png')})}}
async function close(x){await x.context.close();await new Promise(r=>x.server.close(r))}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  if(process.env.QA_WEEK_BASE){
   const x=await open(browser,path.resolve(process.env.QA_WEEK_BASE));
   try{
    assert.equal(await x.page.locator('#weekTimePlan').count(),0);
    assert.equal(await x.page.evaluate(()=>plan().focusHistory.length),30);
    assert.equal(await x.page.evaluate(()=>{const copy=structuredClone(state);copy.plans[copy.active].studyGoalMinutes=75;return validate(copy).plans[copy.active].studyGoalMinutes}),75);
    await shot(x.page,'Semana-ANTES');await x.page.locator('[data-act=weekEdit]').first().click();
    await shot(x.page,'Disponibilidade-ANTES');
    console.log('BASE: 30 sessões fictícias preservadas; sem painel de meta/disponibilidade/aulas; campo aditivo de meta aceita roundtrip no fallback.');
    assert.deepEqual(x.errors,[]);
   }finally{await close(x)}
  }
  const x=await open(browser,root);
  try{
   const {page}=x,summary=page.locator('#weekTimePlan'),before=await page.evaluate(()=>JSON.stringify(plan().focusHistory));
   await summary.waitFor();
   assert.match(await summary.innerText(),/30 min\/dia · Sugestão padrão/);
   assert.match(await summary.innerText(),/840 min disponíveis/);
   assert.match(await summary.innerText(),/14 aulas médias de ~50 min/);
   assert.match(await summary.innerText(),/16 revisões pendentes/);
   assert.equal(await page.evaluate(()=>plan().studyGoalMinutes),undefined);await shot(page,'Semana-DEPOIS-padrao');
   await page.locator('[data-act=weekEdit]').first().click();await shot(page,'Disponibilidade-DEPOIS');
   const goal=page.locator('#fields [name=goalMinutes]');
   await goal.fill('75');await page.getByRole('button',{name:'Salvar',exact:true}).click();
   await page.evaluate(()=>studyQueue);await page.waitForFunction(()=>pendingWrites===0);
   assert.match(await summary.innerText(),/75 min\/dia · Sua meta pessoal/);
   await page.reload();await ready(page);await navigate(page);
   assert.match(await summary.innerText(),/75 min\/dia · Sua meta pessoal/);
   assert.match(await summary.innerText(),/840 min disponíveis/);
   assert.match(await summary.innerText(),/14 aulas médias de ~50 min/);
   assert.equal(await page.evaluate(()=>JSON.stringify(plan().focusHistory)),before);
   assert.equal(await page.evaluate(()=>validate(JSON.parse(JSON.stringify(state))).plans[state.active].studyGoalMinutes),75);
   await shot(page,'Semana-DEPOIS-meta-pessoal');
   const numbers=await page.evaluate(()=>{
    const days=weekly(),q=weekReviewPlan(plan(),days);
    const assigned=days.flatMap((d,i)=>[...d.slots.filter(s=>s.review).map(s=>s.id),...q.rows[i].extra.map(s=>s.id)]);
    return {assigned:assigned.length,unique:new Set(assigned).size,pending:q.pending.length,rows:days.map((d,i)=>({date:d.date,newMinutes:d.slots.filter(s=>!s.review).reduce((n,s)=>n+s.min,0),reviewMinutes:q.rows[i].used,extra:q.rows[i].extra.reduce((n,s)=>n+s.min,0),cap:q.rows[i].cap}))};
   });
   assert.equal(numbers.assigned+numbers.pending,30);assert.equal(numbers.assigned,numbers.unique);
   assert.ok(numbers.rows.every(row=>row.newMinutes>=90&&row.reviewMinutes+row.extra<=row.cap));
   await page.locator('[data-act=weekEdit]').first().click();await goal.fill('');
   await page.getByRole('button',{name:'Salvar',exact:true}).click();await page.evaluate(()=>studyQueue);
   assert.match(await summary.innerText(),/30 min\/dia · Sugestão padrão/);
   assert.equal(await page.evaluate(()=>plan().studyGoalMinutes),undefined);
   assert.deepEqual(x.errors,[]);
   console.log('CANDIDATA: padrão 30, meta 75 persistida/reaberta/restaurada, disponibilidade 840 e 14 aulas de 50, histórico intacto.');
   console.log('CANDIDATA: '+JSON.stringify(numbers));
  }finally{await close(x)}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
