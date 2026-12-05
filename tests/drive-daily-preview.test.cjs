'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const start=source.indexOf('function '+name+'(');
 assert.ok(start>=0,name);const nl=source.indexOf('\n',start);
 if(source.slice(start,nl).endsWith('}'))return source.slice(start,nl);
 return source.slice(start,source.indexOf('\n}',start)+2);
}
const preview=new Function(['parents','heads','driveDailyRecoveryPreview'].map(extract).join('\n')+';return driveDailyRecoveryPreview')();
const now=Date.parse('2026-12-10T14:00:00Z');
const f=(id,stamp,p,q)=>({id,createdTime:stamp,appProperties:{p,q}});
test('seis dias com mudanças, sem contar a atual ou repetir sincronizações',()=>{
 const chain=[];
 for(let i=1;i<=10;i++)for(const clock of ['10:00','12:00']){
  const id=i+clock;
  chain.push(f(id,'2026-12-'+String(i).padStart(2,'0')+'T'+clock+':00Z',chain.at(-1)?.id));
 }
 const out=preview(chain.reverse(),now);
 assert.equal(out.current.id,'1012:00');
 assert.deepEqual(out.days.map(x=>x.id),[9,8,7,6,5,4].map(i=>i+'12:00'));
});
test('usa horário de Brasília e não duplica a atual em dias sem sincronização',()=>{
 const a=f('a','2026-12-01T12:00:00Z'),b=f('b','2026-12-08T12:00:00Z','a'),c=f('c','2026-12-09T02:59:00Z','b');
 assert.deepEqual(preview([a,b,c],now),{current:{id:'c',day:'2026-12-08'},days:[{id:'a',day:'2026-12-01'}],status:'ready'});
});
test('não confunde ramo em conflito, ciclo, base faltante ou data invertida com retenção segura',()=>{
 const a=f('a','2026-12-02T12:00:00Z'),b=f('b','2026-12-03T12:00:00Z','a'),c=f('c','2026-12-04T12:00:00Z','a');
 for(const files of [[a,b,c],[b],[a,b,{...c,appProperties:{p:'c'}}],[b,{...a,createdTime:c.createdTime}]])
  assert.equal(preview(files,now).status,'uncertain');
});
test('registra o resultado da conciliação no dia em que entrou na linha principal',()=>{
 const a=f('a','2026-12-02T12:00:00Z'),b=f('b','2026-12-03T12:00:00Z','a'),c=f('c','2026-12-04T12:00:00Z','a');
 const d=f('d','2026-12-05T12:00:00Z','b','c'),e=f('e','2026-12-09T12:00:00Z','d');
 assert.deepEqual(preview([a,b,c,d,e],now).days.map(x=>x.id),['d','b','a']);
 assert.equal(preview([],now).status,'empty');
});
