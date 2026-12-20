const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--disable-gpu']});try{
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true});p.setDefaultTimeout(3500);let errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{errors.push(d.message());await d.dismiss()});
await p.clock.setFixedTime(new Date('2026-12-21T15:00:00Z'));await p.goto('file://'+process.cwd()+'/index.html');await p.waitForFunction(()=>!storageBlocked&&!!studyDB);
const save=async()=>{await p.evaluate(()=>document.querySelector('#form').requestSubmit());await p.waitForFunction(()=>pendingWrites===0)};
await p.locator('[data-act=newPlan]').first().click();await p.fill('#fields [name=name]','Aprender');await p.fill('textarea[name=subjects]','Inglês\nHistória | Idade Média\nHistória | Renascimento\nDesenho');await save();
await p.evaluate(()=>addTopic());await p.fill('#fields [name=name]','Cores');await p.fill('#fields [name=group]','Desenho');await save();
await p.evaluate(()=>openManualStudy());await p.selectOption('#fields [name=topic]',{index:1});await p.fill('#fields [name=minutes]','30');await save();
await p.reload();await p.waitForFunction(()=>!!studyDB&&plan().name==='Aprender');
console.log(await p.evaluate(()=>{validate(state);return [plan().name,plan().focusHistory?.length,plan().focusHistory?.[0].ms,studyItems().length,syllabusTopics().length,weekly().map(d=>d.slots.map(s=>topics().find(t=>t.id===s.id).name))]}));
for(const name of ['Hoje','Semana','Painel','Assuntos']){await p.evaluate(t=>navigateStudy(t),name);console.log(name,await p.evaluate(()=>document.documentElement.scrollWidth), (await p.innerText('body')).slice(110,400))}

const history=()=>p.evaluate(()=>JSON.stringify(state.plans[0].focusHistory));
const before=await history();assert.equal(JSON.parse(before)[0].ms,1800000);
await p.evaluate(()=>newPlan());await p.fill('#fields [name=name]','Segundo');
await p.fill('textarea[name=subjects]','Inglês');await p.selectOption('[name=journey]','clean');await save();
await p.reload();await p.waitForFunction(()=>!!studyDB&&plan().name==='Segundo');
assert.equal(await p.evaluate(()=>journeyTime(plan()).total),0);
await p.evaluate(()=>navigateStudy('Objetivos'));await p.selectOption('#plans','0');
await p.waitForFunction(()=>pendingWrites===0&&plan().name==='Aprender');await p.reload();
await p.waitForFunction(()=>!!studyDB&&plan().name==='Aprender');
assert.equal(await history(),before);
await p.evaluate(()=>{validate(state);Mentor.open()});assert.deepEqual(errors,[]);
console.log('Histórico preservado após criar objetivo, trocar e recarregar.');
}finally{await b.close()}})()
