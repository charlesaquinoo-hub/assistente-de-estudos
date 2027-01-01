'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8').split('<script>').pop().split('</script>')[0];
function harness(){
 const el=new Proxy(function(){return el},{get:(o,k)=>k===Symbol.iterator?function*(){}:o[k]??el});el.querySelector=k=>['#mAI','#toggleCourses','#post26','#restDays','#resumeHint','#saveRest'].includes(k)?{}:el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},StudyReview:require('../study-review.js'),Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null},setItem(){}},FormData:class{}});
 const r=s=>vm.runInContext(s,ctx);r('var window=globalThis,self=globalThis;');
 r(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));r(source.split('\ninitStorage();')[0]);
 r(`var RealDate=Date,auditNow=+new Date(2027,0,1,13);Date=class extends RealDate{constructor(...a){super(...(a.length?a:[auditNow]))}static now(){return auditNow}};
 var fixture=Array.from({length:12},(_,i)=>({id:'t'+i,name:'Assunto '+i,subject:'Matéria',group:'Matéria',inc:null,source:'Teste sintético'}));var p={name:'Plano',ref:'Cadastro manual',own:true,ids:fixture.slice(0,11).map(t=>t.id),localIds:fixture.slice(0,11).map(t=>t.id),weights:{'Matéria':1},capacity:{auto:false,minutes:[0,180,180,180,180,180,120],block:60},stages:{t1:2,t2:1,t3:0},focusHistory:[]};
 state={active:0,topics:fixture,plans:[p,{name:'Outro',ids:['t11'],focusHistory:[{id:'t11',ms:60000,ended:auditNow-1}]}],logs:[{id:'t3',n:3,ok:1,fresh:true,time:auditNow-1}],cards:[],notes:[]};
 p.focusHistory=[{id:'t0',ms:60000,ended:auditNow-1,date:'2027-01-01'},{id:'t4',ms:60000,ended:auditNow+1},{id:'t5',ms:0,ended:auditNow-1},{id:'t6',ms:60000,ended:auditNow-1,date:'2027-02-01'},{id:'t7',ms:60000,ended:auditNow-1,date:'2026-02-31'},{id:'t8',ms:60000,ended:auditNow-1,pending:true},{id:'t9',ms:60000,ended:NaN},{id:'t10',ms:60000,ended:auditNow-1},{id:'t11',ms:60000,ended:auditNow-1}];
 p.timer={id:'t8',ms:60000,date:'2027-01-01'};p.week={days:[{date:'2027-01-01',slots:[{id:'t5',min:60}]}]};
 `);
 return r;
}
test('contato por tempo finalizado, sem inferir etapa e sem contar cronômetro, agenda, futuro, inválidos ou outro objetivo',()=>{
 const r=harness();assert.equal(r('JSON.stringify([...studiedContactIds(p)].sort())'),'["t0","t10"]');
 assert.equal(r(`var a=questionActivity(fixture.slice(0,11)),c=studiedContactIds(p);JSON.stringify(fixture.filter(t=>studiedTopic(t.id,a,c)).map(t=>t.id))`),'["t0","t1","t2","t3","t10"]');
 assert.equal(r('stage("t0",a)'),0);assert.match(r('studyContactNote("t0",a,c)'),/situação ainda pendente · sem questões registradas/);
 assert.equal(r('studyContactNote("t8",a,c)'),'');assert.equal(r('studyContactNote("t1",a,c)'),'');
 assert.equal(r('JSON.stringify(syllabusProgress(fixture.slice(0,11),a))'),JSON.stringify({n:11,done:1,going:1,seen:2,percent:100/11}));
});
test('tempo complementar pode ser encontrado no filtro, mas não entra no denominador oficial ou na nota',()=>{
 const r=harness();
 assert.ok(r(`var official=fixture.slice(0,10),ap=questionActivity(official),cp=studiedContactIds(p),before=JSON.stringify(state),progress=JSON.stringify(syllabusProgress(official,ap));
 studiedTopic('t10',ap,cp)&&!official.some(t=>t.id==='t10')&&stage('t10',ap)===0&&JSON.stringify(syllabusProgress(official,ap))===progress&&JSON.stringify(state)===before`));
 assert.match(source,/items=syllabusTopics\(\),practiced=questionActivity\(items\),studied=view.scope==='studied'.*contacted=studiedContactIds\(p\)/);
 assert.match(source,/const visible=t=>!studied\|\|studiedTopic\(t.id,practiced,contacted\)/);
 assert.match(source,/\+studyContactNote\(t.id,practiced,contacted\)\+stagePicker/);
});
test('nenhum indicador de cobertura ou nota muda quando o tempo é descoberto',()=>{
 const r=harness();
 assert.ok(r(`var all=syllabusTopics(),ap=questionActivity(all),raw=JSON.stringify(state),g1=getGlobalCoverageSummary(),c=studiedContactIds(p);all.filter(t=>studiedTopic(t.id,ap,c));var g2=getGlobalCoverageSummary();JSON.stringify(g1.progress)===JSON.stringify(g2.progress)&&JSON.stringify(g1.all)===JSON.stringify(g2.all)&&JSON.stringify(state)===raw`));
});

test('V5.1.1 • estudo objetivo, revisão, discursiva e conclusão têm rótulos independentes',()=>{
 const r=harness();
 r(`p.focusHistory.push(...[{id:'t1',discursive:true},{id:'t4',review:true},{id:'t5',discursive:true},{id:'t0',cardsOnly:true},{id:'t0',discursive:true}].map(s=>({...s,ms:60000,ended:auditNow-1})));
 var raw=JSON.stringify(state),seen=studiedContactIds(p),pr=questionActivity(syllabusTopics()),note=id=>studyContactNote(id,pr,seen)`);
 assert.match(r('note("t0")'),/Estudo objetivo · Revisão · Discursiva.*pendente/);
 assert.match(r('note("t1")'),/Discursiva · Assunto concluído/);
 assert.match(r('note("t3")'),/Questões objetivas/);
 assert.match(r('note("t4")'),/Revisão · Situação ainda pendente/);
 assert.match(r('note("t5")'),/Discursiva · Situação ainda pendente/);
 assert.doesNotMatch(r('note("t4")+note("t5")'),/Estudo objetivo|Assunto concluído/);
 assert.ok(r('JSON.stringify(state)===raw'));
});
