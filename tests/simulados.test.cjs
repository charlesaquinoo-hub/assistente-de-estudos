'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validate,score,validCollection}=require('../simulados.js');
const fixture=(opts={})=>({id:'simulado-abc',name:'Simulado 1',date:'2026-12-05',weighted:true,penalty:0,rows:[{subject:'Português',correct:8,wrong:0,total:10,weight:1},{subject:'Tributário',correct:6,wrong:0,total:10,weight:2}],...opts});
test('resolve percentuais bruto e ponderado separadamente',()=>{
 const s=score(fixture());assert.equal(s.rawPct,70);assert.equal(s.points,20);assert.equal(s.max,30);assert.equal(Math.round(s.scorePct*10)/10,66.7);
});
test('desconta apenas erradas e aplica o mesmo peso a acertos e erros',()=>{
 const s=score(fixture({penalty:1,rows:[{subject:'Matéria',correct:5,wrong:3,total:10,weight:2}]}));
 assert.deepEqual([s.points,s.max,s.blank,s.rawPct,s.scorePct],[4,20,2,50,20]);
});
test('permite resultado negativo, sem contar branco como erro',()=>{
 const s=score(fixture({weighted:false,penalty:1,rows:[{subject:'Matéria',correct:1,wrong:5,total:7,weight:20}]}));
 assert.equal(s.points,-4);assert.equal(s.max,7);assert.equal(s.blank,1);
});
test('rejeita data inexistente, peso inválido, erro acima do total e matéria repetida',()=>{
 const f=fixture();
 for(const x of [fixture({date:'2026-02-30'}),fixture({penalty:1,rows:[{...f.rows[0],wrong:3}]}),fixture({rows:[f.rows[0],{...f.rows[1],subject:'PORTUGUES'}]}),fixture({rows:[{...f.rows[0],weight:0}]})])assert.throws(()=>validate(x));
});
test('anexo é opcional, referência não é um URL e coleção exige chave correta',()=>{
 const f=fixture();
 assert.equal(validCollection({}),true);
 assert.equal(validCollection({[f.id]:f}),true);
 assert.equal(validCollection({['outra-chave']:f}),false);
 assert.equal(validCollection({[f.id]:{...f,attachment:{id:'https://evil.invalid',name:'teste.pdf'}}}),false);
});

test('o motor existente concilia cadastros diferentes e preserva Questões e Flashcards',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
 const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const i=html.indexOf('function driveMerge('),j=html.indexOf('\n}',i);
 const context=vm.createContext({});
 vm.runInContext("const equalStudy=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);"+html.slice(i,j+2),context);
 const original={plans:[{name:'Receita',ids:[]}],active:0,logs:[{id:'q1',n:4,ok:3}],cards:[{id:'f1',step:7}]};
 const local=structuredClone(original),remote=structuredClone(original);
 local.plans[0].externalMocks={'simulado-abc':fixture()};
 remote.plans[0].externalMocks={'simulado-xyz':fixture({id:'simulado-xyz',name:'Outro simulado'})};
 Object.assign(context,{original,local,remote});
 const result=vm.runInContext('driveMerge(original,local,remote)',context);
 assert.deepEqual(Object.keys(result.plans[0].externalMocks),['simulado-abc','simulado-xyz']);
 assert.deepEqual(result.logs,original.logs);
 assert.deepEqual(result.cards,original.cards);
});
