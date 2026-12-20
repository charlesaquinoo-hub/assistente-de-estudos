// A retenção por dias foi substituída pelas oito revisões mais recentes.
const test=require('node:test'),assert=require('node:assert/strict');
const {plan,reconstruct}=require('../rotacao-drive.js');
for(const intervalo of [1000,86400000,30*86400000]){
 test('oito versões por ordem de descendência, intervalo '+intervalo,()=>{
  const files=Array.from({length:12},(_,i)=>({id:'v'+i,headRevisionId:'r'+i,createdTime:new Date(1700000000000+i*intervalo).toISOString(),appProperties:i?{p:'v'+(i-1)}:{}}));
  const view=reconstruct([...files].reverse(),[],'owner');
  const p=plan(view,'v11','owner');
  assert.deepEqual(p.keep,files.slice(-8).reverse());
  assert.deepEqual(p.drop,files.slice(0,4));
  files[8].createdTime='invalid';
  assert.throws(()=>plan(view,'v11','owner'),/sem identificação/);
 });
}
