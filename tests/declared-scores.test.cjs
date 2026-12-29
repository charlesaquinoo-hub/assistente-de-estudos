'use strict';
// Fictitious records only. Exercise the real app helpers and merge in a VM.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(){
 const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8'),source=html.split('<script>').pop().split('</script>')[0];
 const el=new Proxy(function(){return el},{get:(obj,k)=>k===Symbol.iterator?function*(){}:obj[k]??el});
 el.querySelector=()=>el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}}});
 const r=s=>vm.runInContext(s,ctx);
 r('var window=globalThis,self=globalThis;');
 r(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 r(source.split('\ninitStorage();')[0]);
 r(`
  var a={id:'topic-a',name:'Tema A',subject:'Matéria A',group:'Matéria A',source:'Fictício',inc:null},
      b={id:'topic-b',name:'Tema B',subject:'Matéria B',group:'Matéria B',source:'Fictício',inc:null},
      p={name:'Objetivo fictício',ids:[a.id,b.id],localIds:[a.id,b.id],own:true,weights:{'Matéria A':1,'Matéria B':1},ref:'Fictício'},
      raw={id:a.id,n:30,ok:26,fresh:true,time:+new Date('2026-12-28T11:00:00Z')},
      replay={...raw,ok:25},sameResultOtherTime={...raw,time:raw.time+1};
  state={topics:[a,b],plans:[p],active:0,onboarded:true,logs:[raw,replay,sameResultOtherTime],cards:[]};
  var before=structuredClone(state),bundle={id:'declared-bundle-1',source:'Declaração de teste',referenceDate:'2026-12-28',planName:p.name,rows:[
   {id:'declared-row-1',subject:a.subject,topicId:a.id,topicName:a.name,ok:27,n:30},
   {id:'declared-row-2',subject:b.subject,topicId:null,topicName:null,ok:28,n:35}
  ],suspend:[structuredClone(raw)]},undo={id:bundle.id+':undo',undo:bundle.id};
 `);
 return r;
}
const decode=x=>JSON.parse(x);
test('declaração válida mantém tema confirmado e matéria apenas, sem inventar assunto ou lançamento bruto',()=>{
 const r=app();
 assert.doesNotThrow(()=>r('state.declaredScores=[bundle];validateDeclaredScores(state)'));
 const result=decode(r('JSON.stringify(declaredScoreRows(p).map(({id,subject,topicId,topicName,ok,n})=>({id,subject,topicId,topicName,ok,n})))'));
 assert.deepEqual(result,[{id:'declared-row-1',subject:'Matéria A',topicId:'topic-a',topicName:'Tema A',ok:27,n:30},{id:'declared-row-2',subject:'Matéria B',topicId:null,topicName:null,ok:28,n:35}]);
 assert.ok(r('JSON.stringify(state.logs)===JSON.stringify(before.logs)&&JSON.stringify(state.topics)===JSON.stringify(before.topics)&&JSON.stringify(state.cards)===JSON.stringify(before.cards)'));
});
test('vínculo divergente fica inerte sem invalidar histórico renomeado',()=>{
 for(const patch of ["{topicId:'ausente'}","{topicId:b.id}","{topicName:'Tema contra outro'}","{subject:'Matéria ausente'}"]){
  const r=app();r("bundle.rows[0]={...bundle.rows[0],..."+patch+"};state.declaredScores=[bundle]");
  assert.doesNotThrow(()=>r('validateDeclaredScores(state)'),patch);
  assert.equal(r('declaredScoreRows(p).length'),0,patch);assert.equal(r('declaredScoreHolds(p).size'),0,patch)
 }
 const r=app();r("state.declaredScores=[bundle];p.name='Objetivo renomeado'");
 assert.doesNotThrow(()=>r('validateDeclaredScores(state)'));assert.equal(r('declaredScoreRows(p).length'),0);assert.equal(r('declaredScoreHolds(p).size'),0);
});
test('validação rejeita forma malformada, contagem impossível e data inválida',()=>{
 for(const patch of ["{topicId:null}","{ok:31}","{ok:1.5}","{n:0}"]){
  const r=app();assert.throws(()=>r("bundle.rows[0]={...bundle.rows[0],..."+patch+"};state.declaredScores=[bundle];validateDeclaredScores(state)"),undefined,patch)
 }
 for(const patch of ["{referenceDate:'2026-02-30'}","{id:''}","{source:''}"]){
  const r=app();assert.throws(()=>r("bundle={...bundle,..."+patch+"};state.declaredScores=[bundle];validateDeclaredScores(state)"),undefined,patch)
 }
});
test('mesmo identificador de bundle com conteúdo diferente não é uma repetição idempotente',()=>{
 const r=app();
 assert.throws(()=>r("state.declaredScores=[bundle,{...bundle,source:'Outra origem'}];validateDeclaredScores(state)"))
});
test('suspensão usa identidade bruta exata; mesmos acertos ou mesmo assunto não suspendem outros lançamentos',()=>{
 const r=app();r('state.declaredScores=[bundle]');
 assert.ok(r('declaredScoreHolds(p).has(scoreKey(raw))'));
 assert.equal(r('declaredScoreHolds(p).has(scoreKey(replay))||declaredScoreHolds(p).has(scoreKey(sameResultOtherTime))'),false);
 assert.equal(r('Mentor.planLogs(p).filter(l=>scoreKey(l)===scoreKey(raw)).length'),0);
 assert.equal(r('Mentor.planLogs(p).filter(l=>scoreKey(l)===scoreKey(replay)).length'),1);
 assert.equal(r('state.logs.length'),3);
 // Undo must reveal exactly the original row; declarations disappear from computation only.
 r('state.declaredScores.push(undo)');
 assert.equal(r('declaredScoreRows(p).length'),0);
 assert.equal(r('declaredScoreHolds(p).size'),0);
 assert.equal(r('Mentor.planLogs(p).length'),3);
 assert.ok(r('JSON.stringify(state.logs)===JSON.stringify(before.logs)'));
});
test('mesmo eventId com conteúdo divergente não é fingerprint exato de suspensão',()=>{
 const r=app();r("raw.eventId='raw-event-1';bundle.suspend=[structuredClone(raw)];state.logs=[{...raw,ok:24}];state.declaredScores=[bundle]");
 assert.equal(r('declaredScoreHolds(p).size'),0);
});
test('ledger sincroniza de forma append-only, idempotente, independente da ordem; colisões verdadeiras não se resolvem silenciosamente',()=>{
 const r=app();
 r('var left={...before,declaredScores:[bundle]},right={...before,declaredScores:[structuredClone(bundle),undo]},both=driveMerge(before,left,right),reverse=driveMerge(before,right,left)');
 assert.equal(r('both.declaredScores.length'),2);
 assert.ok(r('equalStudy(both.declaredScores,reverse.declaredScores)&&equalStudy(driveMerge(before,both,both).declaredScores,both.declaredScores)'));
 assert.ok(r('equalStudy(driveMerge(both,both,{...before}).declaredScores,both.declaredScores)'));
 assert.throws(()=>r('driveMerge(before,left,{...before,declaredScores:[{...bundle,rows:[{...bundle.rows[0],ok:22}]}]})'));
});
test('desfazer recebido antes da declaração preserva a decisão e impede reaparecimento posterior',()=>{
 const r=app();
 r("var later=driveMerge(before,{...before,declaredScores:[undo]},{...before,declaredScores:[bundle]});state=later;p=plan()");
 assert.equal(r('state.declaredScores.length'),2);assert.equal(r('declaredScoreRows(p).length'),0);assert.equal(r('declaredScoreHolds(p).size'),0);assert.equal(r('state.logs.length'),3)
});
test('duas cópias distintas: declaração e pausa coexistem sem duplicar tempo, logs ou linhas declaradas',()=>{
 const r=app();
 r(`
  var sid=crypto.randomUUID(),paused={id:a.id,sessionId:sid,date:'2026-12-28',ms:94000,since:0,pausedAt:raw.time},
    declarative={...before,declaredScores:[bundle]},
    timerCopy=structuredClone(before);
  timerCopy.plans[0].timer=paused;
  var merged=driveMerge(before,declarative,timerCopy);
  state=merged;p=plan();
 `);
 assert.ok(r('p.timer.sessionId===sid&&p.timer.ms===94000&&!p.timer.since&&state.logs.length===3&&state.cards.length===0'));
 assert.equal(r('state.declaredScores.length'),1);
 assert.equal(r('declaredScoreRows(p).length'),2);
 assert.ok(r('declaredScoreHolds(p).has(scoreKey(raw))'));
 assert.ok(r('equalStudy(driveMerge(before,merged,merged),merged)'));
});
test('duas declarações concorrentes na mesma matéria ficam inertes, sem contagem dobrada; desfazer uma resolve o conflito',()=>{
 const r=app();r("var duplicate={...bundle,id:'declared-bundle-2',rows:[{...bundle.rows[0],id:'declared-row-3',ok:29}],suspend:[]};state.declaredScores=[bundle,duplicate]");
 assert.doesNotThrow(()=>r('validateDeclaredScores(state)'));
 assert.equal(r('declaredScoreRows(p).length'),0);assert.equal(r('declaredScoreHolds(p).size'),0);
 r("state.declaredScores.push({id:duplicate.id+':undo',undo:duplicate.id})");
 assert.equal(r('declaredScoreRows(p).length'),2);assert.ok(r('declaredScoreHolds(p).has(scoreKey(raw))'));
});
test('prática real posterior continua nos totais após desfazer; referência não vira log datado nem muda calendário, FSRS, cronômetro ou conclusão',()=>{
 const r=app();
 r(`
  p.stages={[a.id]:1,[b.id]:2};
  p.timer={id:b.id,sessionId:crypto.randomUUID(),date:'2026-12-28',since:0,ms:94000};
  p.focusHistory=[{id:a.id,sessionId:crypto.randomUUID(),date:'2026-12-28',ended:raw.time,ms:120000}];
  state.cards=[{id:a.id,q:'Cartão fictício',a:'Resposta',due:raw.time,step:3,lastReview:raw.time-1000,stability:3,difficulty:5}];
  state.reviewDays=[{id:a.id,day:'2026-12-28'}];
  var immutable=JSON.stringify([p.stages,p.timer,p.focusHistory,state.cards,state.reviewDays]);
  state.declaredScores=[bundle];
  var newer={id:b.id,n:7,ok:6,time:raw.time+5000,fresh:true};
  state.logs.push(newer);
  var actualWithCorrection=JSON.stringify(state.logs);
 `);
 assert.equal(r('declaredScoreRows(p).length'),2);
 assert.ok(r('Mentor.planLogs(p).some(l=>scoreKey(l)===scoreKey(newer))'));
 assert.ok(r('Mentor.planLogs(p).every(l=>state.logs.includes(l))'));
 assert.equal(r('Mentor.planLogs(p).filter(l=>l.id===b.id).reduce((s,l)=>s+l.n,0)'),7);
 assert.equal(r('JSON.stringify([p.stages,p.timer,p.focusHistory,state.cards,state.reviewDays])'),r('immutable'));
 r('state.declaredScores.push(undo)');
 assert.equal(r('declaredScoreRows(p).length'),0);
 assert.equal(r('Mentor.planLogs(p).length'),4);
 assert.equal(r('Mentor.planLogs(p).filter(l=>l.id===b.id).reduce((s,l)=>s+l.ok,0)'),6);
 assert.equal(r('JSON.stringify(state.logs)'),r('actualWithCorrection'));
 assert.equal(r('JSON.stringify([p.stages,p.timer,p.focusHistory,state.cards,state.reviewDays])'),r('immutable'));
});

