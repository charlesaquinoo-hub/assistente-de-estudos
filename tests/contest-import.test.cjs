'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const start=source.search(new RegExp('^(?:async )?function '+name+'\\(', 'm'));assert.ok(start>=0,name);
 for(let end=source.indexOf('\n',start);end>=0;end=source.indexOf('\n',end+1)){
  const code=source.slice(start,end);try{new vm.Script('('+code+'\n)');return code}catch{}
 }
 throw Error('Missing end: '+name);
}
const json=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const topic=(id,name,group)=>({id,name,group,subject:group,source:'Fonte fictícia para teste',inc:null});
 const topics=[topic('shared','Compreensão de textos','Português'),topic('focus','Sintaxe','Português'),topic('stage','Ortografia','Português'),topic('personal','Crédito tributário','Direito Tributário'),topic('other','Inglês','Inglês')];
 const cards=Array.from({length:4415},(_,i)=>({id:i<4407?'shared':'personal',q:'Cartão de teste '+i,a:'Resposta de teste '+i,due:1700000000000+i*1000,step:i%5,...(i<4407?{ankiKey:'test:'+i,ankiHeld:i%7===0,reason:'Anki'}:{reason:'pessoal'}),lastReview:1699999000000,fsrs:{s:2.1,d:3,reps:i%15,lapses:i%3,rating:3,interval:2}}));
 return {topics,plans:[{name:'Receita Federal — Analista-Tributário',own:true,ids:topics.map(t=>t.id),weights:{'Português':1,'Direito Tributário':1,Inglês:1},ref:'Objetivo original fictício',localIds:topics.map(t=>t.id),stages:{shared:2,focus:1,stage:2,other:2},focusHistory:[{id:'shared',ms:120000,ended:1700000100000,date:'2023-11-14'},{id:'focus',ms:60000,ended:1700000200000,date:'2023-11-14'}],capacity:{auto:false,minutes:[0,60,60,60,60,60,0],block:30},incidence:{shared:{value:31.5,source:'Amostra fictícia de testes',scope:'materia',priority:2,sampleGroup:'Português',prerequisites:[]}}}],active:0,cards,logs:[{id:'shared',n:10,ok:8,fresh:true,time:1700000000000}],notes:[],reviewDays:[{id:'shared',day:'2023-11-14'},{id:'personal',day:'2023-11-14'}]};
}
function preset(){
 const names=['Português','Direito Tributário',...Array.from({length:12},(_,i)=>'Disciplina fictícia '+(i+3))];
 return {format:'assistente-concurso-v1',name:'Receita Federal — Auditor-Fiscal',source:'Arquivo fictício para testes; não é edital',groups:names.map((name,i)=>({name,weight:null,questions:null,body:Array.from({length:i<12?63:62},(_,j)=>i===0&&j===0?'Compreensão de textos':'Assunto fictício '+(j+1)).join('\n')}))};
}
function harness(){
 const calls={checkpoints:[],saves:0,durable:null};const ctx=vm.createContext({console,structuredClone,crypto:webcrypto,Date,Map,Set,JSON,state:fixture(),driveEdit:0,storageBlocked:false,storageMode:'IndexedDB',studyReplacementBusy:false,studyQueue:Promise.resolve(),seed:[],officialTopics:[],challenges:[],confirm:()=>true,initial:()=>({}),
  createStudyCheckpoint:async(reason,snapshot)=>{calls.checkpoints.push({reason,state:json(snapshot)})},scheduleSave:async snapshot=>{calls.saves++;calls.durable=json(snapshot)},lockStudyEditing:()=>()=>{},showStorage(){},render(){},queueDrive(){},updateStorageProtection(){}});
 vm.runInContext("const normal=s=>String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();const plan=()=>state.plans[state.active];const topics=()=>state.topics.filter(t=>plan().ids.includes(t.id)).map(t=>({...t,...(plan().edital?.bindings?.[t.id]||{})}));const equalStudy=(a,b)=>JSON.stringify(a)===JSON.stringify(b);const priorityLevels=[['','Sem diagnóstico'],['novo','Nunca estudei']];",ctx);
 for(const name of ['dayKey','rememberReviewDay','preserveReviewDays','journeyValidClosures','installOfficialProgram','validate','pristineDefault','contestSignature','existingContest','updateContestPlan','studySubjectMatch','contestPlanTopics','attachPractice','reuseContestProgress','focusSessionKey','validateContestPreset','contestPresetDraft','pageForTopic','locationLabel','makePlan','cleanExamRules','applyPreset','contestDraftIdentity','commitStudyReplacement','applyContestDraft'])vm.runInContext(extract(name),ctx);
 ctx.preset=preset();vm.runInContext("draft=contestPresetDraft(preset,'teste.json')",ctx);
 return {ctx,calls,run:code=>vm.runInContext(code,ctx)};
}
test('JSON: carregar 14 disciplinas e 880 tópicos não altera Analista ou seus 4.415 cartões',()=>{
 const h=harness(),before=JSON.stringify(h.ctx.state);assert.equal(h.ctx.draft.groups.length,14);assert.equal(h.ctx.draft.groups.reduce((n,g)=>n+g.body.split('\n').length,0),880);
 assert.equal(JSON.stringify(h.ctx.state),before);assert.equal(h.ctx.draft.pages.length,0);assert.equal(h.ctx.draft.importSource,h.ctx.preset.source);assert.equal(h.calls.checkpoints.length,0);
});
test('Criar Auditor preserva Analista, 4.407 Anki, 8 pessoais, revisões e registros; reaproveitamento é conservador',async()=>{
 const h=harness(),before=json(h.ctx.state);
 assert.equal(await h.run("applyContestDraft(draft,'apply',{keepInc:true,keepPractice:true})"),true);
 const after=json(h.ctx.state);assert.equal(after.plans.length,2);assert.equal(after.active,1);assert.deepEqual(after.plans[0],before.plans[0]);assert.deepEqual(after.cards,before.cards);assert.deepEqual(after.logs,before.logs);
 assert.equal(after.cards.filter(c=>c.ankiKey).length,4407);assert.equal(after.cards.filter(c=>!c.ankiKey).length,8);
 const p=after.plans[1];assert.equal(p.ids.length-p.practiceOnly.length,880);assert.equal(p.ids.filter(id=>id==='shared').length,1);assert.equal(p.stages.shared,2);assert.ok(p.practiceOnly.includes('focus'));assert.ok(p.practiceOnly.includes('stage'));assert.ok(p.practiceOnly.includes('personal'));assert.ok(!p.ids.includes('other'));assert.equal(p.stages.stage,undefined);
 assert.deepEqual(p.incidence.shared,before.plans[0].incidence.shared);assert.equal(p.focusHistory.length,2);assert.ok(p.focusHistory.every(f=>f.reusedFrom===before.plans[0].name));assert.equal(p.ref,h.ctx.preset.source);
 assert.equal(h.calls.checkpoints.length,1);assert.deepEqual(h.calls.checkpoints[0].state,before);assert.equal(h.calls.saves,1);
});
test('Atualizar rejeita outro cargo antes da cópia ou qualquer mutação',async()=>{
 const h=harness(),before=JSON.stringify(h.ctx.state);await assert.rejects(h.run("applyContestDraft(draft,'update')"),/outro objetivo/);
 assert.equal(JSON.stringify(h.ctx.state),before);assert.equal(h.calls.checkpoints.length,0);assert.equal(h.calls.saves,0);
 assert.throws(()=>h.run('updateContestPlan(plan(),{name:"Auditor"},[],false)'),/Objetivos diferentes/);
});
test('Atualização do mesmo objetivo conserva antigos assuntos como complemento e seus estudos',async()=>{
 const h=harness(),before=json(h.ctx.state);h.ctx.draft.role=before.plans[0].name;h.ctx.draft.preset.name=before.plans[0].name;
 await h.run("applyContestDraft(draft,'update',{keepInc:true})");const after=json(h.ctx.state);assert.equal(after.plans.length,1);assert.deepEqual(after.cards,before.cards);assert.deepEqual(after.plans[0].focusHistory,before.plans[0].focusHistory);assert.deepEqual(after.plans[0].capacity,before.plans[0].capacity);assert.ok(after.plans[0].practiceOnly.includes('other'));assert.deepEqual(after.plans[0].incidence.shared,before.plans[0].incidence.shared);
});
test('Sem reaproveitamento opcional não copia progresso, tempo ou incidência; cartões existentes continuam intactos',async()=>{
 const h=harness(),cards=json(h.ctx.state.cards);await h.run("applyContestDraft(draft,'apply',{keepInc:false,keepPractice:false})");const p=h.ctx.state.plans[1];assert.equal(p.focusHistory,undefined);assert.equal(p.stages,undefined);assert.equal(p.incidence,undefined);assert.equal(p.practiceOnly,undefined);assert.deepEqual(json(h.ctx.state.cards),cards);
});
test('Cópia falha: importação aborta antes de alterar o histórico',async()=>{
 const h=harness(),before=JSON.stringify(h.ctx.state);h.ctx.createStudyCheckpoint=async()=>{throw Error('Disco cheio')};await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/Disco cheio/);assert.equal(JSON.stringify(h.ctx.state),before);assert.equal(h.calls.saves,0);
});
test('Concorrência durante cópia: preserva o registro novo e exige conferir novamente',async()=>{
 const h=harness();h.ctx.createStudyCheckpoint=async()=>{h.ctx.state.logs.push({id:'shared',n:1,ok:1,fresh:true,time:1800000000000});h.ctx.driveEdit++};await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/mudou durante/);assert.equal(h.ctx.state.plans.length,1);assert.equal(h.ctx.state.logs.length,2);assert.equal(h.calls.saves,0);
});
test('Rascunho alterado durante cópia não aplica uma configuração obsoleta',async()=>{
 const h=harness();h.ctx.createStudyCheckpoint=async()=>{h.ctx.draft.groups[0].body+='\nNovo tópico'};await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/mudou durante/);assert.equal(h.ctx.state.plans.length,1);
});
test('Importação repetida abre objetivo existente sem duplicar tópicos nem acervo',async()=>{
 const h=harness();await h.run("applyContestDraft(draft,'apply')");const before=json(h.ctx.state);await h.run("applyContestDraft(draft,'apply')");assert.equal(h.ctx.state.plans.length,2);assert.deepEqual(json(h.ctx.state.topics),before.topics);assert.deepEqual(json(h.ctx.state.cards),before.cards);assert.equal(h.calls.checkpoints.length,1);
});
test('Configuração inválida é rejeitada com referência, sem perder estado',()=>{
 const h=harness(),before=JSON.stringify(h.ctx.state);
 for(const change of [p=>p.groups.push({...p.groups[0],name:'PORTUGUÊS'}),p=>p.groups[0].weight=-1,p=>p.groups[0].name='__proto__',p=>p.groups[0].historicalQuestions=20,p=>p.incidences=[{group:'Português',topic:'Não está no edital',value:10,source:'Fonte'}],p=>p.groups[0].body=null]){
  h.ctx.bad=preset();change(h.ctx.bad);assert.throws(()=>h.run('validateContestPreset(bad)'),/Configuração de concurso inválida/);
 }
 assert.equal(JSON.stringify(h.ctx.state),before);
});
test('Assunto sem tópicos funciona e não herda conclusão de matéria inteira',async()=>{
 const h=harness();h.ctx.preset={format:'assistente-concurso-v1',name:'Concurso manual',groups:[{name:'Inglês',body:'',weight:null}]};h.run("draft=contestPresetDraft(preset,'manual.json')");await h.run("applyContestDraft(draft,'apply')");const p=h.ctx.state.plans[1];assert.equal(p.ids.length,1);assert.equal(p.stages.other,1);assert.equal(p.unknown[0],'Inglês');
});
test('Reaproveitamento usa o plano de origem informado, mesmo quando não é o ativo',()=>{
 const h=harness();h.run('origin=state.plans[0];state.plans.push({name:"Outro",own:true,ids:["other"],weights:{Inglês:1},ref:"outro"});state.active=1;target={ids:[],weights:{Português:1},edital:{bindings:{}}};attachPractice(target,origin)');assert.ok(h.ctx.target.ids.includes('focus'));assert.ok(h.ctx.target.ids.includes('stage'));assert.ok(!h.ctx.target.ids.includes('other'));
});
test('Migração de dias na validação não altera o estado original antes do checkpoint',async()=>{
 const h=harness();h.ctx.state.reviewDays=[];const before=JSON.stringify(h.ctx.state);h.ctx.createStudyCheckpoint=async()=>{assert.equal(JSON.stringify(h.ctx.state),before);throw Error('checkpoint recusado')};await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/checkpoint recusado/);assert.equal(JSON.stringify(h.ctx.state),before);
});
test('Tópico de bloco antigo compartilhado não elimina uma segunda disciplina do novo edital',()=>{
 const h=harness();h.ctx.state.topics[0].group='Português e Inglês';h.ctx.state.topics[0].subject='Português';h.ctx.preset={format:'assistente-concurso-v1',name:'Novo cargo',groups:[{name:'Português',body:'Compreensão de textos',weight:null},{name:'Português e Inglês',body:'Compreensão de textos',weight:null}]};h.run("draft=contestPresetDraft(preset,'duas.json');imported=makePlan(draft,false)");const p=h.ctx.imported.plan;assert.equal(p.ids.length,2);assert.equal(new Set(p.ids).size,2);assert.equal(Object.values(p.edital.bindings).filter(b=>b.group==='Português').length,1);assert.equal(Object.values(p.edital.bindings).filter(b=>b.group==='Português e Inglês').length,1);
});
test('Falha na gravação após a cópia mantém o estado inteiro anterior, sem objetivo fantasma',async()=>{
 const h=harness(),before=json(h.ctx.state);h.ctx.scheduleSave=async()=>{h.ctx.storageBlocked=true;throw Error('Quota excedida')};await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/Não foi possível confirmar a gravação/);assert.equal(h.calls.checkpoints.length,1);assert.deepEqual(json(h.ctx.state),before);assert.equal(h.ctx.studyReplacementBusy,false);
});
test('Importação só troca o objetivo visível após confirmar a gravação do candidato',async()=>{
 const h=harness(),before=json(h.ctx.state);let commit,started;const ready=new Promise(resolve=>started=resolve);
 h.ctx.scheduleSave=snapshot=>new Promise(resolve=>{started();commit=()=>{h.calls.durable=json(snapshot);resolve()}});
 const pending=h.run("applyContestDraft(draft,'apply')");await ready;
 assert.deepEqual(json(h.ctx.state),before);assert.equal(h.ctx.studyReplacementBusy,true);assert.equal(h.calls.durable,null);
 commit();await pending;assert.equal(h.ctx.state.plans.length,2);assert.equal(h.ctx.state.active,1);assert.deepEqual(json(h.ctx.state),h.calls.durable);assert.equal(h.ctx.studyReplacementBusy,false);
});
test('Abrir objetivo já importado também conserva o objetivo ativo se a gravação falhar',async()=>{
 const h=harness();await h.run("applyContestDraft(draft,'apply')");h.ctx.state.active=0;const before=json(h.ctx.state);
 h.ctx.scheduleSave=async()=>{h.ctx.storageBlocked=true;throw Error('Quota excedida')};
 await assert.rejects(h.run("applyContestDraft(draft,'apply')"),/Quota excedida/);
 assert.deepEqual(json(h.ctx.state),before);assert.equal(h.ctx.state.active,0);assert.equal(h.calls.checkpoints.length,1);
});
test('Estratégia e disponibilidade inválidas não são ignoradas silenciosamente',()=>{
 const h=harness();for(const extra of [{strategy:{mode:'inventado',coverage:85,unknownShare:20,deadline:''}},{capacity:{minutes:[60],block:30}},{minimums:{Português:101}}]){h.ctx.bad={...preset(),...extra};assert.throws(()=>h.run('validateContestPreset(bad)'),/Configuração de concurso inválida/)}
});

