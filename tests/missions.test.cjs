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

test('Barras do duelo preservam a meta e nunca ficam negativas',()=>{
 const {missionDuelState}=setup();
 for(let total=1;total<=20;total++){
  const target=Math.ceil(total*.7),maxShield=total-target+1;
  for(let i=0;i<total;i++)for(let ok=0;ok<=i+1;ok++){
   const d=missionDuelState({items:Array(total),i,ok,pick:'a'});
   assert.equal(d.target,target);
   assert.equal(d.maxShield,maxShield);
   assert.equal(d.hp,Math.max(0,target-ok));
   assert.equal(d.shield,Math.max(0,maxShield-(i+1-ok)));
   assert.ok(d.hpPercent>=0&&d.hpPercent<=100);
   assert.ok(d.shieldPercent>=0&&d.shieldPercent<=100);
  }
 }
});
test('Falas são estáveis, variam e preservam a revisão após vitória ou derrota',()=>{
 const {missionDuelState,missionDuelSpeech}=setup();
 const s={items:Array(20),i:0,ok:0,pick:null,streak:0};
 const d=missionDuelState(s);
 assert.equal(d.shield,7);
 assert.equal(d.hp,14);
 assert.equal(missionDuelSpeech(s,d,false,false),missionDuelSpeech(s,d,false,false));
 assert.notEqual(missionDuelSpeech({...s,i:1},d,false,false),missionDuelSpeech(s,d,false,false));
 const won={...s,i:13,ok:14,pick:'a',streak:14};
 assert.equal(missionDuelState(won).phase,'defeated');
 assert.match(missionDuelSpeech(won,missionDuelState(won),true,true),/defesas|revisão|Combate/);
 const lost={...s,i:6,ok:0,pick:'b'};
 assert.equal(missionDuelState(lost).shield,0);
 assert.match(missionDuelSpeech(lost,missionDuelState(lost),true,false),/revisão|erros/);
});
