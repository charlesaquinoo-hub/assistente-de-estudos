'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {buildGeneration,checkGeneration,offlineCheckpoint,recoverBase}=require('../scripts/rotacao-drive.cjs');
const now=Date.parse('2026-12-15T19:00:00Z');
function fixture(){
 const files=[],all={};
 for(let d=1;d<=15;d++)for(const h of [10,12,14,16]){
  const id='rev'+d+'h'+h;
  files.push({id,createdTime:'2026-12-'+String(d).padStart(2,'0')+'T'+h+':00:00Z',appProperties:{p:files.at(-1)?.id}});
  all[id]={plans:[{name:'Receita',id}],cards:[{q:'Art. 150',progress:d,h}]};
 }
 return {owner:'conta-a',files,read:async id=>all[id],checkUnchanged:async head=>head===files.at(-1).id,now,all};
}
test('sessenta sincronizações viram sete cópias restauráveis sem apagar os vínculos',async()=>{
 const f=fixture(),g=await buildGeneration(f);
 assert.equal(g.graph.length,60);
 assert.deepEqual(g.parts.map(p=>p.id),[15,14,13,12,11,10,9].map(n=>'rev'+n+'h16'));
 for(const {id} of g.parts)assert.deepEqual(recoverBase(g,f.owner,id,null,now),f.all[id]);
 assert.equal(f.files.length,60);
});
test('aparelho offline recupera base exata mesmo sem mídia da versão antiga',async()=>{
 const f=fixture(),g=await buildGeneration(f),id='rev2h12',copy=offlineCheckpoint(f.owner,id,f.all[id]);
 assert.ok(!g.parts.some(p=>p.id===id));
 assert.deepEqual(recoverBase(g,f.owner,id,copy,now),f.all[id]);
 assert.throws(()=>recoverBase(g,'conta-b',id,copy,now),/outro histórico/);
 assert.throws(()=>recoverBase(g,f.owner,id,{...copy,id:'rev1h10'},now),/base exata/);
 assert.throws(()=>recoverBase(g,f.owner,id,null,now),/base exata/);
});
test('conflito, escrita concorrente e revisão inválida impedem montar geração',async()=>{
 const f=fixture();
 await assert.rejects(buildGeneration({...f,checkUnchanged:()=>false}),/Outro aparelho/);
 await assert.rejects(buildGeneration({...f,files:[...f.files,{id:'ramo',appProperties:{p:'rev1h10'},createdTime:'2026-12-12T16:30:00Z'}]}),/conflito/);
 await assert.rejects(buildGeneration({...f,files:f.files.slice(1)}),/incompleto/);
 await assert.rejects(buildGeneration({...f,read:()=>({})}),/incompleta/);
});
test('alteração em mídia ou ancestrais invalida a geração inteira',async()=>{
 const f=fixture(),g=await buildGeneration(f),original=g.parts[0];
 assert.throws(()=>checkGeneration({...g,parts:[{...original,gzip:g.parts[1].gzip},...g.parts.slice(1)]},f.owner,now),/integridade/i);
 g.graph[1].parents=[];
 assert.throws(()=>checkGeneration(g,f.owner,now),/manifesto/i);
});

test('a conciliação real conserva o estudo offline e as mudanças do Drive depois da rotação',async()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 const extract=name=>{const i=source.indexOf('function '+name+'(');assert.ok(i>=0,name);return source.slice(i,source.indexOf('\n}',i)+2)};
 const ctx=vm.createContext({});vm.runInContext("const equalStudy=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);"+extract('driveMerge'),ctx);
 const f=fixture(),id='rev2h12';
 const base={plans:[{id:'receita',name:'Receita',ids:[],notes:[]}],active:0,cards:[{id:'tributario',q:'Art. 150',step:0}],logs:[]};
 const local=structuredClone(base);local.cards[0].step=2;
 const cloud=structuredClone(base);cloud.logs.push({id:'tributario',time:10,answer:true});
 f.all[id]=base;f.all[f.files.at(-1).id]=cloud;
 const g=await buildGeneration(f);
 ctx.base=recoverBase(g,f.owner,id,offlineCheckpoint(f.owner,id,base),now);ctx.local=local;ctx.cloud=recoverBase(g,f.owner,g.head,null,now);
 const result=vm.runInContext('driveMerge(base, local, cloud)',ctx);
 assert.equal(result.cards[0].step,2);
 assert.equal(result.logs.length,1);
 ctx.cloud.cards[0].step=3;
 assert.throws(()=>vm.runInContext('driveMerge(base, local, cloud)',ctx),/Alterações incompatíveis/);
});

test('corte protege todo arquivo anterior e gravações de clientes antigos',()=>{
 const {planForwardRotation}=require('../scripts/rotacao-drive.cjs');
 const f=fixture(),cutoff=Date.parse('2026-12-04T00:00:00Z'),epoch={id:'nova_geracao',owner:f.owner,cutoff};
 for(const data of f.files)if(Date.parse(data.createdTime)>=cutoff&&data.id!=='rev11h12')data.appProperties.retencao=epoch.id;
 f.files[0].appProperties.retencao=epoch.id;
 const plan=planForwardRotation({...f,epoch});
 assert.equal(plan.restore.length,7);
 assert.ok(plan.expirable.length>0);
 assert.ok(plan.legacy.includes('rev1h10'));
 assert.ok(plan.legacy.includes('rev11h12'));
 assert.ok(plan.legacy.every(id=>!plan.expirable.includes(id)));
 assert.throws(()=>planForwardRotation({...f,epoch:{...epoch,owner:'outra-conta'}}),/não comprovada/);
 f.files.at(-2).appProperties.packed='1';
 assert.deepEqual(planForwardRotation({...f,epoch}).expirable,[]);
});
test('prepara por conta, relê o índice e aborta quando outro aparelho muda a versão',async()=>{
 const {stageForwardRotation}=require('../scripts/rotacao-drive.cjs');
 const f=fixture(),epoch={id:'nova_geracao',owner:f.owner,cutoff:Date.parse('2026-12-04T00:00:00Z')};
 for(const data of f.files){
  data.headRevisionId='version_1';
  if(Date.parse(data.createdTime)>=epoch.cutoff)data.appProperties.retencao=epoch.id;
 }
 let index=null,modified=false;
 const port={list:async()=>{const list=structuredClone(f.files);if(modified)list[10].headRevisionId='version_2';return list},
 read:f.read,append:async v=>{index=structuredClone(v);return 'indice_shadow_1'},readIndex:async()=>structuredClone(index)};
 const r=await stageForwardRotation({...f,port,epoch});
 assert.equal(r.staged,true);assert.equal(index.shadow.retained.length,7);assert.equal(f.files.length,60);
 await assert.rejects(stageForwardRotation({...f,epoch,port:{...port,readIndex:async()=>{modified=true;return index}}}),/Outro aparelho/);
});
