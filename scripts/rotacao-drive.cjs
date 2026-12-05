'use strict';
const {createHash}=require('node:crypto');
const {gzipSync,gunzipSync}=require('node:zlib');
const FORMAT='assistente-estudos-geracao-v1';
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const hex=b=>createHash('sha256').update(b).digest('hex');
const graphParents=f=>[f.appProperties?.p,f.appProperties?.q].filter(Boolean);
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(id);
const fail=m=>{throw Error(m)};
function inspect(files,now) {
 if(!Array.isArray(files)||!files.length||!Number.isFinite(now))fail('Não há histórico confirmado');
 const byId=new Map();
 for(const f of files){
  const id=f?.id,at=Date.parse(f?.createdTime),parents=graphParents(f||{});
  if(!validId(id)||byId.has(id)||!Number.isFinite(at)||at>now||parents.some(p=>!validId(p))||new Set(parents).size!==parents.length||parents.includes(id))fail('Grafo inválido');
  byId.set(id,{id,at,parents});
 }
 const pendingParents=new Map([...byId.keys()].map(id=>[id,0]));
 for(const f of byId.values())for(const parent of f.parents){
  const p=byId.get(parent);
  if(!p||p.at>f.at)fail('Histórico incompleto ou fora de ordem');
  pendingParents.set(parent,pendingParents.get(parent)+1);
 }
 const tips=[...pendingParents].filter(([,n])=>n===0).map(([id])=>id);
 if(tips.length!==1)fail('Há conflito ou não existe uma versão atual única');
 const queue=[tips[0]];
 let count=0;
 for(let i=0;i<queue.length;i++){
  count++;
  for(const p of byId.get(queue[i]).parents){
   const degree=pendingParents.get(p)-1;pendingParents.set(p,degree);if(degree===0)queue.push(p);
  }
 }
 if(count!==byId.size)fail('Grafo incompleto ou circular');
 return {byId,head:tips[0]};
}
function select(id,byId){
 const first=byId.get(id),keep=[first.id],days=new Set([day.format(first.at)]);
 for(let v=byId.get(first.parents[0]);v&&keep.length<7;v=byId.get(v.parents[0])){
  const date=day.format(v.at);
  if(!days.has(date)){days.add(date);keep.push(v.id)}
 }
 return keep;
}
function encodeSnapshot(value) {
 if(!value||typeof value!=='object'||!Array.isArray(value.plans)||!value.plans.length||!Array.isArray(value.cards))fail('Cópia incompleta');
 const bytes=Buffer.from(JSON.stringify(value));
 return {digest:hex(bytes),gzip:gzipSync(bytes)};
}
function readSnapshot(part) {
 if(!part?.gzip||!validId(part.id))fail('Cópia indisponível');
 const bytes=gunzipSync(part.gzip);
 if(hex(bytes)!==part.digest)fail('Integridade da cópia não confere');
 return JSON.parse(bytes.toString('utf8'));
}
function shape(raw){
 return {format:raw.format,owner:raw.owner,head:raw.head,
  graph:raw.graph.map(f=>({id:f.id,at:f.at,parents:f.parents})),parts:raw.parts.map(({id,digest})=>({id,digest}))};
}
function checkGeneration(raw,owner,now){
 if(!raw||raw.format!==FORMAT||!validId(owner)||raw.owner!==owner||!Array.isArray(raw.graph)||!Array.isArray(raw.parts))fail('Geração pertence a outro histórico ou está incompleta');
 if(hex(JSON.stringify(shape(raw)))!==raw.manifestHash)fail('Manifesto da geração não confere');
 const files=raw.graph.map(({id,at,parents})=>({id,createdTime:new Date(at).toISOString(),appProperties:{p:parents[0],q:parents[1]}}));
 const {byId,head}=inspect(files,now);
 const wanted=select(head,byId);
 if(head!==raw.head||raw.parts.length!==wanted.length||raw.parts.some((p,i)=>p.id!==wanted[i]))fail('Os pontos de recuperação não conferem');
 for(const p of raw.parts)readSnapshot(p);
 return {byId,head};
}
async function buildGeneration({owner,files,read,checkUnchanged,now=Date.now()}){
 if(!validId(owner)||typeof read!=='function'||typeof checkUnchanged!=='function')fail('Conta ou verificação indisponível');
 const {byId,head}=inspect(files,now);
 const keep=select(head,byId);
 const parts=[];
 for(const id of keep){
  // read must resolve packed ancestors using the legacy reconstruction path.
  const snapshot=await read(id);
  const part={id,...encodeSnapshot(snapshot)};
  if(JSON.stringify(readSnapshot(part))!==JSON.stringify(snapshot))fail('A restauração não reproduziu a cópia');
  parts.push(part);
 }
 if(await checkUnchanged(head)!==true)fail('Outro aparelho sincronizou durante a preparação. Nada deve ser removido.');
 const generation={format:FORMAT,owner,head,graph:[...byId.values()].sort((a,b)=>a.id.localeCompare(b.id)),parts};
 generation.manifestHash=hex(JSON.stringify(shape(generation)));
 checkGeneration(generation,owner,now);
 return generation;
}
function offlineCheckpoint(owner,id,value){
 if(!validId(owner)||!validId(id))fail('Base sem conta ou revisão');
 const p={owner,id,...encodeSnapshot(value)};
 p.binding=hex(JSON.stringify([p.owner,p.id,p.digest]));
 return p;
}
function recoverBase(raw,owner,id,checkpoint,now=Date.now()){
 const {byId}=checkGeneration(raw,owner,now);
 if(!byId.has(id))fail('A revisão não pertence a esta conta');
 const part=raw.parts.find(p=>p.id===id);
 if(part)return readSnapshot(part);
 if(checkpoint?.owner!==owner||checkpoint.id!==id||checkpoint.binding!==hex(JSON.stringify([owner,id,checkpoint.digest])))fail('Aparelho precisa de uma base exata antes da rotação');
 return readSnapshot(checkpoint);
}
// A timestamp alone never makes a revision eligible. Older clients may write
// after activation, including after returning from a long offline session.
function planForwardRotation({owner,epoch,files,now=Date.now()}){
 if(!validId(owner)||!epoch||epoch.owner!==owner||!validId(epoch.id)||!Number.isFinite(epoch.cutoff)||epoch.cutoff>now)fail('Ativação da conta não comprovada');
 const {byId,head}=inspect(files,now);
 const map=new Map(files.map(f=>[f.id,f]));
 const eligible=id=>{
  const f=map.get(id),node=byId.get(id);
  return f?.appProperties?.retencao===epoch.id&&node?.at>=epoch.cutoff;
 };
 const protect=new Set([head]),seen=new Set([day.format(byId.get(head).at)]);
 let remaining=6;
 for(let node=byId.get(byId.get(head).parents[0]);node;node=byId.get(node.parents[0])){
  if(!eligible(node.id))continue;
  const date=day.format(node.at);
  if(remaining>0&&!seen.has(date)){seen.add(date);protect.add(node.id);remaining--;}
 }
 // All files not explicitly in this protocol are outside the deletion scope.
 // A packed file post-activation could refer to a future candidate; old writers
 // have no knowledge of the new protocol and this must be verified separately.
 const hasUnverifiedPacked=files.some(f=>byId.get(f.id).at>=epoch.cutoff&&f.appProperties?.packed==='1');
 const expirable=hasUnverifiedPacked?[]:[...byId.keys()].filter(id=>eligible(id)&&!protect.has(id));
 return {head,restore:[...protect],expirable,legacy:[...byId.keys()].filter(id=>!eligible(id)),paused:hasUnverifiedPacked};
}
function rotationFingerprint(files){
 // Includes content generation, not only IDs and timestamps: compaction can
 // change a physical payload in place while retaining its ancestry metadata.
 return hex(JSON.stringify(files.map(f=>[f.id,f.createdTime,f.headRevisionId??null,graphParents(f),f.appProperties?.retencao??null,f.appProperties?.packed??null]).sort((a,b)=>a[0].localeCompare(b[0]))));
}
// Shadow publication only: no deletion entry point. The port saves the index
// append-only and then rereads it so it can be used for safety verification
// before any later deployment wires an irreversible operation.
async function stageForwardRotation({owner,epoch,port,now=Date.now()}){
 const files=await port.list();
 const plan=planForwardRotation({owner,epoch,files,now});
 if(plan.paused||!plan.expirable.length)return {...plan,staged:false};
 if(files.some(f=>!validId(f.headRevisionId)))fail('Não foi possível identificar a revisão física de todos os arquivos');
 const base=rotationFingerprint(files);
 const graph=files.map(f=>({id:f.id,parents:graphParents(f),createdTime:f.createdTime,version:f.headRevisionId})).sort((a,b)=>a.id.localeCompare(b.id));
 const retained=[];
 for(const id of plan.restore){
  const snapshot=await port.read(id);
  const part={id,...encodeSnapshot(snapshot)};
  readSnapshot(part);
  retained.push({id,digest:part.digest});
 }
 const shadow={kind:'estudos-rotacao-futura-previa-v1',owner,epoch:epoch.id,head:plan.head,base,graph,retained,expirable:plan.expirable};
 const checksum=hex(JSON.stringify(shadow));
 if(rotationFingerprint(await port.list())!==base)fail('O histórico mudou antes de gravar. Nada foi removido.');
 const id=await port.append({shadow,checksum});
 if(!validId(id))fail('O índice não foi confirmado');
 const saved=await port.readIndex(id);
 if(saved?.checksum!==checksum||hex(JSON.stringify(saved.shadow))!==checksum)fail('A releitura do índice não confere');
 if(rotationFingerprint(await port.list())!==base)fail('Outro aparelho alterou o histórico. Nada foi removido.');
 return {...plan,staged:true,indexId:id};
}
module.exports={buildGeneration,checkGeneration,offlineCheckpoint,recoverBase,planForwardRotation,stageForwardRotation};
