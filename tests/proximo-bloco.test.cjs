'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({module:{exports:{}},esc:s=>String(s).replace(/</g,'&lt;'),time:n=>n+' min',
 dayKey:d=>d.toISOString().slice(0,10),localDay:s=>new Date(s+'T00:00:00Z'),dayPlus:(d,i)=>new Date(+d+i*86400000)});
vm.runInContext(fs.readFileSync(require.resolve('../mentor.js'),'utf8'),ctx);
const M=ctx.module.exports,now=new Date('2026-12-19T19:00Z');
function fixture(){
 const entry=(id,inc,band)=>({t:{id,name:id,subject:'Direito',group:'Direito'},inc,sample:'uma fonte',sampleScope:'materia',decision:{band,goal:70,action:band==='Baixo'?'Recuperação prioritária':'Aprofundamento'}});
 const context={cycle:{phase:'post'},entries:new Map([['A',entry('A',20,'Baixo')],['B',entry('B',25,'Médio')]]),weights:new Map()};
 const logs=[],sessions=[];
 for(const [id,initial,latest,mins] of [['A',4,4,50],['B',2,13,30]])for(const [date,ok] of [[26,initial],[27,initial],[10,latest],[11,latest]]){
  const stamp=Date.parse((date>20?'2026-11-':'2026-12-')+date+'T19:00:00Z');
  logs.push({id,time:stamp,n:20,ok,fresh:true});
  sessions.push({id,ended:stamp-3600000,ms:mins*60000});
 }
 const advice=()=>M.nextBlockAdvice(context,logs,sessions,now);
 return {context,logs,sessions,advice};
}
test('sugere trocar recuperação travada por oportunidade com melhora, sem alterar dados',()=>{
 const f=fixture(),before=JSON.stringify([f.logs,f.sessions,[...f.context.entries]]);
 assert.equal(f.advice().stalled.entry.t.id,'A');
 assert.equal(f.advice().alternative.entry.t.id,'B');
 assert.match(M.nextBlockPanel(f.advice()),/Se as séries tinham dificuldade parecida/);
 assert.match(M.nextBlockPanel(f.advice()),/não troca a agenda/);
 assert.equal(JSON.stringify([f.logs,f.sessions,[...f.context.entries]]),before);
});
test('amostra insuficiente, repetida ou sem cronômetro não sugere substituição',()=>{
 for(const kind of ['fresh','small','mixed','one day','no clock','uncertain','positive']){
  const f=fixture();
  if(kind==='fresh')f.logs[0].fresh=false;
  if(kind==='small')f.logs.slice(0,2).forEach(l=>l.n=8);
  if(kind==='mixed')f.sessions.forEach(l=>l.mixed=true);
  if(kind==='one day')f.logs[1].time=f.logs[0].time;
  if(kind==='no clock')f.sessions.length=0;
  if(kind==='uncertain')f.logs.slice(6).forEach(l=>l.uncertain=l.ok);
  if(kind==='positive')f.logs[2].ok=5;
  assert.equal(f.advice(),null,kind);
 }
});
test('mínimos, pré-requisitos, descanso e relevância desconhecida não forçam troca',()=>{
 for(const kind of ['minimum','prerequisite','blocked','rest','unknown','different source','lower','more time']){
  const f=fixture(),a=f.context.entries.get('A'),b=f.context.entries.get('B');
  if(kind==='minimum')a.blockAdviceProtected=true;
  if(kind==='prerequisite')a.decision.action='Destravar conteúdo prioritário';
  if(kind==='blocked')b.blockAdviceNeedsPrerequisite=true;
  if(kind==='rest')f.context.cycle.phase='rest';
  if(kind==='unknown')b.sample='';
  if(kind==='different source')b.sample='outra fonte';
  if(kind==='lower')b.inc=10;
  if(kind==='more time')f.sessions.slice(6).forEach(x=>x.ms=51*60000);
  assert.equal(f.advice(),null,kind);
 }
});
test('entre matérias, só compara participação por pontos com a mesma referência e sem rateio estimado',()=>{
 const f=fixture(),a=f.context.entries.get('A'),b=f.context.entries.get('B');
 a.examPercent=3;b.examPercent=3;b.t.group='Outra';b.sample='outro grupo';
 a.examSample=b.examSample='base comparável';
 f.context.weights.set('Direito',{kind:'Pontos informados'});f.context.weights.set('Outra',{kind:'Pontos informados'});
 assert.ok(f.advice());
 b.estimatedShare=true;assert.equal(f.advice(),null);
 b.estimatedShare=false;b.examSample='outra';
 assert.equal(f.advice(),null);
});
