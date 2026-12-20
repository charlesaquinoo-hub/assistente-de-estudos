'use strict';
(function(g,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RotacaoDrive=x})(globalThis,function(){
 const protocol='r3',indexType='estudos-rotacao-r1';

 const legacy='estudos-vinculos-r2',kind='estudos-vinculos-r3',batch=96,maxCuts=208;
 const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
 const parent=f=>[f.appProperties?.p,f.appProperties?.ponte==='1'?null:f.appProperties?.q].filter(Boolean);
 const json=JSON.stringify;
 function reconstruct(live,indexes,owner){
  const map=new Map(live.map(f=>[f.id,f])),previous=new Map(),links=new Map(),cuts=new Set();
  if(map.size!==live.length||!idOk(owner))throw Error('Lista de versões ou conta inválida.');
  for(const j of indexes){
   if(![indexType,legacy,kind].includes(j?.kind)||j.owner!==owner||!Array.isArray(j.entries))throw Error('Índice da sincronização não confere.');
   if(j.kind===kind){
    if(j.entries.length>batch||!Array.isArray(j.cuts)||j.cuts.length>maxCuts||!j.cuts.every(idOk))throw Error('Limites do índice inválidos.');
    for(const id of j.cuts)cuts.add(id);
   }
   for(const e of j.entries){
    if(!idOk(e?.id)||!Array.isArray(e.parents)||e.parents.length>2||e.parents.some(p=>!idOk(p)||p===e.id))throw Error('Vínculo inválido.');
    if(j.kind===indexType){
     if(!idOk(e.anchor)||!idOk(e.version)||e.value?.anchor!==e.anchor||previous.has(e.id)&&json(previous.get(e.id))!==json(e))throw Error('Índice antigo divergente.');
     previous.set(e.id,e);
    }
    const f=map.get(e.id);
    if(f&&json(parent(f))!==json(e.parents))throw Error('Origem da versão mudou.');
    if(!f)map.set(e.id,{id:e.id,archived:true,appProperties:{p:e.parents[0],q:e.parents[1]}});
    if(j.kind!==indexType)links.set(e.id,e.parents);
   }
  }
  // A cut names a verified, retired parent. While two indexes coexist,
  // prefer the complete path. Never turn a missing unknown ID into a root.
  for(const id of cuts){
   if(!map.has(id))map.set(id,{id,archived:true,cut:true,appProperties:{}});
   if(!links.has(id))links.set(id,[]);
  }
  for(const [id,e] of previous){
   if(links.has(id))previous.delete(id);
   else if(!map.has(e.anchor)||map.get(e.anchor).archived)throw Error('Base de restauração indisponível.');
  }
  for(const f of map.values())if(!idOk(f.id)||parent(f).some(p=>!map.has(p)))throw Error('Histórico incompleto. Sincronize novamente.');
  return {files:[...map.values()],previous,links};
 }
 // A child always precedes its parents, even for simultaneous uploads.
 function plan(view,head,owner){
  const map=new Map(view.files.map(f=>[f.id,f])),degree=new Map(view.files.map(f=>[f.id,0]));
  for(const f of view.files)for(const p of parent(f))degree.set(p,degree.get(p)+1);
  const ready=view.files.filter(f=>!degree.get(f.id)),ordered=[];
  if(ready.length!==1||ready[0].id!==head||ready[0].archived)throw Error('Há versões por conciliar.');
  let seen=0;
  while(ready.length){
   ready.sort((a,b)=>(Date.parse(a.createdTime)||0)-(Date.parse(b.createdTime)||0)||a.id.localeCompare(b.id));
   const f=ready.pop();seen++;
   if(!f.archived){
    if(!idOk(f.headRevisionId)||!Number.isFinite(Date.parse(f.createdTime))||f.trashed)throw Error('Versão sem identificação.');
    ordered.push(f);
   }
   for(const p of parent(f)){
    degree.set(p,degree.get(p)-1);
    if(!degree.get(p))ready.push(map.get(p));
   }
  }
  if(seen!==map.size)throw Error('Histórico circular.');
  const keep=ordered.slice(0,8),drop=ordered.slice(8).reverse();
  if(keep.length<8||keep.some(f=>f.appProperties?.packed))return null;
  // Remove dependent deltas before any full copies they may require.
  drop.sort((a,b)=>Number(!!b.appProperties?.packed)-Number(!!a.appProperties?.packed));
  // Store only the current deletion batch and the retired parents of
  // physical files. A partial batch remains readable after interruption.
  const cuts=[...new Set(ordered.flatMap(parent).filter(id=>map.get(id).archived))].sort();
  if(cuts.length>maxCuts)throw Error('Há muitos vínculos pendentes. Cópias preservadas.');
  drop.splice(batch);
  const entries=drop.map(f=>({id:f.id,parents:parent(f)})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return {keep,drop,record:{kind,owner,entries,cuts}};
 }
 const stamp=files=>json(files.map(f=>[f.id,f.headRevisionId,f.name,f.createdTime,parent(f),f.appProperties?.packed||'',!!f.trashed]).sort((a,b)=>a[0].localeCompare(b[0])));
 async function rotate({owner,head,port}){
  const check=()=>{if(!port.clean())throw Error('Estudos alterados.');};
  check();
  const live=await port.listLive(),indexes=await port.listIndexes();
  const view=reconstruct(live,indexes.map(x=>x.record),owner);
  const p=plan(view,head,owner);
  if(!p||!p.drop.length&&!view.previous.size&&indexes.length<=1&&!indexes.some(x=>x.record.kind===legacy))return 0;
  for(const f of p.keep){check();await port.verify(f)}
  let remaining=live;
  async function stable(){
   check();
   if(stamp(await port.listLive())!==stamp(remaining))throw Error('O Drive mudou.');
   check();
  }
  await stable();
  const matches=x=>json(x.record)===json(p.record);
  let saved=indexes.find(matches)?.file.id;
  if(!saved){
   // Avoid accumulating manifests when the browser cannot read validators.
   // The destructive request still obtains a fresh ETag and uses If-Match.
   if(port.confirmRemoval){
    if(p.drop.length)await port.confirmRemoval(p.drop[0],false);
    for(const x of indexes)await port.confirmRemoval(x.file,true);
   }
   await stable();
   saved=await port.writeIndex(p.record);
  }
  if(json(await port.readIndex(saved))!==json(p.record))throw Error('Falha ao verificar vínculos.');
  const visible=await port.listIndexes();
  if(!visible.some(x=>x.file.id===saved&&matches(x)))throw Error('Índice ainda não visível.');
  // Equal manifests converge on the smallest ID. Never remove a concurrent superset.
  saved=visible.filter(matches).map(x=>x.file.id).sort()[0];
  for(const f of p.drop){
   await stable();
   await port.remove(f,false);
   remaining=remaining.filter(x=>x.id!==f.id);
  }
  await stable();
  for(const x of indexes){
   if(x.file.id===saved)continue;
   check();
   if(!(await port.listIndexes()).some(y=>y.file.id===saved&&matches(y)))throw Error('Índice mudou.');
   await port.remove(x.file,true);
  }
  if(remaining.length>8){
   await stable();
   return p.drop.length+await rotate({owner,head,port});
  }
  return p.drop.length;
 }
 return {protocol,reconstruct,plan,rotate};
});
