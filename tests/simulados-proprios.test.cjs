'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const S=require('../simulados.js');
const question=(id,bucket,opts={})=>({id:'questao-'+id,bucket,prompt:'Enunciado '+id,options:['Certo','Errado','Outra','Falsa','Última'],...opts});
const target=[{subject:'Português',count:2,weight:1},{subject:'Aduaneira',count:1,weight:2}];
test('a falta em uma cota bloqueia o simulado, mesmo com excedente em outra matéria',()=>{
 const r=S.roster(target,[question(1,'Português'),question(2,'Português'),question(3,'Português'),question(4,'Fora')]);
 assert.equal(r.ready,false);assert.deepEqual(r.coverage.map(q=>[q.available,q.shortage]),[[3,0],[0,1]]);assert.deepEqual(r.questions,[]);
});
test('respeita a matriz, retira o que já foi exibido, deduplica itens e descarta os incompletos',()=>{
 const questions=[question(1,'Português'),question(2,'Português'),question(3,'Português',{sourceId:'FGV-BASE-3'}),question(4,'Português',{sourceId:'fgv-base-3'}),
  question(5,'Aduaneira',{options:['Só correta']}),question(6,'Aduaneira'),question(7,'Português',{prompt:' Enunciádo 1  '}),question(8,'Aduaneira',{options:['V','F']})];
 const r=S.roster(target,questions,{seen:['questao-1'],multipleChoice:true});
 assert.equal(r.ready,true);assert.deepEqual(r.questions.map(q=>q.id),['questao-2','questao-3','questao-6']);
});
test('rejeita matérias repetidas e não oferece a mesma pergunta em dois grupos',()=>{
 assert.throws(()=>S.roster([...target,{subject:'Portugues',count:1,weight:1}],[]));
 const r=S.roster(target,[question(1,'Português'),question(2,'Português'),question(3,'Aduaneira',{prompt:'Enunciado 1'})]);
 assert.equal(r.ready,false);assert.equal(r.coverage[0].available,1);
});
test('valida a lista externa de revisão e preserva origem e erros no resultado próprio',()=>{
 const external={id:'resultado-1',name:'Simulado',date:'2026-12-19',weighted:true,penalty:0,rows:[{subject:'Aduaneira',weight:2,total:3,correct:1,wrong:0}],review:'2 e 3 · pág. 8'};
 assert.equal(S.score(external).points,2);
 assert.throws(()=>S.validate({...external,review:'x'.repeat(601)}));
 const own={...external,own:{model:'edital',ids:['questao-1','questao-2','questao-3'],missed:[2,3]}};
 assert.equal(S.validCollection({[own.id]:own}),true);
 assert.throws(()=>S.validate({...own,own:{...own.own,ids:['questao-1','questao-1','questao-3']}}));
});
test('mostra mínimos por bloco e zero sem transformar simulado objetivo em aprovação',()=>{
 const a=S.evaluateMinimums([{subject:'Português',correct:0,points:0,max:10},{subject:'Aduaneira',correct:8,points:16,max:20}],{nonZero:true,modules:[{groups:['Português'],minimum:50},{groups:['Aduaneira'],minimum:50}]});
 assert.deepEqual(a.zero,['Português']);assert.deepEqual(a.modules.map(m=>[m.required,m.pass]),[[5,false],[10,true]]);
});
function app(){
 const source=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').split('<script>').pop().split('</script>')[0];
 const el=new Proxy(function(){return el},{get:(obj,k)=>k===Symbol.iterator?function*(){}:obj[k]??el});
 const ctx=vm.createContext({console,Blob,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},Simulados:S,confirm:()=>true,navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}}});
 const run=s=>vm.runInContext(s,ctx);
 run('var window=globalThis,self=globalThis;');
 run(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 run(source.split('\ninitStorage();')[0]);
 run('state=legacyInitial()');return run;
}
test('o banco comum esconde reservadas, mas o simulado as oferece; exposição de outro objetivo é global',()=>{
 const r=app();r(`var t=studyItems()[0],p=plan();state.myQuestions=[{id:'questao-reservada',topic:t.id,q:'Questão exclusiva de simulado?',answers:['A','B','C','D','E'],why:'Teste',mockReserve:true}];var outro=structuredClone(p);outro.name='Outro objetivo';state.plans.push(outro);rememberQuizExposure(outro,'questao-reservada',false)`);
 assert.ok(r("!quizPool().some(q=>q.id==='questao-reservada')&&ownMockCandidates('personalizado').some(q=>q.id==='questao-reservada')&&ownMockSeen().includes('questao-reservada')"));
 assert.ok(r("validate(structuredClone(state)).plans[1].quizExposures['\"questao-reservada\"']===true"));
});
test('a Receita tem modelo objetivo de 140 questões/220 pontos e mínimas se preservam',()=>{
 const r=app();r('Mentor.update26(state);var m=examMockModel()');
 assert.equal(r('m.rows.reduce((n,x)=>n+x.count,0)'),140);
 assert.equal(r('m.rows.reduce((n,x)=>n+x.count*x.weight,0)'),220);
 assert.ok(r('m.strict&&m.rules.nonZero&&m.rules.modules.length===2'));
});
test('entregar simulado alimenta o repositório de simulados uma vez e não altera estudo/quiz/cartões',async()=>{
 const r=app();
 r(`render=()=>{};var writes=0;commitStudyReplacement=async next=>{state=validate(structuredClone(next));writes++;return true};var t=studyItems()[0],before=JSON.stringify([state.logs,state.cards,plan().quizHistory]);ownMockRun={owner:plan(),id:'simulado-proprio-a',mode:'personalizado',penalty:1,rows:[{subject:t.subject,count:2,weight:2}],items:[{id:'questao-1',bucket:t.subject,options:['C','E']},{id:'questao-2',bucket:t.subject,options:['C','E']}],answers:new Map([[0,'C'],[1,'E']]),i:1}`);
 await r('ownMockFinish()');await r('ownMockFinish()');
 assert.ok(r(`writes===1&&JSON.stringify([state.logs,state.cards,plan().quizHistory])===before&&Simulados.score(plan().externalMocks['simulado-proprio-a']).points===0&&ownMockRun.result.own.missed[0]===2`));
});
const bulk=(questions)=>({format:'assistente-questoes-v1',questions});
const t1={id:'topico-x',subject:'Português',name:'Ortografia'};
const bulkQuestion=(override={})=>({subject:t1.subject,topic:t1.name,prompt:'Assinale a palavra escrita corretamente.',options:['A','B','C','D','E'],correct:'D',...override});
test('importação não confunde assuntos parecidos, fora do objetivo ou com duplicidade de rótulos',()=>{
 const data=bulk([bulkQuestion(),bulkQuestion({prompt:'Outra',topic:'Ortografia II'}),bulkQuestion({prompt:'Ambígua',topic:'Interpretação'})]);
 const preview=S.previewImport(data,[t1,{id:'topico-y',subject:t1.subject,name:'Interpretação'},{id:'topico-z',subject:t1.subject,name:'Interpretação'}],[]);
 assert.equal(preview.accepted.length,1);
 assert.deepEqual(preview.accepted[0],{q:'Assinale a palavra escrita corretamente.',topic:'topico-x',answers:['D','A','B','C','E'],why:'Comentário não informado.',mockReserve:true});
 assert.match(preview.rejected[0].reason,/não encontrados/);
 assert.match(preview.rejected[1].reason,/ambíguos/);
});
test('importação valida formato, gabarito e número de alternativas, sem permitir duplicatas',()=>{
 const p1=bulkQuestion({sourceId:'BANCA 2024 · Item 22'});
 const data=bulk([p1,bulkQuestion({prompt:'Novo',sourceId:'banca 2024 · item 22'}),bulkQuestion({prompt:'Terceiro item',options:['A','E']}),bulkQuestion({prompt:'Quarto',correct:'5'}),bulkQuestion({prompt:'Quinto',options:['A',' Á ','C','D','E']}),bulkQuestion({prompt:'Item sexto'}),bulkQuestion({prompt:'Distinto',sourceId:'Fonte-X'})]);
 const known=[{forms:[{q:'Item Sextó'}]},{q:'Eliminada',sourceId:'fonte-x',removed:true}];
 const v=S.previewImport(data,[t1],known,{five:true});
 assert.equal(v.accepted.length,1);assert.equal(v.rejected.length,6);
 assert.throws(()=>S.previewImport({format:'export-do-drive',questions:[p1]},[t1],[]));
 assert.throws(()=>S.previewImport(bulk(Array(2001).fill(p1)),[t1],[]));
});
test('prévia não altera o estado; grava só perguntas válidas, não recria histórico e bloqueia reimportação',async()=>{
 const r=app();
 r(`render=()=>{};var writes=0;commitStudyReplacement=async next=>{state=validate(structuredClone(next));writes++;return true};var owner=plan(),t=studyItems()[0],data={format:'assistente-questoes-v1',questions:[{subject:t.subject,topic:t.name,prompt:'Pergunta inédita de teste.',options:['A','B','C','D','E'],correct:'D'},{subject:t.subject,topic:'Inexistente',prompt:'Pergunta descartada.',options:['A','B'],correct:'B'}]},options={five:true,reserved:true},before=JSON.stringify(state),preview=previewMockBulk(data,options)`);
 assert.ok(r('JSON.stringify(state)===before&&preview.accepted.length===1&&preview.rejected.length===1&&JSON.stringify(ownMockCandidates("personalizado",preview.accepted)).includes("Pergunta inédita de teste.")'));
 assert.equal(await r('appendMockBulk(owner,preview,options,data)'),1);
 assert.ok(r(`writes===1&&state.myQuestions.length===1&&state.myQuestions[0].mockReserve&&state.myQuestions[0].answers[0]==='D'&&state.myQuestions[0].id.startsWith('qlote-')&&JSON.stringify({...state,myQuestions:undefined})===before&&previewMockBulk(data,options).accepted.length===0`));
 await assert.rejects(r('appendMockBulk(plan(),preview,options,data)'),/acervo mudou/);
});
test('importações simultâneas idênticas convergem com a mesclagem habitual do Drive',async()=>{
 const r=app();
 r(`render=()=>{};commitStudyReplacement=async next=>{state=validate(structuredClone(next));return true};var t=studyItems()[0],data={format:'assistente-questoes-v1',questions:[{subject:t.subject,topic:t.name,prompt:'Minhas contas de teste',options:['A','B'],correct:'A'}]},bulkOpts={},original=structuredClone(state),first=null`);
 await r('appendMockBulk(plan(),previewMockBulk(data,bulkOpts),bulkOpts,data)');
 r('first=structuredClone(state);state=structuredClone(original)');
 await r('appendMockBulk(plan(),previewMockBulk(data,bulkOpts),bulkOpts,data)');
 assert.ok(r('first.myQuestions[0].id===state.myQuestions[0].id&&driveMerge(original,first,state).myQuestions.length===1'));
});
