'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {gzipSync,gunzipSync}=require('node:zlib');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const start=source.search(new RegExp('^(?:async )?function '+name+'\\(', 'm'));
 assert.ok(start>=0,name);const end=source.indexOf('\n}',start);
 return source.slice(start,end+2);
}
const names=['parents','ancestors','checkpointDigest','driveHistorySummary','makeOfflineDriveBase','readOfflineDriveBase'];
const {driveHistorySummary,makeOfflineDriveBase,readOfflineDriveBase}=new Function('validate',names.map(extract).join('\n')+';return {driveHistorySummary,makeOfflineDriveBase,readOfflineDriveBase}')(x=>x);
const processor={run:async(op,arg)=>op==='encode'?new Blob([gzipSync(JSON.stringify(arg))]):JSON.parse(gunzipSync(Buffer.from(await arg.arrayBuffer())))};
const data={plans:[{id:'charles',name:'Receita'},{id:'joyce',name:'Niterói'}],cards:[{id:'flashcard',due:2048}]};
const graph=new Map([['new-head',{appProperties:{p:'newer'}}],['newer',{appProperties:{p:'gone'}}]]);
test('reconstitui a base removida com a conta e a ancestralidade confirmadas',async()=>{
 const p=await makeOfflineDriveBase('gone','conta-a',data,processor);
 assert.deepEqual(await readOfflineDriveBase(p,'gone','conta-a',['new-head'],graph,processor),data);
});
test('recusa reutilizar a mesma base em outra conta, revisão ou grafo',async()=>{
 const p=await makeOfflineDriveBase('gone','conta-a',data,processor);
 for(const [base,owner,tips,map] of [
  ['gone','conta-b',['new-head'],graph],['outra','conta-a',['new-head'],graph],
  ['gone','conta-a',['nao-ligada'],graph],['gone','conta-a',['new-head','ramo'],graph],
  ['gone','conta-a',[],graph]
 ])assert.equal(await readOfflineDriveBase(p,base,owner,tips,map,processor),null);
});
test('alteração do conteúdo invalida a base antes de interpretar os dados',async()=>{
 const p=await makeOfflineDriveBase('gone','conta-a',data,processor);
 p.data=new Blob([new Uint8Array([0,1,2])]);
 await assert.rejects(readOfflineDriveBase(p,'gone','conta-a',['new-head'],graph,{run(){assert.fail('dados corrompidos foram interpretados')}}),/não passou na verificação/);
});
test('mede apenas metadados observados, sem confundir conteúdo com cota',()=>{
 const list=[{size:'120',quotaBytesUsed:'310',appProperties:{packed:'1'}},{size:'80',quotaBytesUsed:'100'}];
 assert.deepEqual(driveHistorySummary(list),{indexes:0,count:2,packed:1,bytes:200n,quota:410n});
 assert.deepEqual(driveHistorySummary([list[0],{size:'80'}]),{indexes:0,count:2,packed:1,bytes:200n,quota:null});
 assert.deepEqual(driveHistorySummary([]),{indexes:0,count:0,packed:0,bytes:0n,quota:0n});
});
