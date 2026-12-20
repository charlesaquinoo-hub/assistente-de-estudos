'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {rotate,reconstruct,indexType}=require('../rotacao-drive.js');
const now=Date.parse('2026-12-05T18:00:00Z'),owner='charles_fixture';
const plan=(x={})=>({plans:[{name:'Receita'}],cards:[{q:'Questão',step:1}],...x});
function fixtures(){
 const legacy={id:'legado',createdTime:'2026-11-10T16:00:00Z',appProperties:{},headRevisionId:'born'};
 const next=[],body=new Map([[legacy.id,plan({card:'legacy'})]]);
 for(let i=0;i<12;i++){
  const id='rev'+i;
  next.push({id,createdTime:new Date(now-(18-i)*86400000).toISOString(),appProperties:{p:next.at(-1)?.id??legacy.id,rotacao:'r1'},headRevisionId:'born'});
  body.set(id,plan({cursor:i}));
 }
 const files=[legacy,...next];
 let indexes=[],deleted=[],counter=0,mutation=false,badIndex=false;
 const port={
  clean:()=>true,
  listLive:async()=>structuredClone(files),
  listIndexes:async()=>structuredClone(indexes),
  readFull:async id=>({version:'born',result:body.get(id),size:1000}),
  pack:async(anchor,_b,target)=>({anchor,target}),
  unpack:async value=>structuredClone(value.target),
  size:async()=>15,
  writeIndex:async x=>{indexes.push(structuredClone(x));return 'index_'+(++counter)},
  readIndex:async()=>{if(mutation)files.at(-1).headRevisionId='changed';return badIndex?{}:structuredClone(indexes.at(-1))},
  removeConfirmed:async (e,indexId)=>{
   assert.equal(indexId,'index_'+counter);
   assert(indexes.at(-1).entries.some(x=>x.id===e.id));
   assert.notEqual(e.id,'legado');deleted.push(e.id);files.splice(files.findIndex(x=>x.id===e.id),1);return true;
  }
 };
 return {files,body,port,deleted,indexes,change:()=>{mutation=true},bad:()=>{badIndex=true}};
}
test('retira somente mídias novas, restaura a pai/descendente e deixa 7 novas', async()=>{
 const {port,deleted,files,indexes,body}=fixtures();const r=await rotate({owner,head:'rev11',now,port});
 assert.equal(r.rotated,5);assert.equal(files.length,8);assert.equal(deleted.length,5);
 const x=reconstruct(files,indexes,owner);
 for(const id of deleted){assert.ok(x.files.find(f=>f.id===id).archived);assert.deepEqual(await port.unpack(x.previous.get(id).value),body.get(id));}
 assert.throws(()=>reconstruct(files,indexes,'outra_conta'),/não confere/);
});
test('arquivo de índice ilegível ou mudança na origem trava remoção',async()=>{
 for(const failure of ['change','bad']){
  const f=fixtures();f[failure]();
  const r=await rotate({owner,head:'rev11',now,port:f.port});
  assert.equal(r.rotated,0);assert.deepEqual(f.deleted,[]);
 }
});
test('roteiro precisa tratar leitores antigos: sem índice, o legado vê uma cabeça extra',async()=>{
 const f=fixtures();await rotate({owner,head:'rev11',now,port:f.port});
 const parent=f.files.flatMap(n=>[n.appProperties.p,n.appProperties.q].filter(Boolean));
 const legacyHeads=f.files.filter(n=>!parent.includes(n.id)).map(n=>n.id);
 assert.deepEqual(legacyHeads,['legado','rev11']);
 const current=reconstruct(f.files,f.indexes,owner).files;
 const currentParents=current.flatMap(n=>[n.appProperties.p,n.appProperties.q].filter(Boolean));
 assert.deepEqual(current.filter(n=>!currentParents.includes(n.id)).map(n=>n.id),['rev11']);
});
test('falha ao preservar a lista de leitores antigos impede qualquer remoção',async()=>{
 const f=fixtures();let watched=false;
 f.port.prepareLegacyView=async({extra,eligible})=>{
  watched=true;assert.deepEqual(extra,['legado']);assert.equal(eligible.length,5);return false;
 };
 const result=await rotate({owner,head:'rev11',now,port:f.port});
 assert.equal(watched,true);
 assert.equal(result.rotated,0);
 assert.deepEqual(f.deleted,[]);
});
test('ponte só toca revisão nova e conserva pais reais e cabeça física única',async()=>{
 const {bridgePlan,strandedHeads}=require('../rotacao-drive.js');
 const f=fixtures();const archived=f.files.slice(1,6);
 const bridge=bridgePlan(f.files,archived,'rev11');
 assert.equal(bridge.length,1);
 const change=bridge[0];assert.equal(change.link,'legado');
 const node=f.files.find(x=>x.id===change.id);
 assert.equal(node.appProperties.rotacao,'r1');
 node.appProperties.q=change.link;node.appProperties.ponte='1';
 assert.deepEqual(strandedHeads(f.files,archived,'rev11'),[]);
 const logical=reconstruct(f.files,[],owner).files.find(x=>x.id===change.id);
 assert.equal(logical.appProperties.ponte,'1');
 assert.notEqual(change.id,'legado');
});
function sameDayFixture(total,namespace){
 const f=fixtures(),time=new Date(now-20000).toISOString();
 f.files.splice(1);
 for(let i=0;i<total;i++){
  const id=namespace+i;
  f.files.push({id,createdTime:time,appProperties:{p:f.files.at(-1).id,rotacao:'r1'},headRevisionId:'born'});
  f.body.set(id,plan({cursor:i}));
 }
 f.port.readFull=async id=>({version:f.files.find(x=>x.id===id).headRevisionId,result:f.body.get(id),size:100});
 return f;
}
test('seis versões com pouco ganho não prendem as seguintes na fila',async()=>{
 const f=sameDayFixture(10,'stall'),seen=[];
 f.port.size=async value=>{const i=value.target.cursor;seen.push(i);return i<6?85:20};
 const r=await rotate({owner:'stall_test',head:'stall9',now,port:f.port});
 assert.equal(r.rotated,3);
 assert.deepEqual(seen,[0,1,2,3,4,5,6,7,8]);
 assert.deepEqual(f.deleted,['stall6','stall7','stall8']);
 assert.equal(f.files[0].id,'legado');
 const recovered=reconstruct(f.files,f.indexes,'stall_test').previous;
 for(const id of f.deleted)assert.deepEqual(await f.port.unpack(recovered.get(id).value),f.body.get(id));
});
test('limita leitura por rodada e não volta ao início da fila nas próximas',async()=>{
 const f=sameDayFixture(18,'limit'),seen=[];
 f.port.size=async value=>{const i=value.target.cursor;seen.push(i);return i<14?85:20};
 const args={owner:'limit_test',head:'limit17',now,port:f.port};
 assert.equal((await rotate(args)).rotated,0);
 assert.deepEqual(seen,Array.from({length:12},(_,i)=>i));
 assert.equal((await rotate(args)).rotated,3);
 assert.deepEqual(seen,Array.from({length:17},(_,i)=>i));
 assert.deepEqual(f.deleted,['limit14','limit15','limit16']);
});
test('cópia ou base alterada é reavaliada; base e cópias antigas não são excluídas',async()=>{
 const f=sameDayFixture(4,'change'),seen=[];
 f.port.size=async value=>{seen.push(value.target.cursor);return 85};
 const args={owner:'version_test',head:'change3',now,port:f.port};
 await rotate(args);await rotate(args);
 assert.deepEqual(seen,[0,1,2]);
 f.files[2].headRevisionId='v2';await rotate(args);
 assert.deepEqual(seen,[0,1,2,1]);
 f.files[0].headRevisionId='v2';await rotate(args);
 assert.deepEqual(seen,[0,1,2,1,0,1,2]);
 assert.deepEqual(f.deleted,[]);
});
