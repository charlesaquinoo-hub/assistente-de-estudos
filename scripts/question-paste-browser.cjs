'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),root=path.join(__dirname,'..');
const topics=[{id:'a',name:'Crédito Tributário',subject:'Direito Tributário',group:'Direito Tributário',inc:null,source:'Fictício'},{id:'b',name:'Sintaxe',subject:'Português',group:'Português',inc:null,source:'Fictício'}];
const seed={topics,plans:[{name:'Teste fictício',own:true,ids:['a','b'],localIds:['a','b'],weights:{'Direito Tributário':1,'Português':1},ref:'Fictício',capacity:{minutes:Array(7).fill(30),block:30}},{name:'Segundo objetivo fictício',own:true,ids:['a'],localIds:['a'],weights:{'Direito Tributário':1},ref:'Fictício',capacity:{minutes:Array(7).fill(30),block:30}}],active:0,onboarded:true,logs:[],notes:[],cards:[]};
const sample=Array.from({length:13},(_,i)=>{
 const n=i+1,count=i%2?4:5,correct='ABCDE'[i%count];
 return {n,correct,text:'Questão '+n+' ('+(i%2?'Dúvida':'Erro')+')\n'+(i%3?'Fonte: Banco fictício\n':'')+'Exemplo fictício número '+n+'\nContinuação do enunciado.\n'+Array.from({length:count},(_,j)=>'ABCDE'[j]+[')','.','-',':'][j%4]+' Opção fictícia '+n+'-'+j).join('\n')+'\nGabarito: '+correct+'\nExplicação: Justificativa fictícia '+n+'\nSegunda linha.'}
});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';const file=path.resolve(root,name);if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css':'application/octet-stream'});fs.createReadStream(file).pipe(res)});
let browser;
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 const cx=await browser.newContext({viewport:{width:1100,height:900},serviceWorkers:'block'});await cx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await cx.addInitScript(({seed,origin})=>{if(location.origin===origin&&!localStorage.getItem('qa')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(seed));localStorage.setItem('qa','1')}},{seed,origin});
 const p=await cx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const ready=()=>p.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
 await p.goto(origin);await ready();
 const nav=async()=>{await p.locator('.navGroup [data-act="nav"][data-id="Praticar"]').click();await p.locator('[data-act=practiceTab][data-id=library]').click()};
 await nav();await p.locator('[data-act=newQuestion]').first().click();
 const manual=p.locator('dialog').filter({has:p.locator('#form')}),search=manual.locator('[data-question-topic-search]'),select=manual.locator('[name=topic]');
 await select.selectOption('b');await search.fill('CREDITO');assert.equal(await select.inputValue(),'b');assert.equal(await select.locator('option').count(),2);await select.selectOption('a');await search.fill('nada');assert.equal(await select.inputValue(),'a');
 await manual.locator('[name=prompt]').fill('Questão manual fictícia');await manual.locator('[name=correct]').fill('Resposta certa');await manual.locator('[name=wrong]').fill('Resposta errada');await manual.locator('[name=why]').fill('Explicação fictícia');await manual.locator('button.primary').click();await p.evaluate(()=>studyQueue);
 await p.waitForFunction(()=>localStorage.getItem('estudos-questao-ultimo-assunto')==='a');assert.equal(await p.evaluate(()=>state.myQuestions.length),1);
 const base=await p.evaluate(()=>structuredClone(state));
 const open=async()=>{await p.locator('[data-act=pasteQuestions]').first().click();return p.getByRole('dialog',{name:'Colar questões em lote'})};
 let dlg=await open();assert.equal(await dlg.locator('[name=topic]').inputValue(),'a');
 await dlg.locator('[data-question-topic-search]').fill('SINTAXE');assert.equal(await dlg.locator('[name=topic]').inputValue(),'a');await dlg.locator('[name=topic]').selectOption('b');
 const paste=sample.map(x=>x.text).join('\n\n');await dlg.locator('[name=paste]').fill(paste);await dlg.locator('[data-prepare]').click();
 assert.match(await dlg.locator('[role=status]').innerText(),/13\/13 válidas/);
 const got=await dlg.locator('[data-preview] details').evaluateAll(ds=>ds.map(d=>d.querySelector('p:last-child')?.textContent&&d.textContent.match(/Gabarito: ([A-E])/)[1]));
 assert.deepEqual(got,sample.map(s=>s.correct));await p.screenshot({path:process.env.QA_OUTPUT?process.env.QA_OUTPUT+'/lote-previa13.png':'/tmp/lote-previa13.png'});
 const invalid=sample.map((x,i)=>i===6?x.text.replace(/^Gabarito:.*$/m,''):x.text).join('\n\n');
 await dlg.locator('[name=paste]').fill(invalid);await dlg.locator('[data-prepare]').click();assert.match(await dlg.locator('[role=status]').innerText(),/12\/13 válidas/);assert.match(await dlg.locator('[data-preview] details').nth(6).innerText(),/Gabarito ausente ou inválido/);
 await p.screenshot({path:process.env.QA_OUTPUT?process.env.QA_OUTPUT+'/lote-invalida.png':'/tmp/lote-invalida.png'});
 await dlg.locator('button.primary').click();await dlg.getByText(/12 questões salvas/).waitFor();await dlg.locator('[data-cancel]').click();
 let counts=await p.evaluate(()=>[state.myQuestions.length,state.cards.length,state.logs.length,plan().quizHistory?.length||0]);assert.deepEqual(counts,[13,0,0,0]);
 dlg=await open();assert.equal(await dlg.locator('[name=topic]').inputValue(),'b');await dlg.locator('[name=paste]').fill(invalid);await dlg.locator('[data-prepare]').click();assert.match(await dlg.locator('[role=status]').innerText(),/0\/13 válidas/);assert.ok(await dlg.locator('button.primary').isDisabled());await dlg.locator('[data-cancel]').click();
 dlg=await open();await dlg.locator('[name=paste]').fill(paste);await dlg.locator('[data-prepare]').click();assert.match(await dlg.locator('[role=status]').innerText(),/1\/13 válidas/);
 await dlg.locator('button.primary').click();await dlg.getByText(/1 questões salvas/).waitFor();await dlg.locator('[data-cancel]').click();
 counts=await p.evaluate(()=>[state.myQuestions.length,state.cards.length,state.logs.length,plan().quizHistory?.length||0]);assert.deepEqual(counts,[14,0,0,0]);
 // Independent second profile imports the same full batch from the shared baseline.
 const cx2=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});await cx2.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 await cx2.addInitScript(({base,origin})=>{if(location.origin===origin&&!localStorage.getItem('qa')){localStorage.setItem('assistente-estudos-v1',JSON.stringify(base));localStorage.setItem('qa','1')}},{base,origin});
 const b=await cx2.newPage();b.on('pageerror',e=>errors.push(e.message));await b.goto(origin);await b.waitForFunction(()=>storageMode==='IndexedDB'&&!storageBlocked&&!document.querySelector('main').inert);
 await b.locator('.studyMobileNav [data-act="nav"][data-id="Praticar"]').tap();await b.locator('[data-act=practiceTab][data-id=library]').tap();
 await b.locator('[data-act=pasteQuestions]').first().tap();const bDlg=b.getByRole('dialog',{name:'Colar questões em lote'});await bDlg.locator('[name=topic]').selectOption('b');await bDlg.locator('[data-question-topic-search]').tap();await bDlg.locator('[data-question-topic-search]').fill('CREDITO');assert.equal(await bDlg.locator('[name=topic]').inputValue(),'b');await bDlg.locator('[name=paste]').fill(paste);await bDlg.locator('[data-prepare]').click();assert.match(await bDlg.locator('[role=status]').innerText(),/13\/13 válidas/);
 await bDlg.locator('button.primary').click();await bDlg.getByText(/13 questões salvas/).waitFor();
 const second=await b.evaluate(()=>structuredClone(state));
 const combined=await p.evaluate(async({base,second})=>{const worker=openDriveWorker();try{const merged=(await worker.run('mergeLocal',base,structuredClone(state),second)).merged;validate(merged);return {ids:merged.myQuestions.map(q=>q.id).sort(),cards:merged.cards.length,logs:merged.logs.length}}finally{worker.close()}},{base,second});
 assert.deepEqual(combined.ids,second.myQuestions.map(q=>q.id).sort());assert.equal(combined.ids.length,14);assert.equal(new Set(combined.ids).size,14);assert.equal(combined.cards,0);assert.equal(combined.logs,0);
 await bDlg.locator('[data-cancel]').tap();await b.locator('.studyMobileNav [data-act=navMore]').tap();await b.locator('#studyMoreDialog [data-act=nav]').filter({hasText:'Objetivos'}).tap();await b.locator('#plans').selectOption('1');await b.evaluate(()=>studyQueue);await b.locator('.studyMobileNav [data-act=nav][data-id=Praticar]').tap();await b.locator('[data-act=practiceTab][data-id=library]').tap();await b.locator('[data-act=newQuestion]').first().tap();assert.equal(await b.locator('dialog [name=topic]').inputValue(),'a');await b.locator('#cancel').tap();await b.locator('[data-act=pasteQuestions]').first().tap();assert.equal(await bDlg.locator('[name=topic]').inputValue(),'a');await bDlg.locator('[data-cancel]').tap();
 await cx2.close();
 await p.reload();await ready();await nav();await p.locator('[data-act=newQuestion]').first().click();assert.equal(await manual.locator('[name=topic]').inputValue(),'b');await manual.locator('#cancel').click();
 assert.deepEqual(await p.evaluate(()=>[state.myQuestions.length,state.cards.length,state.logs.length,plan().quizHistory?.length||0]),counts);assert.deepEqual(errors,[]);
 // A generic source with a reset local number must NOT drop distinct prompts.
 const generic=(prompt,withSource=true)=>'Questão 1 (Erro)\n'+(withSource?'Fonte: FGV\n':'')+prompt+'\nA) A resposta\nB) B resposta\nC) C resposta\nD) D resposta\nGabarito: A\nExplicação: Exemplo fictício.';
 for(const prompt of ['FGV exemplo fictício X','FGV exemplo fictício Y']){
  dlg=await open();await dlg.locator('[name=paste]').fill(generic(prompt));await dlg.locator('[data-prepare]').click();assert.match(await dlg.locator('[role=status]').innerText(),/1\/1 válidas/);await dlg.locator('button.primary').click();await dlg.getByText(/1 questões salvas/).waitFor();await dlg.locator('[data-cancel]').click();
 }
 dlg=await open();await dlg.locator('[name=paste]').fill(generic('FGV exemplo fictício X',false));await dlg.locator('[data-prepare]').click();assert.match(await dlg.locator('[role=status]').innerText(),/0\/1 válidas/);await dlg.locator('[data-cancel]').click();
 const independentSources=await p.evaluate(()=>state.myQuestions.filter(q=>q.q.startsWith('FGV exemplo fictício')).map(q=>({id:q.id,q:q.q,sourceId:q.sourceId})));
 assert.equal(independentSources.length,2);assert.notEqual(independentSources[0].id,independentSources[1].id);assert.notEqual(independentSources[0].sourceId,independentSources[1].sourceId);assert.ok(independentSources.every(q=>q.sourceId.startsWith('FGV · questão 1')));assert.equal(await p.evaluate(()=>state.myQuestions.length),16);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({preview:'13/13',gabaritos:got,invalid:'12/13; questão 7 sem gabarito',salvas:13,reenvio:'0/13',mergeTwoProfiles:combined,counts,independentSources,mobile:'toque e busca preservaram b; objetivo sem b voltou para a',search:'seleção preservada e último assunto b após reload; manual também',errors},null,2))
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
