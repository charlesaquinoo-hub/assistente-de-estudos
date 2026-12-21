'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createQueue,reserveForDay}=require('../study-review.js');
const items=[{id:'a',subject:'Português'},{id:'b',subject:'Tributário'},{id:'c',subject:'Contabilidade'}];
const study=(id,date='2026-12-19')=>({id,date});
const attempt=(id,date,quantity,correct,uncertain=0)=>({id,date,quantity,correct,uncertain});

test('revisa o que foi realmente estudado no próximo dia disponível',()=>{
 const q=createQueue({items,studies:[study('a'),study('b','2026-12-25'),study('fora')],today:'2026-12-19'});
 assert.deepEqual(q.map(t=>[t.id,t.due]),[['a','2026-12-20']]);
 assert.equal(reserveForDay(q,{date:'2026-12-19',minutes:90}).minutes,0);
 assert.equal(reserveForDay(q,{date:'2026-12-20',minutes:0}).minutes,0);
 assert.deepEqual(reserveForDay(q,{date:'2026-12-21',minutes:30}).slots,
  [{id:'a',min:10,done:false,review:true,reviewReason:'primeira revisão'}]);
});

test('erro ou acerto inseguro adianta a volta; acertos seguros espaçam',()=>{
 const q=createQueue({items,studies:items.map(t=>study(t.id)),today:'2026-12-23',attempts:[
  attempt('a','2026-12-20',3,3),attempt('a','2026-12-20',3,3),attempt('a','2026-12-23',2,2),
  attempt('b','2026-12-23',3,2),attempt('c','2026-12-23',3,3,1),
  ...[['a','2026-12-20'],['a','2026-12-23'],['b','2026-12-23'],['c','2026-12-23']].map(([id,date])=>({id,date,source:'marked'}))]});
 assert.deepEqual(q.map(t=>[t.id,t.due,t.weak]),[
  ['a','2026-12-30',false],['b','2026-12-24',true],['c','2026-12-24',true]]);
});

test('cartões só contam como revisão após confirmação explícita',()=>{
 const q=createQueue({items,studies:[study('a')],today:'2026-12-20',
  attempts:[{id:'a',date:'2026-12-20',source:'cards'},{id:'a',date:'2026-12-20',source:'marked'}]});
 assert.equal(q[0].due,'2026-12-23');
 assert.equal(reserveForDay(q,{date:'2026-12-20',minutes:90}).slots.length,0);
});

test('reserva só minutos que cabem e não duplica teoria+revisão ou revisão planejada',()=>{
 const q=createQueue({items,studies:items.map(t=>study(t.id)),today:'2026-12-19'});
 const planned=new Set();
 const first=reserveForDay(q,{date:'2026-12-20',minutes:30,planned,occupied:new Set(['a']),subjects:new Set(['Tributário'])});
 assert.deepEqual(first.slots.map(t=>t.id),['b']);
 assert.equal(first.minutes,10);
 const second=reserveForDay(q,{date:'2026-12-21',minutes:30,planned});
 assert.deepEqual(second.slots.map(t=>t.id),['a']);
 assert.equal(reserveForDay(q,{date:'2026-12-22',minutes:20,planned}).minutes,0);
});

test('a prática do dia de teoria não elimina o primeiro contato espaçado; não lê datas inválidas',()=>{
 const q=createQueue({items,studies:[study('a'),study('b','2026-02-30')],today:'2026-12-19',
  attempts:[attempt('a','2026-12-19',2,2)]});
 assert.deepEqual(q.map(t=>[t.id,t.due,t.lastReview]),[['a','2026-12-20',null]]);
 assert.deepEqual(createQueue({items,studies:[study('a')],today:'mistério'}),[]);
});
