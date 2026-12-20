const test=require('node:test'),assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const block=source.slice(source.indexOf('function createDriveRetention(){'),source.indexOf('const driveRetention=createDriveRetention();'));
const retention=new Function(block+';return createDriveRetention()')();
// O cliente atual só lê o formato compacto das versões anteriores.
const hash=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex');
const anchor={cards:Array.from({length:8509},(_,id)=>({id})),logs:[1],version:3};
const expected={cards:anchor.cards.slice(0,-1),logs:[1],version:2};
expected.cards[0]={id:0,q:'anterior'};
const packed={kind:retention.KIND,anchor:'full',anchorHash:hash(anchor),targetHash:hash(expected),
 fields:[['cards',2,8508,[[0,expected.cards[0]]]],['logs',0],['version',1,2]]};
const read=(p,a=anchor)=>retention.read({readPayload:async id=>id==='full'?a:p},'old');
test('lê histórico compacto legado de 8509 cartões com edição e remoção',async()=>{
 assert.equal(JSON.stringify(await read(packed)),JSON.stringify(expected));
 assert.equal(await read(anchor),anchor);
 assert.equal(hash(anchor),packed.anchorHash);
});
test('bloqueia referência circular, base trocada e restauração em cadeia',async()=>{
 await assert.rejects(read({...packed,anchor:'old'}));
 await assert.rejects(read(packed,{}));
 await assert.rejects(read(packed,packed));
});
test('rejeita duplicatas, campos perigosos, lista esparsa e dados alterados',async()=>{
 for(const row of [['logs',0],['__proto__',1,{}],['cards',2,8511,[[8510,1],[8510,2]]],['cards',2,8511,[[0,1],[8510,2]]]]){
  await assert.rejects(read({...packed,fields:[packed.fields[1],row]}),/inválid|incompleta/);
 }
 await assert.rejects(read({...packed,targetHash:'bad'}),/Integridade/);
});
