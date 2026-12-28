'use strict';
process.env.TZ='America/New_York';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const extract=name=>{
 const start=source.indexOf('function '+name+'(');assert.ok(start>=0,name);
 const nl=source.indexOf('\n',start);
 return source.slice(start,source.slice(start,nl).endsWith('}')?nl:source.indexOf('\n}',start)+2);
};
const fixture=()=>{
 const now=new Date('2026-03-13T10:00:00');
 const state={active:0,plans:[{ids:['tributario','complemento'],focusHistory:[{ms:60000,ended:+new Date('2026-03-06T23:50:00')}]},{ids:['outro']}],
  logs:[{id:'tributario',n:3,time:+new Date('2026-03-07T10:00:00')},{id:'outro',n:10,time:+now},{id:'tributario',n:0,time:+now}],
  cards:[{id:'tributario',lastReview:+new Date('2026-03-08T09:00:00')},{id:'tributario',lastReview:+new Date('2026-03-08T11:00:00')}],
  reviewDays:[{id:'complemento',day:'2026-03-09'},{id:'tributario',day:'2026-03-10'},{id:'tributario',day:'2026-99-01'},{id:'tributario',day:'2026-04-20'}]};
 const ctx=vm.createContext({state,now});
 const mentor=fs.readFileSync(path.join(__dirname,'..','mentor.js'),'utf8');
 const start=mentor.indexOf('function planLogs(');
 assert.ok(start>=0);
 vm.runInContext(mentor.slice(start,mentor.indexOf('\n}',start)+2)+';const Mentor={planLogs}',ctx);
 const names=['scoreKey','scoreCheck','scoreSession','dayKey','dayPlus','studyRhythm','studyRhythmLabel','studyRhythmMessage'];
 vm.runInContext(names.map(extract).join('\n')+'; function plan(){return state.plans[state.active]} function studyRecordedToday(){return false}',ctx);
 return {state,measure:()=>JSON.parse(vm.runInContext('JSON.stringify(studyRhythm({withRecord:true,now}))',ctx)), caption:()=>vm.runInContext('studyRhythmMessage(0,studyRhythm({withRecord:true,now}).record)',ctx)};
};
test('recorde combina fontes históricas, deduplica dias e sobrevive à quebra da sequência',()=>{
 const h=fixture(),before=structuredClone(h.state);
 assert.deepEqual(h.measure(),{current:0,record:5});
 assert.match(h.caption(),/nova sequência hoje\. Seu recorde: 5 dias seguidos\./);
 assert.deepEqual(h.state,before,'leitura do recorde não grava');
});
test('recorde acompanha sequência maior e fica restrito às fontes do objetivo ativo',()=>{
 const h=fixture();
 for(const day of ['2026-03-11','2026-03-12','2026-03-13'])h.state.reviewDays.push({id:'tributario',day});
 assert.deepEqual(h.measure(),{current:8,record:8});
 h.state.active=1;
 assert.deepEqual(h.measure(),{current:1,record:1});
});
test('sem atividade, painel pode exibir zero dias sem inventar histórico',()=>{
 const h=fixture();h.state.active=1;h.state.logs=[];
 assert.deepEqual(h.measure(),{current:0,record:0});
 assert.match(h.caption(),/Seu recorde: 0 dias seguidos/);
});
