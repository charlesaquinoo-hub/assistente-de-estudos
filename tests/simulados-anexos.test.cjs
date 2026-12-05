'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {File}=require('node:buffer');
if(!globalThis.crypto)globalThis.crypto=require('node:crypto').webcrypto;
const {upload,validate,MAX_BYTES}=require('../simulados-anexos.js');
const pdf=(data='folha')=>new File(['%PDF-1.4\n',data],'Prova.pdf',{type:'application/pdf'});
function mock({untrustedLocation=false}={}){
 const entries=new Map(),sessions=new Map(),calls=[];let n=0,loseResponse=false,verifyBlocked=false,hideQuery=false,failedUploads=0;
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status});
 async function request(target,opts={}){
  const u=new URL(target),method=opts.method||'GET',query=u.searchParams;
  assert.equal(u.hostname,'www.googleapis.com');
  calls.push({method,path:u.pathname,q:query.get('q')});
  if(u.pathname.endsWith('/generateIds')){
   assert.equal(query.get('space'),'drive');
   return json({ids:['predrive_'+(++n)]});
  }
  if(method==='GET'&&!u.pathname.endsWith('/files')){
   const e=entries.get(u.pathname.split('/').at(-1));
   return e&&!verifyBlocked?json(e):json({error:'not found'},404);
  }
  if(method==='GET'){
   const q=query.get('q');
   const pairs=[...q.matchAll(/key='([^']+)' and value='([^']+)'/g)].map(m=>m.slice(1));
   const parent=q.match(/'([^']+)' in parents/);
   const files=hideQuery&&pairs.some(([k])=>k==='estudosAnexo')?[]:[...entries.values()].filter(e=>!e.trashed&&e.ownedByMe&&pairs.every(([k,v])=>e.appProperties?.[k]===v)&&(!parent||e.parents?.includes(parent[1])));
   return json({files});
  }
  if(method==='PUT'){
   const e=sessions.get(query.get('upload_id'));
   assert.ok(e);
   assert.equal(opts.headers['Content-Range'],'bytes 0-'+(opts.body.size-1)+'/'+opts.body.size);
   const completed={...e,size:String(opts.body.size),ownedByMe:true,trashed:false};
   entries.set(e.id,completed);
   return json(completed,201);
  }
  if(u.pathname.startsWith('/upload')&&query.get('uploadType')==='resumable'){
   const e=JSON.parse(opts.body);
   sessions.set(e.id,e);
   return new Response(null,{headers:{Location:(untrustedLocation?'https://untrusted.invalid':'https://www.googleapis.com')+'/upload/drive/v3/files?uploadType=resumable&upload_id='+e.id}});
  }
  assert.equal(method,'POST');
  let entry;
  if(u.pathname.startsWith('/upload')){
   const body=await opts.body.text(),jsonPart=body.split('\r\n\r\n')[1].split('\r\n--')[0];
   const meta=JSON.parse(jsonPart);
   if(entries.has(meta.id))return json({error:'conflict'},409);
   const media=body.split('\r\n\r\n')[2].split('\r\n--')[0];
   entry={...meta,size:String(Buffer.byteLength(media))};
   if(failedUploads>0){failedUploads--;throw Error('sem conexão');}
  }else entry=JSON.parse(opts.body);
  if(entries.has(entry.id))return json({error:'conflict'},409);
  entry={...entry,ownedByMe:true,trashed:false,createdTime:'2026-12-05T12:00:00Z'};
  entries.set(entry.id,entry);
  if(loseResponse&&u.pathname.startsWith('/upload'))throw Error('resposta perdida');
  return json(entry);
 }
 return {entries,calls,request,lose(){loseResponse=verifyBlocked=hideQuery=true;},resume(){loseResponse=verifyBlocked=false;},fail(){failedUploads++;}};
}
test('aceita assinatura real, corrige extensão e recusa arquivo excessivo ou ativo',async()=>{
 assert.deepEqual(await validate(pdf()),{mimeType:'application/pdf',name:'Prova.pdf'});
 const image=new File([new Uint8Array([137,80,78,71,13,10,26,10])],'teste.pdf');
 assert.deepEqual(await validate(image),{name:'teste.png',mimeType:'image/png'});
 await assert.rejects(validate(new File(['<svg onload="x"/>'],'teste.png')),/compatível/);
 await assert.rejects(validate({size:MAX_BYTES+1,slice(){assert.fail('não deve ler arquivo grande')}}),/20 MiB/);
});
test('cria pasta própria, confere resultado e reaproveita o único arquivo',async()=>{
 const m=mock(),p={file:pdf(),attachmentId:'quiz_1',request:m.request,scopeKey:'conta_teste'};
 const saved=await upload(p);
 const root=[...m.entries.values()].find(f=>f.name==='Assistente de Estudos');
 const folder=[...m.entries.values()].find(f=>f.name==='Simulados');
 assert.equal(root.id,folder.parents[0]);
 assert.equal(m.entries.get(saved.id).parents[0],folder.id);
 assert.deepEqual(await upload(p),saved);
 await upload({...p,attachmentId:'quiz_2'});
 assert.equal(m.entries.size,4);
 assert.ok(m.calls.every(x=>['GET','POST'].includes(x.method)&&!x.path.includes('/permissions')));
});
test('reserva durável permite repetir POST sem duplicar mesmo com indexação atrasada',async()=>{
 const m=mock();let reservation;
 const args={file:pdf(),attachmentId:'quiz_3',scopeKey:'c3',request:m.request,persistReservation:r=>{reservation=r;}};
 m.lose();
 await assert.rejects(upload(args),/perdida/);
 assert.match(reservation.id,/^predrive_/);
 const persisted=JSON.parse(JSON.stringify(reservation));
 m.resume();
 const out=await upload({...args,reservation:persisted,scopeKey:'c3-reopened'});
 assert.equal(out.id,persisted.id);
 assert.equal(m.entries.size,3);
});
test('reserva precisa ser persistida antes de qualquer POST e não aceita outro conteúdo',async()=>{
 const m=mock();let saved;
 const args={file:pdf(),attachmentId:'quiz_4',scopeKey:'c4',request:m.request,persistReservation:r=>{saved=r;throw Error('disco indisponível');}};
 await assert.rejects(upload(args),/disco/);
 assert.equal(m.calls.filter(x=>x.method==='POST').length,0);
 await assert.rejects(upload({...args,file:pdf('outro'),reservation:saved}),/diferente/);
 assert.equal(m.calls.filter(x=>x.method==='POST').length,0);
});

test('usa sessão verificável para um PDF grande e nunca envia a um URL recebido de fora do Drive',async()=>{
 const file=pdf('p'.repeat(5001000)),m=mock();
 const saved=await upload({file,attachmentId:'quiz_big',scopeKey:'c5',request:m.request});
 assert.equal(m.entries.get(saved.id).size,String(file.size));
 assert.equal(m.calls.filter(x=>x.method==='PUT').length,1);
 const unsafe=mock({untrustedLocation:true});
 await assert.rejects(upload({file,attachmentId:'quiz_big',scopeKey:'c6',request:unsafe.request}),/sessão de envio verificável/);
 assert.equal(unsafe.calls.filter(x=>x.method==='PUT').length,0);
});
