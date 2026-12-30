'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=src.indexOf(' function pausedBankUnion('),end=src.indexOf('\n async function combine(',start);
assert.ok(start>=0&&end>start);const ctx=vm.createContext({equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(src.slice(start,end),ctx);
const topic={id:'x',name:'Assunto fictício',subject:'Matéria fictícia'};
const old={id:'x',n:1,ok:1,time:1};
const state=()=>({topics:[topic],plans:[{name:'A',ids:['x'],stages:{x:1}}],logs:[old],cards:[],active:0});
const add=(s,n)=>{const sessionId='session-'+n,eventId='event-'+n;
 (s.plans[0].focusHistory??=[]).push({id:'x',ms:94000,ended:n,sessionId});
 s.logs.push({eventId,sessionId,id:'x',n:30,ok:26,time:n,origin:'cronometro',subject:topic.subject,topicName:topic.name,activity:{topic:'x',session:sessionId,subject:topic.subject,name:topic.name,origin:'cronometro'}});
 return s
};
const fixture=()=>[state(),add(state(),2),add(state(),3),add(add(state(),2),3)];
const proof=args=>ctx.pausedBankUnion(...args);
test('paused bank accepts only an exact immutable union on common proven base',()=>assert.equal(proof(fixture()),true));
for(const [name,change] of [
 ['unknown base',a=>a[0]=null],
 ['old restore missing existing log',a=>a[1].logs.shift()],
 ['changed old result',a=>a[1].logs[0]={...old,ok:0}],
 ['new unrelated card',a=>a[1].cards.push({q:'x'})],
 ['changed stage',a=>a[1].plans[0].stages.x=2],
 ['new score action',a=>a[1].scoreActions=[{id:'s'}]],
 ['wrong subject',a=>{a[1].logs[1].subject='Outra';a[3].logs[1].subject='Outra'}],
 ['wrong session ID',a=>{a[1].logs[1].sessionId='wrong';a[3].logs[1].sessionId='wrong'}],
 ['unknown result in union',a=>a[3].logs.push({id:'x',eventId:'unseen'})],
 ['same event divergent',a=>a[2].logs[1]={...a[1].logs[1],ok:11}],
 ['duplicate session',a=>a[3].plans[0].focusHistory.push(a[3].plans[0].focusHistory[0])],
 ['missing remote session',a=>a[3].plans[0].focusHistory.pop()],
]){
 test('paused bank refuses '+name,()=>{const a=fixture();change(a);assert.equal(proof(a),false)})
}

const quizRound={ids:['q1','q2'],missed:[],form:0,total:2,ok:2};
const quizFixture=()=>{
 const a=[state(),state(),state(),state()];
 for(const i of [1,3])Object.assign(a[i].plans[0],{quizHistory:[quizRound],quizExposures:{'"q1"':true,'"q2"':true},trialQuizDays:['2026-12-30']});
 return a
};
test('two questions in Praticar: exact one-sided round, exposure and day proof',()=>assert.equal(proof(quizFixture()),true));
for(const [name,change] of [
 ['existing round removed',a=>a[0].plans[0].quizHistory=[quizRound]],
 ['new round dropped',a=>a[3].plans[0].quizHistory=[]],
 ['malformed result',a=>{for(const i of [1,3])a[i].plans[0].quizHistory=[{...quizRound,ok:1}]}],
 ['exposure removed',a=>a[3].plans[0].quizExposures={ '"q1"':true }],
 ['invalid day',a=>{for(const i of [1,3])a[i].plans[0].trialQuizDays=['2026-02-30']}],
 ['concurrent different round',a=>{a[2].plans[0].quizHistory=[{...quizRound,form:1}];a[3].plans[0].quizHistory=[quizRound,{...quizRound,form:1}]}],
 ['unrelated card alongside quiz',a=>{a[1].cards.push({q:'x'});a[3].cards.push({q:'x'})}],
])test('quiz proof refuses '+name,()=>{const a=quizFixture();change(a);assert.equal(proof(a),false)});