async function exportedPreset(h){
 let blob;const errors=[];
 h.run(source.match(/^const defaultWeek=.*;$/m)[0]);
 Object.assign(h.ctx,{Blob,URL:{createObjectURL:value=>{blob=value;return 'blob:test'},revokeObjectURL(){}},setTimeout(){},alert:message=>errors.push(message),document:{createElement:()=>({click(){}})}});
 for(const name of ['exportContest','isPractice','studyItems','effectiveInc','priorityConfig','scheduleConfig','examStudyRules','isRevenueAnalyst'])h.run(extract(name));
 h.run('exportContest()');assert.deepEqual(errors,[]);assert.ok(blob,'A configuração foi oferecida para download.');
 return JSON.parse(await blob.text());
}
test('Atualizar, retirar disciplina e exportar produz JSON reimportável sem apagar o acervo complementar',async()=>{
 const h=harness(),before=json(h.ctx.state);h.ctx.state.plans[0].minimums={Português:70,Inglês:75};h.ctx.state.plans[0].startingLevels={Português:'novo',Inglês:'novo'};
 h.ctx.draft.role=h.ctx.state.plans[0].name;h.ctx.draft.preset.name=h.ctx.draft.role;
 await h.run("applyContestDraft(draft,'update',{keepInc:true})");
 const exported=await exportedPreset(h);h.ctx.exported=exported;
 assert.doesNotThrow(()=>h.run('validateContestPreset(exported)'));
 assert.deepEqual(exported.minimums,{Português:70});assert.deepEqual(exported.startingLevels,{Português:'novo'});
 assert.equal(exported.groups.some(g=>g.name==='Inglês'),false);assert.ok(h.ctx.state.plans[0].practiceOnly.includes('other'));
 assert.deepEqual(json(h.ctx.state.cards),before.cards);assert.deepEqual(json(h.ctx.state.logs),before.logs);
});
test('JSON novo rejeita regras de prova inválidas em vez de aplicá-las vazias',()=>{
 const h=harness(),badRules=[
  {nonZero:'yes'},{modules:[{groups:['Português'],minimum:999}]},{modules:[{groups:['Matéria ausente'],minimum:50}]},
  {modules:[{groups:[],minimum:50}]},{modules:[{groups:['Português','Português'],minimum:50}]},
  {discursive:{groups:['Português'],points:-30,minimum:50}},{discursive:{groups:['Português'],points:30,minimum:999}},
  {discursive:{groups:['Português'],points:30,minimum:'50'}},{modules:[null]},
 ];
 for(const examRules of badRules){h.ctx.bad={...preset(),examRules};assert.throws(()=>h.run('validateContestPreset(bad)'),/regras de prova/i)}
 h.ctx.legacy=badRules[1];assert.equal(h.run("cleanExamRules(legacy,['Português']).modules.length"),0,'Sanitizador legado continua tolerante.');
});
test('JSON preserva regras completas e identidade opcional da amostra após aplicar e exportar',async()=>{
 const h=harness(),examRules={nonZero:true,modules:[{groups:['Português','Direito Tributário'],minimum:50}],discursive:{groups:['Direito Tributário'],points:30,minimum:50}};
 h.ctx.preset.examRules=examRules;h.ctx.preset.incidences=[{group:'Português',topic:'Compreensão de textos',value:30,source:'Estudo FGV 2022, página 10',sampleId:'fgv-2022-portugues',scope:'materia'}];
 h.run("draft=contestPresetDraft(preset,'valid-rules.json')");await h.run("applyContestDraft(draft,'apply')");
 assert.deepEqual(json(h.ctx.state.plans[1].examRules),examRules);
 const exported=await exportedPreset(h);h.ctx.exported=exported;assert.doesNotThrow(()=>h.run('validateContestPreset(exported)'));
 assert.deepEqual(exported.examRules,examRules);assert.equal(exported.incidences[0].sampleId,'fgv-2022-portugues');
 for(const sampleId of ['',7,'x'.repeat(241)]){h.ctx.bad={...preset(),incidences:[{...h.ctx.preset.incidences[0],sampleId}]};assert.throws(()=>h.run('validateContestPreset(bad)'),/amostra/i)}
});
