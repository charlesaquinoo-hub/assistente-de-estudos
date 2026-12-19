'use strict';
(function(g,f){const x=f();if(typeof module==='object'&&module.exports)module.exports=x;else g.RotacaoDrive=x})(globalThis,function(){
 const protocol='r1',indexType='estudos-rotacao-r1';
 const civil=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 const idOk=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
 const parent=f=>[f.appProperties?.p,f.appProperties?.ponte==='1'?null:f.appProperties?.q].filter(Boolean);
 const physicalParent=f=>[f.appProperties?.p,f.appProperties?.q].filter(Boolean);
 const day=x=>civil.format(x);
 const json=JSON.stringify;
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
   map.set(e.id,{id:e.id,createdTime:e.createdTime,appProperties:{p:e.parents[0],q:e.parents[1],rotacao:e.legacy===true?undefined:protocol},archived:true});
  }
  return {files:[...map.values()],previous};
 }
 function plan({live,graph,head,now,previous,legacy}){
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
  if(legacy){
   const keep=new Set([anchor.id,...chain.slice(0,7).map(f=>f.id)]);
   if(chain.length!==graph.length||chain.some(f=>parent(f).length>1))return null;
   const candidates=chain.slice().reverse().filter(f=>{
    const physical=original.get(f.id);
    return physical&&!keep.has(f.id)&&physical.appProperties?.rotacao!==protocol&&!physical.appProperties?.packed&&
     legacy.get(f.id)===physical.headRevisionId&&!!physical.headRevisionId;
   });
   return {anchor:anchor.id,candidates:candidates.slice(0,6),sealed:keep};
  }
  const marked=graph.filter(f=>f.appProperties?.rotacao===protocol);
  if(!marked.length)return null;
  const cutoff=marked.reduce((a,f)=>Math.min(a,Date.parse(f.createdTime)),Infinity);
  if(live.some(f=>f.appProperties?.packed&&Date.parse(f.createdTime)>=cutoff))return null;
  const candidates=[...graph].sort((a,b)=>Date.parse(a.createdTime)-Date.parse(b.createdTime)).filter(f=>original.has(f.id)&&f.appProperties?.rotacao===protocol&&!sealed.has(f.id)&&!f.appProperties?.packed);
  return {anchor:anchor.id,candidates:candidates.slice(0,6),sealed};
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
 // Read-only estimate for files from before retention was introduced.
 function legacyPreview({live,graph=live,head,base}){
  const stop=reason=>({status:'blocked',reason,keep:[],candidates:[],bytes:null});
  if(!head||head!==base||!Array.isArray(live))return stop('Sincronize este aparelho primeiro.');
  const map=new Map(graph.map(f=>[f.id,f]));
  if(map.size!==graph.length||!map.has(head))return stop('Não foi possível confirmar a versão atual.');
  const refs=new Set(graph.flatMap(parent));
  if(graph.filter(f=>!refs.has(f.id)).map(f=>f.id).join(',')!==head)return stop('Há versões de diferentes aparelhos ainda não conciliadas.');
  const chain=[], seen=new Set();
  for(let f=map.get(head);f;f=map.get(f.appProperties?.p)){
   const prev=f.appProperties?.p, older=map.get(prev);
   if(seen.has(f.id)||parent(f).length>1||!f.archived&&!f.headRevisionId||!Number.isFinite(Date.parse(f.createdTime))
     ||prev&&(!older||Date.parse(older.createdTime)>Date.parse(f.createdTime)))return stop('A cadeia de sincronização precisa ser conferida.');
   chain.push(f);seen.add(f.id);
  }
  if(chain.length!==graph.length)return stop('Há revisões fora da cadeia atual.');
  const anchor=chain.at(-1),keep=new Set([anchor.id,...chain.slice(0,7).map(f=>f.id)]);
  if(anchor.appProperties?.packed)return stop('A base precisa ser recuperada primeiro.');
  for(const f of chain)if(!f.archived&&(f.appProperties?.rotacao===protocol||f.appProperties?.packed))keep.add(f.id);
  const candidates=chain.filter(f=>!f.archived&&!keep.has(f.id)).reverse();
  const bridges=bridgePlan(live,candidates,head);
  if(candidates.length&&!bridges)return stop('Não foi possível preservar a leitura por outros aparelhos.');
  const direct=new Map(live.map(f=>[f.id,{...f,appProperties:{...f.appProperties}}]));
  for(const {id,link} of bridges||[])Object.assign(direct.get(id).appProperties,{q:link,ponte:'1'});
  const prefix=[];
  for(const f of candidates){
   prefix.push(f);
   if(strandedHeads([...direct.values()],prefix,head).length)return stop('Uma interrupção poderia deixar duas versões ativas.');
  }
  const sizes=candidates.map(f=>/^\d+$/.test(f.size??'')?Number(f.size):NaN);
  const bytes=sizes.every(Number.isSafeInteger)?sizes.reduce((a,b)=>a+b,0):null;
  return {status:'ready',reason:'',keep:[...keep],candidates:candidates.slice().reverse().map(f=>({id:f.id,createdTime:f.createdTime})),bytes:Number.isSafeInteger(bytes)?bytes:null};
 }
 // Only explicitly cumulative collections permit supersets. All other
 // old fields must still exist and match; unknown differences stay protected.
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const exact=x=>{
  if(Array.isArray(x))return '['+x.map(exact).join(',')+']';
  if(record(x))return '{'+Object.keys(x).sort().map(k=>json(k)+':'+exact(x[k])).join(',')+'}';
  return json(x);
 };
 function compareLegacyContent(old,current){
  if(!record(old)||!record(current)||!['plans','topics','logs','cards'].every(k=>Array.isArray(old[k])&&Array.isArray(current[k])))return {status:'protected',reasons:['Cópia ou versão incompleta']};
  const reasons=new Set();
  const top={topics:'Assuntos',logs:'Questões, acertos e erros',cards:'Flashcards e revisões',reviewDays:'Dias de revisão',playHistory:'Histórico de prática',notes:'Anotações',myQuestions:'Questões cadastradas',myPairs:'Exercícios cadastrados'};
  const planLists={ids:'Assuntos do objetivo',focusHistory:'Sessões de estudo',quizHistory:'Quizzes, acertos e erros',missionHistory:'Missões',missionsHistory:'Missões',notes:'Anotações',myQuestions:'Questões cadastradas',myPairs:'Exercícios cadastrados',seenStarters:'Cartões iniciais já utilizados'};
  const planMaps={stages:'Progresso nos assuntos',externalMocks:'Simulados',materials:'Materiais e links de aula'};
  const named={edital:'Edital',officialATRFB:'Edital',post26:'Modo pós-edital',externalMocks:'Simulados',materials:'Materiais e links de aula',missions:'Missões'};
  const hasAll=(a,b)=>{
   if(!Array.isArray(a)||!Array.isArray(b))return false;
   const counts=new Map();
   for(const v of b){const k=exact(v);counts.set(k,(counts.get(k)||0)+1)}
   for(const v of a){const k=exact(v),n=counts.get(k)||0;if(!n)return false;counts.set(k,n-1)}
   return true;
  };
  // A agenda de revisão mais recente substitui a antiga apenas se o cartão,
  // a mídia e os demais dados continuarem iguais e a nova revisão for comprovada.
  const reviewFields=new Set(['due','step','fsrs','lastReview']);
  const cardIdentity=c=>exact(Object.fromEntries(Object.entries(c).filter(([key])=>!reviewFields.has(key))));
  const hasCards=(a,b)=>{
   if(!Array.isArray(a)||!Array.isArray(b)||a.some(c=>!record(c))||b.some(c=>!record(c)))return false;
   const buckets=new Map();
   for(const c of b){const k=cardIdentity(c);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(c)}
   for(const c of a){
    const bucket=buckets.get(cardIdentity(c))||[],idx=bucket.findIndex(n=>exact(n)===exact(c));
    const oldTime=c.lastReview==null?0:c.lastReview;
    const later=idx<0&&Number.isFinite(oldTime)?bucket.findIndex(n=>Number.isFinite(n.lastReview)&&n.lastReview>oldTime&&(!Object.hasOwn(c,'fsrs')||Object.hasOwn(n,'fsrs'))):-1;
    if(idx<0&&later<0)return false;
    bucket.splice(idx>=0?idx:later,1);
   }
   return true;
  };
  for(const [k,v] of Object.entries(old)){
   if(k==='active'||k==='plans')continue; // active is navigation, not a record
   if(k==='cards'){if(!hasCards(v,current.cards))reasons.add(top.cards);continue}
   if(k==='ankiMedia'){
    if(!record(v)||!record(current[k])||Object.keys(v).some(id=>!Object.hasOwn(current[k],id)||exact(v[id])!==exact(current[k][id])))reasons.add('Arquivos de mídia dos flashcards');
    continue
   }
   if(Object.hasOwn(top,k)){if(!hasAll(v,current[k]))reasons.add(top[k]);continue}
   if(!Object.hasOwn(current,k)||exact(v)!==exact(current[k]))reasons.add(Object.hasOwn(named,k)?named[k]:'Outros dados ou configurações');
  }
  const planMap=new Map();
  const identity=r=>record(r)&&typeof r.name==='string'&&r.name.length?(typeof r.id==='string'&&r.id?'id:'+r.id:'nome:'+r.name):null;
  for(const p of current.plans){
   const id=identity(p);if(id===null||planMap.has(id))return {status:'protected',reasons:['Objetivos ambíguos']};
   planMap.set(id,p);
  }
  for(const p of old.plans){
   const id=identity(p), next=planMap.get(id);planMap.delete(id);
   if(!next){reasons.add('Objetivo ausente ou ambíguo');continue}
   for(const [k,v] of Object.entries(p)){
    if(Object.hasOwn(planLists,k)){if(!hasAll(v,next[k]))reasons.add(planLists[k]);continue}
    if(Object.hasOwn(planMaps,k)){
     if(!record(v)||!record(next[k])||Object.keys(v).some(n=>!Object.hasOwn(next[k],n)||exact(v[n])!==exact(next[k][n])))reasons.add(planMaps[k]);
     continue;
    }
    if(!Object.hasOwn(next,k)||exact(v)!==exact(next[k]))reasons.add(Object.hasOwn(named,k)?named[k]:'Regras ou outros dados do objetivo');
   }
  }
  return {status:reasons.size?'protected':'covered',reasons:[...reasons]};
 }
 function stamp(a){return json(a.map(f=>[f.id,f.createdTime,f.headRevisionId,parent(f),f.appProperties?.rotacao,f.appProperties?.packed]).sort((x,y)=>x[0].localeCompare(y[0])))}
 async function rotate({owner,head,now=Date.now(),port,legacy}){
  if(!idOk(owner)||!port.clean())return {rotated:0};
  const begin=await port.listLive(),before=stamp(begin),indexes=await port.listIndexes(),old=reconstruct(begin,indexes,owner);
  const p=plan({live:begin,graph:old.files,previous:old.previous,head,now,legacy});
  if(!p?.candidates.length)return {rotated:0};
  const anchor=await port.readFull(p.anchor),entries=new Map(old.previous),eligible=[];
  if(!idOk(anchor.version))return {rotated:0};
  const reference=legacy?await port.readFull(head):null;
  if(legacy&&reference?.version!==begin.find(f=>f.id===head)?.headRevisionId)return {rotated:0};
  for(const f of p.candidates){
   if(!port.clean())return {rotated:0};
   const body=await port.readFull(f.id);
   if(!idOk(body.version))return {rotated:0};
   if(legacy&&(legacy.get(f.id)!==body.version||compareLegacyContent(body.result,reference.result).status!=='covered'))continue;
   let e=entries.get(f.id);
   if(e){
    if(body.version!==e.version||json(await port.unpack(e.value,anchor.result))!==json(body.result))return {rotated:0};
   }else{
    const value=await port.pack(p.anchor,anchor.result,body.result);
    if(json(await port.unpack(value,anchor.result))!==json(body.result))throw Error('A recuperação não reproduziu a cópia');
    if(await port.size(value)>=.8*body.size)continue;
    e={id:f.id,anchor:p.anchor,version:body.version,createdTime:f.createdTime,parents:parent(f),value,...(legacy?{legacy:true}:{})};
    entries.set(f.id,e);
   }
   eligible.push(e);
  }
  if(!eligible.length||!port.clean()||stamp(await port.listLive())!==before)return {rotated:0};
  const index={kind:indexType,owner,entries:[...entries.values()].sort((a,b)=>a.id.localeCompare(b.id))};
  const saved=await port.writeIndex(index);
  const confirmation=await port.readIndex(saved);
  if(json(confirmation)!==json(index)||!port.clean()||stamp(await port.listLive())!==before)return {rotated:0};
  if(legacy&&typeof port.prepareLegacyView!=='function')return {rotated:0,verifiedIndex:saved};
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
 return {reconstruct,plan,rotate,strandedHeads,bridgePlan,legacyPreview,compareLegacyContent,protocol,indexType};
});
