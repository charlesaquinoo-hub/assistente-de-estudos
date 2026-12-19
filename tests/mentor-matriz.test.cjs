'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),M=require('../mentor.js');
const score=(ok,n=40,days=2)=>({recentOK:ok,recentN:n,recentDates:new Set(Array.from({length:days},(_,i)=>i))});
const known=[
 ['Alta',12,'Recuperação prioritária'],
 ['Alta',28,'Aprofundamento'],
 ['Alta',39,'Manutenção estratégica'],
 ['Baixa',12,'Investimento seletivo'],
 ['Baixa',28,'Revisão econômica'],
 ['Baixa',39,'Manutenção espaçada']
];
for(const [relevance,correct,label] of known)test(label,()=>assert.equal(M.decisionMatrix({relevance,performance:score(correct)}).action,label));
test('não chama de baixo sem repetição e amostra; histórico agregado não é amostra individual',()=>{
 for(const performance of [null,score(0,19),score(0,40,1),{...score(0),prior:true}])assert.equal(M.decisionMatrix({relevance:'Alta',performance}).band,'A medir');
});
test('mínimo e pré-requisito têm precedência; falta de fonte não vira relevância baixa',()=>{
 const base={relevance:'Baixa',performance:score(8)};
 assert.equal(M.decisionMatrix({...base,risk:true,prerequisite:true}).action,'Proteger mínimo eliminatório');
 assert.equal(M.decisionMatrix({...base,prerequisite:true}).action,'Destravar conteúdo prioritário');
 assert.equal(M.decisionMatrix({performance:score(8)}).relevance,'A confirmar');
});
test('a mesma fraqueza não aumenta prioridade de conteúdo pouco relevante',()=>{
 const performance=score(12);
 assert.equal(M.decisionMatrix({relevance:'Baixa',performance}).factor,1);
 assert.ok(M.decisionMatrix({relevance:'Alta',performance}).factor>1);
 assert.equal(M.decisionMatrix({relevance:'Alta',performance:score(20),target:50}).band,'Médio');
});
test('acertos explicitamente inseguros não viram alto desempenho',()=>{
 assert.equal(M.decisionMatrix({relevance:'Alta',performance:{...score(39),uncertainAt:5,checkedAt:3}}).band,'Médio');
});
