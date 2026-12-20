'use strict';
(function(g,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RotacaoDrive=x})(globalThis,function(){
 const protocol='r1',indexType='estudos-rotacao-r1';
 const civil=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
 const parent=f=>[f.appProperties?.p,f.appProperties?.ponte==='1'?null:f.appProperties?.q].filter(Boolean);
 const physicalParent=f=>[f.appProperties?.p,f.appProperties?.q].filter(Boolean);
 const day=x=>civil.format(x);
 const json=JSON.stringify;
 const scans=new Map(),maxOwners=4,maxUnprofitable=1024,scanBudget=12,batchSize=6;
 function rotationScan(owner,anchor,version){
  const key=json([anchor,version]),existing=scans.get(owner);
  const current=existing?.key===key?existing:{key,rejected:new Map(),after:''};
  scans.delete(owner);scans.set(owner,current);
  if(scans.size>maxOwners)scans.delete(scans.keys().next().value);
  return current;
 }
 function reconstruct(live,indexes,owner){
  const previous=new Map();
  for(const j of indexes){
   if(j?.kind!==indexType||j.owner!==owner||!Array.isArray(j.entries))throw Error('Índice da sincronização não confere');
   for(const e of j.entries){
    if(!e||!idOk(e.id)||!idOk(e.anchor)||e.id===e.anchor||!idOk(e.version)||!Number.isFinite(Date.parse(e.createdTime))||!Array.isArray(e.parents)||e.parents.length>2||e.parents.some(p=>!idOk(p)||p===e.id)||!e.value||e.value.anchor!==e.anchor)throw Error('Registro de rotação inválido');
    if(previous.has(e.id)&&json(previous.get(e.id))!==json(e))throw Error('Índices divergentes; nenhuma cópia será removida');
    previous.set(e.id,e);
   }
  }
  const map=new Map(live.map(f=>[f.id,f]));
  for(const e of previous.values()){
   const found=map.get(e.id);
   if(found){if(json(parent(found))!==json(e.parents))throw Error('Histórico mudou de origem');continue}
   if(!map.has(e.anchor))throw Error('Base de restauração indisponível');
   map.set(e.id,{id:e.id,createdTime:e.createdTime,appProperties:{p:e.parents[0],q:e.parents[1],rotacao:protocol},archived:true});
  }
  return {files:[...map.values()],previous};
 }
 function plan({live,graph,head,now,previous}){
  const original=new Map(live.map(f=>[f.id,f])),map=new Map(graph.map(f=>[f.id,f])),taken=new Set();
  if(original.size!==live.length||map.size!==graph.length||!original.has(head))return null;
  for(const f of graph){if(!idOk(f.id)||!Number.isFinite(Date.parse(f.createdTime))||Date.parse(f.createdTime)>now)return null;
   for(const p of parent(f)){if(!map.has(p)||Date.parse(map.get(p).createdTime)>Date.parse(f.createdTime))return null;taken.add(p);}
  }
  const heads=graph.filter(f=>!taken.has(f.id));
  if(heads.length!==1||heads[0].id!==head)return null;
  const pending=[head],degree=new Map(graph.map(f=>[f.id,0]));
  for(const f of graph)for(const x of parent(f))degree.set(x,degree.get(x)+1);
  for(let i=0;i<pending.length;i++)for(const x of parent(map.get(pending[i]))){
   const n=degree.get(x)-1;degree.set(x,n);if(n===0)pending.push(x);
  }
  if(pending.length!==map.size)return null;
  const chain=[],seen=new Set();
  for(let f=map.get(head);f;f=map.get(f.appProperties?.p)){
   if(seen.has(f.id))return null;
   seen.add(f.id);chain.push(f);
  }
  // Follow the published first-parent history for the daily restore points.
  // Retiring branch payloads preserves their exact media and both parent edges.
  const anchor=chain.at(-1);
  if(!anchor||anchor.archived||anchor.appProperties?.packed||[...previous.values()].some(e=>e.anchor!==anchor.id))return null;
  const sealed=new Set([head,anchor.id]),dates=new Set([day(Date.parse(chain[0].createdTime))]);
  for(const f of chain){
   if(f.appProperties?.rotacao!==protocol)continue;
   const d=day(Date.parse(f.createdTime));
   if(dates.size<7&&!dates.has(d)){
    if(f.archived)return null;
    dates.add(d);sealed.add(f.id);
   }
  }
  const marked=graph.filter(f=>f.appProperties?.rotacao===protocol);
  if(!marked.length)return null;
  const cutoff=marked.reduce((a,f)=>Math.min(a,Date.parse(f.createdTime)),Infinity);
  if(live.some(f=>f.appProperties?.packed&&Date.parse(f.createdTime)>=cutoff))return null;
  const candidates=[...graph].sort((a,b)=>Date.parse(a.createdTime)-Date.parse(b.createdTime)).filter(f=>original.has(f.id)&&f.appProperties?.rotacao===protocol&&!sealed.has(f.id)&&!f.appProperties?.packed);
  return {anchor:anchor.id,candidates,sealed};
 }
 function strandedHeads(files,removed,head){
  const removedIds=new Set(removed.map(x=>x.id)),survivors=files.filter(f=>!removedIds.has(f.id));
  const referenced=new Set(survivors.flatMap(physicalParent));
  return survivors.filter(f=>f.id!==head&&!referenced.has(f.id)).map(f=>f.id).sort();
 }
 function bridgePlan(files,removed,head){
  const removedIds=new Set(removed.map(x=>x.id)),pending=strandedHeads(files,removed,head);
  const graph=new Map(files.map(f=>[f.id,f])),available=files.filter(f=>!removedIds.has(f.id)&&f.appProperties?.rotacao===protocol&&!f.appProperties?.q);
  const before=(candidate,ancestor)=>{
   const seen=new Set(),queue=[candidate.id];
   while(queue.length){const id=queue.pop();if(id===ancestor)return true;if(seen.has(id)||!graph.has(id))continue;seen.add(id);queue.push(...parent(graph.get(id)))}
   return false;
  };
  const steps=[];
  for(const stranded of pending){
   const i=available.findIndex(f=>f.id!==stranded&&before(f,stranded));
   if(i<0)return null;
   const [target]=available.splice(i,1);steps.push({id:target.id,link:stranded});
  }
  return steps;
 }
 function stamp(a){return json(a.map(f=>[f.id,f.createdTime,f.headRevisionId,parent(f),f.appProperties?.rotacao,f.appProperties?.packed]).sort((x,y)=>x[0].localeCompare(y[0])))}
 async function rotate({owner,head,now=Date.now(),port}){
  if(!idOk(owner)||!port.clean())return {rotated:0};
  const begin=await port.listLive(),before=stamp(begin),indexes=await port.listIndexes(),old=reconstruct(begin,indexes,owner);
  const p=plan({live:begin,graph:old.files,previous:old.previous,head,now});
  if(!p?.candidates.length)return {rotated:0};
  const anchor=await port.readFull(p.anchor),entries=new Map(old.previous),eligible=[];
  if(!idOk(anchor.version))return {rotated:0};
  const scan=rotationScan(owner,p.anchor,anchor.version);
  const start=p.candidates.findIndex(f=>f.id===scan.after)+1;
  const ordered=p.candidates.slice(start).concat(p.candidates.slice(0,start));
  let inspected=0;
  for(const f of ordered){
   if(eligible.length>=batchSize||inspected>=scanBudget)break;
   if(!port.clean())return {rotated:0};
   if(!entries.has(f.id)&&idOk(f.headRevisionId)&&scan.rejected.get(f.id)===f.headRevisionId)continue;
   inspected++;
   const body=await port.readFull(f.id);
   if(!idOk(body.version))return {rotated:0};
   let e=entries.get(f.id);
   if(e){
    if(body.version!==e.version||json(await port.unpack(e.value,anchor.result))!==json(body.result))return {rotated:0};
   }else{
    const value=await port.pack(p.anchor,anchor.result,body.result);
    if(json(await port.unpack(value,anchor.result))!==json(body.result))throw Error('A recuperação não reproduziu a cópia');
    if(await port.size(value)>=.8*body.size){
     // Remember only a verified size rejection. A changed revision or base
     // must be tested again. A failed confirmation never advances an eligible file.
     if(body.version===f.headRevisionId){
      scan.rejected.delete(f.id);scan.rejected.set(f.id,body.version);
      if(scan.rejected.size>maxUnprofitable)scan.rejected.delete(scan.rejected.keys().next().value);
      scan.after=f.id;
     }
     continue;
    }
    e={id:f.id,anchor:p.anchor,version:body.version,createdTime:f.createdTime,parents:parent(f),value};
    entries.set(f.id,e);
   }
   eligible.push(e);
  }
  if(!eligible.length||!port.clean()||stamp(await port.listLive())!==before)return {rotated:0};
  const index={kind:indexType,owner,entries:[...entries.values()].sort((a,b)=>a.id.localeCompare(b.id))};
  const saved=await port.writeIndex(index);
  const confirmation=await port.readIndex(saved);
  if(json(confirmation)!==json(index)||!port.clean()||stamp(await port.listLive())!==before)return {rotated:0};
  // The port may remove only the exact versions read. Without a confirmed
  // condition or where the API cannot prove it, the port must refuse.
  let rotated=0;
  // Prevent incompatible readers from seeing false competing heads once
  // intermediate media disappears. A valid guard must be visible before
  // deleting anything; not all ports can guarantee this, so opt in explicitly.
  if(typeof port.prepareLegacyView==='function'){
   const extra=strandedHeads(begin,eligible,head);
   if(!await port.prepareLegacyView({head,extra,eligible,begin,indexId:saved}))return {rotated:0,verifiedIndex:saved};
  }
  for(const e of eligible){
   if(!port.clean())break;
   if(!await port.removeConfirmed(e,saved))break;
   rotated++;
  }
  return {rotated,verifiedIndex:saved};
 }
 return {reconstruct,plan,rotate,strandedHeads,bridgePlan,protocol,indexType};
});
