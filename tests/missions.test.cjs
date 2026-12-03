'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../missions.js'),'utf8');
function setup(){
 const ctx=vm.createContext({document:{addEventListener(){}},shuffled:items=>items.slice()});
 vm.runInContext(source,ctx);
 return ctx;
}
test('Missões seleciona IDs disponíveis uma vez e conserva a forma do último erro',()=>{
 const {quizMissedItems}=setup();
 const pool=['a','b','c'].map(id=>({id,topic:'mesmo assunto'}));
 const items=quizMissedItems(pool,[{ids:['a','b'],missed:['a'],form:0},{},{missed:['a','removida','c'],form:1}]);
 assert.deepEqual(Array.from(items,x=>[x.q.id,x.form]),[['a',1],['c',1]]);
});
test('Meta de 70%, rodada limitada a 20 e troca automática a cada 20 respostas',()=>{
 const ctx=setup();
 assert.equal(ctx.missionResult(14,20).won,true);
 assert.equal(ctx.missionResult(13,20).won,false);
 assert.equal(ctx.missionResult(2,3).won,false);
 assert.equal(ctx.missionResult(0,0).won,false);
 const item={q:{forms:[{options:['a','b']}]},form:0};
 assert.equal(ctx.missionDeck(Array(25).fill(item)).length,20);
 for(const [count,scene] of [[19,'agua'],[20,'bomba'],[40,'chefe'],[60,'agua']]){
  assert.equal(vm.runInContext("mission={mode:'auto'};missionQuestionCount="+count+";missionScene()",ctx),scene);
 }
});
