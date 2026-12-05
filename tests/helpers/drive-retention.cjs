'use strict';
const KIND='estudos-retencao-v1';
const keyOk=k=>typeof k==='string'&&!['__proto__','constructor','prototype'].includes(k);
const payloadOk=x=>x&&typeof x==='object'&&!Array.isArray(x);
const serialized=JSON.stringify;
async function hash(x){
 const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serialized(x)));
 return Array.from(new Uint8Array(data),b=>b.toString(16).padStart(2,'0')).join('');
}
function plan(files,{head,base,now=Date.now(),limit=2}={}){
 if(!head||head!==base||!Array.isArray(files)||!Number.isSafeInteger(limit)||limit<1)return [];
 const map=new Map(files.map(f=>[f.id,f])),used=new Map(),visited=new Set();
 if(map.size!==files.length||!map.has(head))return [];
 for(const f of files){
  if(!f.id||[f.appProperties?.p,f.appProperties?.q].filter(Boolean).some(p=>!map.has(p)||p===f.id))return [];
  for(const p of [f.appProperties?.p,f.appProperties?.q].filter(Boolean))used.set(p,(used.get(p)||0)+1);
 }
 const heads=files.filter(f=>!used.has(f.id));
 if(heads.length!==1||heads[0].id!==head)return [];
 let stack=[head];
 while(stack.length){
  const id=stack.pop();if(visited.has(id))continue;visited.add(id);
  for(const p of [map.get(id).appProperties?.p,map.get(id).appProperties?.q].filter(Boolean)){
   used.set(p,used.get(p)-1);if(used.get(p)===0)stack.push(p);
  }
 }
 if(visited.size!==files.length)return [];
 // Work on the current linear segment only. Preserve joins and all other branches.
 const segment=[];
 for(let f=map.get(head);f;f=map.get(f.appProperties?.p)){
  if(f.appProperties?.q)break;
  segment.push(f);
 }
 if(segment.length<=8)return [];
 const protectedIds=new Set(segment.slice(0,8).map(f=>f.id));
 const days=new Set(),weeks=new Set(),DAY=86400000;
 for(const f of segment){
  const stamp=Date.parse(f.createdTime);
  if(!Number.isFinite(stamp)||stamp>now)return [];
  const age=now-stamp,day=Math.floor(stamp/DAY),week=Math.floor((day+3)/7);
  if(age<7*DAY&&!days.has(day)){protectedIds.add(f.id);days.add(day)}
  if(age<28*DAY&&!weeks.has(week)){protectedIds.add(f.id);weeks.add(week)}
 }
 const out=[];
 let checkpoint;
 segment.reverse().forEach((f,i)=>{
  // Roots and one in every 16 revisions stay full. Decision depends only on immutable ancestry.
  if(i%16===0){checkpoint=f;return}
  if(protectedIds.has(f.id)||f.appProperties?.packed||checkpoint.appProperties?.packed)return;
  out.push({id:f.id,anchor:checkpoint.id});
 });
 return out.slice(0,Math.min(limit,4));
}
async function pack(anchorId,anchor,target){
 if(typeof anchorId!=='string'||!anchorId||!payloadOk(anchor)||!payloadOk(target))throw Error('Revisão inválida');
 const fields=[];
 for(const [key,val] of Object.entries(target)){
  if(!keyOk(key))throw Error('Campo inválido');
  const orig=Object.hasOwn(anchor,key)?anchor[key]:undefined;
  if(serialized(orig)===serialized(val)){fields.push([key,0]);continue}
  if(Array.isArray(orig)&&Array.isArray(val)){
   const changed=[];
   for(let i=0;i<val.length;i++)if(serialized(orig[i])!==serialized(val[i]))changed.push([i,val[i]]);
   const delta=[key,2,val.length,changed];
   if(serialized(delta).length<serialized([key,1,val]).length){fields.push(delta);continue}
  }
  fields.push([key,1,val]);
 }
 return {kind:KIND,anchor:anchorId,anchorHash:await hash(anchor),targetHash:await hash(target),fields};
}
async function unpack(p,anchor){
 if(!p||p.kind!==KIND||!payloadOk(anchor)||!Array.isArray(p.fields)||p.anchorHash!==await hash(anchor))throw Error('Base da revisão não confere');
 const target=Object.create(null);
 for(const row of p.fields){
  if(!Array.isArray(row)||!keyOk(row[0])||Object.hasOwn(target,row[0]))throw Error('Revisão compacta inválida');
  const [key,op,value,changes]=row,orig=Object.hasOwn(anchor,key)?anchor[key]:undefined;
  if(op===0&&row.length===2&&orig!==undefined)target[key]=orig;
  else if(op===1&&row.length===3)target[key]=value;
  else if(op===2&&row.length===4&&Array.isArray(orig)&&Number.isSafeInteger(value)&&value>=0&&Array.isArray(changes)&&value<=orig.length+changes.length){
   const items=orig.slice(0,value);let last=-1;
   for(const change of changes){
    if(!Array.isArray(change)||change.length!==2||!Number.isSafeInteger(change[0])||change[0]<=last||change[0]>=value)throw Error('Índice de revisão inválido');
    last=change[0];items[last]=change[1];
   }
   if(items.length!==value||Object.keys(items).length!==value)throw Error('Revisão incompleta');
   target[key]=items;
  }else throw Error('Operação de revisão inválida');
 }
 if(p.targetHash!==await hash(target))throw Error('Integridade da revisão não confere');
 return target;
}
async function read(io,id){
 const snapshot=await io.readPayload(id);
 if(snapshot?.kind!==KIND)return snapshot;
 if(typeof snapshot.anchor!=='string'||!snapshot.anchor||snapshot.anchor===id)throw Error('Ponto de restauração inválido');
 const anchor=await io.readPayload(snapshot.anchor);
 // Never chain compact files: one immutable full checkpoint is sufficient.
 if(anchor?.kind===KIND)throw Error('Ponto de restauração não é uma cópia completa');
 return unpack(snapshot,anchor);
}
async function maintain(io,ctx){
 // No deletes: the same file ID and parent links survive media replacement.
 // Intended only for clients that have been upgraded to read this format.
 if(!ctx?.optIn||!io.clean())return {compacted:0,saved:0};
 const initial=await io.list(),candidates=plan(initial,ctx);let compacted=0,saved=0;
 for(const candidate of candidates){
  if(!io.clean())break;
  const [base,source]=await Promise.all([io.readFull(candidate.anchor),io.readFull(candidate.id)]);
  if(!source.version||source.version.startsWith('W/'))break;
  const packed=await pack(candidate.anchor,base.data,source.data);
  const decoded=await unpack(packed,base.data);
  if(serialized(decoded)!==serialized(source.data))throw Error('A revisão não foi reconstruída integralmente');
  const body=await io.encode(packed);
  if(!Number.isSafeInteger(source.size)||body.size>=source.size*.75)continue;
  const fresh=await io.list();
  if(!io.clean()||!plan(fresh,{...ctx,limit:4}).some(x=>x.id===candidate.id&&x.anchor===candidate.anchor))break;
  await io.replaceConditionally(candidate.id,body,source.version);
  compacted++;saved+=source.size-body.size;
 }
 return {compacted,saved};
}
module.exports={KIND,plan,pack,unpack,read,maintain};
