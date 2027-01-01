'use strict';
// Synthetic data only. Local Chromium, fresh profile, and all network blocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-gpu']});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},isMobile:true});const errors=[];
  pg.on('pageerror',e=>errors.push(e.message));await pg.route(/^https?:\/\//,r=>r.abort());
  await pg.clock.setFixedTime(new Date('2027-01-01T13:10:00Z'));await pg.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href);
  await pg.waitForFunction(()=>!storageBlocked&&!!studyDB);
  await pg.locator('[data-act=newPlan]').first().click();await pg.fill('#fields [name=name]','Plano sintético contato');
  await pg.fill('textarea[name=subjects]','História | Idade Média\nHistória | Renascimento');
  await pg.evaluate(()=>document.querySelector('#form').requestSubmit());await pg.waitForFunction(()=>pendingWrites===0&&plan().name==='Plano sintético contato');
  await pg.evaluate(()=>openManualStudy());await pg.selectOption('#fields [name=topic]',{index:1});await pg.fill('#fields [name=minutes]','30');
  await pg.evaluate(()=>document.querySelector('#form').requestSubmit());await pg.waitForFunction(()=>pendingWrites===0&&plan().focusHistory?.length===1);
  const data=await pg.evaluate(()=>({id:plan().focusHistory[0].id,name:topics().find(t=>t.id===plan().focusHistory[0].id).name,state:JSON.stringify(state),stage:plan().stages?.[plan().focusHistory[0].id]??0}));
  assert.equal(data.stage,0);await pg.evaluate(()=>navigateStudy('Painel'));
  assert.match(await pg.locator('#screen').innerText(),/1 assunto com tempo de estudo objetivo e situação ainda pendente/);
  await pg.locator('[data-act=studiedTopics]').click();assert.equal(await pg.locator('[data-act=topicScope][data-id=studied]').getAttribute('aria-pressed'),'true');
  const rows=pg.locator('.topicProgress');assert.equal(await rows.count(),1);assert.ok((await rows.first().innerText()).includes(data.name));
  assert.match(await rows.first().innerText(),/Estudo objetivo · Tempo de estudo registrado · situação ainda pendente · sem questões registradas/);
  assert.equal(await rows.first().locator('[data-stage]').inputValue(),'0');
  await pg.locator('[data-act=topicScope][data-id=all]').click();assert.equal(await pg.locator('.topicProgress').count(),2);
  assert.equal(await pg.evaluate(()=>JSON.stringify(state)),data.state);assert.deepEqual(errors,[]);
  console.log('Browser: tempo manual real, Painel→Ver assuntos estudados→pendente→Todos; sem alteração de dados.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
