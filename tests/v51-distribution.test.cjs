'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),path=require('node:path');
test('Distribuição V5: 60 dias, recuperação equilibrada, incidência parcial, risco e ausências sem fatos inventados',()=>{
 const result=JSON.parse(cp.execFileSync(process.execPath,['tests/piloto/v51-distribution.cjs'],{cwd:path.resolve(__dirname,'..'),timeout:90000,maxBuffer:4*1024*1024}));
 const rows=(rate,partial='equal')=>result.find(r=>r.rate===rate&&r.partial===partial&&r.horizon===1&&r.mode==='adaptive'&&!r.risk&&r.actual===3600);
 for(const r of result)assert.deepEqual(r.fail,[],JSON.stringify(r));
 for(const rate of [40,50,60,70,75,80,100]){
  const r=rows(rate);assert.equal(r.pending,21,'avanço equilibrado '+rate);assert.ok(r.completed>=9);assert.ok(r.advance>0);assert.ok(r.maxTopic<=480,'concentração '+rate);
 }
 assert.equal(rows(100).recovery,0);assert.ok(rows(100).depth2>=19);assert.ok(rows(100).depth3>=1);
 for(const rate of [40,70,100]){
  const a=rows(rate,'start'),b=rows(rate,'end');
  assert.equal(a.pending,21);assert.equal(b.pending,21);
  for(const k of ['advance','recovery','maintenance','pending','depth2','depth3','maxTopic'])assert.equal(a[k],b[k],k);
  assert.deepEqual(a.knownMinutes,b.knownMinutes);
  assert.ok(Object.values(a.knownMinutes).every(n=>n>=60),'piso conhecido');
  assert.ok(a.knownMinutes.a9>=a.knownMinutes.a10&&a.knownMinutes.a10>=a.knownMinutes.a11,'incidência relativa');
  assert.ok(a.maxTopic<=720,'evitar concentração de 13h');
 }
 const absent=result.filter(r=>r.partial==='equal'&&r.actual===3480);
 assert.equal(absent.length,2);
 assert.ok(absent.every(r=>r.offered===3600&&r.pending===21));
 const risk=result.find(r=>r.risk);
 assert.equal(risk.maxRisk,1);assert.ok(risk.recovery>rows(40).recovery);assert.ok(risk.advance>0);
 const intensive=result.find(r=>r.mode==='intensive');
 assert.ok(intensive.pending>=17,'preserva estratégia intensiva');
 const unequal=result.filter(r=>r.partial==='unequal');
 assert.ok(unequal.every(r=>r.pending===10&&r.advance>0&&r.depth2===10),'manter prioridade alta sem dispersar nos tópicos de incidência inferior');
});


test('diagnóstico opcional não repete matéria no bloco leve imediatamente seguinte (RFB 360 min, parcial, risco expirado)',()=>{
 const result=JSON.parse(cp.execFileSync(process.execPath,['tests/piloto/simular.cjs','index.html','rfb','360'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PILOT_TYPE:'ruim',PILOT_HABIT:'parcial'},timeout:90000,maxBuffer:4*1024*1024}));
 assert.equal(result.length,1);
 const r=result[0];assert.equal(r.type,'ruim');assert.equal(r.habit,'parcial');
 assert.equal(r.repeat,0);assert.deepEqual(r.errors,{});
 assert.equal(r.days.length,28);assert.ok(r.days.every(d=>d.a.reduce((n,m)=>n+m,0)===360));
});
