'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../rotacao-drive.js');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const {driveMerge,readOfflineDriveBase,makeOfflineDriveBase}=new Function(
 'const validate=x=>x,equalStudy=(x,y)=>JSON.stringify(x)===JSON.stringify(y);'+
 part('function driveMerge(','function driveWorkerMain(')+
 part('async function makeOfflineDriveBase','async function storeOfflineDriveBase')+
 part('function parents(file)','function heads(files)')+part('function ancestors(','function commonDriveAncestor(')+
 html.match(/async function checkpointDigest[^\n]+/)[0]+
 ';return {driveMerge,readOfflineDriveBase,makeOfflineDriveBase}')();
function file(n){return {id:'v'+n,headRevisionId:'rev'+n,createdTime:new Date(1700000000000+n*1000).toISOString(),appProperties:n>1?{p:'v'+(n-1)}:{}}}
const owner='conta';
function fixture(n){
 const live=Array.from({length:n},(_,i)=>file(i+1)),indexes=[],removed=[];
 let seq=0;
 const port={
  clean:()=>true,listLive:async()=>structuredClone(live),listIndexes:async()=>structuredClone(indexes),
  verify:async f=>assert.ok(live.some(x=>x.id===f.id)),
  writeIndex:async record=>{const id='idx'+(++seq);indexes.push({file:{id},record:structuredClone(record)});return id},
  readIndex:async id=>structuredClone(indexes.find(x=>x.file.id===id).record),
  remove:async(f,index)=>{const list=index?indexes:live,i=list.findIndex(x=>(index?x.file:x).id===f.id);assert.ok(i>=0);list.splice(i,1);removed.push(f.id)}
 };
 const run=()=>R.rotate({owner,head:live.at(-1).id,port});
 return {live,indexes,removed,port,run,view:()=>R.reconstruct(live,indexes.map(x=>x.record),owner)};
}
for(const n of [1,7,8,9,83])test(n+' versões no mesmo dia',async()=>{
 const x=fixture(n),expected=x.live.slice(-8);
 await x.run();await x.run();
 assert.deepEqual(x.live,expected);assert.equal(x.indexes.length,Number(n>8));
});
test('200 gravações sucessivas e repetição sem alterações',async()=>{
 const x=fixture(8);
 for(let i=9;i<=208;i++){x.live.push(file(i));await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1)}
 assert.equal(await x.run(),0);assert.equal(x.live[0].id,'v201');
});
test('migra delta r1 e compactadas, sem copiar conteúdo para o índice',async()=>{
 const x=fixture(83);x.live[2].appProperties.packed='1';x.live.splice(1,1);
 x.indexes.push({file:{id:'antigo'},record:{kind:'estudos-rotacao-r1',owner,entries:[{id:'v2',parents:['v1'],version:'rev2',anchor:'v1',value:{anchor:'v1',secret:'conteudo'}}]}});
 await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1);assert.equal(x.view().files.length,83);assert.ok(!JSON.stringify(x.indexes).includes('conteudo'));assert.equal(x.removed[0],'v3');
});
test('base compactada entre as oito impede remoção',async()=>{
 const x=fixture(10);x.live[4].appProperties.packed='1';await x.run();assert.equal(x.removed.length,0);
});
test('falha no meio do lote e retomada',async()=>{
 const x=fixture(83);x.port.clean=()=>x.removed.length<11;
 await assert.rejects(x.run);assert.equal(x.view().files.length,83);
 x.port.clean=()=>true;await x.run();assert.equal(x.live.length,8);assert.equal(x.indexes.length,1);
});
test('outro dispositivo grava durante a conferência',async()=>{
 const x=fixture(12);x.port.verify=async()=>{if(x.live.length===12)x.live.push(file(13))};
 await assert.rejects(x.run);assert.equal(x.removed.length,0);
});
test('índice ilegível ou cópia inválida',async()=>{
 for(const op of ['readIndex','verify']){
  const x=fixture(10);x.port[op]=async()=>{throw Error('falha')};await assert.rejects(x.run);assert.equal(x.removed.length,0);
 }
});
test('ramos pendentes, depois conciliados',async()=>{
 const x=fixture(14);x.live.at(-1).appProperties.p='v12';await assert.rejects(x.run);assert.equal(x.removed.length,0);
 const join=file(15);join.appProperties.q='v13';x.live.push(join);await x.run();assert.equal(x.live.length,8);assert.equal(x.view().files.length,15);
});
test('retorno offline após 75 remoções com 10 mil cartões, outra conta e base corrompida',async()=>{
 const x=fixture(83);await x.run();const map=new Map(x.view().files.map(f=>[f.id,f]));
 const worker={run:async(op,v)=>op==='encode'?new Blob([JSON.stringify(v)]):JSON.parse(await v.text())};
 const base={cards:Array.from({length:10000},(_,id)=>({id,q:'q'+id})),logs:[]};
 const proof=await makeOfflineDriveBase('v1',owner,base,worker);
 const read=o=>readOfflineDriveBase(proof,'v1',o,['v83'],map,worker);
 assert.equal(await read('outra'),null);
 const merged=driveMerge(await read(owner),{...base,logs:[{id:'celular'}]},{...base,logs:[{id:'pc'}]});
 assert.equal(merged.cards.length,10000);assert.deepEqual(merged.logs.map(x=>x.id),['celular','pc']);
 proof.digest='inválido';await assert.rejects(read(owner));
});