test('confirmed overlap is counted once by topic and Mentor, with undo and later work intact',()=>{
 const r=app();
 r(`
  var oldBundle={...bundle,id:'prior',rows:[{...bundle.rows[0],id:'prior-row',topicId:null,topicName:null}]};
  state.declaredScores=[oldBundle,{id:'prior:undo',undo:'prior'},bundle];
  var overlap={...raw,n:30,ok:27,time:raw.time+1000};
  state.logs=[raw,overlap];
  p.declaredReceipts={'declared-row-1':{topic:a.id,from:raw.time,until:raw.time+2000}};
  var perf=Mentor.records([a,b],raw.time+5000,p)
 `);
 assert.equal(r('declaredScoreRows(p).length'),2);
 for(const expr of ['stats(a.id)','questionActivity([a,b]).get(a.id)','perf.get(a.id)']){
  assert.equal(r(expr+'.n'),30);assert.equal(r(expr+'.ok'),27);
 }
 assert.equal(r('perf.get(b.id).n'),0);
 assert.equal(r('perf.get(a.id).dates.size'),0);
 r('state.logs.push({...overlap,time:raw.time+3000})');
 assert.equal(r('stats(a.id).n'),60);
 r('state.declaredScores.push(undo)');
 assert.equal(r('stats(a.id).n'),90);assert.equal(r('state.logs.length'),3);
});
