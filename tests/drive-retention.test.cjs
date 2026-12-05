const test=require('node:test'),assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const block=source.slice(source.indexOf('function createDriveRetention(){'),source.indexOf('const driveRetention=createDriveRetention();'));
const retention=new Function(block+';return createDriveRetention()')();
const {plan,pack,unpack,maintain,read}=retention;
const now=Date.UTC(2026,11,5),date=new Date(now-40*86400000).toISOString();
const files=Array.from({length:25},(_,i)=>({id:'r'+i,createdTime:date,appProperties:i?{p:'r'+(i-1)}:{}}));
const ctx={head:'r24',base:'r24',now,optIn:true};
test('preserva IDs recentes e pontos de restauração estáveis',()=>{
 const a=plan(files,ctx);assert.deepEqual(a,[{id:'r1',anchor:'r0'},{id:'r2',anchor:'r0'}]);
 assert.equal(plan(files,{...ctx,limit:100}).length,4);
 assert.deepEqual(plan(files,{...ctx,base:'r10'}),[]);
});
test('não compacta com duas pontas, grafo incompleto, ciclo ou data ilegível',()=>{
 for(const bad of [files.concat({id:'fork',createdTime:date,appProperties:{p:'r5'}}),files.filter(f=>f.id!=='r5'),files.map((f,i)=>i===0?{...f,appProperties:{p:'r2'}}:f),files.map((f,i)=>i===5?{...f,createdTime:'?'}:f)])assert.deepEqual(plan(bad,ctx),[]);
});
test('recupera byte a byte histórico de 8.509 cartões, inclusive alteração e remoção',async()=>{
 const base={cards:Array.from({length:8509},(_,i)=>({id:i,text:'Questão de teste '+i,step:i%10})),notes:[],images:{test:'synthetic'}};
 const target=structuredClone(base);target.cards[650].step=25;target.cards.pop();target.notes.push({id:'novo'});
 const p=await pack('anchor',base,target),restored=await unpack(p,base);
 assert.equal(JSON.stringify(restored),JSON.stringify(target));
 assert.ok(gzipSync(JSON.stringify(p)).length<gzipSync(JSON.stringify(target)).length*.05);
 const wrong=structuredClone(base);wrong.cards[0].step=99;
 await assert.rejects(unpack(p,wrong),/Base/);
 p.targetHash='wrong';await assert.rejects(unpack(p,base),/Integridade/);
});
function service(changes={}){
 let calls=[],content=new Map(files.map(f=>[f.id,{data:{notes:[],cards:Array.from({length:1200},(_,i)=>({q:'Teste '+i})),step:f.id},version:'"v1"'}]));
 return {calls,clean:()=>true,list:async()=>files,readFull:async id=>({...content.get(id),size:gzipSync(JSON.stringify(content.get(id).data)).length}),encode:async x=>new Blob([gzipSync(JSON.stringify(x))]),replaceConditionally:async (id,body,version)=>{assert.ok(content.has(id));assert.equal(content.get(id).version,version);calls.push(id)},...changes};
}
test('alteração condicional somente depois da confirmação e sem exclusões',async()=>{
 const io=service();const out=await maintain(io,ctx);assert.equal(out.compacted,2);assert.ok(out.saved>0);assert.deepEqual(io.calls,['r1','r2']);
});
test('sem opt-in, em conflito, conexão alterada ou sem controle de versão não grava',async()=>{
 let checks=0;
 for(const [io,config] of [[service(),{...ctx,optIn:false}],[service({clean:()=>false}),ctx],[service({clean:()=>++checks<3}),ctx],[service({readFull:async()=>({data:{},version:''})}),ctx]]){
  assert.deepEqual(await maintain(io,config),{compacted:0,saved:0});assert.equal(io.calls.length,0);
 }
});
test('novo ramo entre leitura e substituição interrompe a manutenção',async()=>{
 let lists=0;const io=service({list:async()=>++lists===1?files:files.concat({id:'other',appProperties:{p:'r19'}})});
 assert.equal((await maintain(io,ctx)).compacted,0);assert.equal(io.calls.length,0);
});
test('aparelhos fora de linha leem a mesma base e mantêm o ID usado na conciliação',async()=>{
 const base={cards:[{id:1,step:0}],notes:[{id:1}]};
 const old={cards:[{id:1,step:4}],notes:[{id:1}]};
 const m=new Map([['r0',base],['r1',await pack('r0',base,old)],['r24',base]]);
 const io={readPayload:async id=>m.get(id)};
 const [previous,current]=await Promise.all([read(io,'r1'),read(io,'r24')]);
 assert.equal(JSON.stringify(previous),JSON.stringify(old));assert.deepEqual(current,base);
 m.set('r0',m.get('r1'));await assert.rejects(read(io,'r1'),/não é uma cópia completa/);
});
test('revisões grandes e diferentes permanecem intactas quando não há economia',async()=>{
 const io=service({encode:async()=>new Blob([new Uint8Array(100000)])});
 assert.deepEqual(await maintain(io,ctx),{compacted:0,saved:0});
});
test('metadados da revisão compacta duplicados e lista esparsa interrompem leitura',async()=>{
 const base={cards:[],notes:[]};
 const good=await pack('r0',base,base);
 for(const bad of [{...good,fields:[['cards',0],['cards',0]]},{...good,fields:[['cards',2,2,[[1,{}],[1,{}]]]]},{...good,anchor:'r1'}]){
  await assert.rejects(read({readPayload:async id=>id==='r1'?bad:base},'r1'));
 }
});
test('ao reencontrar um checkpoint protegido preserva a disponibilidade de compactados antigos',()=>{
 const choices=plan(files.map(f=>f.id==='r1'?{...f,appProperties:{...f.appProperties,packed:'1'}}:f),ctx);
 assert.equal(choices[0].id,'r2');
 assert.ok(choices.every(x=>x.id!==x.anchor&&x.id!=='r0'&&x.id!=='r16'));
});
test('não reenvia automaticamente uma gravação condicional rejeitada pelo provedor',async()=>{
 let count=0;const io=service({replaceConditionally:async()=>{count++;throw Error('412') }});
 await assert.rejects(maintain(io,ctx),/412/);assert.equal(count,1);
});
