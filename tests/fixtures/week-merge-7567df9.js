function mergeMentor28(a,b){
 const now=new Date(),key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const today=key(now);now.setDate(now.getDate()-27);const from=key(now);
 const validInt=n=>Number.isSafeInteger(n)&&n>=0;
 const validRoute=r=>Array.isArray(r)&&r.length<=64&&r.every(t=>Array.isArray(t)&&t.length===3&&typeof t[0]==='string'&&t[0].length<=160&&Number.isFinite(t[1])&&t[1]>=0&&typeof t[2]==='string'&&t[2].length<=160);
 const validDay=d=>d&&validInt(d.first)&&validInt(d.last)&&d.last>=d.first&&validRoute(d.route)&&validRoute(d.original)&&Number.isFinite(d.capacity)&&Number.isFinite(d.currentCapacity)&&Array.isArray(d.marks)&&d.marks.length===d.route.length&&d.marks.every(m=>Number.isSafeInteger(m))&&Array.isArray(d.edits)&&d.edits.every(validInt);
 const clean=x=>{
  if(!x)return null;
  if(!validInt(x.rev)||x.rev>1e12)return {rev:0,off:true};
  if(x.off)return {rev:x.rev,off:true,...(typeof x.stop==='string'&&/^[0-9a-f-]{36}$/i.test(x.stop)?{stop:x.stop}:{}),...(x.conflict===true?{conflict:true}:{})};
  if(typeof x.uid!=='string'||!/^[0-9a-f-]{36}$/i.test(x.uid)||!x.days||typeof x.days!=='object')return {rev:x.rev,off:true};
  return {rev:x.rev,uid:x.uid,days:x.days,...(typeof x.after==='string'&&x.after.length<=36?{after:x.after}:{})};
 };
 const left=clean(a),right=clean(b);
 if(!left&&!right)return;
 const latest=(!right||left&&left.rev>=right.rev)?left:right;
 if(left&&right&&left.rev===right.rev){
  if(left.off&&right.off){
   if(left.conflict!==right.conflict)return left.conflict?right:left;
   return (left.stop||'')>(right.stop||'')?left:right;
  }
  if(left.off||right.off)return left.off?left:right;
  if(left.uid!==right.uid)return {rev:latest.rev,off:true,conflict:true};
 }
 if(latest.off)return latest;
 const older=latest===left?right:left;
 // A stale client may send a larger number without ever seeing this stop.
 if(older?.off&&(!latest.after||latest.rev===older.rev+1&&latest.after!==(older.stop||String(older.rev))))return {rev:latest.rev,off:true};
 const days={},sources=[left,right].filter(x=>x&&x.rev===latest.rev&&x.uid===latest.uid);
 const dates=[...new Set(sources.flatMap(x=>Object.keys(x.days)))].filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)&&k>=from&&k<=today).sort().slice(-28);
 for(const date of dates){
  const rows=sources.map(x=>x.days[date]).filter(validDay);
  if(!rows.length)continue;
  const order=(x,y)=>{const a=JSON.stringify(x),b=JSON.stringify(y);return a===b?0:a<b?-1:1};
  const first=rows.slice().sort((x,y)=>x.first-y.first||order([x.original,x.capacity,x.initialCount,x.importedChanges],[y.original,y.capacity,y.initialCount,y.importedChanges]))[0];
  const last=rows.slice().sort((x,y)=>y.last-x.last||order([x.route,x.currentCapacity,x.importedDone],[y.route,y.currentCapacity,y.importedDone]))[0];
  // A newer explicit undo beats a completion. An unchanged block never clears another device's mark.
  const comparable=rows.filter(r=>JSON.stringify(r.route)===JSON.stringify(last.route));
  const marks=last.marks.map((_,i)=>comparable.map(r=>r.marks[i]).sort((x,y)=>Math.abs(y)-Math.abs(x)||x-y)[0]);
  const edits=[...new Set(rows.flatMap(r=>r.edits))].sort((x,y)=>x-y).slice(-64);
  days[date]={first:first.first,original:first.original,capacity:first.capacity,last:last.last,route:last.route,currentCapacity:last.currentCapacity,marks,edits};
  if(validInt(first.initialCount))days[date].initialCount=first.initialCount;
  if(validInt(first.importedChanges))days[date].importedChanges=first.importedChanges;
  if(!last.last&&validInt(last.importedDone))days[date].importedDone=last.importedDone;
 }
 return {rev:latest.rev,uid:latest.uid,days,...(latest.after?{after:latest.after}:{})};
}
function driveMerge(base,left,right,path='estudos'){
 // Immutable external references and their undo tombstones form an independent ledger.
 if(path==='declaredScores'){
  const rows=new Map();
  for(const a of [...(base||[]),...(left||[]),...(right||[])]){
   if(!a||typeof a.id!=='string'||rows.has(a.id)&&!equalStudy(rows.get(a.id),a))throw pendingAgain('Correções declaradas divergentes. Cópias preservadas.');
   rows.set(a.id,a)
  }
  return [...rows.values()].sort((a,b)=>a.id.localeCompare(b.id))
 }
 if(path==='estudos'&&[base,left,right].some(x=>x?.declaredScores)){
  const strip=x=>{if(!x)return x;const {declaredScores,...rest}=x;return rest};
  const declaredScores=driveMerge(base?.declaredScores,left?.declaredScores,right?.declaredScores,'declaredScores');
  return {...driveMerge(strip(base),strip(left),strip(right)),declaredScores}
 }
 // Append-only decisions. Undo cancels only suspensions seen by its author.
 if(path==='scoreActions'){
  const actions=new Map();
  for(const a of [...(base||[]),...(left||[]),...(right||[])]){
   if(actions.has(a.id)&&!equalStudy(actions.get(a.id),a))throw Error('Histórico de revisão divergente.');
   actions.set(a.id,a)
  }
  return [...actions.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
 }
 if(path==='estudos'&&[base,left,right].some(x=>x?.scoreActions)){
  const strip=x=>{if(!x)return x;const {scoreActions,...rest}=x;return rest};
  const scoreActions=driveMerge(base?.scoreActions,left?.scoreActions,right?.scoreActions,'scoreActions');
  return {...driveMerge(strip(base),strip(left),strip(right)),scoreActions}
 }
 // A first Drive link may have no shared revision. Only accept a strictly
 // additive paused timer when every other field on both copies is identical.
 if(path==='estudos'&&base?.plans?.length===1&&base.plans[0].setupOnly&&!base.topics?.length&&left?.plans&&right?.plans&&!left.freeTimer&&!right.freeTimer){
  for(const [withPause,other] of [[left,right],[right,left]]){
   const timers=withPause.plans.filter(p=>p.timer);
   if(timers.length!==1||other.plans.some(p=>p.timer))continue;
   const owner=timers[0],t=owner.timer;
   if(t.since||!(t.ms>0)||!t.sessionId||!owner.ids.includes(t.id)||owner.focusHistory?.some(f=>f.sessionId===t.sessionId))continue;
   const stripped={...withPause,plans:withPause.plans.map(({timer,...p})=>p)};
   if(Object.keys(stripped).length===Object.keys(other).length&&Object.keys(stripped).every(k=>Object.hasOwn(other,k)&&equalStudy(stripped[k],other[k])))return withPause;
  }
 }
 // Keep panel edits out of the ordinary conflict checks, including rename and archive.
 if(path==='estudos'&&[base,left,right].some(s=>s?.plans?.some(p=>p.mentor28!==undefined))){
  const origin=new Map();
  function strip(s){
   if(!s?.plans)return s;
   return {...s,plans:s.plans.map(p=>{const {mentor28,...rest}=p;origin.set(rest,p);return rest})};
  }
  const l=strip(left),r=strip(right),result=driveMerge(strip(base),l,r);
  // Archiving the last goal can insert a temporary setup slot ahead of every plan.
  const aligned=(s,i)=>{
   if(!s?.plans)return;
   const delta=s.plans.length-result.plans.length;
   const shift=delta>0&&s.plans[0]?.setupOnly?1:delta<0&&result.plans[0]?.setupOnly?-1:0;
   return s.plans[i+shift];
  };
  result.plans=result.plans.map((p,i)=>{
   const x=aligned(l,i),y=aligned(r,i),prior=aligned(base,i),source=origin.get(p);
   const compatible=x&&y&&(!p.setupOnly)&&(
    x.name===y.name&&equalStudy(x.ids,y.ids)||
    prior&&!prior.setupOnly&&prior.ids.length&&[x,y].every(q=>{
     const ids=new Set(q.ids);return !q.setupOnly&&prior.ids.every(id=>ids.has(id));
    }));
   const a=compatible?origin.get(x):source,b=compatible?origin.get(y):null;
   if(!a?.mentor28&&!b?.mentor28)return p;
   try{
    const report=mergeMentor28(a?.mentor28,b?.mentor28);
    return report?{...p,mentor28:report}:p;
   }catch{return p}
  });
  return result;
 }

 // Active is a UI cursor, not a study record. Resolve it after plans have been merged.
 if(path==='estudos'&&left?.plans&&right?.plans){
  const {active:la,...l}=left,{active:ra,...r}=right,{active:ba,...b}=base||{};
  const result=driveMerge(b,l,r,'estudos.data');
  const samePlan=(a,b)=>a&&b&&a.name===b.name&&equalStudy(a.ids,b.ids);
  const lp=left.plans[la],rp=right.plans[ra],bp=base?.plans?.[ba];
  const chosen=samePlan(lp,bp)&&!samePlan(rp,bp)?rp:lp;
  const matches=result.plans.map((p,i)=>samePlan(p,chosen)?i:-1).filter(i=>i>=0);
  const byName=result.plans.map((p,i)=>p.name===chosen?.name?i:-1).filter(i=>i>=0);
  result.active=matches.length===1?matches[0]:byName.length===1?byName[0]:result.plans[la]?la:0;
  return result;
 }
 // Optional append-only collections may have been created independently on two devices.
 if(base===undefined&&Array.isArray(left)&&Array.isArray(right)&&/\.(notes|myQuestions|myPairs|quizHistory|focusHistory|freeFocusHistory)$/.test(path))base=[];
 if(equalStudy(left,right)||equalStudy(base,right))return left;
 if(equalStudy(base,left))return right;
 if(/\.materials\.[tg]:/.test(path)&&left&&right)throw Error('Duas edições no mesmo material. Confira as duas versões.');
 if(/\.resumePoints\.t:/.test(path))throw Error('Duas edições no mesmo ponto de retomada. Confira as duas versões.');
 if(path.endsWith('.reviewDays')&&[base,left,right].every(v=>v===undefined||Array.isArray(v))){
  const key=r=>JSON.stringify([r.id,r.day]),before=new Set((base||[]).map(key)),local=new Set((left||[]).map(key)),remote=new Set((right||[]).map(key));
  // Join new days, but honor removals relative to the base (including an explicit restore).
  const days=new Map();
  for(const r of [...(left||[]),...(right||[])]){const k=key(r);if(!before.has(k)||local.has(k)&&remote.has(k))days.set(k,{id:r.id,day:r.day})}
  return [...days.values()].sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:a.id<b.id?-1:a.id>b.id?1:0)
 }
 if([base,left,right].every(Array.isArray)){
  // Existing slots merge recursively only when their identity/order stays stable.
  const identity=x=>x&&typeof x==='object'?(path.endsWith('.logs')?JSON.stringify([x.id,x.time]):path.endsWith('.focusHistory')?(x.manualId?'manual:'+x.manualId:JSON.stringify([x.id,x.ended])):path.endsWith('.cards')?JSON.stringify([x.id,x.q]):x.id??x.name??null):x;
  const stable=a=>a.length>=base.length&&base.every((v,i)=>identity(v)===identity(a[i]));
  if(stable(left)&&stable(right)){
   const result=base.map((v,i)=>driveMerge(v,left[i],right[i],path+'['+i+']'));
   const extra=left.slice(base.length),incoming=right.slice(base.length);
   if(!incoming.length)return result.concat(extra);
   // The same question event can arrive with JSON fields in a different order.
   const eventKey=item=>path.endsWith('.logs')&&item?JSON.stringify(Object.keys(item).sort().map(k=>[k,item[k]])):JSON.stringify(item);
   const exact=new Set(extra.map(eventKey));
   const sessionIds=new Set(path.endsWith('.focusHistory')?extra.map(x=>x.sessionId).filter(Boolean):[]);
   const manualIds=new Set(path.endsWith('.focusHistory')?extra.map(x=>x.manualId).filter(Boolean):[]);
   const cards=path.endsWith('.cards'),uniqueIds=!/\.(cards|logs|focusHistory)$/.test(path);
   const ankiKeys=new Set(cards?extra.map(item=>item?.ankiKey):[]);
   const ids=new Set(uniqueIds?extra.map(item=>item?.id):[]);
   for(const item of incoming){
    const key=eventKey(item);
    if(exact.has(key))continue;
    if(path.endsWith('.focusHistory')&&item?.sessionId){
     if(sessionIds.has(item.sessionId))throw Error('Conflito em '+path+'.sessionId');
     sessionIds.add(item.sessionId);
    }
    if(path.endsWith('.focusHistory')&&item?.manualId&&manualIds.has(item.manualId))throw Error('Registro de tempo divergente; as duas versões foram preservadas.');
    if(cards&&item?.ankiKey&&ankiKeys.has(item.ankiKey))throw Error('Importações simultâneas do mesmo cartão. Sincronize os lotes em um aparelho por vez.');
    if(uniqueIds&&item?.id&&ids.has(item.id))throw Error('Conflito em '+path);
     if(path.endsWith('.plans')&&typeof item?.name==='string'&&[...result,...extra].some(p=>String(p.name).trim().toLocaleLowerCase('pt-BR')===item.name.trim().toLocaleLowerCase('pt-BR')))throw Error('Objetivos de mesmo nome criados em aparelhos diferentes. As duas versões foram preservadas; confira os objetivos antes de sincronizar.');
    extra.push(item);
    if(path.endsWith('.focusHistory')&&item?.manualId)manualIds.add(item.manualId);
    exact.add(key);
    if(cards&&item?.ankiKey)ankiKeys.add(item.ankiKey);
    if(uniqueIds&&item?.id)ids.add(item.id);
   }
   return result.concat(extra);
  }
 }
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 if(record(left)&&record(right)&&(record(base)||base===undefined)){
  const obj=Object.create(null);
  for(const k of new Set([...Object.keys(left),...Object.keys(right)])){
   if(['__proto__','prototype','constructor'].includes(k))throw Error('Campo inválido');
   const v=driveMerge(base?.[k],left[k],right[k],path+'.'+k);if(v!==undefined)obj[k]=v;
  }
  return obj;
 }
 throw Error('Alterações incompatíveis em '+path+'. As duas versões foram preservadas.');
}
 function canonicalFocusOrder(rows){
  if(!Array.isArray(rows))return rows;
  const id=f=>f?.sessionId?'s:'+f.sessionId:f?.manualId?'m:'+f.manualId:JSON.stringify([f?.id,f?.ended]);
  if(new Set(rows.map(id)).size!==rows.length)return rows;
  return rows.slice().sort((a,b)=>a.ended-b.ended||id(a).localeCompare(id(b),'en'))
 }
 function mergeCloudHistory(base,local,remote,hasCommonBase=true){
  // Bank-only: a rolling agenda is partly derived, but completed/started
  // blocks, recovery queues and prior offers are NOT disposable. Never merge
  // two arbitrary generated slot arrays by position or concatenate their
  // future suggestions. Keep an intact route plus only proven state.
  const weekMerge=(b,l,r,plans)=>{
   const same=equalStudy;
   const fail=reason=>{throw Error('Conflito em estudos.data.plans.week.'+reason)};
   const atom=(prior,a,z,reason)=>same(a,z)?a:same(prior,a)?z:same(prior,z)?a:fail(reason);
   const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00Z'))&&new Date(d+'T12:00Z').toISOString().slice(0,10)===d;
   const object=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
   const slots=['id','min','done','discursive','mixed','review','reviewReason','overdueReview','recovered','requested','resumed','automatic','activity','distribution','catchUp','partId'];
   const validSlot=s=>object(s,slots)&&plans[0].ids.includes(s.id)&&Number.isFinite(s.min)&&s.min>0&&typeof s.done==='boolean';
   const validWeek=w=>object(w,['start','sig','days','offers','backlog'])&&date(w.start)&&typeof w.sig==='string'&&
    Array.isArray(w.days)&&w.days.length===7&&w.days.every((d,i)=>object(d,['date','slots'])&&
    d.date===new Date(Date.parse(w.start+'T12:00Z')+i*86400000).toISOString().slice(0,10)&&Array.isArray(d.slots)&&d.slots.every(validSlot));
   if(![l,r].every(validWeek)||b&&!validWeek(b))fail('schema');
   // Past offers are dated planning evidence, not interchangeable study
   // records. A same-date incompatible edit remains a conflict; unique
   // additions may be joined only when neither side removed prior dates.
   const mergeOffers=()=>{
    const values=[b,l,r].map(w=>w?.offers);
    if(same(values[1],values[2])||same(values[0],values[1])||same(values[0],values[2]))return atom(...values,'offers');
    if(values.some(v=>v!==undefined&&!Array.isArray(v)))fail('offers');
    const lists=values.map(v=>v||[]),maps=lists.map(rows=>new Map(rows.map(d=>[d.date,d])));
    if(lists.some((rows,i)=>maps[i].size!==rows.length||rows.some(d=>!object(d,['date','slots'])||!date(d.date)||!Array.isArray(d.slots)||
       d.slots.some(s=>!object(s,['id','min','catchUp'])||!plans[0].ids.includes(s.id)||!Number.isFinite(s.min)))))fail('offers');
    const [prior,a,z]=maps;
    if([...prior].some(([k,v])=>!a.has(k)||!z.has(k)||!same(a.get(k),v)||!same(z.get(k),v)))fail('offers');
    for(const [k,v] of a)if(z.has(k)&&!same(v,z.get(k)))fail('offers');
    const rows=[...new Map([...a,...z]).values()].sort((x,y)=>x.date.localeCompare(y.date));
    if(rows.length>13||rows.some(d=>d.date>=(l.start>r.start?l.start:r.start)))fail('offers');
    return rows
   };
   const shape=w=>w.days.map(d=>({date:d.date,slots:d.slots.map(({done,partId,...s})=>s)}));
   const bs=b&&shape(b),ls=shape(l),rs=shape(r);
   // A timer is durable session state, not a week input. Unbound timers
   // impose no route constraint. Only currently live branch references
   // constrain the result; a base-only timer is historical merge evidence.
   const key=s=>JSON.stringify([s.id,s.min,!!s.review,!!s.mixed,!!s.discursive,!!s.recovered,...(s.activity?[s.activity]:[])]);
   const references=[];
   for(const [i,w] of [[1,l],[2,r]]){
    const t=plans[i].timer,ref=t?.block;if(!ref)continue;
    const slot=w.days.find(d=>d.date===t.date)?.slots[ref.index];
    if(!Number.isSafeInteger(ref.index)||ref.index<0||ref.sig!==w.sig||!slot||slot.id!==t.id||key(slot)!==ref.key)fail('timer');
    references.push({t,slot});
   }
   const preserves=w=>references.every(({t,slot})=>t.block.sig===w.sig&&same(Object.keys(slot).sort().map(k=>[k,slot[k]]),Object.entries(w.days.find(d=>d.date===t.date)?.slots[t.block.index]||{}).sort(([a],[b])=>a<b?-1:a>b?1:0)));
   const choose=routes=>{
    const candidates=routes.filter(preserves);
    if(!candidates.length)fail('timer');
    const rank=w=>JSON.stringify([w.start,w.sig,w.days]);
    return candidates.sort((a,z)=>rank(a)<rank(z)?-1:rank(a)>rank(z)?1:0).at(-1)
   };
   let route,backlog;
   // Exact same route on all three copies: marks and partial-block IDs are
   // merged three-way on the same slot, never by topic alone.
   if(b&&same(bs,ls)&&same(bs,rs)){
    backlog=atom(b.backlog,l.backlog,r.backlog,'backlog');
    const days=l.days.map((d,i)=>({date:d.date,slots:d.slots.map((x,j)=>{
     const a=b.days[i].slots[j],z=r.days[i].slots[j];
     const identical=ls[i].slots.filter(s=>same(s,ls[i].slots[j])).length===1;
     if(!identical&&(!same(a,x)||!same(a,z)))fail('protected.protected-shape-ambiguous');
     const done=atom(a.done,x.done,z.done,'protected'),partId=atom(a.partId,x.partId,z.partId,'protected.distinct-partial-identities');
     return {...ls[i].slots[j],done,...(partId===undefined?{}:{partId})}
    })}));
    // Signatures summarize derived inputs; neither timestamp nor device is a
    // winner. Keep a deterministic signature; weekly() checks its inputs.
    route=choose([l,r].map(w=>({...w,days})))
   }else{
    if([b,l,r].filter(Boolean).some(w=>!w.sig.startsWith('["week23-revisoes",')))fail('schema');
    // Protect every block marked done, explicitly requested, recovered,
    // resumed by the student, partially worked, or evidenced by real focus
    // in any of the three plans. Distinct future *suggestions* are derived.
    const protectedRows=w=>w.days.flatMap(d=>d.slots.filter(s=>s.done||s.partId||s.requested||s.recovered||s.resumed&&!s.automatic||
     plans.some(p=>(p.focusHistory||[]).some(f=>f.id===s.id&&(!f.date||f.date===d.date)))).map(s=>[d.date,s]));
    let routes=[l,r];
    if(!same(protectedRows(l),protectedRows(r))){
     // Narrow proof: the route may differ in unstarted suggestions, while
     // an independently marked slot still has a unique exact shape in all
     // three agendas. Reconcile only its flags, never move or add a slot.
     // Explicit requests/recoveries and real competing partIds stay protected.
     if(!b)fail('protected.protected-shape-absent');
     const slotShape=({done,partId,...s})=>s;
     const locate=(w,date,s)=>w.days.find(d=>d.date===date)?.slots.filter(x=>same(slotShape(x),slotShape(s)))||[];
     const changes=new Map();
     for(const [date,s] of [b,l,r].flatMap(protectedRows)){
      const rows=[b,l,r].map(w=>locate(w,date,s));
      if(rows.some(matches=>!matches.length))fail('protected.protected-shape-absent');
      if(rows.some(matches=>matches.length!==1))fail('protected.protected-shape-ambiguous');
      const [a,x,z]=rows.map(matches=>matches[0]);
      const done=atom(a.done,x.done,z.done,'protected'),partId=atom(a.partId,x.partId,z.partId,'protected.distinct-partial-identities');
      changes.set(JSON.stringify([date,slotShape(s)]),{done,partId})
     }
     routes=[l,r].map(w=>({...w,days:w.days.map(d=>({...d,slots:d.slots.map(s=>{
      const change=changes.get(JSON.stringify([d.date,slotShape(s)]));
      if(!change)return s;
      return {...slotShape(s),done:change.done,...(change.partId===undefined?{}:{partId:change.partId})}
     })}))}));
     if(!same(protectedRows(routes[0]),protectedRows(routes[1])))fail('protected.protected-shape-ambiguous');
    }else if(!b&&protectedRows(l).length)fail('protected.protected-shape-absent');
    if(!same(l.backlog,r.backlog)||!b&&l.backlog?.length)fail('backlog');
    backlog=l.backlog;
    // Prefer the later rolling date; retain only a single proven route.
    route=choose(routes)
   }
   const offers=mergeOffers();
   const out={start:route.start,sig:route.sig,days:route.days};
   if(offers!==undefined)out.offers=offers;
   if(backlog!==undefined)out.backlog=backlog;
   return out
  };
  if(hasCommonBase)for(const [i,b] of (base?.plans||[]).entries()){
   const l=local.plans[i],r=remote.plans[i];
   if(!l||!r||b.name!==l.name||b.name!==r.name||!equalStudy(b.ids,l.ids)||!equalStudy(b.ids,r.ids))continue;
   if(equalStudy(l.week,r.week)||equalStudy(b.week,l.week)||equalStudy(b.week,r.week))continue;
   // A real shared base can predate the first generated agenda; only two
   // untouched initial routes then qualify. Never infer a deleted agenda.
   if(!l.week||!r.week)continue;
   const week=weekMerge(b.week,l.week,r.week,[b,l,r]);
   l.week=week;r.week=week
  }
  // trialQuizDays is a date set. quizPick appends once per day; activity
  // reads membership. Distinct valid dates never compete. A real common
  // base and retention of every prior date are required; do not infer deletions.
  const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00Z'))&&new Date(d+'T12:00Z').toISOString().slice(0,10)===d;
  if(hasCommonBase)for(const [i,b] of (base?.plans||[]).entries()){
   const l=local.plans[i],r=remote.plans[i];
   if(!l||!r||b.name!==l.name||b.name!==r.name||!equalStudy(b.ids,l.ids)||!equalStudy(b.ids,r.ids))continue;
   if(equalStudy(l.trialQuizDays,r.trialQuizDays)||equalStudy(b.trialQuizDays,l.trialQuizDays)||equalStudy(b.trialQuizDays,r.trialQuizDays))continue;
   const days=[b,l,r].map(p=>p.trialQuizDays===undefined?[]:p.trialQuizDays);
   if(!days.every(a=>Array.isArray(a)&&a.every(validDay)&&new Set(a).size===a.length))continue;
   if(!days[0].every(d=>days[1].includes(d)&&days[2].includes(d)))continue;
   const merged=[...new Set([...days[0],...days[1],...days[2]])].sort();
   l.trialQuizDays=merged;r.trialQuizDays=merged;
  }
  // Logs with unchanged base rows and unique immutable identities can be
  // aligned despite reordering. Never infer an edit, deletion or duplicate.
  if(hasCommonBase&&[base?.logs,local.logs,remote.logs].every(Array.isArray)&&
   !equalStudy(local.logs,remote.logs)&&!equalStudy(base.logs,local.logs)&&!equalStudy(base.logs,remote.logs)){
   const key=x=>x?.eventId?'e:'+x.eventId:JSON.stringify([x?.id,x?.time]);
   const rowEqual=(a,b)=>equalStudy(Object.keys(a).sort().map(k=>[k,a[k]]),Object.keys(b).sort().map(k=>[k,b[k]]));
   const lists=[base.logs,local.logs,remote.logs],maps=lists.map(rows=>new Map(rows.map(row=>[key(row),row])));
   const [prior,left,right]=maps;
   if(maps.every((m,i)=>m.size===lists[i].length)&&[...prior].every(([k,v])=>left.has(k)&&right.has(k)&&rowEqual(v,left.get(k))&&rowEqual(v,right.get(k)))){
    for(const [k,v] of left)if(right.has(k)&&!rowEqual(v,right.get(k)))throw Error('Conflito em estudos.data.logs.eventId');
    const extras=new Map([...left,...right].filter(([k])=>!prior.has(k)));
    const merged=[...base.logs,...[...extras].sort((a,b)=>a[1].time-b[1].time||a[0].localeCompare(b[0],'en')).map(([,v])=>v)];
    local.logs=merged;remote.logs=merged;
   }
  }
  for(const x of [base,local,remote])for(const p of x?.plans||[])if(p.focusHistory)p.focusHistory=canonicalFocusOrder(p.focusHistory);
  // Keep the common base as a prefix for the existing append-only merge, even
  // if an offline session completed earlier than a session in that base.
  const identity=f=>f?.sessionId?'s:'+f.sessionId:f?.manualId?'m:'+f.manualId:JSON.stringify([f?.id,f?.ended]);
  for(const [i,b] of (base?.plans||[]).entries()){
   if(!b.focusHistory?.length)continue;
   const ids=new Set(b.focusHistory.map(identity));if(ids.size!==b.focusHistory.length)continue;
   for(const p of [local.plans[i],remote.plans[i]]){
    if(!p||p.name!==b.name||!p.focusHistory)continue;
    const map=new Map(p.focusHistory.map(f=>[identity(f),f]));
    if(map.size!==p.focusHistory.length||b.focusHistory.some(f=>!map.has(identity(f))||!equalStudy(f,map.get(identity(f)))))continue;
    p.focusHistory=[...b.focusHistory.map(f=>map.get(identity(f))),...p.focusHistory.filter(f=>!ids.has(identity(f)))];
   }
  }
  // Quiz rounds are appended by the UI, not mutated. Competing changes to
  // existing positional rows cannot prove identity; never fabricate a hybrid.
  if(hasCommonBase)for(const [i,b] of (base?.plans||[]).entries()){
   const l=local.plans[i],r=remote.plans[i];
   if(!l||!r||b.name!==l.name||b.name!==r.name||!equalStudy(b.ids,l.ids)||!equalStudy(b.ids,r.ids))continue;
   const [a,x,z]=[b,l,r].map(p=>p.quizHistory);
   if(equalStudy(x,z)||equalStudy(a,x)||equalStudy(a,z))continue;
   const prev=a??[],left=x??[],right=z??[],prefix=(p,q)=>Array.isArray(p)&&Array.isArray(q)&&p.length<=q.length&&p.every((v,j)=>equalStudy(v,q[j]));
   if(!prefix(prev,left)||!prefix(prev,right))throw Error('Conflito em estudos.data.plans.quizHistory.nonappend');
  }
  // Guard the independent ledger before the generic Drive merge; its legacy
  // pendingAgain handler is not visible in the worker. True collisions are
  // not recoverable by guessing which correction to retain.
  const declared=new Map();
  for(const x of [base,local,remote])for(const row of x?.declaredScores||[]){
   if(declared.has(row.id)&&!equalStudy(declared.get(row.id),row))throw Error('Conflito em estudos.data.declaredScores');
   declared.set(row.id,row)
  }
  // Identical heavy collections cannot participate in a three-way conflict.
  // Skip recursive comparisons only on byte-equivalent JSON.
  const common={};
  for(const k of ['cards','ankiMedia']){
   if(!base?.[k]||!equalStudy(base[k],local[k])||!equalStudy(base[k],remote[k]))continue;
   common[k]=local[k];
   const placeholder=Array.isArray(local[k])?[]:{};
   base={...base,[k]:placeholder};local={...local,[k]:placeholder};remote={...remote,[k]:placeholder}
  }
  const merged=Object.assign(driveMerge(base,local,remote),common);
  for(const p of merged.plans)if(p.focusHistory)p.focusHistory=canonicalFocusOrder(p.focusHistory);
  return merged
 }
 function combineFailure(error,phase='merge'){
  const message=String(error?.message||'');
  const fields=['trialQuizDays','quizHistory','quizExposures','declaredScores','declaredReceipts','scoreActions','logs','cards','ankiMedia','myQuestions','myPairs','reviewDays','studyReviewDays','theoryDays','focusHistory','freeFocusHistory','timer','freeTimer','stages','externalMocks','notes','materials','readingMaterials','resumePoints','week','mentor28','edital','ids','topics','plans','active','name','localIds','weights','ref','own','setupOnly','archived','officialATRFB','discardedTimers','mentor','dayChange','hiddenLessons','hideCourseSuggestions','restDays','post26','priorityConfig','practiceOnly','incidence','minimums','studyGoalMinutes','capacity','studyReviewDeferrals','sessionChecks','journey','journeyClosed','unknown','examWeights','examRules','ankiGroups','ankiPaths','seenStarters','trialOwner','onboarded','mentor28Reports'];
  let field='unknown';
  if(phase==='merge'){
   const raw=/estudos(?:\.data)?((?:\.[A-Za-z][A-Za-z0-9]*|\[\d+\])*)/.exec(message)?.[1]||'';
   const parts=raw.match(/[A-Za-z][A-Za-z0-9]*/g)||[];
   if(parts[0]==='plans'&&fields.includes(parts[1]))field=parts[1];
   else if(fields.includes(parts[0]))field=parts[0];
   if(message==='different')return {phase:'base',field:'plans'};
   if(message==='timer')return {phase:'merge',field:'timer'};
   if(message==='pendingAgain is not defined')field='declaredScores';
   if(message==='Histórico de revisão divergente.')field='scoreActions';
   if(message.startsWith('Duas edições no mesmo material.'))field='materials';
   if(message.startsWith('Duas edições no mesmo ponto de retomada.'))field='resumePoints';
   if(message.startsWith('Importações simultâneas do mesmo cartão.'))field='cards';
   if(message.startsWith('Objetivos de mesmo nome'))field='plans';
  }else if(phase==='validate'){
   if(message.includes('tempo')||message.includes('sessão')||message.includes('Cronômetro'))field='focusHistory';
   else if(message.includes('simulado'))field='externalMocks';
   else if(message.includes('exposição'))field='quizExposures';
   else if(message.includes('revisões'))field='reviewDays';
   else if(message.includes('retomada'))field='resumePoints';
  }
  const weekReason=phase==='merge'&&field==='week'?/^Conflito em estudos\.data\.plans\.week\.(schema|timer|offers|backlog|protected)(?:\.(protected-shape-absent|protected-shape-ambiguous|distinct-partial-identities))?$/.exec(message):null;
  return {phase:phase==='validate'?'validate':'merge',field,...(weekReason?{weekBlock:weekReason[1]}:{}),...(weekReason?.[2]?{weekDetail:weekReason[2]}:{})}
 }
 function auditCloudConflicts(base,local,remote){
  if(!base||!local||!remote)return {auditStatus:'no-base',independentFields:[],weekFacts:[],integrityFlags:[]};
  const clone=x=>structuredClone(x),same=equalStudy,both=(b,l,r)=>!same(l,r)&&!same(b,l)&&!same(b,r);
 const allowedRoot=['topics','plans','active','logs','cards','ankiMedia','reviewDays','notes','myQuestions','myPairs','freeTimer','freeFocusHistory','declaredScores','scoreActions','onboarded','mentor28Reports'];
 const allowedPlan=['name','ids','localIds','weights','ref','own','setupOnly','archived','officialATRFB','edital','stages','declaredReceipts','focusHistory','timer','discardedTimers','trialQuizDays','quizHistory','quizExposures','externalMocks','readingMaterials','materials','resumePoints','mentor28','mentor','dayChange','hiddenLessons','hideCourseSuggestions','ankiGroups','ankiPaths','seenStarters','trialOwner','week','restDays','post26','priorityConfig','practiceOnly','incidence','minimums','studyGoalMinutes','capacity','studyReviewDeferrals','studyReviewDays','theoryDays','sessionChecks','journey','journeyClosed','unknown','examWeights','examRules'];

  const categories=new Set(),weekFacts=new Set(),integrityFlags=new Set();
  const probe=(name,b,l,r)=>{
   try{mergeCloudHistory(clone(b),clone(l),clone(r),true)}catch{categories.add(name)}
  };
  const projectRoot=(x,k)=>({plans:[],active:0,topics:[],logs:[],cards:[],[k]:x[k]});
  for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){
   if(k==='plans'||k==='active'||!both(base[k],local[k],remote[k]))continue;
   probe(allowedRoot.includes(k)?k:'root-other',...[base,local,remote].map(x=>projectRoot(x,k)));
  }
  if(base.plans.length!==local.plans.length||base.plans.length!==remote.plans.length)categories.add('plan-structure');
  // The full merge remains authoritative. These probes only isolate independent
  // fields from an already failed full merge; no projected results are applied.
  for(const [i,p] of base.plans.entries()){
   const l=local.plans[i],r=remote.plans[i];
   if(!l||!r||p.name!==l.name||p.name!==r.name||!same(p.ids,l.ids)||!same(p.ids,r.ids)){categories.add('plan-identity');continue}
   for(const k of new Set([...Object.keys(p),...Object.keys(l),...Object.keys(r)])){
    if(k==='name'||k==='ids'||!both(p[k],l[k],r[k]))continue;
    const project=q=>({topics:[],logs:[],cards:[],active:0,plans:[{name:p.name,ids:p.ids,[k]:q[k],...(k==='week'?{timer:q.timer,focusHistory:q.focusHistory}:{})}]});
    probe(allowedPlan.includes(k)?k:'plan-other',...[p,l,r].map(project));
   }
   if([p,l,r].some(q=>(q.focusHistory||[]).some(f=>!f.date)))integrityFlags.add('legacy-focus-without-date');
   const [a,x,z]=[p,l,r].map(q=>q.quizHistory||[]),prefix=(b,c)=>Array.isArray(b)&&Array.isArray(c)&&b.length<=c.length&&b.every((v,j)=>same(v,c[j]));
   if(both(a,x,z)){
    if(!prefix(a,x)||!prefix(a,z))integrityFlags.add('quiz-history-nonappend');
    else if(!prefix(x,z)&&!prefix(z,x))integrityFlags.add('quiz-history-competing-suffixes')
   }
   const [b,u,v]=[p,l,r].map(q=>q.week);
   if(!both(b,u,v))continue;
   if(!b||!u||!v){weekFacts.add('protected-shape-absent');continue}
   if(![b,u,v].every(w=>Array.isArray(w.days)&&w.days.every(d=>Array.isArray(d.slots))))continue;
   const shape=({done,partId,...s})=>s,protectedRow=(s,d)=>s.done||s.partId||s.requested||s.recovered||s.resumed&&!s.automatic||[p,l,r].some(q=>(q.focusHistory||[]).some(f=>f.id===s.id&&(!f.date||f.date===d.date)));
   for(const w of [b,u,v])for(const d of w.days)for(const s of d.slots){
    if(!protectedRow(s,d))continue;
    const matches=[b,u,v].map(q=>q.days.find(day=>day.date===d.date)?.slots.filter(t=>same(shape(t),shape(s)))||[]);
    if(matches.some(m=>!m.length)){weekFacts.add('protected-shape-absent');continue}
    if(matches.some(m=>m.length!==1)){weekFacts.add('protected-shape-ambiguous');continue}
    const [a,x,z]=matches.map(m=>m[0]);
    if(both(a.partId,x.partId,z.partId))weekFacts.add('distinct-partial-identities');
    else if(x.done!==z.done||x.partId!==z.partId)weekFacts.add('unique-flag-delta');
   }
  }
  return {auditStatus:'independent-only-full-merge-blocked',independentFields:[...categories].sort(),weekFacts:[...weekFacts].sort(),integrityFlags:[...integrityFlags].sort()}
 }
