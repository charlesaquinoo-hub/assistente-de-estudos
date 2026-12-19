'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const sandbox={module:{exports:{}},normal:s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w]+/g,' ').trim().toLowerCase()};
vm.runInNewContext(fs.readFileSync(require.resolve('../mentor.js'),'utf8'),sandbox);
const M=sandbox.module.exports;
const a={id:'a',name:'1.18. Código de Defesa do Contribuinte (Lei Complementar nº 225/2026).',group:'Direito Tributário e Previdenciário',subject:'Direito Tributário'};
const b={id:'b',name:'CTN',group:a.group,subject:a.subject};
const cycle={phase:'post',exam:'2027-03-21'},plan={ref:'Edital de 2026',edital:{examDay:cycle.exam,bindings:{a,b}}};
test('receita: sinal só no pós-edital e para item verificado, não por falta de histórico',()=>{
 assert.match(M.officialNovelty(plan,a,cycle,true),/225\/2026/);
 assert.equal(M.officialNovelty(plan,b,cycle,true),'');
 assert.equal(M.officialNovelty(plan,a,{...cycle,phase:'pre'},true),'');
 assert.equal(M.officialNovelty(plan,a,cycle,false),'');
 assert.equal(M.officialNovelty({...plan,practiceOnly:['a']},a,cycle,true),'');
});
test('marca manual tem referência e não passa para outra edição',()=>{
 const mark={edition:plan.ref,exam:cycle.exam,source:'Anexo II comparado com 2024',hidden:false};
 const p={...plan,incidence:{b:{novelty:mark}}};
 assert.match(M.officialNovelty(p,b,cycle,false),/informada por você/);
 assert.equal(M.officialNovelty({...p,ref:'Edital de 2027'},b,cycle,false),'');
 assert.equal(M.officialNovelty({...p,edital:{...plan.edital,examDay:null}},b,cycle,false),'');
 mark.hidden=true;
 assert.equal(M.officialNovelty(p,b,cycle,false),'');
});
test('diagnóstico único e curto na mesma matéria sem deslocar reforço, mínimos ou bloco em andamento',()=>{
 const first={earlyNovelty:true},regular={decision:{}};
 const ctx={cycle,entries:new Map([['a',first],['b',regular]])};
 const run=(extra={},p={})=>M.earlyTopic(ctx,p,[a],b,{size:45,...extra});
 assert.equal(run(),a);
 assert.equal(run({size:29}),null);
 assert.equal(run({done:true}),null);
 assert.equal(run({carried:true}),null);
 assert.equal(run({},{stages:{b:1}}),null);
 regular.measuredMinimumRisk=true;assert.equal(run(),null);regular.measuredMinimumRisk=false;
 regular.decision.action='Recuperação prioritária';assert.equal(run(),null);regular.decision.action='';
 first.blockAdviceNeedsPrerequisite=true;assert.equal(run(),null);first.blockAdviceNeedsPrerequisite=false;
 first.noveltySeen=true;assert.equal(run(),null);first.noveltySeen=false;
 assert.equal(M.earlyTopic(ctx,{},[{...a,subject:'Outra'}],b,{size:45}),null);
});
