#!/usr/bin/env node
'use strict';
// Browser integration uses only disposable contexts and fictitious records.
// Run with Playwright installed separately; no application dependency is added.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const allowed=new Set(['mentor.js','study-review.js','index.html','missions.js','missions.css','exam-programmatic-parser.js','simulados.js','simulados-anexos.js','rotacao-drive.js','sw.js','manifest.webmanifest','icon-192.png','icon-512.png']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 const name=pathname==='/'?'index.html':pathname.slice(1);
 if(!allowed.has(name)){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(name)],'Cache-Control':'no-store'});
 fs.createReadStream(path.join(root,name)).pipe(res);
});
const now=Date.now();
const fixture={
 topics:[
  {id:'t1',name:'Interpretação de textos',subject:'Português',group:'Português',inc:30,source:'Amostra fictícia'},
  {id:'t2',name:'Sintaxe',subject:'Português',group:'Português',inc:10,source:'Amostra fictícia'},
  {id:'extra',name:'Prática complementar',subject:'Português',group:'Português',inc:null,source:'Material fictício'}
 ],
 plans:[{name:'Analista — objetivo fictício',own:true,ids:['t1','t2','extra'],localIds:['t1','t2'],weights:{Português:1},ref:'Dados fictícios de integração',practiceOnly:['extra'],capacity:{auto:false,minutes:[60,60,60,60,60,60,60],block:30}}],
 myQuestions:['A','B','C'].map(id=>({id,topic:'t1',q:'Questão fictícia '+id,answers:['Certa','Errada'],why:'Explicação fictícia'})),
 active:0,onboarded:true,logs:[],notes:[],
 cards:Array.from({length:4415},(_,i)=>({id:'t1',q:'Pergunta fictícia '+i,a:'Resposta fictícia '+i,due:i?now+20*86400000:0,step:0,...(i<4407?{ankiKey:JSON.stringify(['fixture-'+i,0]),ankiDeck:'Português',reason:'Anki'}:{reason:'pessoal'})}))
};
const checks=[];
let browser;
async function ready(page){await page.waitForFunction(()=>typeof state!=='undefined'&&storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert)}
async function saved(page){await page.evaluate(()=>studyQueue);await page.waitForFunction(()=>pendingWrites===0)}
async function navigate(page,label,mobile=false){
 if(mobile&&!['Painel','Hoje','Flashcards','Praticar'].includes(label)){
  await page.locator('.studyMobileNav [data-act="navMore"]').click();
  await page.locator('#studyMoreDialog [data-act="nav"]').filter({hasText:label}).click();
 }else await page.locator((mobile?'.studyMobileNav':'.navGroup')+' [data-act="nav"][data-id="'+label+'"]').click();
}
async function startContext(origin,viewport){
 const context=await browser.newContext({viewport,hasTouch:viewport.width<=620,isMobile:viewport.width<=620,acceptDownloads:true,timezoneId:'America/Sao_Paulo'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await context.addInitScript(({seed,origin})=>{
  // Playwright also evaluates init scripts in the initial about:blank document
  // and in child frames. Seed storage only in this disposable application origin.
  if(location.origin!==origin)return;
  if(!localStorage.getItem('study-qa-seeded')){
   localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));
   localStorage.setItem('study-qa-seeded','1');
   localStorage.setItem('estudos-comemoracoes','off');
  }
 },{seed:fixture,origin});
 const errors=[];
 const attach=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept())};
 context.on('page',attach);
 const page=await context.newPage();await page.goto(origin);await ready(page);
 return {context,page,errors};
}
async function checkMobileMissions(page){
 await navigate(page,'Praticar',true);
 const action=name=>page.locator('[data-act="'+name+'"]');
 const toggle=page.getByRole('switch',{name:'Ativar Missões',exact:true});
 assert.equal(await toggle.count(),0);
 await action('missionLobby').click();
 assert.ok(await toggle.isChecked());
 await toggle.uncheck();
 assert.equal(await action('missionStart').count(),0);
 await action('missionExit').click();
 await action('play').filter({hasText:'Meus quizzes'}).click();
 for(let i=0;i<3;i++){
  const prompt=await page.locator('.quizPrompt').innerText();
  await action('quizPick').filter({hasText:prompt.endsWith('B')?'Certa':'Errada'}).click();
  await action('quizNext').click();
 }
 await saved(page);
 assert.deepEqual(await page.evaluate(()=>quizHistory().at(-1).missed.slice().sort()),['A','C']);
 assert.equal(await page.evaluate(()=>state.cards.filter(c=>c.reason==='erro').length),2);
 const before=await page.evaluate(()=>JSON.stringify(state));
 await action('lobby').click();
 assert.equal(await action('quizErrors').count(),0);
 await page.reload();await ready(page);await navigate(page,'Praticar',true);
 assert.equal(await toggle.count(),0);
 assert.equal(await action('missionLobby').innerText(),'Missões');
 await action('missionLobby').click();
 assert.equal(await toggle.isChecked(),false);
 assert.equal(await action('missionLobby').count(),0);
 await toggle.check();
 assert.ok(await page.locator('#missionTimed').isChecked());
 assert.equal(await page.locator('#missionDuration').inputValue(),'150');
 await page.locator('#missionDuration').selectOption('300');
 await action('missionStart').filter({hasText:'Água'}).click();
 assert.equal(await page.evaluate(()=>mission.durationMs),300000);
 assert.ok(await page.locator('.missionClockEmphasis').isVisible());
 assert.deepEqual(await page.evaluate(()=>mission.items.map(x=>x.q.id).sort()),['A','C']);
 const positions=()=>page.evaluate(()=>['#missionStage','.quizPrompt','#missionChoices','#missionNext'].map(sel=>document.querySelector(sel).getBoundingClientRect().top+scrollY));
 const layout=await positions();
 assert.equal(await page.locator('.missionFace').innerText(),'🙂');
 await page.evaluate(()=>{mission.deadline=Date.now()+10000;missionTick()});
 assert.equal(await page.locator('#missionStage').getAttribute('data-pressure'),'critical');
 assert.match(await page.locator('#sceneStatus').innerText(),/Quase submerso/);
 assert.equal(await page.locator('.missionFace').innerText(),'😰');
 await page.evaluate(()=>{mission.deadline=Date.now();});
 await page.waitForFunction(()=>!document.querySelector('#missionNext').disabled);
 assert.match(await page.locator('#missionFeedback').innerText(),/Tempo encerrado/);
 assert.deepEqual(await positions(),layout);
 await page.evaluate(()=>{missionPick('Certa');render()});
 assert.equal(await page.locator('#missionClock').innerText(),'00:00');
 assert.equal(await page.locator('.missionFace').innerText(),'😵‍💫');
 assert.equal(await action('missionPick').first().isDisabled(),true);
 await page.locator('#missionNext').click();
 assert.equal(await page.locator('#missionNext').isDisabled(),true);
 assert.equal(await page.evaluate(()=>mission.water),96);
 assert.deepEqual(await positions(),layout);
 await action('missionPick').filter({hasText:'Certa'}).click();
 assert.deepEqual(await positions(),layout);
 await page.locator('#missionNext').click();
 assert.ok(await page.evaluate(()=>mission.water<70));
 assert.match(await page.locator('.missionArena').innerText(),/1\/2 acertos/);
 await action('missionLobby').click();
 for(const mode of ['Bomba','Chefe','Automático']){
  if(mode!=='Bomba')await page.locator('#missionTimed').uncheck();
  await action('missionStart').filter({hasText:mode}).click();
  if(mode==='Bomba'){
   assert.equal(await page.locator('.bombWitness').innerText(),'🙂');
   await page.evaluate(()=>{mission.deadline=Date.now()+60000;missionTick()});
   assert.equal(await page.locator('.bombWitness').innerText(),'😟');
   await page.evaluate(()=>{mission.deadline=Date.now()+9000;missionTick()});
   assert.equal(await page.locator('.bombWitness').innerText(),'😰');
   assert.ok(await page.locator('.fuse').evaluate(el=>parseFloat(el.closest('.missionStage').style.getPropertyValue('--fuse'))<7));
   assert.match(await page.locator('#chargeTime').innerText(),/00:0[89]/);
   await action('missionPick').filter({hasText:'Certa'}).click();
   assert.equal(await page.locator('#chargeTime').innerText(),'OFF');
   assert.equal(await page.locator('.bombWitness').innerText(),'😌');
   await action('missionNext').click();
   await page.evaluate(()=>{mission.deadline=Date.now();missionTick()});
   assert.equal(await page.locator('.bombWitness').innerText(),'😱');
  }else assert.equal(await page.locator('#missionClock').count(),0);
  if(mode==='Chefe'){
   assert.equal(await page.locator('#missionStreak').innerText(),'0');
   assert.equal(await page.locator('#bossHp').innerText(),'2');
   const stage=page.locator('#missionStage'),dialogue=page.locator('.missionDialogue');
   assert.equal(await stage.locator('.missionDialogue').count(),0);
   const stageBox=await stage.boundingBox(),dialogueBox=await dialogue.boundingBox();
   assert.ok(stageBox&&dialogueBox&&dialogueBox.y>=stageBox.y+stageBox.height,'Fala não sobrepõe o palco');
   assert.ok(await stage.locator('.shot').evaluate(el=>el.getBoundingClientRect().width>0),'Há espaço para o disparo');
   await action('missionPick').filter({hasText:'Certa'}).click();
   assert.equal(await page.locator('#bossHp').innerText(),'1');
   assert.equal(await page.locator('#missionStage').getAttribute('data-hit'),'boss');
   assert.equal(await stage.locator('.shot').evaluate(el=>getComputedStyle(el).animationDuration),'0.85s');
   assert.equal(await stage.locator('.sentinel').evaluate(el=>getComputedStyle(el).animationDuration),'1.2s');
   assert.equal(await page.locator('#missionStreak').innerText(),'1');
   await action('missionNext').click();
   await action('missionPick').filter({hasText:'Errada'}).click();
   assert.equal(await page.locator('#missionStage').getAttribute('data-hit'),'player');
   assert.equal(await page.locator('#missionStreak').innerText(),'0');
   assert.equal(await page.locator('#shieldHp').innerText(),'0');
   assert.equal(await page.locator('#bossHp').innerText(),'1');
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await action('missionExit').click();
  await action('missionLobby').click();
 }
 await action('missionStart').filter({hasText:'Bomba'}).click();
 await toggle.uncheck();
 assert.equal(await action('missionLobby').count(),0);
 assert.ok(await page.evaluate(()=>mission===null&&missionClockHandle===null));
 await toggle.check();
 assert.equal(await action('missionStart').count(),4);
 await saved(page);
 assert.equal(await page.evaluate(()=>JSON.stringify(state)),before);
 assert.equal(await page.evaluate(async()=>JSON.stringify((await dbRead()).state)),before);
 checks.push('celular 390×844: Quiz cria cartões, Missões usa IDs exatos, cronômetro encerra uma vez, controles estáveis e dados preservados');
}
function sampleReadingPdf(first='Texto de teste para grifar.'){
 const stream=text=>'BT /F1 18 Tf 55 750 Td ('+text+') Tj ET';
 const a=stream(first)+' BT /F1 18 Tf 55 700 Td (Outra linha para revisao.) Tj ET',b=stream('Segunda pagina do material.');
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R 8 0 R] /Count 3 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',...([a,b].map(s=>'<< /Length '+Buffer.byteLength(s)+' >>\nstream\n'+s+'\nendstream')),'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << >> /Contents 9 0 R >>','<< /Length 0 >>\nstream\nendstream'];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
 const start=Buffer.byteLength(pdf);pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return Buffer.from(pdf);
}
async function checkReading(page,mobile=false){
 await navigate(page,'PDF e resumo',mobile);
 const file={name:'leitura-ficticia.pdf',mimeType:'application/pdf',buffer:sampleReadingPdf()};
 const open=async(pdf=file)=>{await page.locator('#readingFile').setInputFiles(pdf);await page.waitForFunction(()=>!reader.loading&&!!document.querySelector('#studyPdfPage canvas')&&document.querySelector('#studyPdfStatus').textContent==='')};
 const select=async(partial=false)=>page.evaluate(partial=>{const el=[...document.querySelectorAll('#studyPdfPage .textLayer span')].find(x=>x.textContent.includes('Texto de teste'));const range=document.createRange();if(partial){range.setStart(el.firstChild,0);range.setEnd(el.firstChild,5)}else range.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);keepSelection()},partial);
 const waitMarks=()=>page.waitForFunction(()=>document.querySelectorAll('.studyMarkLayer i').length>0&&document.querySelector('#studyPdfStatus').textContent==='');
 await open();
 assert.equal(await page.locator('#readingTopic').inputValue(),'');
 await select(true);assert.ok(await page.locator('[data-reading-mark=yellow]').isDisabled());
 await page.locator('#readingTopic').selectOption('t1');await page.waitForFunction(()=>!!document.querySelector('.studyMarkLayer'));
 assert.equal(await page.evaluate(()=>reader.pages[1].text),null,'Páginas seguintes ainda não extraídas');
 await select(true);await page.locator('[data-reading-mark=yellow]').click();await saved(page);await waitMarks();
 assert.equal(await page.evaluate(()=>state.notes.length),1);
 assert.equal(await page.evaluate(()=>state.notes[0].quote),'Texto');
 assert.deepEqual(await page.evaluate(()=>state.notes[0].mark.anchor),[0,5]);
 await page.locator('#pdfZoomIn').click();await waitMarks();
 await select(true);await page.locator('[data-reading-mark=blue]').click();await saved(page);await waitMarks();
 assert.equal(await page.evaluate(()=>state.notes.length),1,'Mesmo trecho em zoom diferente não duplica');
 assert.equal(await page.evaluate(()=>state.notes[0].mark.color),'blue');
 await select();await page.locator('#readingClearSelection').click();
 assert.ok(await page.locator('[data-reading-mark=green]').isDisabled());
 await select();await page.locator('#readingTopic').selectOption('t2');
 await page.waitForFunction(()=>document.querySelector('#studyPdfStatus').textContent==='');
 assert.ok(await page.locator('[data-reading-mark=green]').isDisabled());
 assert.equal(await page.locator('.studyMarkLayer i').count(),0);
 await page.locator('#readingTopic').selectOption('t1');await waitMarks();
 await page.locator('[data-act=editNote]').click();await page.locator('[name=markColor]').selectOption('green');await page.locator('[name=body]').fill('Minha observação de teste');await page.locator('#form button[type=submit],#form button.primary').click();await saved(page);
 assert.equal(await page.evaluate(()=>state.notes[0].mark.color),'green');
 await page.evaluate(()=>{state.notes.push({id:'legado-teste',topic:'t1',file:'antigo.pdf',page:1,hash:'legado',quote:'Trecho antigo',body:'Nota antiga'});persist()});await saved(page);await waitMarks();
 assert.ok(await page.getByText('Nota antiga',{exact:true}).isVisible());
 await page.locator('[data-act=readNext]').click();await page.waitForFunction(()=>document.querySelector('#studyPdfPage .textLayer span')?.textContent.includes('Segunda'));
 await page.locator('[data-act=readNext]').click();await page.waitForFunction(()=>!document.querySelector('#studyPdfNoText').hidden&&document.querySelector('#studyPdfStatus').textContent==='');
 assert.ok(await page.locator('[data-reading-mark=green]').isDisabled());
 await page.locator('[data-act=readPrev]').click();await page.waitForFunction(()=>document.querySelector('#studyPdfPage .textLayer span')?.textContent.includes('Segunda'));
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.context().setOffline(true);
 await page.locator('#readingPin').check();await page.waitForFunction(()=>reader.pinned&&!reader.pinBusy);
 await page.reload({waitUntil:'domcontentloaded'});await ready(page);await navigate(page,'PDF e resumo',mobile);
 await page.waitForFunction(()=>reader.pinned&&!reader.loading&&document.querySelector('#studyPdfStatus')?.textContent==='');
 assert.ok(await page.locator('#readingPin').isChecked());
 assert.equal(await page.locator('#readingPage').inputValue(),'2');
 await page.locator('[data-act=readPrev]').click();await waitMarks();
 assert.equal(await page.evaluate(()=>state.notes.find(n=>n.mark).body),'Minha observação de teste');
 await page.context().setOffline(false);
 await open({...file,buffer:sampleReadingPdf('Outro PDF com nome igual.')});
 assert.equal(await page.locator('.studyMarkLayer i').count(),0,'Arquivo diferente com mesmo nome não herda grifos');
 await open(file);await waitMarks();
 await page.locator('[data-act=deleteNote]').first().click();await saved(page);
 await page.waitForFunction(()=>!!document.querySelector('.studyMarkLayer')&&!document.querySelector('.studyMarkLayer i'));
 assert.equal(await page.evaluate(()=>state.notes.length),1);
 assert.equal(await page.evaluate(()=>state.notes[0].id),'legado-teste');
 await page.locator('[data-act=deleteNote]').click();await saved(page);
 assert.equal(await page.evaluate(()=>state.notes.length),0);
 await navigate(page,'Hoje',mobile);await navigate(page,'PDF e resumo',mobile);
 assert.equal(await page.locator('#studyPdfPage').count(),0);
 checks.push('PDF real: seleção parcial, âncora em zoom, notas antigas, assunto, página sem texto, offline, hash e exclusão '+(mobile?'móvel':'desktop'));
}
// Extended stress: real PDF.js text layer, long document, actual pointer selection,
// multiline text, mixed font runs, columns and tabular values. No private PDFs in Git.
function stressReadingPdf(){
 const draw=(x,y,text,font='F1')=>'BT /'+font+' 16 Tf '+x+' '+y+' Td ('+text+') Tj ET';
 const first=[draw(48,760,'Primeira linha de estudo.'),draw(48,730,'Segunda linha do mesmo paragrafo.'),draw(48,675,'Trecho com '),draw(140,675,'negrito','F2'),draw(198,675,' e final.'),draw(48,600,'Coluna esquerda'),draw(320,600,'Coluna direita'),draw(48,560,'Ativo'),draw(320,560,'100,00'),draw(48,530,'Passivo'),draw(320,530,'40,00'),draw(48,470,'Resultado = 100 - 40 = 60')].join('\n');
 const later=draw(48,760,'Pagina distante do documento.');
 const count=180,ids=Array.from({length:count},(_,i)=>7+i);
 const stream=x=>'<< /Length '+Buffer.byteLength(x)+' >>\nstream\n'+x+'\nendstream';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] /Count '+count+' >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',stream(first),stream(later),...ids.map((id,i)=>'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(i===0?5:6)+' 0 R >>')];
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
 const start=Buffer.byteLength(pdf);pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return Buffer.from(pdf);
}
async function checkReadingStress(page){
 await page.locator('#readingTopic').selectOption('t1');
 await page.locator('#readingFile').setInputFiles({name:'stress-publico-ficticio.pdf',mimeType:'application/pdf',buffer:stressReadingPdf()});
 const wait=()=>page.waitForFunction(()=>!reader.loading&&!!document.querySelector('#studyPdfPage .studyMarkLayer')&&document.querySelector('#studyPdfStatus').textContent==='');
 await wait();
 assert.equal(await page.evaluate(()=>reader.pages.length),180);
 assert.equal(await page.evaluate(()=>reader.pages.filter(p=>p.text!==null).length),1);
 const pos=await page.evaluate(()=>{
  const spans=[...document.querySelectorAll('#studyPdfPage .textLayer span')];
  const a=spans.find(x=>x.textContent.includes('Primeira linha')),b=spans.find(x=>x.textContent.includes('Segunda linha'));
  a.scrollIntoView({block:'center',inline:'nearest'});
  const r=document.createRange();r.selectNodeContents(a);const r1=r.getBoundingClientRect();r.selectNodeContents(b);const r2=r.getBoundingClientRect();
  return {x1:r1.left+.4,y1:r1.top+r1.height/2,x2:r2.right+.5,y2:r2.top+r2.height/2};
 });
 await page.mouse.move(pos.x1,pos.y1);await page.mouse.down();await page.mouse.move(pos.x2,pos.y2,{steps:20});await page.mouse.up();
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const selection=await page.evaluate(()=>({quote:reader.selection?.quote,rects:reader.selection?.rects.length,anchor:getSelection()?.anchorNode?.textContent?.slice(0,100),focus:getSelection()?.focusNode?.textContent?.slice(0,100),anchorOffset:getSelection()?.anchorOffset,focusOffset:getSelection()?.focusOffset}));
 console.log('STRESS mouse multiline:',JSON.stringify({pos,selection}));
 assert.ok(selection.rects>=2,'Arraste produz marcação em duas linhas');
 const quote=selection.quote;
 assert.equal(quote.replace(/\s+/g,' '),'Primeira linha de estudo. Segunda linha do mesmo paragrafo.','Seleção por arraste preserva limite e separação de linhas');
 await page.locator('[data-reading-mark=yellow]').click();await saved(page);await wait();
 assert.equal(await page.evaluate(()=>state.notes.length),1);
 assert.equal(await page.locator('.studyMarkLayer i').count(),2);
 assert.ok(await page.evaluate(()=>!!readingRangeForAnchor(document.querySelector('#studyPdfPage .textLayer'),state.notes[0].mark.anchor,state.notes[0].quote)),'Âncora textual reconstrói seleção multilinha');
 await page.locator('#pdfZoomIn').click();await wait();
 assert.ok(await page.locator('.studyMarkLayer i').count()>=2);
 const selectWords=async(text)=>{
  await page.evaluate(text=>{
   const span=[...document.querySelectorAll('#studyPdfPage .textLayer span')].find(el=>el.textContent===text);
   if(!span)throw Error('Texto ausente: '+text);
   const range=document.createRange();range.selectNodeContents(span);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);keepSelection();
  },text);
 };
 await selectWords('Coluna esquerda');await page.locator('[data-reading-mark=green]').click();await saved(page);await wait();
 assert.equal(await page.evaluate(()=>state.notes.at(-1).quote),'Coluna esquerda');
 await selectWords('100,00');await page.locator('[data-reading-mark=blue]').click();await saved(page);await wait();
 assert.equal(await page.evaluate(()=>state.notes.at(-1).quote),'100,00');
 await selectWords('Resultado = 100 - 40 = 60');await page.locator('[data-reading-mark=pink]').click();await saved(page);await wait();
 assert.equal(await page.evaluate(()=>state.notes.at(-1).quote),'Resultado = 100 - 40 = 60');
 await page.locator('#readingPage').fill('180');await page.locator('#readingPage').press('Tab');await wait();
 assert.equal(await page.evaluate(()=>reader.index),179);assert.equal(await page.evaluate(()=>reader.pages.filter(p=>p.text!==null).length),2);
 assert.equal(await page.locator('.studyMarkLayer i').count(),0);
 await page.locator('#readingPage').fill('1');await page.locator('#readingPage').press('Tab');await wait();
 assert.ok(await page.locator('.studyMarkLayer i').count()>=5);
 const stylePicker=page.getByLabel('Estilo dos grifos');
 assert.equal(await stylePicker.inputValue(),'stripe');
 await stylePicker.selectOption('marker');
 const fills=await page.locator('blockquote.readingQuote span').evaluateAll(spans=>spans.map(span=>getComputedStyle(span).backgroundColor));
 assert.equal(new Set(fills).size,4);
 assert.ok(!fills.includes('rgba(0, 0, 0, 0)'));
 await page.evaluate(()=>{
  const original=window.print;window.print=()=>{};
  try{printBooklet()}finally{window.print=original}
 });
 await page.emulateMedia({media:'print'});
 const printFills=await page.locator('#bookPrint .readingQuote span').evaluateAll(spans=>spans.map(span=>getComputedStyle(span).backgroundColor));
 assert.deepEqual(printFills.sort(),fills.sort());
 await page.emulateMedia({media:'screen'});
 await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 await stylePicker.selectOption('stripe');
 assert.ok(await page.locator('blockquote.readingQuote').first().evaluate(el=>parseFloat(getComputedStyle(el).borderLeftWidth)>0));
 const notesBeforeClose=await page.evaluate(()=>JSON.stringify(state.notes));
 await page.locator('#readingPin').check();await page.waitForFunction(()=>reader.pinned&&!reader.pinBusy);
 await page.getByRole('button',{name:'Limpar tela',exact:true}).click();
 await page.waitForFunction(()=>!reader.doc&&!reader.pinBusy);
 await navigate(page,'Hoje');await navigate(page,'PDF e resumo');
 assert.equal(await page.evaluate(()=>localReadingFile(readingFileKey(),'get')),undefined);
 assert.equal(await page.locator('#studyPdfPage,#bookFile,[data-act=deleteNote]').count(),0);
 assert.equal(await page.evaluate(()=>reader.doc),null);
 await page.getByRole('button',{name:'Ver resumo salvo'}).click();
 assert.equal(await page.locator('[data-act=deleteNote]').count(),4);
 await page.locator('#readingFile').setInputFiles({name:'stress-publico-ficticio.pdf',mimeType:'application/pdf',buffer:stressReadingPdf()});
 await wait();
 assert.equal(await page.evaluate(()=>JSON.stringify(state.notes)),notesBeforeClose);
 assert.ok(await page.locator('.studyMarkLayer i').count()>=5);
 const slider=page.locator('#readingPageSlider');
 await slider.focus();await slider.press('ArrowRight');await wait();
 assert.equal(await page.evaluate(()=>reader.index),1);
 assert.ok(await page.locator('#readingClearSelection').isDisabled());
 await slider.press('Home');await wait();
 const undo=page.getByRole('button',{name:'Desfazer último grifo'});
 await undo.click();await saved(page);await wait();
 assert.equal(await page.evaluate(()=>state.notes.length),3);
 assert.ok(await page.evaluate(()=>!state.notes.some(n=>n.quote==='Resultado = 100 - 40 = 60')));
 for(let i=0;i<3;i++){await page.locator('[data-act=deleteNote]').first().click();await saved(page);await wait()}
 assert.equal(await page.evaluate(()=>state.notes.length),0);
 checks.push('PDF.js stress: 180 páginas, arraste de mouse em duas linhas, coluna, célula, expressão, zoom, navegação e exclusão');
}
async function checkCardCsv(page){
 const snapshot=()=>page.evaluate(()=>structuredClone(state));
 await saved(page);const before=await snapshot();
 await navigate(page,'Flashcards',true);
 const open=async()=>{
  if(!await page.locator('.deckManage').evaluate(el=>el.open))await page.locator('.deckManage summary').click();
  await page.getByRole('button',{name:'Importar CSV',exact:true}).click();
 };
 const header='Front,Back,Tags\r\n';
 const data=Array.from({length:10},(_,i)=>'"Frente, '+i+'","Verso com ""aspas"", acentos e\r\nsegunda linha '+i+'",sql').join('\r\n');
 const setFile=(csv)=>page.locator('#cardCsvFile').setInputFiles({name:'notebooklm.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 const choose=async()=>{await page.locator('#cardCsvSubject').selectOption({label:'Português'});await page.locator('#cardCsvTopic').selectOption('t1')};
 const save=page.getByRole('button',{name:'Salvar',exact:true});
 await open();await setFile(header+'pergunta,resposta,tag\r\n"incompleto');
 await page.getByText(/aspas não fechadas/).waitFor();
 assert.ok(await save.isDisabled());
 await setFile('\uFEFF'+header+data+'\r\n"Pergunta fictícia 0",Não substituir,test');
 await page.getByText('11 lidos. Selecione a matéria e o assunto.',{exact:true}).waitFor();
 assert.ok(await save.isDisabled());
 await choose();await page.getByText('10 novos · 1 ignorados (já existentes ou repetidos).',{exact:true}).waitFor();
 assert.equal(await page.locator('#cardCsvPreview li').count(),10);
 assert.match(await page.locator('#cardCsvPreview li').first().innerText(),/Verso com "aspas", acentos/);
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();assert.deepEqual(await snapshot(),before);
 await open();await choose();await setFile(header+data);
 await page.getByText('10 novos · 0 ignorados (já existentes ou repetidos).',{exact:true}).waitFor();
 await save.click();await saved(page);
 await page.reload();await ready(page);
 const after=await snapshot(),added=after.cards.splice(before.cards.length);
 assert.equal(added.length,10);
 assert.ok(added.every((c,i)=>c.id==='t1'&&c.q==='Frente, '+i&&c.a.endsWith('segunda linha '+i)));
 assert.deepEqual(after,before);
 await navigate(page,'Flashcards',true);await open();await choose();await setFile(header+data);
 await page.getByText('0 novos · 10 ignorados (já existentes ou repetidos).',{exact:true}).waitFor();
 assert.ok(await save.isDisabled());
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();
 checks.push('CSV NotebookLM: 10 cartões, prévia, assunto existente, cancelamento, duplicatas e persistência sem regressões');
}
async function checkIndependentGoal(origin){
 const context=await browser.newContext({viewport:{width:1365,height:900}});
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await context.newPage(),errors=[];
 page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await ready(page);
 const neutral=async()=>assert.doesNotMatch(await page.locator('body').innerText(),/Receita Federal|Auditor-Fiscal|Niterói|RFB|FGV/);
 await neutral();
 await page.locator('[data-act="examples"]').click();
 await page.locator('[data-hide="rfb"]').click();
 await page.locator('[data-hide="iss"]').click();
 await page.locator('[data-close]').click();
 await page.reload();await ready(page);
 assert.equal(await page.evaluate(()=>exampleChoices().length),0);
 await navigate(page,'Edital e IA');await neutral();
 const preset={format:'assistente-concurso-v1',name:'Professor de Geografia',groups:[{name:'Geografia',body:'Cartografia\nClimatologia',weight:30}]};
 await page.locator('#examPreset').setInputFiles({name:'geo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(preset))});
 await page.locator('[data-exam="apply"]').click();
 await page.waitForFunction(()=>plan().name==='Professor de Geografia'&&!studyReplacementBusy);
 await navigate(page,'Assuntos');await neutral();
 assert.equal(await page.locator('[data-historical-reference]').count(),0);
 await page.locator('#topicSearch').fill('Geografia');
 const row=page.locator('.topicProgress').first();
 await row.locator('[data-act="mentorLink"]').click();
 const url='https://aluno.grancursosonline.com.br/curso/123?aula=5#video';
 await page.locator('.mentorSheet input[name="url"]').fill(url);
 await page.locator('.mentorSheet form .primary').click();
 await page.locator('.mentorSheet').waitFor({state:'detached'});
 assert.equal(await row.locator('a[target="_blank"]').first().getAttribute('href'),url);
 await row.locator('[data-act="mentorLink"]').click();
 await page.locator('#unlink').click();
 await page.locator('.mentorSheet').waitFor({state:'detached'});
 assert.equal(await row.locator('a[href*="grancursos"]').count(),0);
 await navigate(page,'Painel');await page.locator('[data-act="mentorOpen"]').click();
 await page.locator('.mentorSheet').waitFor();await neutral();await page.keyboard.press('Escape');
 await navigate(page,'Objetivos');await page.locator('[data-act="archivePlan"]').click();
 await page.waitForFunction(()=>pristineDefault()&&!studyReplacementBusy);
 await page.locator('#screen details').filter({hasText:'Objetivos arquivados'}).locator('summary').click();
 await page.locator('[data-act="restorePlan"]').click();
 await page.waitForFunction(()=>plan().name==='Professor de Geografia'&&!studyReplacementBusy);
 assert.equal(await page.evaluate(()=>studyItems().length),2);
 assert.deepEqual(errors,[]);await context.close();
 checks.push('início neutro, remoção de exemplos, edital de Geografia e restauração do objetivo');
}
async function checkCountdownRelease(origin){
 const {page,context,errors}=await startContext(origin,{width:393,height:852});
 const before=await page.evaluate(()=>({history:(plan().focusHistory||[]).length,cards:state.cards.length}));
 await navigate(page,'Hoje',true);
 const start=page.getByRole('button',{name:'Iniciar regressivo',exact:true});
 assert.equal(await start.count(),1);
 await start.click();
 await page.getByRole('spinbutton',{name:'Meta em minutos'}).fill('30');
 await page.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.locator('.timerCountdown').waitFor();
 assert.ok(await page.getByText('Mudar para crescente',{exact:true}).count());
 await page.getByRole('button',{name:'Descartar sessão',exact:true}).click();
 await start.waitFor();
 assert.deepEqual(await page.evaluate(()=>({history:(plan().focusHistory||[]).length,cards:state.cards.length})),before);
 await page.locator('#screen').getByRole('button',{name:'Iniciar',exact:true}).click();
 assert.ok(await page.getByText('Mudar para regressivo',{exact:true}).count());
 await page.getByRole('button',{name:'Parar e salvar',exact:true}).click();
 await page.locator('#fields [name=minutes]').fill('5');
 assert.equal(await page.evaluate(()=>(plan().focusHistory||[]).length),before.history);
 await page.locator('#fields [name=seconds]').fill('0');
 await page.locator('#form button.primary').click();await saved(page);
 await page.getByRole('button',{name:'Parar e salvar',exact:true}).click();
 await saved(page);
 assert.equal(await page.evaluate(()=>plan().focusHistory.length),before.history+1);
 assert.equal(await page.evaluate(()=>plan().focusHistory.at(-1).ms),300000);
 assert.deepEqual(errors,[]);
 await context.close();
 checks.push('cronômetro no layout móvel: regressivo direto, descarte e crescente padrão');
}
async function checkGlobalRoute(origin){
 const {context,page,errors}=await startContext(origin,{width:390,height:844});
 await page.clock.setFixedTime(new Date('2026-12-21T15:00:00Z'));
 const cards=await page.evaluate(()=>JSON.stringify(state.cards));
 const create=async(name,lines)=>{
  await page.evaluate(()=>newPlan());
  await page.locator('#fields [name=name]').fill(name);
  await page.locator('#fields [name=subjects]').fill(lines);
  await page.locator('#form button.primary').click();await saved(page);
  assert.equal(await page.evaluate(()=>plan().name),name);
 };
 await create('Estudos livres fictícios','Inglês\nHistória | Idade Média\nHistória | Renascimento\nDesenho\nMúsica');
 const capacity=await page.evaluate(()=>{
  const p=plan(),d=localDay('2026-12-21'),items=studyItems();
  return [30,60,65,75,85,90,120,180,240,300,360,420,480].map(m=>{
   const cfg={auto:true,minutes:Array(7).fill(m),block:30},day=makeWeek(d,[],null,{cfg})[0];
   return [m,day.slots.reduce((n,s)=>n+s.min,0),new Set(day.slots.map(s=>items.find(t=>t.id===s.id).subject)).size,
    day.slots.filter(Mentor.isHighSlot).length,Mentor.dayFit(m).subjects,Mentor.dayFit(m).theories];
  });
 });
 assert.ok(capacity.every(([m,n,groups,heavy,limit,cap])=>m===n&&groups<=limit&&heavy<=cap));
 assert.equal(capacity.find(v=>v[0]===180)[2],2);
 assert.ok(capacity.filter(v=>v[0]>=360).every(v=>v[2]>=3));
 const rotation=await page.evaluate(()=>makeWeek(localDay('2026-12-21'),[],null,{cfg:{auto:true,minutes:Array(7).fill(30),block:30}}).map(d=>d.slots[0]?.id));
 assert.ok(new Set(rotation).size>=5);
 await page.evaluate(()=>{plan().capacity={auto:true,minutes:Array(7).fill(180),block:30};delete plan().week;persist()});await saved(page);
 await navigate(page,'Semana',true);
 assert.match(await page.locator('#screen').innerText(),/Teoria \/ aprofundamento/);
 assert.match(await page.locator('#screen').innerText(),/pausa sugerida/);
 assert.ok((await page.locator('.weekDay').first().innerText()).split('20 min para questões e correção').length>=3);
 await page.locator('[data-act=weekEdit]').first().click();
 await page.locator('#fields [name=thirdLight]').check();
 await page.locator('#fields [name=fourthLight]').check();
 await page.getByRole('button',{name:'Salvar',exact:true}).click();await saved(page);
 assert.ok(await page.evaluate(()=>{
  const slots=weekly()[0].slots;
  return scheduleConfig().thirdLight&&scheduleConfig().fourthLight&&new Set(slots.map(s=>studyItems().find(t=>t.id===s.id).subject)).size===3&&slots.filter(Mentor.isHighSlot).length<=2;
 }));
 // First-spaced reminder on an otherwise free day. A one-question attempt and
 // a flashcard are evidence, not the student's explicit confirmation.
 const id=await page.evaluate(()=>{
  const p=plan(),t=studyItems().find(t=>t.name==='Idade Média');
  p.capacity={auto:true,minutes:Array(7).fill(0),block:30};
  p.focusHistory=[{id:t.id,ms:1800000,date:'2026-12-20',ended:+localDay('2026-12-20')}];
  state.logs.push({id:t.id,time:Date.now(),n:1,ok:1,fresh:true});
  state.reviewDays=[...(state.reviewDays||[]),{id:t.id,day:'2026-12-21'}];delete p.week;persist();return t.id;
 });await saved(page);await navigate(page,'Hoje',true);
 const action=(act)=>page.locator('[data-act="'+act+'"][data-id="'+id+'"]');
 assert.equal(await action('reviewReminderSkip').count(),1);
 assert.equal(await page.evaluate(()=>weekly()[0].slots.length),0);
 await action('reviewReminderSkip').click();await saved(page);
 assert.equal(await action('reviewReminderSkip').count(),0);
 await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.equal(await action('reviewReminderSkip').count(),0);
 await page.clock.setFixedTime(new Date('2026-12-22T15:00:00Z'));
 await page.evaluate(()=>{delete plan().week;render()});
 assert.equal(await action('reviewReminderStart').count(),1);
 await action('reviewReminderStart').click();await saved(page);
 await page.evaluate(()=>{plan().timer.ms=120000;plan().timer.since=0;render()});
 await page.locator('[data-act=timerFinish]').click();await saved(page);
 assert.equal(await page.evaluate(id=>plan().focusHistory.filter(f=>f.id===id&&f.review).reduce((n,f)=>n+f.ms,0),id),120000);
 assert.equal(await page.evaluate(id=>!!plan().studyReviewDays?.[id]?.['2026-12-22'],id),false);
 assert.ok(await action('reviewReminderDone').count()>0);
 await action('reviewReminderDone').first().click();await saved(page);
 assert.equal(await page.evaluate(id=>!!plan().studyReviewDays?.[id]?.['2026-12-22'],id),true);
 assert.equal(await page.evaluate(id=>!!plan().stages?.[id],id),false);
 assert.equal(await action('reviewReminderSkip').count(),0);
 // New objective: two topics of a single discipline, completed theory of the
 // first does not make its reminder disappear on advancing to the second.
 await create('Continuidade fictícia','Biologia | Célula\nBiologia | Genética');
 const previous=await page.evaluate(()=>{
  const p=plan(),a=studyItems()[0];
  p.capacity={auto:true,minutes:Array(7).fill(60),block:30};
  p.stages={[a.id]:2};
  p.focusHistory=[{id:a.id,ms:1800000,date:'2026-12-21',ended:+localDay('2026-12-21')}];
  delete p.week;persist();return a.id;
 });await saved(page);await navigate(page,'Hoje',true);
 assert.match(await page.locator('.focusHero').innerText(),/Antes de avançar, revise o último assunto/);
 assert.equal(await page.locator('.focusHero [data-act=reviewReminderDone][data-id="'+previous+'"]').count(),1);
 await page.locator('.focusHero [data-act=reviewReminderDone][data-id="'+previous+'"]').click();await saved(page);
 assert.doesNotMatch(await page.locator('.focusHero').innerText(),/Antes de avançar/);
 // Exercise the real saved timer and the horizon after heavy seats are used.
 await create('Projeção fictícia','A\nB\nC\nD\nE\nF');
 await page.evaluate(()=>{
  const p=plan();p.capacity={auto:true,minutes:Array(7).fill(180),block:60};
  p.priorityConfig={...priorityConfig(p),deadline:'2026-12-23'};delete p.week;persist();
 });await saved(page);await navigate(page,'Hoje',true);
 for(let i=0;i<2;i++){
  await page.evaluate(()=>{
   const d=weekly()[0],index=d.slots.findIndex(s=>!s.done&&s.activity==='theory'),slot=d.slots[index];
   if(!slot||!startFocus(slot.id,false,{date:d.date,index}))throw Error('Teoria esperada');
   plan().timer.ms=slot.min*60000;plan().timer.since=0;render();
  });await saved(page);
  await page.locator('[data-act=timerFinish]').click();await saved(page);
 }
 const projection=await page.evaluate(()=>{
  const p=plan(),now=new Date(),days=weekly(),commit=Mentor.projectionCommit(p,now,days),known=Mentor.projectionSpecials(days,p,false);
  const result=Mentor.projection(now,'2026-12-23',p.capacity.minutes,null,1,0,commit.minutes,known.minutes,commit.high,known.high)[0];
  return [result.capacity,result.net,days[0].slots.filter(s=>!s.done&&Mentor.isHighSlot(s)).length,p.focusHistory.length];
 });
 assert.deepEqual(projection,[75,0,0,2]);
 await navigate(page,'Semana',true);
 assert.equal(await page.evaluate(()=>weekly()[0].slots.filter(s=>s.done&&s.activity==='theory').length),2);
 checks.push('Planejamento após execução real de dois blocos: saldo líquido e projeção sem reabrir carga intensa');
 // A free objective discards only unstarted legacy plan debt, not study/reviews.
 await create('Rodízio sem prazo fictício','A\nB\nC\nD');
 await page.clock.setFixedTime(new Date('2026-12-23T15:00:00Z'));
 const recorded=await page.evaluate(()=>{
  const p=plan(),items=studyItems(),id=items[0].id;
  p.capacity={auto:true,minutes:Array(7).fill(30),block:30};
  p.focusHistory=[{id,ms:1800000,date:'2026-12-22',ended:+localDay('2026-12-22')}];
  p.stages={[id]:2};saveStudyResumePoint(p,id,'página 22');
  p.week={start:'2026-12-22',sig:'legacy',days:[
   {date:'2026-12-22',slots:[{id:items[1].id,min:30,done:false}]},
   {date:'2026-12-23',slots:[{id:items[2].id,min:30,done:false,recovered:true}]}
  ],backlog:Array.from({length:26},(_,i)=>({id:items[i%items.length].id,min:30}))};
  persist();return id;
 });await saved(page);await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.ok(await page.evaluate(id=>{
  const p=plan(),w=weekly(),key=dayKey(new Date());
  return p.week.backlog.length===0&&w.every(d=>!d.slots.some(s=>s.recovered))&&w[0].slots[0].id!==id
   &&p.focusHistory.length===1&&studyResumePoint(p,id)==='página 22'&&!!dailyReviewRoute(p,studyItems(),w,key,null).first.find(r=>r.topic.id===id);
 },recorded));
 await page.clock.setFixedTime(new Date('2026-12-26T15:00:00Z'));
 await page.evaluate(()=>{weekly();persist()});await saved(page);await navigate(page,'Semana',true);
 assert.equal(await page.evaluate(()=>plan().week.backlog.length),0);
 await page.evaluate(()=>Mentor.open());
 await page.getByText('Reestudar um assunto concluído',{exact:true}).click();
 await page.locator('select[name=again]').selectOption(recorded);
 await page.getByRole('button',{name:'Simular sem alterar',exact:true}).click();
 assert.match(await page.locator('#mResult').innerText(),/Estudo livre: faltas não acumulam horas/);
 await page.getByRole('button',{name:'Aplicar semana, horários, pausa e estimativas',exact:true}).click();
 // Mentor applies through a checkpoint + database replacement; awaiting only
 // the ordinary save queue can reload before the checkpoint/commit completes.
 try{await page.locator('dialog.mentorSheet').waitFor({state:'detached',timeout:10000})}
 catch(e){throw Error('Mentor não aplicou a prévia: '+await page.locator('dialog.mentorSheet [role=alert]').innerText())}
 await saved(page);await page.reload();await ready(page);
 const freeSaved=await page.evaluate(id=>{
  const p=plan();weekly();
  return {backlog:p.week.backlog.map(s=>[s.id,s.min,s.requested]),records:p.focusHistory.length,stage:p.stages[id],resume:studyResumePoint(p,id)};
 },recorded);
 assert.deepEqual(freeSaved,{backlog:[[recorded,30,true]],records:1,stage:2,resume:'página 22'});
 checks.push('Estudo livre: faltas, dívida antiga, virada de dia, reabertura e reestudo explicitamente solicitado, sem perder histórico');
 await navigate(page,'Hoje',true);
 const beforeLink=await page.evaluate(()=>generalFocusSummary().total);
 await page.locator('[data-act=startUnlinked]').click();await saved(page);
 await page.evaluate(()=>{state.freeTimer.ms=3600000;state.freeTimer.since=0});
 await page.locator('[data-act=timerFinish]').click();await saved(page);
 await page.locator('#fields select[name=topic]').waitFor();
 await page.locator('#cancel').click();await page.reload();await ready(page);await navigate(page,'Hoje',true);
 await page.getByText(/Sessões sem vínculo/).click();
 await page.locator('[data-act=linkTime]').click();
 await page.locator('#fields select[name=topic]').selectOption('@new');
 await page.locator('#fields input[name=newTopic]').fill('Tópico avulso');
 await page.locator('#fields select[name=activity]').selectOption('review');
 await page.locator('#form button.primary').click();await saved(page);
 assert.ok(await page.evaluate(before=>{
  validate(state);const f=plan().focusHistory.at(-1);
  return generalFocusSummary().total===before+3600000&&!state.freeFocusHistory.length&&f.review&&!f.reviewDone&&topics().some(t=>t.id===f.id&&t.name==='Tópico avulso');
 },beforeLink));
 await page.locator('[data-act=adjustToday]').click();
 await page.locator('#fields select[name=action]').selectOption('end');
 await page.locator('#form button.primary').click();await saved(page);
 await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.ok(await page.evaluate(before=>generalFocusSummary().total===before+3600000&&plan().dayChange.date===dayKey(new Date())&&!weekly()[0].slots.length,beforeLink));
 checks.push('Cronômetro sem vínculo, reabertura, cadastro e vínculo sem duplicação, encerrar hoje');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.cards)),cards);
 assert.ok(await page.evaluate(()=>{validate(state);return document.documentElement.scrollWidth<=innerWidth+2&&!driveToken}));
 await page.clock.setFixedTime(new Date('2026-12-27T15:00:00Z'));
 await create('Domingo sem registro','Aritmética\nGeometria\nHistória');
 await page.evaluate(()=>{plan().capacity={auto:true,minutes:[180,30,60,60,60,60,60],block:30};delete plan().week;persist()});
 await saved(page);await navigate(page,'Hoje',true);
 const sundayId=await page.evaluate(()=>weekly()[0].slots[0].id);
 await saved(page);
 assert.equal(await page.evaluate(async()=> (await dbRead()).state.plans[state.active].week.days[0].slots[0].id),sundayId);
 await page.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'));
 await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.match(await page.locator('#screen').innerText(),/Retomada automática/);
 await navigate(page,'Semana',true);
 assert.ok(await page.evaluate(id=>{
  const day=weekly()[0];
  return day.slots.length===1&&day.slots[0].id===id&&day.slots[0].min===30&&!day.slots[0].done&&
   !plan().week.backlog.length&&!plan().focusHistory?.length&&!driveToken;
 },sundayId));
 assert.equal(await page.locator('.weekDay [data-act="weekDone"]').count(),1);
 await page.locator('.weekDay [data-act="weekDone"]').click();await saved(page);
 await page.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'));
 await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.ok(await page.evaluate(id=>{
  const p=plan(),w=weekly();
  return dailyReviewRoute(p,studyItems(),w,w[0].date,null).first.some(x=>x.topic.id===id)&&!p.focusHistory?.length&&!driveToken
 },sundayId));
 await create('Metas e sequência','Aritmética\nGeometria\nHistória\nDesenho');
 await page.evaluate(()=>{
  const p=plan();p.weights={Aritmética:125,Geometria:100,História:75,Desenho:100};p.unknown=[];
  p.priorityConfig={...priorityConfig(),mode:'adaptive'};p.minimums={Aritmética:50};
  p.capacity={auto:false,block:90,minutes:Array(7).fill(95)};delete p.week;persist()
 });
 await saved(page);await page.reload();await ready(page);await navigate(page,'Semana',true);
 assert.ok(await page.evaluate(()=>{
  const p=plan(),ctx=planningContext(studyItems()),row=weekly()[0];
  return [...ctx.entries.values()].some(e=>e.t.group==='Aritmética'&&e.decision.goal===88)&&p.minimums.Aritmética===50&&
   row.slots.every(s=>s.min>=15)&&row.slots.reduce((n,s)=>n+s.min,0)===95&&!driveToken
 }));
 await page.locator('[data-act=priorityEdit]').first().click();
 assert.match(await page.locator('#fields').textContent(),/O mínimo pode elevar a meta de treino/);
 await page.locator('#cancel').click();
 checks.push('Meta de treino preservada acima do mínimo e dia de 95 minutos sem bloco de cinco');
 checks.push('Bloco confirmado na Semana sobrevive à virada do dia sem inventar tempo');
 checks.push('Domingo sem registro, reabertura segunda e retomada sem dívida em Hoje e Semana');
 assert.deepEqual(errors,[]);await context.close();
 checks.push('Mentor unificado: cadastro livre, rodízio e 30 min–8h; revisão, adiamento, retomada, tempo independente e avanço na mesma matéria, sem conta externa');
 console.log('PASSOU: Mentor unificado no Chromium isolado');
}

async function checkTimerTransfer(origin){
 const home=await startContext(origin,{width:1365,height:900});
 const mobile=await startContext(origin,{width:390,height:844}),page=mobile.page;
 // Only fictitious states cross the two browser contexts. Use the real merge worker.
 const running=await home.page.evaluate(async()=>{
  startFocus('t1');plan().timer.since=Date.now()-3*3600000;
  await persist();return structuredClone(plan().timer)
 });
 await home.page.evaluate(async()=>{
  plan().timer.since=Date.now()-45*60000;timerAction('timerToggle');await studyQueue
 });
 await home.page.reload();await ready(home.page);
 assert.ok(await home.page.evaluate(()=>!plan().timer.since&&!timerPending(plan().timer)&&Math.floor(plan().timer.ms/60000)===45));
 await navigate(page,'Hoje',true);
 await page.evaluate(async timer=>{
  const remote=structuredClone(state);remote.plans[remote.active].timer=timer;
  const worker=openDriveWorker();
  try{state=validate((await worker.run('mergeLocal',structuredClone(state),state,remote)).merged)}
  finally{worker.close()}
  await persist();
 },running);
 await saved(page);await page.reload();await ready(page);await navigate(page,'Hoje',true);
 assert.equal(await page.locator('#focusClock').count(),0);
 await page.locator('[data-act=timerAdjust]').click();
 assert.equal(await page.locator('#fields [name=minutes]').inputValue(),'');
 await page.locator('#cancel').click();
 assert.ok(await page.evaluate(()=>timerPending(plan().timer)&&!plan().focusHistory?.length));
 await page.locator('[data-act=timerAdjust]').click();
 await page.locator('#fields [name=minutes]').fill('45');
 await page.locator('#form button.primary').click();await saved(page);
 assert.equal(await page.locator('#focusClock').innerText(),'00:45:00');
 await page.locator('[data-act=timerFinish]').click();await saved(page);
 assert.ok(await page.evaluate(()=>!plan().timer&&plan().focusHistory.length===1&&plan().focusHistory[0].ms===2700000&&!driveToken));
 assert.deepEqual([...home.errors,...mobile.errors],[]);
 await home.context.close();await mobile.context.close();
 checks.push('Dois aparelhos isolados: pausa local e cópia antiga de 3h conferida e salva uma vez com 45 min');
}
async function checkStaleDriveDevice(origin){
 const {context,page,errors}=await startContext(origin,{width:1365,height:900});
 await navigate(page,'Objetivos');
 // The complete real local storage/checkpoint pathway is used. The only Drive
 // calls are mocked reads; every attempted network operation is forbidden.
 await page.evaluate(async()=>{
  const local=structuredClone(state);local.plans[local.active].name='Chromebook antigo fictício';
  local.plans[local.active].focusHistory=[{id:'t1',ms:120000,ended:Date.now()-86400000}];
  await commitStudyReplacement(local,{base:'removed-old-revision'});await studyQueue;
  const remote=structuredClone(local);remote.plans[remote.active].name='Histórico atualizado fictício';
  remote.plans[remote.active].focusHistory=[{id:'t2',ms:3600000,ended:Date.now()-1000}];
  remote.cards.push({id:'t1',q:'Cartão que só existe no Drive',a:'Resposta',due:Date.now(),step:0});
  window.fixtureDriveWrites=0;
  driveOfflineAccount=async()=> 'conta-ficticia';
  driveFiles=async()=>[{id:'current-head',appProperties:{}}];
  readRevision=async id=>{if(id!=='current-head')throw Error('Revisão fictícia inesperada');return structuredClone(remote)};
  driveRequest=async()=>{window.fixtureDriveWrites++;throw Error('Rede Drive proibida neste teste')};
  driveToken='token-ficticio';render();await driveSync();
 });
 await page.getByRole('button',{name:'Conferir e resolver',exact:true}).waitFor({state:'visible'});
 assert.match(await page.locator('#driveStatus').innerText(),/Nenhum progresso foi enviado/);
 assert.equal(await page.evaluate(()=>driveRecoveryBlocked()),true);
 await page.getByRole('button',{name:'Conferir e resolver',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Conferir históricos de estudos'});
 await dialog.waitFor({state:'visible'});
 assert.equal(await dialog.getByRole('button',{name:'Usar a cópia deste aparelho no Drive',exact:true}).count(),0);
 await dialog.getByRole('button',{name:'Usar a cópia do Drive neste aparelho',exact:true}).click();
 await page.waitForFunction(()=>!driveBusy&&!driveRecoveryBlocked()&&driveBase==='current-head',{},{timeout:15000});
 await saved(page);
 const recovered=await page.evaluate(async()=>{
  const proof=await studyCheckpointRead(driveOfflineBaseKey),rows=await listStudyCheckpoints();
  const row=rows.find(r=>r.reason==='antes-restauracao');
  const old=await decodeStudyCheckpoint(await studyCheckpointRead('study-checkpoint:'+row.id));
  return {base:driveBase,name:plan().name,cards:state.cards.length,oldName:old.plans[old.active].name,oldMinutes:old.plans[old.active].focusHistory[0].ms,
    proofValid:proof.id===driveBase&&proof.owner==='conta-ficticia'&&proof.digest===await checkpointDigest(proof.data),writes:window.fixtureDriveWrites};
 });
 assert.deepEqual(recovered,{base:'current-head',name:'Histórico atualizado fictício',cards:4416,oldName:'Chromebook antigo fictício',oldMinutes:120000,proofValid:true,writes:0});
 await page.reload();await ready(page);
 assert.deepEqual(await page.evaluate(()=>[driveBase,plan().name,state.cards.length,driveRecoveryBlocked()]),['current-head','Histórico atualizado fictício',4416,false]);
 assert.deepEqual(errors,[]);await context.close();
 checks.push('Aparelho antigo: referência fora da rotação, recuperação somente leitura, conta, checkpoint e base offline persistidos no IndexedDB');
}

async function checkPilotConsent(origin){
 const {context,page,errors}=await startContext(origin,{width:1365,height:900});
 try{
  const open=async action=>{
   const button=page.locator('[data-act="'+action+'"]');
   await button.locator('xpath=ancestor::details[1]/summary').click();
   await button.click();
  };
  await page.evaluate(async()=>{
   const p=plan();p.ref='Edital A';
   state.plans.push(structuredClone(p));
   for(const ref of ['Edital A','Edital B']){
    localStorage.setItem('mentor-piloto-v1:'+JSON.stringify([p.ids[0],null,p.name,ref]),'{"days":[]}');
   }
   await scheduleSave(state);
  });
  await navigate(page,'Semana');
  assert.equal(await page.evaluate(()=>pilotRead(plan())),null);
  await open('pilotStart');
  await page.waitForFunction(()=>pilotRead(plan())?.days.length===1);
  const id=await page.evaluate(()=>pilotKey(plan()));
  await page.evaluate(async()=>{
   const p=plan();p.ref='Edital B';p.name='Outro título';p.ids.reverse();
   await scheduleSave(state);
  });
  await page.reload();await ready(page);
  assert.equal(await page.evaluate(()=>pilotKey(plan())),id);
  assert.equal(await page.evaluate(()=>pilotRead(plan()).days.length),1);
  await page.evaluate(async()=>{
   const p=plan();p.name=state.plans[1].name;p.ref='Edital A';p.ids.reverse();
   state.active=1;await scheduleSave(state);
  });
  await page.reload();await ready(page);
  assert.equal(await page.evaluate(()=>pilotRead(plan())),null);
  await navigate(page,'Semana');await open('pilotStart');
  await page.waitForFunction(()=>pilotRead(plan())?.days.length===1);
  const other=await page.evaluate(()=>pilotKey(plan()));
  assert.notEqual(other,id);
  await page.evaluate(async()=>{state.active=0;plan().ref='Edital B';await scheduleSave(state)});
  await page.reload();await ready(page);await navigate(page,'Semana');
  await open('pilotStop');
  await page.evaluate(async()=>{plan().ref='Edital A';await scheduleSave(state)});
  await page.reload();await ready(page);await navigate(page,'Semana');
  assert.equal(await page.evaluate(()=>pilotRead(plan())),null);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),id),null);
  assert.equal(await page.evaluate(()=>pilotLegacyKeys().length),2);
  await open('pilotClearLegacy');
  assert.equal(await page.evaluate(()=>pilotLegacyKeys().length),0);
  assert.equal(await page.evaluate(()=>pilotRead(state.plans[1]).days.length),1);
  assert.equal(await page.evaluate(()=>state.cards.length),4415);
  assert.equal(await page.evaluate(()=>JSON.stringify(state).includes('mentor-piloto')||JSON.stringify(state).includes(pilotIds.get(plan()))),false);
  assert.deepEqual(errors,[]);
  checks.push('Painel local: consentimento isolado, renomeação, referência, ordem, recarga e limpeza seletiva');
 }finally{await context.close()}
}
async function checkMentor28(origin){
 // Exercise the real worker, storage, service worker and driveSync. Replace only the remote Drive I/O.
 const agents=[],versions=new Map();
 const sync=async page=>{
  const result=await page.evaluate(async()=>{
   driveToken='ficticio';driveOfflineAccount=async()=> 'perfil-sintetico';
   driveRotationView={connection:driveToken,indexFiles:[],files:[],previous:new Map(),links:new Map()};
   driveFiles=async()=>window.fixture28List();
   readRevision=async id=>validate(await window.fixture28Read(id));
   writeRevision=async(s,parents)=>window.fixture28Write(packMentor28(s),parents);
   driveRequest=async()=>{throw Error('Nenhuma rede externa neste teste')};
   await driveSync();driveToken='';return driveMessage;
  });
  assert.match(result,/^Sincronizado/);
 };
 const report=page=>page.evaluate(()=>pilotReport(plan(),pilotRead(plan())));
 try{
  for(const [width,height] of [[1365,900],[1024,768],[390,844]]){
   const device=await startContext(origin,{width,height});agents.push(device);
   const {page}=device;
   await page.exposeFunction('fixture28List',()=>[...versions.values()].map(x=>x.file));
   await page.exposeFunction('fixture28Read',id=>versions.get(id).snapshot);
   await page.exposeFunction('fixture28Write',(snapshot,parents)=>{
    const id='fixture-'+versions.size;
    versions.set(id,{file:{id,appProperties:{p:parents[0],q:parents[1]}},snapshot});return id;
   });
   await page.evaluate(()=>navigator.serviceWorker.ready);
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  }
  const [pc,notebook,phone]=agents.map(d=>d.page);
  const base=await pc.evaluate(()=>{weekly();return state});
  versions.set('initial',{file:{id:'initial',appProperties:{}},snapshot:base});
  for(const {page} of agents)await page.evaluate(async s=>{state=s;await scheduleSave(state,'initial');render()},base);
  await navigate(pc,'Semana');
  await pc.locator('[data-act="pilotSync"]').locator('xpath=ancestor::details[1]/summary').click();
  await pc.locator('[data-act="pilotSync"]').click();
  await pc.waitForFunction(()=>pilotRead(plan())?.days.length===1);
  await saved(pc);
  for(const {page} of agents)await sync(page);
  for(const [i,{page,context}] of agents.entries()){
   await context.setOffline(true);
   await page.evaluate(async i=>{
    const id='t1',date=dayKey(dayPlus(new Date(),-i)),sid=crypto.randomUUID();
    (plan().focusHistory??=[]).push({id,ms:[60,45,15][i]*60000,date,ended:+localDay(date),[i===1?'manualId':'sessionId']:sid});
    (plan().sessionChecks??={})[sid]={corrected:true,comparable:true};
    await scheduleSave(state);
   },i);
   await page.reload({waitUntil:'domcontentloaded'});await ready(page);
   assert.equal(await page.evaluate(()=>navigator.onLine),false);
   assert.equal((await report(page)).realizado,[60,45,15][i]);
  }
  for(const {page,context} of agents){await context.setOffline(false);await sync(page)}
  for(const {page} of agents){
   await sync(page);const r=await report(page);
   assert.deepEqual([r.realizado,r.correcoes,r.comparaveis,r.diasEstudados,r.semAgenda],[120,3,3,3,2]);
   assert.equal(await page.evaluate(()=>state.cards.length),4415);
  }
  const count=versions.size;
  for(const {page} of agents)await sync(page);
  assert.equal(versions.size,count);
  await agents[1].context.setOffline(true);
  await navigate(phone,'Semana',true);
  await phone.locator('[data-act="pilotSyncStop"]').locator('xpath=ancestor::details[1]/summary').click();
  await phone.locator('[data-act="pilotSyncStop"]').click();await phone.waitForFunction(()=>plan().mentor28.off);
  await saved(phone);await sync(phone);
  assert.equal(await notebook.evaluate(async()=>{
   driveToken='ficticio';
   try{
    if(!await pilotCloudToggle(plan(),false))return 'stop failed';
    const result=await pilotCloudToggle(plan(),true);
    return result===false&&plan().mentor28.off&&navigator.onLine===false;
   }finally{driveToken=''}
  }),true);
  await notebook.evaluate(async()=>{state.logs.push({id:'t1',time:Date.now(),n:10,ok:7,fresh:true});await scheduleSave(state)});
  await agents[1].context.setOffline(false);await sync(notebook);await sync(pc);
  assert.equal(await pc.evaluate(()=>pilotRead(plan())),null);
  assert.equal(await pc.evaluate(()=>state.logs.length),1);
  assert.equal(await pc.evaluate(()=>plan().focusHistory.length),3);
  // Concurrent activations from the same base must retain each browser's local copy.
  versions.clear();
  versions.set('restart',{file:{id:'restart',appProperties:{}},snapshot:base});
  const originals=[];
  for(const page of [pc,notebook]){
   const local=await page.evaluate(async s=>{
    state=s;await scheduleSave(state,'restart');
    await pilotStart(plan());pilotObserve(plan(),weekly()[0]);
    const before=localStorage.getItem(pilotKey(plan()));
    await pilotCloudToggle(plan(),true);
    return before;
   },base);
   assert.ok(JSON.parse(local).days.length);
   originals.push(local);
  }
  await sync(pc);await sync(notebook);await sync(pc);
  for(const [i,page] of [pc,notebook].entries()){
   assert.equal(await page.evaluate(()=>plan().mentor28.conflict),true);
   assert.equal(await page.evaluate(()=>localStorage.getItem(pilotKey(plan()))),originals[i]);
   assert.equal(await page.evaluate(()=>pilotRead(plan())),null);
  }
  await pc.reload();await ready(pc);await sync(pc);
  await navigate(pc,'Semana');
  await pc.getByText('Acompanhamento pausado por conflito',{exact:true}).click();
  await pc.getByText(/O resumo local deste aparelho foi preservado/).waitFor();
  await pc.evaluate(()=>{driveToken='ficticio'});
  await pc.getByRole('button',{name:'Conferir Drive e reativar'}).click();
  await pc.waitForFunction(()=>pilotRead(plan())?.synced===true);
  await saved(pc);await sync(pc);await sync(notebook);
  assert.equal(await notebook.evaluate(()=>pilotRead(plan()).days.length),1);
  assert.equal(await pc.evaluate(()=>plan().mentor28.uid),await notebook.evaluate(()=>plan().mentor28.uid));
  assert.equal(await pc.evaluate(()=>localStorage.getItem(pilotKey(plan()))),originals[0]);
  assert.equal(await notebook.evaluate(()=>localStorage.getItem(pilotKey(plan()))),originals[1]);
  checks.push('Mentor 28 dias: conflito de duas ativações, cópias locais intactas, recarga e recuperação guiada pelo Drive simulado');
  for(const {errors} of agents)assert.deepEqual(errors,[]);
  checks.push('Mentor 28 dias: três perfis Chromium, recarga offline, 60+45+15=120 min, 4.415 cartões, repetição e revogação após reconexão');
 }finally{for(const {context} of agents)await context.close()}
}
async function run(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 await checkPilotConsent(origin);
 await checkMentor28(origin);
 await checkGlobalRoute(origin);
 await checkTimerTransfer(origin);
 await checkStaleDriveDevice(origin);
 await checkCountdownRelease(origin);
 await checkIndependentGoal(origin);
 const desktop=await startContext(origin,{width:1365,height:900}),{page,context}=desktop;
 assert.equal(await page.locator('h1').innerText(),'Painel de desempenho');
 assert.ok(await page.locator('.metric-rhythm').isVisible());
 assert.match(await page.locator('.metric-rhythm').innerText(),/Seu recorde: 0 dias seguidos/);
 assert.equal(await page.evaluate(()=>state.cards.length),4415);
 checks.push('boot real + migração de 4.415 cartões fictícios para IndexedDB');

 await navigate(page,'Assuntos');await page.locator('#topicSearch').fill('interpretacao');
 await page.locator('[data-stage="t1"]').selectOption('2');await saved(page);
 assert.equal(await page.evaluate(()=>state.plans[0].stages.t1),2);
 await navigate(page,'Flashcards');await page.locator('#turnCard .front [data-act="flip"]').click();
 await page.locator('[data-act="deckGood"]').click();await saved(page);
 assert.ok(await page.evaluate(()=>state.cards[0].lastReview>0));
 checks.push('busca sem acento, situação do assunto e revisão real de flashcard');
 const beforeCards=await page.evaluate(()=>JSON.stringify(state.cards));
 await checkReading(page);
 await checkReadingStress(page);

 await navigate(page,'Edital e IA');
 const preset={format:'assistente-concurso-v1',name:'Auditor — objetivo fictício',source:'Programa fictício de integração',groups:[{name:'Português',body:'Interpretação de textos\nSintaxe',weight:null}]};
 await page.locator('#examPreset').setInputFiles({name:'auditor-ficticio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(preset))});
 await page.locator('[data-exam="apply"]').click();
 await page.waitForFunction(()=>state.plans.length===2&&state.active===1&&!storageBlocked);await saved(page);
 assert.equal(await page.evaluate(()=>state.plans[0].name),'Analista — objetivo fictício');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.cards)),beforeCards);
 const copies=await page.evaluate(()=>listStudyCheckpoints());
 assert.ok(copies.some(x=>x.reason==='antes-importacao'&&x.summary.cards===4415));
 checks.push('importação pela interface preserva Analista, cartões/revisões e checkpoint');

 await navigate(page,'Objetivos');
 const pending=page.waitForEvent('download');await page.locator('[data-act="contestExport"]').click();
 const download=await pending,stream=await download.createReadStream(),chunks=[];
 for await(const chunk of stream)chunks.push(chunk);
 const exported=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 assert.equal(exported.name,preset.name);
 assert.equal(await page.evaluate(p=>validateContestPreset(p).format,exported),'assistente-concurso-v1');
 await navigate(page,'Edital e IA');
 await page.locator('#examPreset').setInputFiles({name:'ida-e-volta.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
 await page.waitForFunction(()=>editalDraft.groups.length===1&&!editalDraft.busy);
 assert.equal(await page.evaluate(()=>state.plans.length),2);
 checks.push('download e releitura do JSON exportado sem aplicar silenciosamente');

 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await ready(page);
 assert.equal(await page.evaluate(()=>state.cards.length),4415);
 assert.equal(await page.evaluate(()=>state.plans.length),2);
 assert.equal(await page.evaluate(()=>typeof parseProgrammaticSyllabus),'function');
 await context.setOffline(false);
 checks.push('reabertura offline com shell, parser versionado e histórico conservado');

 const other=await context.newPage();await other.goto(origin);await ready(other);
 for(const p of [page,other]){await navigate(p,'Assuntos');await p.locator('#topicSearch').fill('interpretacao')}
 await page.locator('[data-stage="t1"]').selectOption('1');await saved(page);
 await other.locator('[data-stage="t1"]').selectOption('0');
 await other.waitForFunction(()=>storageBlocked);
 const durable=await page.evaluate(()=>dbRead());
 assert.equal(durable.state.plans[1].stages.t1,1);
 checks.push('duas abas reais: revisão IndexedDB impede sobrescrita de estado antigo');
 assert.deepEqual(desktop.errors,[]);
 await context.close();

 const mobile=await startContext(origin,{width:390,height:844});
 assert.ok(await mobile.page.locator('.metric-rhythm').isVisible());
 assert.match(await mobile.page.locator('.metric-rhythm').innerText(),/Seu recorde: 0 dias seguidos/);
 assert.ok(await mobile.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
 checks.push('Painel em desktop e celular: sequência, recorde e layout sem rolagem horizontal');
 const labels=await mobile.page.locator('.studyMobileNav button').evaluateAll(nodes=>nodes.map(n=>n.dataset.act==='navMore'?'Mais':n.dataset.id));
 assert.deepEqual(labels,['Painel','Hoje','Flashcards','Praticar','Mais']);
 await navigate(mobile.page,'Assuntos',true);await mobile.page.locator('#topicSearch').fill('sintaxe');
 assert.ok(await mobile.page.locator('[data-stage="t2"]').isVisible());
 assert.ok(await mobile.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));
 await checkMobileMissions(mobile.page);
 await navigate(mobile.page,'Hoje',true);
 const manualBefore=await mobile.page.evaluate(()=>({total:generalFocusSummary().total,today:generalFocusSummary().today,journey:journeyTime(plan()).total,stages:structuredClone(plan().stages),date:dayKey(dayPlus(new Date(),-1))}));
 for(const minutes of ['45','15']){
  await mobile.page.locator('[data-act=manualStudy]').click();
  await mobile.page.locator('select[name=topic]').selectOption('t1');
  await mobile.page.locator('input[name=date]').fill(manualBefore.date);
  await mobile.page.locator('input[name=minutes]').fill(minutes);
  if(minutes==='45'){
   await mobile.page.locator('#fields .sessionCheck summary').click();
   await mobile.page.locator('#fields [name=check_corrected]').check();
  }
  await mobile.page.locator('#form button.primary').click();
  await saved(mobile.page);
 }
 const manualAfter=await mobile.page.evaluate(()=>({total:generalFocusSummary().total,today:generalFocusSummary().today,journey:journeyTime(plan()).total,stages:structuredClone(plan().stages),manual:plan().focusHistory.filter(f=>f.manualId)}));
 assert.ok(await mobile.page.evaluate(()=>plan().sessionChecks[plan().focusHistory.filter(f=>f.manualId).at(-2).manualId].corrected));
 assert.equal(manualAfter.total-manualBefore.total,3600000);
 assert.equal(manualAfter.today,manualBefore.today);
 assert.equal(manualAfter.journey-manualBefore.journey,3600000);
 assert.deepEqual(manualAfter.stages,manualBefore.stages);
 assert.equal(new Set(manualAfter.manual.map(f=>f.manualId)).size,2);
 assert.ok(manualAfter.manual.every(f=>f.date===manualBefore.date&&!f.reviewDone));
 await mobile.page.reload();await ready(mobile.page);
 assert.equal(await mobile.page.evaluate(()=>plan().focusHistory.filter(f=>f.manualId).reduce((m,f)=>m+f.ms,0)),3600000);
 checks.push('Lançamento retroativo: 45 + 15 de ontem, sem concluir aula ou contar em Hoje');

 await navigate(mobile.page,'Objetivos',true);
 assert.ok(await mobile.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2&&document.body.scrollWidth<=innerWidth+2&&scrollX===0));
 const nav=await mobile.page.locator('.studyMobileNav').boundingBox();
 assert.ok(Math.abs(nav.x)<1&&Math.abs(nav.width-390)<1&&nav.height<=62,JSON.stringify(nav));
 const ids=await mobile.page.evaluate(()=>plan().ids.slice());
 await navigate(mobile.page,'PDF e resumo',true);
 await mobile.page.locator('[data-act=readingExternal]').click();
 await mobile.page.locator('input[name=title]').fill('Curso avulso de teste');
 await mobile.page.locator('#form button.primary').click();await saved(mobile.page);
 const ext=await mobile.page.locator('#readingTopic').inputValue();
 assert.deepEqual(await mobile.page.evaluate(()=>plan().ids),ids);
 assert.ok(await mobile.page.evaluate(id=>plan().readingMaterials[id],ext));
 checks.push('Objetivos sem transbordamento e material avulso não entra no planejamento');
 await mobile.page.evaluate(()=>{const p=plan();state.topics.push({id:'ad-test',name:'Despacho aduaneiro',subject:'Legislação Aduaneira',group:'Legislação Aduaneira',inc:null,source:'Fictício'});p.ids.push('ad-test');p.localIds.push('ad-test');p.weights['Legislação Aduaneira']=1;render()});
 await mobile.page.locator('[data-reading-search]').fill('portugues interpretacao');
 await mobile.page.locator('[data-reading-suggestion=t1]').click();
 assert.equal(await mobile.page.locator('#readingTopic').inputValue(),'t1');
 await mobile.page.locator('#readingTopic').selectOption(ext);
 const classificationPdf={name:'classificacao-ficticia.pdf',mimeType:'application/pdf',buffer:sampleReadingPdf()};
 await mobile.page.locator('#readingFile').setInputFiles(classificationPdf);
 await mobile.page.waitForFunction(()=>!!document.querySelector('.studyMarkLayer')&&!document.querySelector('#studyPdfStatus').textContent);
 const m=mobile.page;
 await m.locator('#studyPdfScroll').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-80));
 assert.ok(await m.locator('#readingContinuousSlider').isVisible());
 const touch=await m.context().newCDPSession(m);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:505}]});
 for(const y of [470,435,400,365,330,295,260,225,190,155,120]){await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:150,y}]});await m.evaluate(()=>new Promise(requestAnimationFrame))}
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await m.waitForFunction(()=>document.querySelector('#studyPdfScroll').scrollTop>250&&reader.index>=1);
 await m.locator('#readingContinuousSlider').press('Home');await m.waitForFunction(()=>reader.index===0);
 await m.locator('#readingContinuousSlider').press('ArrowRight');await m.waitForFunction(()=>reader.index===1&&document.querySelector('[data-pdf-index="1"] .textLayer span')?.textContent.includes('Segunda'));
 await m.evaluate(()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('[data-pdf-index="1"] .textLayer span'));getSelection().removeAllRanges();getSelection().addRange(r);keepSelection()});
 await m.locator('[data-reading-mark=green]').click();await saved(m);
 assert.ok(await m.evaluate(id=>state.notes.some(n=>n.topic===id&&n.page===2),ext));
 checks.push('Desliza dentro do PDF até outra página, barra de rolagem navega, grifo salva na página correta');
 const book=mobile.page.locator('#bookSubject');
 await book.selectOption('Legislação Aduaneira');assert.ok(await mobile.page.locator('[data-act=printBook]').isDisabled());
 await book.selectOption('Materiais avulsos');assert.ok(await mobile.page.locator('[data-act=printBook]').isEnabled());
 const note=mobile.page.locator('[data-act=editNote]').first();
 const key=await note.getAttribute('data-id'); const beforeNote=await mobile.page.evaluate(id=>structuredClone(state.notes.find(n=>n.id===id)),key);
 await note.click();await mobile.page.locator('[name=noteTopic]').selectOption('ad-test');await mobile.page.locator('#form button[type=submit],#form button.primary').click();await saved(mobile.page);
 assert.deepEqual(await mobile.page.evaluate(id=>state.notes.find(n=>n.id===id),key),{...beforeNote,topic:'ad-test'});
 await book.selectOption('Legislação Aduaneira');assert.ok(await mobile.page.locator('[data-act=printBook]').isEnabled());
 checks.push('Apostila: lista matérias sem trechos e permite mover um trecho sem perder o grifo');
 await mobile.page.reload();await ready(mobile.page);
 assert.deepEqual(await mobile.page.evaluate(id=>state.notes.find(n=>n.id===id),key),{...beforeNote,topic:'ad-test'});
 await navigate(mobile.page,'PDF e resumo',true);
 await mobile.page.locator('#readingFile').setInputFiles(classificationPdf);
 await mobile.page.waitForFunction(()=>!!document.querySelector('.studyMarkLayer')&&!document.querySelector('#studyPdfStatus').textContent);
 await mobile.page.locator('[data-act=readPrev]').click();
 await mobile.page.waitForFunction(()=>reader.index===0&&!!document.querySelector('.studyMarkLayer'));
 assert.equal(await mobile.page.locator('[data-pdf-index="0"] .studyMarkLayer i').count(),0);
 await mobile.page.locator('[data-act=sourcePage]').click();
 await mobile.page.waitForFunction(()=>reader.index===1&&reader.topic==='ad-test'&&document.querySelectorAll('.studyMarkLayer i').length>0);
 checks.push('Após reabrir o PDF, Ir à página recupera o assunto e o grifo reclassificado');
 await mobile.page.locator('#readingFile').setInputFiles({name:'pdf-longo-ficticio.pdf',mimeType:'application/pdf',buffer:stressReadingPdf()});
 await mobile.page.waitForFunction(()=>!reader.loading&&reader.pages.length===180&&document.querySelector('[data-pdf-index="0"] canvas')&&document.querySelector('#readingContinuousSlider')?.max==='180');
 await mobile.page.locator('#readingContinuousSlider').press('End');
 await mobile.page.waitForFunction(()=>reader.index===179&&document.querySelector('[data-pdf-index="179"] .textLayer span')?.textContent.includes('distante'));
 assert.ok(await mobile.page.locator('#studyPdfScroll canvas').count()<=10);
 assert.ok(await mobile.page.evaluate(()=>reader.pages.filter(p=>p.text!==null).length<30));
 checks.push('PDF de 180 páginas no celular: navega até o fim sem renderizar todas as páginas');
 await checkCardCsv(mobile.page);
 assert.deepEqual(mobile.errors,[]);await mobile.context.close();
 checks.push('viewport móvel: cinco destinos, menu Mais, busca e ausência de transbordamento horizontal');
 console.log(JSON.stringify({passed:checks.length,checks,records:'sintéticos',externalAccounts:false,browser:browser.version()},null,2));
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()}).then(()=>{
 // Exercise the new session path and the scroll/sync scenarios in the same
 // isolated browser battery. Measurements are printed, not assumed from CI hardware.
 if(process.exitCode)return;
 const {spawnSync}=require('node:child_process');
 const scenarios=[
  ['session-completion-browser.cjs',{}],
  ['discursive-browser.cjs',{}],
  ['discursive-browser.cjs',{QA_WRITING_PAUSE:'1'}],
  ['question-paste-browser.cjs',{}],
  ['studied-contacts-browser.cjs',{}],
  ['week-goal-browser.cjs',{}],
  ['week-retired-browser.cjs',{}],
  ['sync-lifecycle-browser.cjs',{}],
  ['sync-lifecycle-browser.cjs',{QA_INCREMENTAL:'1'}],
  ['sync-lifecycle-browser.cjs',{QA_LIVE:'1'}],
  ['sync-lifecycle-browser.cjs',{QA_IDENTITY:'AB'}],
  ['sync-lifecycle-browser.cjs',{QA_IDENTITY:'BA'}],
  ['sync-lifecycle-browser.cjs',{QA_PAUSE:'normal'}],
  ['sync-lifecycle-browser.cjs',{QA_PAUSE:'prove'}],
  ['sync-lifecycle-browser.cjs',{QA_PAUSE:'BA'}],
  ['sync-lifecycle-browser.cjs',{QA_PAUSE:'both'}],
  ['sync-lifecycle-browser.cjs',{QA_PAUSE:'block'}],
  ['declared-scores-browser.cjs',{QA_UNRELATED:'0'}],
  ['declared-scores-browser.cjs',{QA_UNRELATED:'1'}],
 ['declared-scores-browser.cjs',{QA_PRACTICE_LOOP:'1'}],
 ['declared-scores-browser.cjs',{QA_COMBINE_LOOP:'1'}],
 ['declared-scores-browser.cjs',{QA_WEEK_LOOP:'1'}],
 ['declared-scores-browser.cjs',{QA_WEEK_TIMER:'1'}],
  ['declared-scores-browser.cjs',{QA_WEEK_TIMER:'1',QA_WEEK_MIDNIGHT:'1'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'compatible'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'ambiguous'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'legacy'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'explicit'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'explicit',QA_DERIVED_WEEK:'1'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'explicit',QA_DERIVED_WEEK:'1',QA_DERIVED_STALE:'1'}],
 ['declared-scores-browser.cjs',{QA_CHAIN_CASE:'explicit',QA_DERIVED_WEEK:'1',QA_DERIVED_OLD_SHELL:'1'}],
 ['declared-scores-browser.cjs',{QA_STATE_AUDIT:'1'}],
  ['cache-compat-browser.cjs',{}],
  ['shell-update-browser.cjs',{}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS:'1'}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS_TIMER:'1'}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS_CHAIN:'1'}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS_LEGACY:'1'}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS_ISOLATED:'1'}],
 ['shell-update-browser.cjs',{QA_SHELL_PREVIOUS_CANONICAL:'1'}],
 ['week-determinism-browser.cjs',{}],
  ['sync-scroll-benchmark.cjs',{QA_RECEIVE:'0',QA_RUNNING:'0'}],
  ['sync-scroll-benchmark.cjs',{QA_RECEIVE:'1',QA_RUNNING:'0'}],
  ['sync-scroll-benchmark.cjs',{QA_RECEIVE:'0',QA_RUNNING:'1'}],
  ['week-sync-benchmark.cjs',{QA_EXPECT_PARALLEL_PUTS:'1',QA_EXPECT_REUSE_ROOT:'1'}],
  ['week-sync-benchmark.cjs',{QA_PUT_FAIL:'1',QA_EXPECT_PARALLEL_PUTS:'1',QA_EXPECT_REUSE_ROOT:'1'}]
 ];
 for(const [script,overrides] of scenarios){
  const result=spawnSync(process.execPath,[path.join(__dirname,script)],{stdio:'inherit',env:{...process.env,...overrides}});
  if(result.error||result.status!==0){console.error('Falhou:',script,overrides,result.error||result.status);process.exitCode=1;break}
 }
});
