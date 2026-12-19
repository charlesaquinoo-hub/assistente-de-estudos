'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
function app(file='index.html'){
 const html=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
 const source=html.split('<script>').pop().split('</script>')[0];
 new vm.Script(source);
 const el=new Proxy(function(){return el},{get:(obj,k)=>k===Symbol.iterator?function*(){}:obj[k]??el});
 el.querySelector=k=>["#mAI","#toggleCourses","#post26","#restDays","#resumeHint","#saveRest"].includes(k)?{}:el;
 const ctx=vm.createContext({console,TextEncoder,TextDecoder,URL,structuredClone,crypto:globalThis.crypto,document:el,location:{protocol:'file:'},Simulados:require('../simulados.js'),navigator:{},clearTimeout(){},clearInterval(){},requestAnimationFrame(){},setTimeout(){},setInterval(){},addEventListener(){},matchMedia:el,localStorage:{getItem(){return null}},FormData:class{*[Symbol.iterator](){yield* Object.entries({unit:'30',reserve:'20',deadline:'',start:'',end:'',part0:'',part1:'',part2:''});for(let i=0;i<7;i++)yield ['day'+i,'60']}}});
 const run=s=>vm.runInContext(s,ctx);
 run('var window=globalThis,self=globalThis;');
 run(fs.readFileSync(path.resolve(__dirname,'../mentor.js'),'utf8'));
 run(source.split('\ninitStorage();')[0]);
 if(file==='index.html')run('state=legacyInitial()');
 return run;
}
test('Hoje oferece um ponto opcional sem mudar a conclusão nem o cronograma',()=>{
 const r=app();r(`var t=studyItems()[0],p=plan(),k=dayKey(new Date()); weekly=()=>[{date:k,slots:[{id:t.id,min:30,done:false}]}];`);
 assert.match(r('homeLead()'),/Onde parei\?/);
 assert.ok(r(`var before=JSON.stringify([p.stages,p.week,state.logs,state.cards]);saveStudyResumePoint(p,t.id,' <b>p. 22</b> ',10)&&before===JSON.stringify([p.stages,p.week,state.logs,state.cards]);`));
 const html=r('homeLead()');
 assert.match(html,/Continue de:<\/strong> &lt;b&gt;p. 22&lt;\/b&gt;/);
 assert.match(html,/Continuar/);
 assert.doesNotMatch(html,/<b>p\. 22<\/b>/);
 assert.ok(r(`saveStudyResumePoint(p,t.id,'',20)&&!studyResumePoint(p,t.id)`));
 assert.doesNotMatch(r('homeLead()'),/Continue de:/);
});
test('ponto de retomada sobrevive a backup e não atravessa objetivos',()=>{
 const r=app();assert.ok(r(`var p=plan(),id=studyItems()[0].id,q=structuredClone(p);
 state.plans.push(q);saveStudyResumePoint(p,id,'PDF p. 22',10);state=validate(JSON.parse(JSON.stringify(state)));
 studyResumePoint(state.plans[0],id)==='PDF p. 22'&&!studyResumePoint(state.plans[1],id);`));
 assert.throws(()=>r(`state.plans[0].resumePoints['t:fora-do-objetivo']={text:'Inválido',at:10};validate(state)`),/Ponto de retomada inválido/);
});
test('sincronização reúne pontos diferentes e protege duas alterações do mesmo ponto',()=>{
 const r=app();assert.ok(r(`var p=plan(),[a,b]=studyItems(),base=structuredClone(state),left=structuredClone(base),right=structuredClone(base);
 saveStudyResumePoint(left.plans[0],a.id,'PDF p. 22',10);
 saveStudyResumePoint(right.plans[0],b.id,'Vídeo 3',11);
 var merged=validate(driveMerge(base,left,right));studyResumePoint(merged.plans[0],a.id)==='PDF p. 22'&&studyResumePoint(merged.plans[0],b.id)==='Vídeo 3';`));
 assert.throws(()=>r(`saveStudyResumePoint(right.plans[0],a.id,'PDF p. 24',12);driveMerge(base,left,right)`),/Duas edições no mesmo ponto/);
});
test('o percentual principal mede conclusão e não muda o aproveitamento',()=>{
 const r=app();r(`var two=syllabusTopics().slice(0,2);syllabusTopics=()=>two;plan().stages={[two[0].id]:2,[two[1].id]:1};
 state.logs=[{id:two[1].id,n:20,ok:15,time:Date.now(),fresh:true}];`);
 assert.equal(r('syllabusProgress(two,questionActivity(two)).percent'),50);
 assert.equal(r('syllabusProgress(two,questionActivity(two)).seen'),2);
 assert.match(r('progressSummary()'),/<h2>1 de 2 assuntos concluídos<\/h2><p>1 em estudo/);
 const panel=r('dashboardOverview()');
 assert.match(panel,/<small>Assuntos concluídos<\/small><strong>50%<\/strong>/);
 assert.match(panel,/<strong class="dashScoreValue">75%<\/strong>/);
});
