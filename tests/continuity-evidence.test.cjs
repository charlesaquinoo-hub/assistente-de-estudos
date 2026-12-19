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

test('evidência anterior de bloco dividido é exibida uma vez e não se torna uma nota de cada subitem',()=>{
 const r=app();
 r(`var p=plan();p.name='Receita Federal · Analista-Tributário · provisório 2026';p.ref='RFB · programa provisório Analista-Tributário 2026';p.officialATRFB=false;
 var prev={id:'segu',name:'2. Direito Previdenciário. › 2.2. Seguridade Social. 2.2.1. Origem e evolução legislativa no Brasil. 2.2.2. Conceituação e distinções: saúde, previdência e assistência. 2.2.3. Organização e princípios constitucionais.',group:'Direito Tributário e Previdenciário',subject:'Direito Tributário e Previdenciário',inc:null,source:'Pré-edital'};
 state.topics.push(prev);p.ids.push(prev.id);p.stages={[prev.id]:2};state.logs=[{id:prev.id,fresh:true,n:20,ok:15,time:+localDay('2026-12-18')}];
 Mentor.update26(state);var items=syllabusTopics(),now=localDay('2026-12-19'),before=JSON.stringify(state);`);
 assert.equal(r("JSON.stringify(Mentor.priorEvidenceTotals(items,now))"),'{"blocks":1,"n":20,"ok":15}');
 assert.ok(r("Array.from(Mentor.records(items,now).values()).filter(t=>t.prior).every(t=>t.n===0)"));
 assert.ok(r("before===JSON.stringify(state)"));
});
