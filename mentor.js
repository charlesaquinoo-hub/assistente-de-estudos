'use strict';
function settleSegments(t,now,desired=elapsed(t,now)){
 const by={...(t.dailyMs||{})};
 if(!t.dailyMs&&t.ms)by[t.date||dayKey(new Date(now))]=t.ms;
 let start=t.since;
 while(start&&start<now){
  const d=new Date(start),day=dayKey(d);
  d.setHours(24,0,0,0);
  const end=Math.min(now,d.getTime());
  by[day]=(by[day]||0)+end-start;start=end;
 }
 let diff=desired-Object.values(by).reduce((a,b)=>a+b,0);
 if(diff>0){const day=Object.keys(by).sort().at(-1)||t.date||dayKey(new Date(now));by[day]=(by[day]||0)+diff}
 for(const day of Object.keys(by).sort().reverse()){
  if(diff>=0)break;
  const amount=Math.min(by[day],-diff);diff+=amount;by[day]-=amount;
  if(!by[day])delete by[day];
 }
 t.dailyMs=by;
}
function dailyParts(f){
 const entries=Object.entries(f.dailyMs||{});
 if(entries.length&&entries.every(([d,n])=>/^\d{4}-\d\d-\d\d$/.test(d)&&n>0)&&entries.reduce((v,[,n])=>v+n,0)===f.ms)return entries;
 return f.ms>0?[[f.date||dayKey(new Date(f.ended)),f.ms]]:[];
}
function effortSessions(p){
 const rows=[...(p.focusHistory||[])];
 if(p.timer&&p.timer.ms>0&&!timerPending(p.timer))rows.push({...p.timer,ended:Date.now(),pending:true});
 return rows.flatMap(f=>!f.dailyMs?[f]:dailyParts(f).map(([date,ms])=>({...f,date,ms})));
}

const Mentor=(()=>{
 const sum=a=>a.reduce((n,v)=>n+v,0),time=m=>Math.floor(m/60)+'h'+String(Math.round(m%60)).padStart(2,'0'),br=d=>d.split('-').reverse().join('/');
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&dayKey(localDay(s))===s;
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 // Computed per objective. No scores, synthetic sessions or estimates are persisted.
 function manualPlan(p){
  return !!p.own&&!p.officialATRFB&&
   ['Pré-edital','Cadastro manual'].includes(p.ref);
 }
 const calendarGap=(a,b)=>Math.round((Date.parse(a+'T12:00Z')-Date.parse(b+'T12:00Z'))/86400000);
function plannedSubjects(items,p){
 if(!manualPlan(p))return items;
 // Keep the general record in the collection, even after a subject gets its own topics.
 const detailed=new Set(items.filter(t=>normal(t.name)!==normal(t.subject)).map(t=>t.group));
 return items.filter(t=>!detailed.has(t.group)||normal(t.name)!==normal(t.subject));
}
 function priorities(ctx,p,now){
  const manual=manualPlan(p),today=ctx.cycle.today;
  const fair=[...ctx.weights.values()].every(w=>w.kind==='Divisão estimada');
  const general=new Set(),last=new Map(),spent=new Map(),rows=new Map(),topicLast=new Map();
  function touch(id,at){
   const g=ctx.entries.get(id)?.t.group;
   if(!g||!Number.isFinite(at)||at>now)return;
   if(at>(topicLast.get(id)||0))topicLast.set(id,at);
   if(at>(last.get(g)||0))last.set(g,at);
  }
  for(const f of p.focusHistory||[]){
   if(f.ended>now||!Number.isFinite(f.ended)||!(f.ms>0)||f.mixed||f.discursive||f.review)continue;
   spent.set(f.id,(spent.get(f.id)||0)+f.ms/60000);
   if(f.ms>=60000)touch(f.id,f.ended);
  }
  for(const l of planLogs(p))if(l.n>0)touch(l.id,l.time);
  const days=ctx.cycle.phase==='post'?calendarGap(ctx.cycle.exam,today):Infinity;
  const end=Math.max(0,Math.min(1,(120-days)/60));
  const stalled=new Set();
  if(end&&p.sessionChecks){
   const sessions=p.focusHistory||[],proof=new Map();
   for(const f of sessions){
    const mark=p.sessionChecks[f.sessionId||f.manualId];
    if(!mark?.corrected||!mark.comparable||f.review||f.mixed||f.discursive||f.ms<60000||f.ended>+now)continue;
    const age=calendarGap(today,f.date||dayKey(new Date(f.ended)));
    if(age>=0&&age<14)proof.set(f.id,Math.min(proof.get(f.id)??Infinity,f.ended));
   }
   if(proof.size)for(const x of progressWindows(ctx,planLogs(p),sessions,now)){
    if(x.stalled&&proof.has(x.entry.t.id)&&proof.get(x.entry.t.id)<x.after.last)stalled.add(x.entry.t.id);
   }
  }
  for(const [g,list] of ctx.byGroup){
   const es=list.map(t=>ctx.entries.get(t.id)),w=ctx.weights.get(g);
   const done=e=>p.stages?.[e.t.id]===2;
   const detail=es.filter(e=>normal(e.t.name)!==normal(e.t.subject));
   const available=new Set(plannedSubjects(list,p).map(t=>t.id));
   const basis=es.filter(e=>available.has(e.t.id));
   for(const e of es)if(!available.has(e.t.id))general.add(e.t.id);
   const sample=basis[0].sample;
   const weighted=!!sample&&basis.every(e=>e.sample===sample&&!e.proxy&&e.inc!==null&&!e.estimatedShare&&e.t.subject===basis[0].t.subject)&&
     Math.abs(sum(basis.map(e=>e.inc))-100)<.01;
   const coverage=weighted?sum(basis.filter(done).map(e=>e.inc))/100:basis.filter(done).length/basis.length;
   const durations=basis.filter(e=>done(e)&&spent.get(e.t.id)>=1).map(e=>spent.get(e.t.id)).sort((a,b)=>a-b);
   const unit=durations.length>=3?durations[Math.floor(durations.length/2)]:null;
   const remaining=basis.filter(e=>!done(e)).length;
   // A completed-topic median is not a credible forecast if a pending item
   // already took longer. Suppress both the estimate and the finishing bonus.
   const overrun=!!unit&&basis.some(e=>!done(e)&&spent.get(e.t.id)>unit);
   const cost=unit&&remaining&&!overrun?unit*remaining:null;
   const risk=es.some(e=>e.measuredMinimumRisk);
   const active=basis.some(e=>!done(e)||e.decision?.band==='Baixo');
   const reliable=w.kind!=='Divisão estimada'&&w.kind!=='Histórico'&&!/estimad|provis[oó]ri/i.test(w.source||'');
   // A practice gap uses only measured topics. Unknown topics don't count as errors.
   const measured=basis.filter(e=>['Alto','Médio','Baixo'].includes(e.decision?.band));
   const gap=sum(measured.map(e=>Math.max(0,e.decision.goal/100-e.performance.recentOK/e.performance.recentN)*
    (weighted?e.inc/100:1/basis.length)));
   const uncovered=1-coverage;
   const comparable=reliable&&detail.length>0&&basis.length>1;
   const opportunity=comparable&&weighted ? .35*uncovered:0;
   const need=comparable ? .65*gap+opportunity:0;
   // A missing duration cannot confer maximum efficiency. If the forecast
   // failed, retain its discount (or a stricter one) without quoting a cost.
   const efficiency=cost?Math.min(1,Math.sqrt(240/cost)):
    overrun?Math.min(.8,Math.sqrt(240/(unit*remaining))):.8;
   const holdFinish=!risk&&basis.some(e=>!done(e)&&stalled.has(e.t.id));
   const finish=comparable&&weighted&&cost&&remaining&&!holdFinish?end*.15*coverage*efficiency:0;
   const factor=1+Math.min(.30,need*efficiency*.4+finish);
   rows.set(g,{coverage,weighted,cost,overrun,efficiency,holdFinish,finish,active,risk,last:last.get(g)||0,factor,weight:w.value*factor});
  }
  const latest=Math.max(0,...last.values());
  const resume=latest>0&&calendarGap(today,dayKey(new Date(latest)))>=3&&!p.mentor?.pause;
  return {manual,fair,rows,topicLast,today,general,resume};
 }
 function rotation(ctx,minutes,phase,thirdLight=false,fourthLight=false){
  const seats=minutes.reduce((n,m)=>n+(m>0?theoryLimit(m,phase,thirdLight,fourthLight):0),0);
  const live=[...ctx.balance.rows].filter(([g,r])=>r.active&&ctx.weights.get(g).value>0);
  return {today:ctx.balance.today,interval:seats?Math.max(3,Math.ceil((ctx.balance.fair?7:14)*live.length/seats)):Infinity,
   last:new Map([...ctx.balance.rows].map(([g,r])=>[g,r.last])),topics:new Map(ctx.balance.topicLast)};
 }
 function groupRank(ctx,g,base,minutes,block){
  const b=ctx.balance,r=b.rows.get(g),rot=ctx.rotation,last=rot.last.get(g);
  const age=last?calendarGap(rot.today,dayKey(new Date(last))):Infinity;
  const overdue=Number.isFinite(rot.interval)&&age>=rot.interval;
  // A single overdue seat can be used before returning to weighted distribution.
  const turn=(r.active||r.risk)&&(b.fair||overdue)&&!rot.used;
  return {turn,age,active:r.active||r.risk,risk:r.risk,rank:base*r.factor/(block+minutes)};
 }
 function compareGroups(a,b){
  return Number(b.active)-Number(a.active)||Number(b.risk&&b.turn)-Number(a.risk&&a.turn)||
   Number(b.turn)-Number(a.turn)||(a.turn&&b.turn?b.age-a.age:0)||b.rank-a.rank||b.tie-a.tie;
 }
 function reviewBudget(minutes,date,cycle){
  const left=cycle.phase==='post'?calendarGap(cycle.exam,date):Infinity;
  const ratio=.25+.10*Math.max(0,Math.min(1,(90-left)/60));
  if(minutes<30)return 0;
  if(minutes<60)return 10;
  return Math.floor(Math.min(45,minutes*ratio,minutes-25)/5)*5;
 }
 function cycle(p,now=new Date(),days=p.restDays??1,exam=priorityConfig(p).deadline){
  const today=dayKey(now);
  // The provisional RFB objective can show the edital's announced date without
  // enabling the exam-day reset or throwing away overdue work on its old estimate.
  if(isProvisionalRfb26(p))return {phase:'pre',days,exam:'',resume:'',today,announced:base26.examDay};
  const officialRfb=isRfb26(p),label=normal([p.name,p.ref].filter(Boolean).join(' '));
  if(manualPlan(p)&&!date(exam)&&!date(p.edital?.examDay))return {phase:'pre',manual:true,days,exam:'',resume:'',today};
  const reference=!manualPlan(p)&&/\b(?:pre edital|provisorio|referencia historica|edital anterior|edital antigo|simulacao)\b/.test(label)&&!officialRfb;
  if(reference)return {phase:'pre',days,exam:'',resume:'',today,reference:true};
  const recorded=p.edital?.examDay;
  if(officialRfb&&(!date(exam)||exam==='2027-02-28'))exam=base26.examDay;
  else if(date(recorded))exam=recorded;
  if(!date(exam))return {phase:'pre',days,exam:'',resume:'',today};
  const resume=dayKey(dayPlus(localDay(exam),days+1));
  // A past date alone may be from the edital used as reference, not a completed cycle.
  if(today>exam&&!officialRfb&&!(recorded===exam&&today<resume))return {phase:'pre',days,exam:'',resume:'',today,reference:true};
  return {phase:today<exam?'post':today===exam?'exam':today<resume?'rest':'pre',days,exam,resume,today}
 }
 function phaseLabel(c){
  return c.manual?'Estudo livre':c.announced?'Pré-edital · Base provisória':({post:'Pós-edital',exam:'Dia da prova',rest:'Descanso',pre:'Pré-edital'})[c.phase]
 }
 function phaseText(c){
  if(c.manual)return 'Organize seu tempo com as matérias que cadastrou. Questões, pesos e data de prova são opcionais.';
  if(c.announced)return 'Prova prevista no edital vigente para '+br(c.announced)+'. O objetivo ainda usa o programa provisório; ele não impõe descanso ou reinício pela data antiga.';
  if(c.reference)return 'Sem prova vigente agendada. O edital anterior ou provisório serve só de referência.';
  if(!c.exam)return 'Sem prova agendada. Continue com seu objetivo atual.';
  if(c.phase==='pre')return 'A prova de '+br(c.exam)+' passou. Seu plano continua sem aquele prazo, com os mesmos assuntos e registros.';
  return 'Prova em '+br(c.exam)+' · '+(c.days?c.days+' dia'+(c.days===1?'':'s')+' de descanso':'sem dia extra de descanso')+' · pré-edital a partir de '+br(c.resume)+'. Dias livres e pausas continuam valendo.'
 }
 function cyclePanel(c){
  return '<section><p class="tag">CICLO DE ESTUDOS</p><h3>'+phaseLabel(c)+'</h3><p>'+phaseText(c)+'</p>'+
   (c.exam&&c.phase!=='pre'?'<label>Descanso após a prova, em dias<input id="restDays" type="number" min="0" step="1" required value="'+c.days+'"></label><small id="resumeHint" aria-live="polite"></small><button type="button" id="saveRest">Salvar descanso neste objetivo</button>':'')+
   (c.announced?'<small>Revise e ative o edital no objetivo atual para aplicar os novos pesos e a agenda oficial sem apagar seus estudos.</small>':c.exam?'<small>Concluir o ciclo não apaga assuntos, pendências de estudo, histórico ou cartões. A data anterior não limita a próxima semana.</small>':'')+'</section>'
 }
function correlate(previous,active){
 const norm=s=>normal(s).replace(/^lingua portuguesa$/,'portugues').replace(/^lingua inglesa$/,'ingles');
 const parse=s=>{const m=s.trim().match(/^(\d+(?:\.\d+)*)\.\s+(.+)$/);return m?{id:m[1],name:normal(m[2])}:{id:'',name:normal(s)}};
 const groups=new Map(),out=[];
 for(const t of active){
  const key=norm(t.group);if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push({...parse(t.name),t});
 }
 for(const prev of previous){
  const rows=groups.get(norm(prev.group));if(!rows)continue;
  const pieces=prev.name.split('›').map(s=>s.trim()),tail=pieces.pop(),parents=pieces.map(parse);
  const parts=tail.split(/\s+(?=\d+(?:\.\d+)*\.\s+)/).map(parse);
  if(parts.some(x=>!x.name)||parts.length>1&&parts.some(x=>!x.id))continue;
  const matches=[];
  for(let i=0;i<=rows.length-parts.length;i++){
   const first=rows[i];if(first.name!==parts[0].name)continue;
   if(!parents.length&&first.id.includes('.')&&!parts[0].id.includes('.'))continue;
   const base=first.id.split('.').slice(0,-1).join('.');
   if(parents.length&&!first.id.includes('.'))continue;
   const ancestor=first.id.split('.').slice(0,-1).map((_,k)=>first.id.split('.').slice(0,k+1).join('.'));
   if(parents.length&&(parents.length!==ancestor.length||parents.some((v,k)=>!rows.some(r=>r.id===ancestor[k]&&r.name===v.name))))continue;
   if(!parents.length&&base&&parts[0].id!==first.id)continue;
   const block=rows.slice(i,i+parts.length);
   if(!block.every((x,j)=>x.name===parts[j].name&&(!j||parts[j].id.startsWith(parts[0].id+'.')&&x.id===first.id+parts[j].id.slice(parts[0].id.length))))continue;
   if(parts.length===1&&!parents.length&&first.id!==parts[0].id&&first.name.length<14)continue;
   matches.push(block.map(x=>x.t));
  }
  if(matches.length===1)out.push({prev,block:matches[0],v:matches[0][0]});
 }
 return out;
}
function planLogs(p){
 const current=p||(typeof plan==='function'?plan():null),rows=state.logs||[];
 return current?.journey?.mode==='clean'?rows.filter(l=>l.journeyEvidence===current.journey.evidenceId):rows
}
function groupedEvidence(items,now){
 const earlier=new Set(plan().practiceOnly||[]),logs=new Map();
 if(!earlier.size)return [];
 for(const l of planLogs()){
  if(!earlier.has(l.id)||!l.fresh||!(l.n>0)||!(l.time<=+now))continue;
  const a=logs.get(l.id)||{n:0,ok:0};a.n+=l.n;a.ok+=l.ok;logs.set(l.id,a);
 }
 if(!logs.size)return [];
 return correlate(topics().filter(t=>logs.has(t.id)),items.filter(t=>!earlier.has(t.id))).map(x=>({...x,...logs.get(x.prev.id)}));
}
 // Read only. A historical record belongs to its original study block even
 // when the new syllabus splits that block into several independent topics.
 function priorEvidenceTotals(items,now){
  const unique=new Map(groupedEvidence(items,now).map(b=>[b.prev.id,b]));
  return {blocks:unique.size,n:sum([...unique.values()].map(b=>b.n)),ok:sum([...unique.values()].map(b=>b.ok))};
 }
 function priorPanel(items,now){
  const blocks=groupedEvidence(items,now);
  if(!blocks.length)return '';
  return '<section><h3>Resultados de blocos anteriores</h3>'+blocks.map(b=>'<p><b>'+esc(b.block[0].name)+'</b> · '+b.ok+'/'+b.n+' inéditas no bloco anterior. A pontuação pertence ao conjunto. Teste os subitens sem consulta antes de voltar à teoria.</p><details><summary>Ver subitens</summary>'+b.block.slice(1).map(t=>'<p>'+esc(t.name)+'</p>').join('')+'</details>').join('')+'</section>';
 }
 function observedRange(x,n){
  const value=x/n,z=1.95996398454,z2=z*z,mid=(value+z2/(2*n))/(1+z2/n);
  const radius=z*Math.sqrt(value*(1-value)/n+z2/(4*n*n))/(1+z2/n);
  return {value,lower:mid-radius,upper:mid+radius};
 }
 function decisionMatrix({relevance=null,performance=null,target=70,risk=false,prerequisite=false}={}){
  const a=performance||{},n=a.recentN||0,x=a.recentOK||0;
  const measured=n>=20&&(a.recentDates?.size||0)>=2&&!a.prior;
  const goal=Number.isFinite(target)&&target>0&&target<=100?target:70;
  let band='A medir',factor=1;
  if(measured){
   // Wilson 95% is used to avoid hard decisions from borderline samples.
   // The interval describes these exercises, not predicted exam results.
   const {value,upper,lower}=observedRange(x,n);
   band=100*upper<goal?'Baixo':100*lower>=goal&&!(a.uncertainAt>(a.checkedAt||0))?'Alto':'Médio';
   // Reuse the existing small nudge around the practice target. Weakness
   // without demonstrated relevance cannot claim extra theory by itself.
   if(relevance==='Alta'&&band==='Baixo')factor=1+Math.max(0,goal/100-value)*.5;
   if(band==='Alto')factor=1+Math.min(0,goal/100-value)*.5;
  }
  const grid={Alta:{Baixo:'Recuperação prioritária',Médio:'Aprofundamento',Alto:'Manutenção estratégica'},
   Baixa:{Baixo:'Investimento seletivo',Médio:'Revisão econômica',Alto:'Manutenção espaçada'}};
  const base=band==='A medir'?'Diagnóstico com questões inéditas':grid[relevance]?.[band]||'Verificar relevância antes de ampliar o estudo';
  const action=risk?'Proteger mínimo eliminatório':prerequisite?'Destravar conteúdo prioritário':base;
  const observed=n&&!a.prior?100*x/n:null;
  const confidence=observed===null?'sem amostra recente':!measured?'amostra inicial':
   band==='Médio'?'domínio ainda inconclusivo':'faixa sustentada pela amostra';
  return {observed,confidence,relevance:relevance||'A confirmar',band,action,goal,factor};
 }
 function evidenceLabel(d){
  if(d.observed===null)return d.confidence;
  const message=d.band==='Alto'?'Domínio sustentado. Mantenha a prática.':
   d.band==='Baixo'?'Retome os pontos que geraram erros.':
   d.observed>=d.goal?'Meta atingida nesta amostra. Confirme em outra sessão.':
   d.band==='A medir'?'Amostra inicial. Faça outra série de inéditas.':
   'Abaixo da meta nesta amostra. Corrija os erros e teste novamente.';
  return d.observed.toLocaleString('pt-BR',{maximumFractionDigits:1})+'% observados · meta '+d.goal+'% · '+message;
 }
 function moduleSignals(p,modules,byGroup,performance){
  const atRisk=new Set(),attention=new Set(),missing=new Set();
  for(const mod of modules||[]){
   const rows=mod.groups.map(g=>{
    const a=(byGroup.get(g)||[]).map(t=>performance.get(t.id)).filter(Boolean);
    return {g,n:sum(a.map(x=>x.recentN)),ok:sum(a.map(x=>x.recentOK)),
     dates:new Set(a.flatMap(x=>[...x.recentDates])).size,q:p.examWeights?.[g]?.questions};
   });
   if(!rows.length||!mod.minimum)continue;
   const threshold=mod.minimum/100;
   const representative=rows.every(r=>r.n>=20&&r.dates>=2&&Number.isFinite(r.q)&&r.q>0);
   const below=representative&&sum(rows.map(r=>r.q*r.ok/r.n))<threshold*sum(rows.map(r=>r.q));
   const partial=!representative&&rows.some(r=>r.n>=5&&r.ok/r.n<threshold);
   for(const r of rows){
    if(partial&&!r.n)missing.add(r.g);
    if(!r.n||r.ok/r.n>=threshold)continue;
    if(below&&observedRange(r.ok,r.n).upper<threshold)atRisk.add(r.g);
    else if(r.n>=5&&(partial||below))attention.add(r.g);
   }
  }
  return {atRisk,attention,missing};
 }
 function records(items,now,p){
  const m=new Map(items.map(t=>[t.id,{t,n:0,ok:0,dates:new Set(),recentDates:new Set(),last:0,recentN:0,recentOK:0}]));
  const cut=dayPlus(new Date(now),-27);cut.setHours(0,0,0,0);
  for(const l of planLogs(p)){
   const a=m.get(l.id);
   if(!a||!l.fresh||!Number.isFinite(l.time)||l.time>+now||!(l.n>0))continue;
   a.n+=l.n;a.ok+=l.ok;a.last=Math.max(a.last,l.time);a.dates.add(dayKey(new Date(l.time)));
   if(l.time>=+cut){a.recentDates.add(dayKey(new Date(l.time)));a.recentN+=l.n;a.recentOK+=l.ok;if(l.uncertain&&l.time>=(a.uncertainAt||0))a.uncertainAt=l.time;if(l.uncertain===0&&l.time>=(a.checkedAt||0))a.checkedAt=l.time}
  }
  for(const a of m.values()){
   const n=a.recentN,k=a.recentOK;
   a.action=!a.n?'Comece com questões inéditas para identificar lacunas.':!n?'Reteste com inéditas antes de decidir se precisa rever teoria.':a.dates.size===1?'Confira os erros e faça outra série em outro dia.':k<n?'Corrija os erros e teste novamente com questões diferentes.':'Varie as questões e confira o resultado em outra sessão.';
   if(a.uncertainAt>(a.checkedAt||0))a.action='Confirme os acertos inseguros. Explique a resposta antes de ler o comentário e tente uma questão diferente.';
   a.factor=1+(n-2*k)/(n+20)*.4;
  }
  for(const b of groupedEvidence(items,now))for(const t of b.block){
   const a=m.get(t.id);if(!a||a.n)continue;
   a.prior=true;a.action='Bloco anterior · '+b.ok+'/'+b.n+' acertos no conjunto. Faça 5 a 10 inéditas deste assunto e revise os erros antes da teoria.';
  }
  return m
 }
 function report(items,now){
  const rows=[...records(items,+now).values()],measured=rows.filter(a=>a.n),retested=measured.filter(a=>a.dates.size>1);
  const ranked=measured.sort((a,b)=>b.factor-a.factor||a.last-b.last);
  return '<section><h3>Desempenho acumulado</h3><p>'+measured.length+' de '+rows.length+' assuntos com questões inéditas registradas · '+retested.length+' avaliados em mais de um dia.</p><p>'+(rows.length-measured.length)+' sem amostra individual. Comece com questões para descobrir o que precisa rever.</p>'+
   reviewList(new Map(items.map(t=>[t.id,t])),now)+(ranked.length?'<details><summary>Resultados por assunto</summary>'+ranked.map(a=>'<p><strong>'+esc(a.t.subject+' · '+a.t.name)+'</strong><br>'+a.ok+'/'+a.n+' no histórico · '+a.dates.size+' dia(s) · '+(a.recentN?a.recentOK+'/'+a.recentN:'sem amostra')+' nos últimos 28 dias<br>'+a.action+'</p>').join('')+'</details>':'')+
   '<small>Inéditas do mesmo assunto contam uma vez, mesmo em objetivos diferentes. Revisões e simulados ficam separados. Concluir a teoria não atesta domínio. O ajuste recente usa 28 dias e reduz o efeito de amostras pequenas. É uma regra de planejamento.</small></section>'
 }
 const reasons={
  teoria:['Conceito ou regra','Consulte só o ponto que faltou e explique a regra sem olhar.'],
  atencao:['Leitura ou distração','Releia o comando e destaque negativas, exceções e quantificadores.'],
  confusao:['Confusão entre hipóteses','Compare dois casos parecidos e diga qual detalhe muda a resposta.'],
  prazo:['Prazo, alíquota ou detalhe','Monte uma tabela curta ou um cartão e tente lembrar antes de consultar.'],
  calculo:['Cálculo ou procedimento','Refaça os passos sem conferir a solução até terminar.'],
  tempo:['Tempo insuficiente','Cronometre uma série curta e identifique em qual passo perdeu tempo.']
 };
 function sessionFields(){
  return '<details><summary>Acertos com dúvida e erros · opcional</summary><p>Confira os comentários, inclusive quando acertar sem saber justificar. Marque a causa principal que quer rever.</p><label>Dos acertos, quantos foram inseguros?<input type="number" min="0" step="1" name="uncertain" placeholder="Não informado"></label><label>Motivo principal<select name="cause"><option value="">Não informado</option>'+Object.entries(reasons).map(([k,[name]])=>'<option value="'+k+'">'+name+'</option>').join('')+'</select></label><label>O que conferir na próxima revisão?<textarea name="gap" maxlength="350" placeholder="Anote a regra, exceção ou página"></textarea></label></details>'
 }
 function sessionData(f,n,ok){
  const u=f.get('uncertain'),cause=f.get('cause'),gap=String(f.get('gap')||'').trim();
  if(!Number.isSafeInteger(n)||!Number.isSafeInteger(ok)||n<1||ok<0||ok>n)throw Error('Confira o total e os acertos.');
  const result={};
  if(u!==null&&u!==''){
   if(!Number.isSafeInteger(+u)||+u<0||+u>ok)throw Error('Acertos inseguros não podem superar o total de acertos.');
   result.uncertain=+u;
  }
  if(cause&&Object.hasOwn(reasons,cause))result.cause=cause;
  if(gap)result.gap=gap.slice(0,350);
  return result;
 }
 function reviewList(ids,now){
  const latest=new Map();
  for(const l of state.logs)if(ids.has(l.id)&&l.time<=+now&&l.time>=(latest.get(l.id)?.time??0))latest.set(l.id,l);
  const flagged=[...latest.values()].filter(l=>l.uncertain||l.cause||l.gap||l.ok<l.n).sort((a,b)=>b.time-a.time);
  if(!flagged.length)return '';
  return '<details><summary>O que conferir na revisão · '+flagged.length+'</summary><p>Última sessão por assunto, incluindo revisões. Tente responder antes de consultar a anotação.</p>'+flagged.map(l=>'<details><summary>'+esc(ids.get(l.id).name)+' · '+l.ok+'/'+l.n+(l.uncertain?' · '+l.uncertain+' acerto(s) com dúvida':'')+'</summary><p>'+esc(Object.hasOwn(reasons,l.cause)?reasons[l.cause].join(' · '):'Justifique a alternativa correta e descarte as demais.')+'</p>'+(l.gap?'<p>'+esc(l.gap)+'</p>':'')+'</details>').join('')+'</details>';
 }
 function practicePlan(slot){
  if(!slot||!isTheorySlot(slot)||slot.activity==='continuation'||slot.min<25)return '';
  const m=slot.min,practice=Math.min(30,Math.max(0,m-(m>=60?40:25)),Math.floor(m/15)*5);
  return practice>=10?'Dentro do bloco, reserve '+(m-practice)+' min para teoria e '+practice+' min para questões e correção. Sem questões, explique sem consulta e confira.':
   'Antes de terminar, explique o ponto principal sem consulta e confira a resposta.';
 }
 function guideToday(t,slot,context,p){
  const split=practicePlan(slot),intro=split?'<p>'+split+' Use o mesmo cronômetro.</p>':'';
  if(slot?.activity==='diagnostic')return '<p>Teste o que já sabe sem consulta, por questões disponíveis ou recuperação ativa. Anote lacunas; isto não conclui teoria.</p>';
  if(['practice','practiceHard'].includes(slot?.activity))return '<p>Resolva questões disponíveis, de preferência inéditas, e corrija os erros. Se não houver questões, tente explicar o conteúdo sem consulta.</p>';
  if(['maintenance','consolidation'].includes(slot?.activity))return '<p>Recupere o conteúdo sem consulta, confira as lacunas e consolide os pontos principais. Não é uma nova teoria.</p>';
  if(slot?.review)return '<p>Tente lembrar sem consultar. Responda algumas questões curtas e abra a teoria só para corrigir o que faltou.</p>';
  if(slot?.discursive)return '<p>Faça uma resposta sem consulta. Revise estrutura, precisão e o que deixou de justificar.</p>';
  if(slot?.mixed)return '<p>Use o cronômetro por '+slot.min+' min. Misture assuntos de '+esc(t.group)+', sem consultar a teoria. Corrija os erros depois e lance o resultado apenas em Simulados.</p>';
  const a=context?.entries.get(t.id)?.performance;
  if(!a)return '';
  if(context.balance?.manual&&!a.n)return intro+'<p>Continue de onde parou ou comece pelo primeiro tópico. Você pode registrar apenas o tempo. Se quiser testar o que sabe, tente algumas questões sem consulta.</p>';
  const focus=isRfb26(p)&&context.cycle.phase==='post'?'Priorize a FGV. Se faltarem inéditas, complemente com questões compatíveis de outras bancas.':'Varie as bancas quando não houver uma definida.';
  const series=/portugues|raciocinio|estatistica|contabilidade|matematica/.test(normal(t.group))?'15 a 20':'30 a 40';
  const advice=!a.n&&!a.prior?'Antes da teoria, tente 5 a 10 questões sem consulta. Use os erros para escolher o que ler.':a.action;
  return intro+'<p>'+esc(advice)+'</p><details><summary>Como praticar neste bloco</summary><p>'+focus+'</p><p>Para uma aula completa, use '+series+' questões como referência flexível. Guarde inéditas para outro dia. Verifique as justificativas, inclusive nos acertos incertos. Se persistir uma dúvida, consulte apenas o trecho necessário e anote a exceção.</p></details>';
 }
 function safe(url){
  if(typeof url!=='string'||url.length>2048||!/^https?:\/\//i.test(url))return false;
  try{const a=new URL(url);return !a.username&&!a.password&&![...a.searchParams.keys()].some(k=>/token|signature|password|secret|api[_-]?key/i.test(k))}catch{return false}
 }
 function valid(p){
  if(p.hideCourseSuggestions!==undefined&&typeof p.hideCourseSuggestions!=='boolean')return false;
  if(p.hiddenLessons!==undefined&&(!obj(p.hiddenLessons)||!Object.entries(p.hiddenLessons).every(([k,v])=>v===true&&(k.startsWith('g:')||k.startsWith('t:')))))return false;
  if(p.materials!==undefined&&(!obj(p.materials)||!Object.entries(p.materials).every(([k,m])=>
   (k.startsWith('g:')||k.startsWith('t:')&&p.ids.includes(k.slice(2)))&&obj(m)&&safe(m.url)&&[m.label,m.ref].every(v=>typeof v==='string'&&v.length<=200))))return false;
  if(p.mentor!==undefined){
   const m=p.mentor;if(!obj(m)||!Number.isInteger(m.unit)||m.unit<0||m.unit>6000||!Number.isInteger(m.reserve)||m.reserve<0||m.reserve>90)return false;
   if(m.prioritize!==undefined&&typeof m.prioritize!=='boolean')return false;
   if(m.cut!==undefined&&(!obj(m.cut)||!date(m.cut.exam)||!Array.isArray(m.cut.ids)||
    m.cut.ids.length>100000||new Set(m.cut.ids).size!==m.cut.ids.length||!m.cut.ids.every(id=>typeof id==='string'&&id.length>0&&id.length<=512)))return false;
   if(m.parts!=null&&(!Array.isArray(m.parts)||m.parts.length!==3||!m.parts.every(x=>Number.isInteger(x)&&x>=0&&x<=2000)||!sum(m.parts)))return false;
   if(m.pause&&(!date(m.pause.start)||!date(m.pause.end)||m.pause.start>m.pause.end))return false;
  }
  const change=p.dayChange;
  if(change!==undefined&&(!obj(change)||!date(change.date)||!Number.isInteger(change.minutes)||change.minutes<0||change.minutes>720||
    (!Number.isFinite(change.at)||change.resume!==''&&(!date(change.resume)||change.resume<=change.date))||!Array.isArray(change.order)||!change.order.every(id=>typeof id==='string')))return false;
  const b=p.week?.backlog;return b===undefined||Array.isArray(b)&&b.every(x=>obj(x)&&p.ids.includes(x.id)&&Number.isInteger(x.min)&&x.min>0&&x.min<=720)
 }
 // Study-free schedules are suggestions, not an obligation carried to the next
 // day. An explicitly requested re-study is different and keeps its own queue.
 function retainsRecovery(c,slot,p){
  if(slot.requested===true)return true;
  if(c.manual)return false;
  // Old schedules also carried untouched suggestions as debt.
  if(p?.week?.sig?.startsWith?.('["week12-global-roteiro'))return !!p.focusHistory?.some(f=>f.id===slot.id&&f.ms>=60000&&!f.review&&!f.mixed);
  return true;
 }
 function overdue(p,today){
  const active=new Set(p.ids.filter(id=>!p.practiceOnly?.includes(id)));
  const c=cycle(p,localDay(today)),keep=x=>active.has(x.id)&&!x.review&&(c.phase==='post'||!x.discursive);
  const pending=(p.week?.backlog||[]).filter(x=>keep(x)&&retainsRecovery(c,x,p)).map(x=>({...x}));
  const spent=new Map();
  for(const f of p.focusHistory||[]){
   if(f.mixed||f.review)continue;
   const key=JSON.stringify([f.date||dayKey(new Date(f.ended)),f.id]);
   spent.set(key,(spent.get(key)||0)+f.ms);
  }
  for(const d of p.week?.days||[]){
   if(d.date>=today)continue;
   for(const s of [...d.slots].sort((a,b)=>Number(b.done)-Number(a.done))){
    if(!keep(s)||s.mixed)continue;
    const k=JSON.stringify([d.date,s.id]),ms=spent.get(k)||0;
    spent.set(k,Math.max(0,ms-60000*s.min));
    const min=Math.ceil(s.min-ms/60000);
    if(!s.done&&min>0&&(ms>=60000||s.requested||s.recovered)&&retainsRecovery(c,s,p))pending.push({id:s.id,min,discursive:!!s.discursive,...(s.requested===true?{requested:true}:{})})
   }
  }
  return pending;
 }
 function verifiedCycle(p,c){
  return c.phase==='post'&&(isRfb26(p)||p.edital?.schedule?.date===c.exam&&p.edital.schedule.url&&p.edital.schedule.reference);
 }
 function studySelection(items,p,today,budget,ctx,groupSeats=Infinity){
  const candidates=plannedSubjects(items,p).filter(t=>p.stages?.[t.id]!==2&&ctx.entries.get(t.id)?.macro>0);
  const buckets=new Map();
  for(const t of candidates){
   if(!buckets.has(t.group))buckets.set(t.group,[]);
   buckets.get(t.group).push(ctx.entries.get(t.id));
  }
  const review=items.filter(t=>p.stages?.[t.id]===2);
  const risks=new Set([...ctx.balance.rows].filter(([,row])=>row.risk).map(([g])=>g));
  const groups=[...buckets].map(([g,entries])=>{
   const ranked=studyTopicOrder(entries,p,ctx),pending=ranked.slice(),pool=[];
   while(pending.length){
    const ready=pending.findIndex(e=>!(p.incidence?.[e.t.id]?.prerequisites||[]).some(name=>pending.some(k=>k!==e&&normal(k.t.name)===normal(name))));
    pool.push(pending.splice(ready<0?0:ready,1)[0]);
   }
   return {g,weight:ctx.balance?.rows.get(g)?.weight??ctx.weights.get(g).value,pool,used:0};
  });
  const order=[];
  const pick=(row)=>{order.push(row.pool.shift().t);row.used++};
  const rank=(a,b)=>Number(risks.has(b.g))-Number(risks.has(a.g))||b.weight-a.weight;
  for(const row of groups.slice().sort(rank))pick(row);
  while(groups.some(g=>g.pool.length)){
   const value=g=>g.weight*(risks.has(g.g)?1.35:1)/(1+g.used);
   const choices=groups.filter(g=>g.pool.length).sort((a,b)=>value(b)-value(a)||rank(a,b));
   pick(choices[0]);
  }
  const fits=budget>=buckets.size&&groupSeats>=buckets.size,keep=order.slice(0,Math.max(0,budget)),later=order.slice(Math.max(0,budget));
  return {keep,later,review,risks,fits,minimum:buckets.size,allow:fits&&later.length?new Set(keep.map(t=>t.id)):null};
 }
 // Calendar primitives shared by the agenda and the horizon preview.
 // Only remember a day actually displayed. Future previews are not missed work.
 function routeKey(p){
  return 'estudos-roteiro-v1:'+JSON.stringify([p.name,p.ref,p.journey?.evidenceId,p.ids[0]]);
 }
 function pendingRoute(day){
  const slots=day.slots.filter(s=>!s.review&&!s.mixed&&!s.discursive&&!s.recovered);
  const pending=slots.filter(s=>!s.done);
  return {date:day.date,done:!pending.length,order:pending.map(s=>s.id),automatic:pending.some(s=>s.automatic)};
 }
 function rememberRoute(p,day){
  if(!day||typeof smallSet!=='function')return;
  const route=pendingRoute(day);
  if(!route.order.length&&!day.slots.some(s=>s.done&&!s.review&&!s.mixed&&!s.discursive&&!s.recovered)&&p.dayChange?.date!==day.date)return;
  smallSet(routeKey(p),JSON.stringify(route));
 }
 function untouchedRoute(p,previous,today,cycle){
  if(p.timer||state.freeTimer||p.dayChange?.date===today||['exam','rest'].includes(cycle.phase))return [];
  let source;
  try{source=JSON.parse(smallGet(routeKey(p)))}catch{}
  const first=previous[0];
  if(first&&first.date<=today&&(!source||first.date>=source.date)&&first.slots.some(s=>!s.review&&!s.recovered&&!s.mixed&&!s.discursive)){
   source=pendingRoute(first);
  }
  if(!source||!date(source.date)||source.date>today||source.date===today&&!source.automatic||
    source.done||!Array.isArray(source.order)||p.dayChange?.date===source.date||
    cycle.exam&&source.date<cycle.exam&&today>=cycle.exam)return [];
  // Only the untouched part of the displayed route may break a ranking tie.
  const since=source.date,ids=new Set(source.order.filter(id=>p.ids.includes(id))),between=k=>k>=since&&k<=today;
  if(Object.values(p.externalMocks||{}).some(m=>between(m.date)))return [];
  for(const day of previous)if(between(day.date))for(const s of day.slots)if(s.done&&!s.review&&!s.mixed&&!s.discursive)ids.delete(s.id);
  for(const f of p.focusHistory||[])if(ids.has(f.id)&&!f.review&&!f.mixed&&!f.discursive&&f.ms>=60000&&between(f.date||dayKey(new Date(f.ended))))ids.delete(f.id);
  for(const l of planLogs(p))if(ids.has(l.id)&&l.n>0&&between(dayKey(new Date(l.time))))ids.delete(l.id);
  for(const id of ids)if(Object.keys(p.theoryDays?.[id]||{}).some(between))ids.delete(id);
  return [...ids];
 }
 function dayCapacity(day,minutes,pause,cycle){
  const key=dayKey(day);
  if(pause&&key>=pause.start&&key<=pause.end)return 0;
  if(cycle?.exam&&(cycle.phase==='post'?key>=cycle.exam:key<cycle.resume))return 0;
  const regular=minutes[day.getDay()]||0;
  return cycle?.change?.date===key?Math.min(regular,cycle.change.minutes):regular;
 }
 // Common capability/envelope for daily agenda and horizon. Minutes are liquid;
 // pauses are separate recommendations, not deductions from recorded study.
 const minContinuation=15;
 function dayFit(minutes,phase='pre',thirdLight=false,fourthLight=false){
  const m=minutes<minContinuation?0:Math.max(0,Math.min(720,Math.floor(minutes)||0));
  const subjects=!m?0:m<90?1:(m<180||(m<240&&!thirdLight))?2:(m<300||(m<360&&!fourthLight))?3:4;
  const theories=!m?0:m<90?1:m<360?2:3;
  const blocks=!m?0:m<90?1:m<=120?2:m<210?3:m<300?4:m<360?5:m<=420?5:Math.ceil(m/80);
  const target=blocks?Math.min(90,Math.ceil(m/blocks)):0;
  const theoryMinutes=m<=120?m:Math.min(theories*target,Math.max(theories*40,Math.floor(m*(phase==='post'?(m>=300?.45:.60):.75)/5)*5));
  return {minutes:m,subjects,theories,blocks,target,theoryMinutes,
   minimum:{theory:m<=60?25:40,practice:20,practiceHard:30,maintenance:20,diagnostic:15,consolidation:20,continuation:minContinuation},
   pause:m>=90?10:5};
 }
 function theoryLimit(minutes,phase,thirdLight=false,fourthLight=false){return dayFit(minutes,phase,thirdLight,fourthLight).subjects}
 function isTheorySlot(s){return !s.review&&!s.mixed&&!s.discursive&&(!s.activity||s.activity==='theory'||s.activity==='continuation')}
 function isHighSlot(s){return !!(s.mixed||s.discursive||s.activity==='practiceHard'||isTheorySlot(s)&&s.activity!=='continuation')}
 const activityLabels={practiceHard:'Questões complexas / recuperação',theory:'Teoria / aprofundamento',practice:'Questões dirigidas',maintenance:'Manutenção',diagnostic:'Diagnóstico',consolidation:'Consolidação ativa',continuation:'Estudo breve / continuidade'};
 function activityLabel(s){return s?.review?(s.overdueReview?'Revisão atrasada':'Revisão ativa'):s?.mixed?'Simulado misto':s?.discursive?'Treino de discursiva':activityLabels[s?.activity]||'Estudo'}
 function slotActivity(t,p,ctx,phase,canTheory){
  const e=ctx.entries.get(t.id),known=p.stages?.[t.id]===2,hard=e?.decision?.band==='Baixo'||e?.measuredMinimumRisk;
  if(known)return hard&&canTheory?'practiceHard':'maintenance';
  if(phase==='post'&&p.stages?.[t.id]===1&&e?.performance?.recentN>=20)return hard?(canTheory?'practiceHard':'consolidation'):'practice';
  if(canTheory)return 'theory';
  return e?.performance?.n>0||p.stages?.[t.id]===1?'practice':'diagnostic';
 }
 function committedMinutes(p,key,slots,now){
  const used=new Map(),locked=new Map(),ids=new Set(p.ids);
  const add=(map,id,min)=>map.set(id,(map.get(id)||0)+min);
  const activityKey=s=>JSON.stringify([s.id,s.cardsOnly?'cards':s.review?'review':s.discursive?'discursive':s.mixed?'mixed':'study']);
  for(const s of slots)if(ids.has(s.id))add(locked,activityKey(s),s.min);
  for(const f of p.focusHistory||[]){
   if(!ids.has(f.id)||!Number.isFinite(f.ended)||f.ended>+now||!Number.isFinite(f.ms)||f.ms<=0)continue;
   for(const [date,n] of dailyParts(f))if(date===key)add(used,activityKey(f),n/60000);
  }
  const t=p.timer;
  if(t&&ids.has(t.id)&&!(typeof timerPending==='function'&&timerPending(t))){
   const ms=t.duration===undefined?(t.ms||0)+(t.since?Math.max(0,+now-t.since):0):
    t.duration-(t.end?Math.max(0,t.end-+now):t.left);
   if(ms>0){const copy={...t};settleSegments(copy,+now,ms);const n=copy.dailyMs[key];if(n>0)add(used,activityKey(t),n/60000)}
  }
  // The same completed/active block and its timer are not two activities.
  return Math.ceil(sum([...new Set([...locked.keys(),...used.keys()])].map(id=>Math.max(locked.get(id)||0,used.get(id)||0))));
 }
 // Same retained workload as the daily agenda: minutes alone cannot restore
 // a heavy-study seat already used by a theory, complex practice or simulation.
 function reviewUsed(p,key,slots,now){
  // Reuse the same max(recorded, reserved) accounting as the daily agenda.
  return committedMinutes({...p,timer:p.timer?.review?p.timer:null,focusHistory:(p.focusHistory||[]).filter(f=>f.review)},
   key,slots.filter(s=>s.review),now);
 }
 function projectionHigh(slots){
  return {count:slots.filter(isHighSlot).length,minutes:sum(slots.filter(s=>isHighSlot(s)||s.activity==='continuation').map(s=>s.min))};
 }
 function projectionCommit(p,now,previous){
  const minutes=new Map(),high=new Map(),today=dayKey(now),dates=new Set([today,...previous.map(d=>d.date)]);
  for(const key of dates){
   if(key<today)continue;
   const cards=previous.find(d=>d.date===key)?.slots||[];
   const active=p.timer?.date===key?(focusSlotAt(p,p.timer)||(!p.timer.reviewReminder&&cards.find(s=>!s.done&&s.id===p.timer.id&&!!s.review===!!p.timer.review))):null;
   const contacted=new Set((p.focusHistory||[]).filter(f=>!f.manualId&&!f.review&&f.ms>=60000&&f.ended<=+now&&(f.date||dayKey(new Date(f.ended)))===key).map(f=>f.id));
   const seen=new Set(),locked=cards.filter(s=>{
    if(!p.ids.includes(s.id))return false;
    if(s.review)return s.done||s===active;
    if(s.done||s===active){seen.add(s.id);return true}
    if(seen.has(s.id)||!contacted.has(s.id))return false;
    seen.add(s.id);return true;
   });
   minutes.set(key,committedMinutes(p,key,locked,now));
   high.set(key,projectionHigh(locked));
  }
  return {minutes,high};
 }
 function projectionSpecials(days,p,includesReview){
  const minutes=new Map(),high=new Map();
  for(const d of days){
   const active=p.timer?.date===d.date?(focusSlotAt(p,p.timer)||(!p.timer.reviewReminder&&d.slots.find(s=>!s.done&&s.id===p.timer.id&&!!s.review===!!p.timer.review))):null;
   const pending=d.slots.filter(s=>!s.done&&s!==active&&(s.discursive||s.mixed||s.review&&!includesReview));
   const min=sum(pending.map(s=>s.min));
   if(min>0)minutes.set(d.date,min);
   high.set(d.date,projectionHigh(pending));
  }
  return {minutes,high};
 }
 function projectedFit(total,phase,key,committed,specials){
  const fit=dayFit(total,phase),a=committed?.get(key),b=specials?.get(key);
  const seats=Math.max(0,fit.theories-(a?.count||0)-(b?.count||0));
  return {seats,minutes:seats?Math.max(0,Math.min(seats*fit.target,fit.theoryMinutes-(a?.minutes||0)-(b?.minutes||0))):0};
 }
 function selectedFor(items,p,today,cfg,pause,ctx,{unit,reserve,deadline,previous=p.week?.days||[],known}){

  if(!(unit>0)||!deadline||deadline<=dayKey(today))return null;
  const used=projectionCommit(p,today,previous);
  const specials=known??projectionSpecials(makeWeek(today,previous,null,{cfg,strategy:{deadline},pause:pause||false,selection:{}}),p,false);
  const slots=projection(today,deadline,cfg.minutes,pause,1,reserve,used.minutes,specials.minutes,used.high,specials.high,p.dayChange)[0].net;
  const subjects=new Map(items.map(t=>[t.id,t.subject]));
  let groupSeats=0;
  for(let day=today;dayKey(day)<deadline;day=dayPlus(day,1)){
   const key=dayKey(day),min=dayCapacity(day,cfg.minutes,pause,{change:p.dayChange});
   if(min<=(used.minutes.get(key)||0))continue;
   const oldSlots=previous.find(d=>d.date===key)?.slots||[];
   const started=p.timer?.date===key?oldSlots.find(s=>!s.done&&s.id===p.timer.id):null;
   const occupied=new Set(oldSlots.filter(s=>(s.done||s===started)&&!s.discursive&&!s.mixed&&!s.review).map(s=>subjects.get(s.id)).filter(Boolean));
   groupSeats+=Math.min(Math.max(0,Math.min(dayFit(min,'post').theories-occupied.size,projectedFit(min,'post',key,used.high,specials.high).seats)),dayFit(Math.max(0,min-(used.minutes.get(key)||0)-(specials.minutes.get(key)||0)),'post').theories);
  }
  return studySelection(items,p,today,Math.floor(slots/unit),ctx,groupSeats);
 }
 function savedSelection(items,p,today,cfg,pause,ctx){
  const cycleNow=ctx.cycle,m=p.mentor;
  if(!m?.prioritize||!verifiedCycle(p,cycleNow))return null;
  // Older approvals did not record the actual list. Require a new preview rather
  // than silently computing a different list on each edit of schedule or progress.
  if(m.cut?.exam!==cycleNow.exam)return null;
  const current=new Set(items.map(t=>t.id));
  return {allow:new Set(m.cut.ids.filter(id=>current.has(id)))};
 }
 function projection(start,deadline,minutes,pause,work,reserve,used=new Map(),specials=new Map(),committedHigh=new Map(),specialHigh=new Map(),change){
  const out=[0,30,60].map(extra=>({extra,capacity:0,net:0,finish:null}));
  const stop=deadline?localDay(deadline):dayPlus(start,3653);
  for(let i=0;i<3653;i++){
   const d=dayPlus(start,i),k=dayKey(d);
   if(k>=dayKey(stop))break;
   const min=dayCapacity(d,minutes,pause,{change});if(!min)continue;
   for(const r of out){
    const total=Math.min(720,min+r.extra),gross=Math.max(0,total-(used.get(k)||0));
    r.capacity+=gross;
    // Percentage is an envelope, not a second charge for the same commitments.
    const envelope=Math.max(0,Math.min(gross*(100-reserve)/100,gross-(specials.get(k)||0)));
    const phase=deadline?'post':'pre',room=projectedFit(total,phase,k,committedHigh,specialHigh).minutes;
    const usable=Math.min(envelope,dayFit(gross,phase).theoryMinutes,room);
    if(usable>=minContinuation)r.net+=usable*100;
    if(work&&r.net>=work*100&&!r.finish)r.finish=k;
   }
   if(!deadline&&(!work||!minutes.some(m=>m*(100-reserve)/100>=minContinuation)||out[0].finish))break;
  }
  for(const r of out)r.net=Math.floor(r.net/100);
  return out
 }
const subjects=[
 ['Português',10,/portugues/],['Inglês',8,/ingles/],['Raciocínio Lógico-Matemático e Estatística',8,/raciocinio|estatistica/],['Direito Constitucional',8,/constitucional/],['Direito Administrativo',8,/administrativo/],['Administração Geral e Pública e Finanças Públicas',8,/administracao|financas publicas/],['Fluência em Dados',10,/dados/],['Contabilidade Geral',16,/contabilidade/],['Direito Tributário e Previdenciário',20,/direito tributario|previdenciario/],['Legislação Tributária',22,/legislacao tributaria/],['Legislação Aduaneira',22,/legislacao aduaneira/]
].map(([name,n,pattern],i)=>({name,n,pattern,k:i,weight:i<7?1:2,points:n*(i<7?1:2),block:i<7?'Básicas':'Específicas'}));
const identify=s=>subjects.find(t=>normal(t.name)===normal(s).replace(/^lingua /,''))?.k;
const checks26=[[["1", 2342480229], ["2", 1053956956], ["2.1", 4051882849], ["2.2", 2205775130], ["2.3", 3813852953], ["3", 2363699882], ["3.1", 4080284462], ["3.1.1", 1002266541], ["3.1.2", 718238307], ["3.1.3", 831485230], ["4", 229941174], ["4.1", 2077175982], ["4.2", 4182378805], ["4.3", 826638551], ["5", 268385419], ["5.1", 3296775681], ["5.2", 3186050059], ["5.3", 3073108538], ["6", 4193544761], ["6.1", 1396382409], ["6.2", 2814356367], ["6.3", 119840518], ["6.4", 2972017062], ["6.5", 846444149], ["6.6", 396957818], ["7", 1133855026], ["7.1", 1149311445], ["7.2", 1872054225], ["8", 3157688709], ["9", 1983388806], ["9.1", 3007302802], ["9.2", 762399825], ["10", 155899805], ["10.1", 3610770874], ["10.2", 3181572963], ["10.3", 2313067556], ["10.4", 762089626], ["11", 872417569], ["11.1", 789950729], ["11.2", 1291297367]], [["1", 3102040031], ["1.1", 2748993013], ["1.2", 2530638648], ["1.3", 2483282129], ["1.4", 3780645157]], [["1", 1098895257], ["1.1", 1097245102], ["1.1.1", 2867109886], ["1.1.2", 2962188206], ["1.1.3", 1947812842], ["1.1.4", 2112923139], ["1.1.5", 624126030], ["1.2", 1847135603], ["1.2.1", 513663934], ["1.3", 2726254703], ["1.4", 1684622347], ["1.5", 3064214314], ["1.5.1", 3090114205], ["1.5.2", 1404852710], ["1.5.3", 3507223082], ["1.5.4", 1679276088], ["1.5.5", 1958328285], ["1.6", 3981448763], ["1.6.1", 1005633840], ["1.6.2", 2348583888], ["1.7", 3404352372], ["1.7.1", 4120852220], ["1.7.2", 1778357071], ["1.7.3", 2984969570], ["1.7.4", 3981849880], ["1.7.5", 3324184383], ["1.7.6", 1896644327], ["1.7.7", 1779716681], ["1.8", 1715276416], ["1.9", 2107320383], ["1.10", 1722532986], ["1.11", 540080516], ["1.11.1", 1933049064], ["1.11.2", 932574632], ["1.11.3", 3936803845], ["1.11.4", 3993991429], ["1.11.5", 3384274044], ["1.11.6", 1526708235], ["1.11.7", 3531264850], ["1.12", 4150972966], ["1.12.1", 2889840636], ["1.12.2", 264325679], ["1.13", 2168640072], ["2", 1546592177], ["2.1", 2517792300], ["2.1.1", 1853789779], ["2.1.2", 2597127918], ["2.1.3", 4113488073], ["2.1.4", 1593956452], ["2.1.5", 4029153775], ["2.2", 1171173775], ["2.2.1", 2763115643], ["2.2.2", 3361754446], ["2.2.3", 1295300562], ["2.2.4", 2616144397], ["2.2.4.1", 1905301307], ["2.2.4.2", 980944090], ["2.2.4.3", 4046710579], ["2.2.4.4", 1563509839], ["2.3", 1687164118], ["2.3.1", 529502289], ["2.3.2", 2017156485], ["2.3.3", 2228396885], ["2.3.4", 3028132485], ["2.3.5", 2081418115], ["2.3.6", 4089458296], ["2.4", 1014117676], ["2.4.1", 925258353], ["2.4.2", 3814005704], ["2.4.3", 3840077092], ["2.4.4", 2109790427]], [["1", 3848879112], ["2", 3403473389], ["3", 1539662271], ["3.1", 2255511915], ["3.2", 318503711], ["3.3", 3225634083], ["3.4", 1595455905], ["3.5", 744125760], ["3.6", 1861473209], ["4", 3402476387], ["5", 1698769327], ["5.1", 2631851101], ["5.2", 3038462073], ["6", 1696220310], ["7", 912058451], ["8", 3431521156], ["8.1", 2822956539], ["8.2", 35041918], ["8.3", 4227395783], ["8.4", 3796550476], ["8.5", 3319683636], ["9", 2590293677], ["10", 249013281], ["11", 3452576631], ["12", 1827827567], ["13", 3362601525], ["13.1", 1918427655], ["13.2", 1928659230], ["13.3", 96750643], ["14", 3337260221], ["14.1", 3507061847], ["14.1.1", 3794506585], ["14.1.2", 1396867360], ["14.1.3", 1141964523], ["14.1.4", 1730479742], ["14.2", 1707895683], ["14.2.1", 4277260263], ["14.2.2", 519465286], ["14.2.3", 3444712953], ["14.2.4", 835310533], ["14.3", 745356287], ["14.3.1", 1453699486], ["14.3.2", 2544224725], ["14.3.3", 540622365], ["14.3.4", 4254685638], ["15", 1796216521], ["16", 2090908035], ["17", 2039340890], ["17.1", 634698690], ["17.1.1", 992701507], ["17.1.2", 1824648852], ["17.2", 3631548329], ["17.2.1", 3822445297], ["18", 1514109935], ["19", 1146481794], ["20", 1652781447]], [["1", 962570373], ["2", 3425781108], ["2.1", 1674358950], ["2.2", 846257357], ["2.3", 1452885363], ["2.4", 3704617103], ["2.5", 3185880983], ["3", 3121148864], ["3.1", 2828838507], ["3.2", 41048394], ["3.3", 3684181329], ["4", 882339321], ["4.1", 363876783], ["4.2", 4050975497], ["4.2.1", 1582743708], ["4.2.2", 3656075429], ["4.2.3", 296413], ["4.2.4", 1565064237], ["5", 1048006327], ["6", 314025777], ["6.1", 419666542], ["6.2", 1319898927], ["6.3", 862771261], ["7", 2312261813], ["7.1", 2571510439], ["7.2", 863262185], ["7.3", 3808229447], ["8", 1137090259], ["8.1", 1642909580], ["8.1.1", 3098587238], ["8.1.2", 1679386540], ["8.1.3", 2057308079], ["8.1.4", 1209014643], ["8.1.5", 1004023682], ["8.2", 3930272554], ["8.2.1", 1180184612], ["8.2.2", 2249978157], ["8.2.3", 2313120881], ["8.2.4", 4261171285], ["8.2.5", 924820970], ["8.2.6", 3138381557], ["8.2.7", 2488331080], ["8.3", 76674473], ["8.3.1", 2945014885], ["8.3.2", 3908636545], ["8.3.3", 3441649401], ["8.3.4", 1555756070], ["8.4", 607035281], ["9", 364376415], ["10", 3585756464], ["10.1", 1581753323], ["10.2", 3095404441], ["10.3", 3566568524], ["11", 4033108864], ["12", 1439322677], ["13", 1474522034], ["14", 740570161], ["14.1", 1929692979], ["14.1.1", 3383062336], ["14.1.2", 649007336], ["14.1.3", 1471037470], ["14.1.4", 3110433761], ["14.1.5", 1756749178], ["14.1.6", 2685110677], ["14.2", 4225041493], ["14.2.1", 3885783707], ["14.2.2", 2195015311], ["14.2.3", 2299921659], ["15", 646713506], ["15.1", 963055592], ["15.1.1", 75848811], ["15.1.2", 3879766483], ["15.1.3", 1014099324], ["15.1.4", 1056796563], ["15.1.5", 385075292], ["15.2", 3839221797], ["15.2.1", 582018938], ["15.2.2", 1953364370], ["15.2.3", 419972694], ["15.2.4", 3608316950], ["15.2.5", 1512387488], ["16", 912002551], ["16.1", 2595169966], ["16.2", 4012348223], ["16.3", 352965893], ["16.4", 1391245491], ["16.5", 4027789488], ["16.6", 2197677309], ["17", 3276845913], ["17.1", 929646019], ["18", 2966147876], ["19", 1556868706]], [["1", 1876692820], ["1.1", 3970922589], ["1.1.1", 1357254361], ["1.1.2", 4027762290], ["1.1.3", 1123432065], ["1.1.4", 3786446765], ["1.1.5", 2178713496], ["1.2", 3631949023], ["1.2.1", 3711058305], ["1.2.2", 2380240690], ["1.2.3", 395691962], ["1.2.4", 3200598094], ["1.3", 86845074], ["1.3.1", 844871712], ["1.3.2", 1685820311], ["1.3.3", 2687929625], ["1.4", 887272612], ["1.4.1", 2662972762], ["1.4.1.1", 2945598657], ["1.4.1.2", 2857926694], ["1.4.1.3", 3915373217], ["1.4.1.4", 3686126376], ["1.4.1.5", 2434557662], ["1.4.1.6", 2566708688], ["1.4.2", 600328316], ["1.4.2.1", 3436850435], ["1.4.2.2", 362356609], ["1.4.2.3", 1791090773], ["1.5", 2655784529], ["1.5.1", 2090125264], ["1.5.1.1", 2456553009], ["1.5.1.2", 162745894], ["1.5.1.3", 2621999814], ["1.5.2", 4144367042], ["1.5.2.1", 1603459522], ["1.5.2.2", 3406007776], ["1.5.2.3", 2431235034], ["1.5.2.4", 3002646956], ["1.5.3", 3195885960], ["1.5.3.1", 1357694479], ["1.5.3.2", 1934325478], ["1.5.4", 159386848], ["1.5.4.1", 2018092883], ["1.5.4.2", 799282796], ["1.5.4.3", 686182235], ["1.5.4.4", 2900896045], ["2", 54989638], ["2.1", 3853767257], ["2.1.1", 1174209083], ["2.1.1.1", 2562256376], ["2.1.1.2", 4158928556], ["2.1.1.3", 2921962882], ["2.1.2", 2053155108], ["2.1.3", 1321858582], ["2.1.3.1", 2008419981], ["2.1.3.2", 1992948057], ["2.1.3.3", 1278897135], ["2.1.3.4", 3405132316], ["2.1.4", 1988483566], ["2.2", 2186697797], ["2.2.1", 1784031413], ["2.2.2", 119426717], ["2.2.3", 3804021847], ["2.2.3.1", 3961456672], ["2.2.3.2", 3989130895], ["2.2.4", 22236256], ["2.2.4.1", 3463739000], ["2.2.4.2", 4231702586], ["2.3", 512946372], ["2.3.1", 4184489152], ["2.3.2", 763596979], ["2.3.3", 4061701328], ["2.3.4", 904845428], ["2.3.5", 122259386], ["3", 1582968228], ["3.1", 2331355622], ["3.1.1", 1880329282], ["3.1.2", 251089429], ["3.1.3", 2847820512], ["3.2", 2756937273], ["3.2.1", 1423172508], ["3.2.2", 3166186837], ["3.2.3", 3074177153]], [["1", 3315353739], ["1.1", 3582543476], ["1.2", 2782637770], ["1.3", 2539105647], ["2", 2856696340], ["2.1", 1687431488], ["2.2", 2676342125], ["2.3", 2539115920], ["2.4", 3791855741], ["3", 2734435205], ["3.1", 3343421386], ["3.2", 3081224759], ["4", 607592743], ["4.1", 3693156225], ["4.2", 1924919835], ["4.3", 1312883609], ["5", 2355280988], ["5.1", 2542234998], ["5.2", 3864748257], ["6", 3335521748], ["6.1", 4267034648], ["6.2", 919478629], ["7", 2221735564], ["7.1", 955052287], ["7.2", 3378935326], ["7.3", 1623558295], ["8", 624398751], ["8.1", 1260214730], ["8.2", 448575983], ["8.3", 2370948895], ["8.4", 2444112458], ["8.5", 3581818670], ["9", 2837002578], ["9.1", 3203000212], ["9.2", 4122547185], ["9.3", 1194917489], ["9.4", 640410725], ["10", 3127226299], ["10.1", 1614529657], ["11", 486253251], ["11.1", 2555816249], ["11.2", 1083073060], ["11.3", 1303776198], ["12", 1283824416], ["12.1", 2382127078], ["13", 4101016065], ["13.1", 1103751092], ["13.2", 790042182], ["13.3", 2107563076], ["13.4", 1702184535], ["14", 3263767273], ["14.1", 3405637407], ["14.2", 2575986350], ["14.3", 2139048184], ["14.4", 1856028658], ["14.5", 852589645], ["15", 2128837369], ["16", 2907941667], ["16.1", 29599039], ["16.2", 2376957877], ["16.3", 2765767025], ["16.4", 199561739], ["16.5", 3786125538], ["16.6", 2863554821], ["17", 3627092790], ["17.1", 121223035], ["17.2", 4130580944], ["18", 3131997055], ["18.1", 4166131700], ["19", 1582452502], ["19.1", 1130458846], ["19.2", 4136246801]], [["1", 3783066689], ["1.1", 4294039686], ["1.2", 3812793445], ["1.3", 3464512067], ["1.4", 3340518000], ["1.5", 3123836375], ["1.6", 3627077768], ["2", 2147807857], ["3", 2665515769], ["4", 4053416635], ["4.1", 351592625], ["5", 1316751431], ["6", 1970161033], ["7", 4134706790], ["8", 692187707], ["9", 1943671505], ["10", 325232730], ["11", 3970929202], ["12", 4206364538], ["13", 1663318135], ["14", 4236853654], ["14.1", 480521494], ["14.2", 2875654841], ["14.3", 2080380374], ["14.4", 3636209978], ["14.5", 266541032], ["14.6", 1075608530]], [["1", 2079965851], ["1.1", 3257393672], ["1.2", 3270762383], ["1.2.1", 711811380], ["1.2.2", 2369829257], ["1.3", 989489010], ["1.4", 3157630854], ["1.5", 663413636], ["1.6", 3716989299], ["1.7", 1306928168], ["1.7.1", 113556135], ["1.7.2", 397063463], ["1.7.3", 624802595], ["1.7.4", 2022711296], ["1.8", 1071795969], ["1.9", 3084548956], ["1.10", 3285210213], ["1.10.1", 3595598794], ["1.10.2", 1845413319], ["1.11", 720040300], ["1.12", 2376157643], ["1.12.1", 225052676], ["1.12.2", 3723752719], ["1.12.3", 3309250772], ["1.12.4", 3303797683], ["1.12.5", 103702904], ["1.13", 3908015005], ["1.13.1", 2674446925], ["1.13.2", 4281211003], ["1.13.3", 2647281809], ["1.13.3.1", 1703047422], ["1.13.3.2", 764099151], ["1.13.4", 745711406], ["1.13.4.1", 4274167640], ["1.13.5", 4073311412], ["1.13.5.1", 3101544655], ["1.13.6", 2155084254], ["1.13.6.1", 3202607478], ["1.14", 2798663366], ["1.15", 108754554], ["1.16", 4009652221], ["1.16.1", 3859222923], ["1.16.2", 3178337635], ["1.16.3", 3399402596], ["1.17", 818114227], ["1.18", 3368358173], ["1.19", 1455712587], ["2", 3177512095], ["2.1", 2788368069], ["2.2", 443211327], ["2.2.1", 2673904961], ["2.2.2", 3196099337], ["2.2.3", 2841764366], ["2.3", 2656895420], ["2.3.1", 1293931139], ["2.3.2", 3179248266], ["2.3.2.1", 2357323892], ["2.3.2.2", 1126602622], ["2.3.3", 3090840402], ["2.4", 2250272861], ["2.5", 3948690694], ["2.5.1", 3642261715], ["2.5.2", 3437988813], ["2.5.3", 2221580916], ["2.5.4", 992127304], ["2.5.4.1", 3919714581], ["2.5.4.2", 2717660867], ["2.5.5", 1109012258], ["2.5.6", 1588997985], ["2.5.7", 1919517812], ["2.5.7.1", 1158861747], ["2.5.8", 4112634454], ["2.6", 3930403204], ["2.7", 3722410215], ["2.8", 2957960970], ["2.8.1", 873806538], ["2.8.1.1", 1836544451], ["2.8.2", 1585458454], ["2.8.3", 2243100708], ["2.8.4", 313457216], ["2.8.5", 140528210], ["2.8.5.1", 2309024607], ["2.8.5.2", 2132244121], ["2.8.5.3", 2590899845], ["2.8.5.4", 1364263591], ["2.8.5.5", 3450107032], ["2.8.5.6", 1920203582], ["2.8.6", 2058678103], ["2.8.6.1", 708792433], ["2.8.6.2", 3089466199], ["2.9", 313064424], ["2.9.1", 1642091811], ["2.10", 1345874064], ["2.11", 4197901310]], [["1", 2167705305], ["1.1", 2066834207], ["1.2", 1834776527], ["1.2.1", 1150906272], ["1.2.2", 3323257437], ["1.2.3", 402215769], ["1.3", 904431539], ["1.3.1", 41543726], ["1.3.2", 999569509], ["1.3.3", 976340005], ["1.3.4", 2599048321], ["1.3.5", 974028256], ["1.3.6", 1011385897], ["1.3.7", 3297370854], ["1.3.8", 3342105058], ["1.3.9", 2388585815], ["1.4", 1788639098], ["1.4.1", 2789666751], ["1.4.2", 4106057860], ["1.4.3", 3883501792], ["1.4.4", 4036245000], ["1.4.5", 3709621734], ["1.4.6", 126564001], ["1.4.7", 2578159134], ["1.4.8", 4030375949], ["1.4.9", 1779093123], ["1.4.10", 960077759], ["1.4.11", 1301698375], ["1.4.12", 1021451886], ["1.4.13", 4276157149], ["1.4.14", 3425072247], ["2", 1691106288], ["2.1", 2252730716], ["2.2", 3865327429], ["2.3", 302849152], ["2.4", 2607853018], ["2.5", 349643670], ["3", 2477525452], ["3.1", 3495963274], ["3.2", 3651316975], ["3.2.1", 2395011939], ["3.2.2", 2397922167], ["3.2.2.1", 2068644661], ["3.2.2.2", 2113855466], ["3.2.2.3", 21858278], ["3.2.2.4", 3861260160], ["3.2.3", 1608387696], ["3.2.3.1", 474551234], ["3.2.3.2", 3457217361], ["3.2.3.3", 576273845], ["3.2.3.4", 1307892814], ["3.2.3.5", 3013289498], ["4", 265946192], ["4.1", 3904951212], ["4.2", 1754308679], ["4.3", 4047123094], ["4.4", 3005132996], ["4.5", 119751084], ["5", 1379822019], ["5.1", 2057093347], ["5.2", 3406464700], ["5.3", 818980617], ["5.4", 1511643983], ["5.5", 538910701], ["6", 1746555216], ["6.1", 2869757178], ["6.2", 1913337377], ["6.3", 4056403380], ["6.4", 3064327134], ["6.5", 688713066], ["7", 3257911520], ["7.1", 1260641759], ["7.2", 3428405702], ["7.3", 3737317039], ["7.4", 1280893681], ["7.5", 772868739], ["8", 3848429943], ["8.1", 2116871242], ["8.2", 4293376213], ["8.3", 1534449945], ["8.4", 233071417], ["8.5", 3366625926], ["8.6", 3160016042], ["8.7", 3539340789], ["8.8", 2749532629], ["8.9", 2742584903], ["8.10", 1928179147], ["8.11", 2245428246], ["8.12", 339141425], ["8.13", 2512629556], ["8.14", 1742028459], ["8.15", 3852865258], ["8.16", 2656605278], ["9", 1753781470], ["9.1", 2426591159], ["9.2", 3411835784], ["9.3", 4156389373], ["9.4", 874199043], ["9.5", 2949034513], ["10", 683906902], ["10.1", 2038854247], ["10.2", 2384572173], ["10.3", 107107435], ["10.3.1", 2809811356], ["10.3.2", 324803277], ["10.3.3", 2789635093], ["10.3.4", 85461924], ["10.3.5", 1136931654], ["10.3.6", 891565402], ["10.3.7", 4232900853], ["10.3.8", 230613861], ["10.3.9", 255659089], ["10.3.10", 2374931177], ["10.3.11", 1827431695], ["10.3.12", 2848600912], ["10.3.13", 4173366732]], [["1", 3593389365], ["1.1", 2049599158], ["1.2", 1310656754], ["1.3", 127665941], ["1.3.1", 1290239815], ["1.3.2", 4019397804], ["1.3.3", 2120041421], ["1.3.4", 3177613634], ["2", 590599728], ["3", 2061710097], ["3.1", 2549623246], ["3.1.1", 1665628607], ["3.1.2", 2530602275], ["3.1.3", 427367870], ["3.1.4", 852066680], ["3.2", 904581532], ["3.2.1", 1001319177], ["3.2.2", 4276019495], ["3.2.3", 2307522982], ["3.2.4", 3529278485], ["4", 393580859], ["4.1", 1004664365], ["4.1.1", 2102659405], ["4.1.2", 248754910], ["4.1.2.1", 3833359904], ["4.1.2.2", 1210561406], ["4.1.3", 2949993941], ["4.1.3.1", 2944636585], ["4.1.3.2", 1501008234], ["4.1.3.3", 726754365], ["4.1.3.4", 331820655], ["4.1.3.5", 3644024856], ["4.1.3.6", 1761469040], ["4.1.3.7", 3429134378], ["4.1.4", 3039282107], ["4.1.4.1", 732579737], ["4.1.4.2", 667506195], ["4.1.4.3", 4213915537], ["4.1.4.4", 53971019], ["4.1.5", 1420460657], ["4.2", 884186616], ["4.2.1", 4062325679], ["4.2.2", 1120290505], ["4.2.3", 657113585], ["5", 3252508910], ["5.1", 1345632226], ["5.1.1", 2277423268], ["5.1.2", 1596153755], ["5.1.3", 716144904], ["5.1.4", 1405411912], ["5.2", 899800046], ["5.2.1", 3317134367], ["5.2.2", 4228620138], ["5.2.3", 2260768321], ["5.2.4", 1835657507], ["5.3", 2304173143], ["5.3.1", 2001997231], ["5.3.1.1", 571981677], ["5.3.1.2", 4002636740], ["5.3.1.3", 36102575], ["5.3.1.4", 3917995261], ["5.3.1.5", 3659998495], ["5.3.2", 900590102], ["5.3.2.1", 3113421222], ["5.3.2.2", 1763202985], ["5.3.2.3", 1838093642], ["5.3.2.4", 2156239910], ["5.3.3", 1339137483], ["5.3.3.1", 3046639310], ["5.3.3.1.1", 3782070474], ["5.3.3.1.2", 2057492517], ["5.3.3.1.3", 1166324062], ["5.3.3.1.4", 3188819410], ["5.3.3.1.5", 1836766466], ["5.3.3.2", 1455689116], ["5.3.4", 3231570054], ["5.3.4.1", 3644993840], ["5.3.4.2", 4154167759], ["5.3.4.3", 2610814212], ["5.3.4.4", 3157665132], ["5.3.5", 341785011], ["5.3.5.1", 610815153], ["5.3.5.2", 1759450128], ["5.3.5.3", 593535299], ["5.3.5.4", 3078198905], ["5.3.6", 2514374939], ["5.3.7", 3209686066], ["5.4", 2912575202], ["5.4.1", 3441971566], ["5.4.2", 2809794385], ["5.4.3", 1670868940], ["5.4.4", 2758816074], ["5.5", 328663948], ["5.6", 2736856948], ["6", 159805725], ["6.1", 1713640986], ["6.2", 1519506857], ["6.3", 23006652], ["7", 930510829], ["7.1", 4159345859], ["7.2", 2361241560], ["7.3", 3807962587], ["7.4", 1932786641], ["8", 1494187393], ["9", 1915594722], ["9.1", 753878351], ["9.2", 512874398], ["10", 3756675778], ["10.1", 3553876332], ["10.2", 74504237]]],base26={"format": "assistente-concurso-v1", "name": "Receita Federal · Analista-Tributário", "source": "RFB · Edital 1/2026 · Analista-Tributário · programa numerado do Anexo I · FGV · https://conhecimento.fgv.br/sites/default/files/concursos/rfb_concuro_edital_2026_minuta_rev_mw_17_12_26-1-1_0.pdf", "examDay": "2027-03-21", "groups": [{"name": "Português", "questions": 10, "weight": 10, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 47", "note": "Módulo I · Básicas · 10 questões × 1 = 10 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Compreensão e interpretação de textos de gêneros variados.\n2. Tipos ou modos de organização textual.\n2.1. Narração.\n2.2. Descrição.\n2.3. Argumentação.\n3. Organização e estruturação do texto.\n3.1. Coerência e coesão textual.\n3.1.1. Referenciação, substituição e repetição.\n3.1.2. Emprego de conectores e relações de sentido por eles estabelecidas.\n3.1.3. Encadeamento e progressão das ideias no texto.\n4. Semântica.\n4.1. Significado e emprego de palavras e expressões no contexto.\n4.2. Sinonímia, antonímia e polissemia.\n4.3. Sentido literal e figurado.\n5. Morfologia.\n5.1. Reconhecimento, emprego e sentido das classes de palavras.\n5.2. Processos de formação e flexão de palavras.\n5.3. Emprego de tempos e modos verbais.\n6. Sintaxe.\n6.1. Frase, oração e período.\n6.2. Termos da oração.\n6.3. Relações de coordenação e subordinação.\n6.4. Concordância nominal e verbal.\n6.5. Transitividade verbal e regência nominal e verbal.\n6.6. Colocação dos pronomes átonos.\n7. Ortografia e acentuação gráfica.\n7.1. Ortografia.\n7.2. Acentuação gráfica.\n8. Emprego do sinal indicativo de crase.\n9. Pontuação.\n9.1. Emprego dos sinais de pontuação.\n9.2. Efeitos de sentido decorrentes da pontuação.\n10. Reescrita de frases, períodos e parágrafos.\n10.1. Substituição de palavras e trechos.\n10.2. Deslocamento e reorganização de estruturas.\n10.3. Paralelismo.\n10.4. Preservação e alteração de sentidos.\n11. Variação linguística.\n11.1. Níveis de formalidade.\n11.2. Adequação à norma-padrão. Observação: os conteúdos deste programa serão abordados sob a perspectiva textual, considerando-se sua função na organização, na compreensão e na construção dos sentidos dos textos, sem ênfase em nomenclaturas, classificações ou exceções gramaticais descontextualizadas."}, {"name": "Inglês", "questions": 8, "weight": 8, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 47", "note": "Módulo I · Básicas · 8 questões × 1 = 8 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Compreensão e interpretação de textos em língua inglesa.\n1.1. Vocabulário e estruturas gramaticais relevantes à construção dos sentidos do texto.\n1.2. Identificação de ideias principais e secundárias.\n1.3. Identificação de informações explícitas e implícitas e realização de inferências.\n1.4. Relações entre informações e ideias apresentadas em um mesmo texto ou em textos distintos. Observação: os conhecimentos de vocabulário e de estruturas gramaticais serão avaliados de forma contextualizada, em função de sua contribuição para a compreensão e a construção dos sentidos dos textos."}, {"name": "Raciocínio Lógico-Matemático e Estatística", "questions": 8, "weight": 8, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 47–48", "note": "Módulo I · Básicas · 8 questões × 1 = 8 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Raciocínio Lógico-Matemático.\n1.1. Lógica.\n1.1.1. Proposições.\n1.1.2. Conectivos.\n1.1.3. Equivalências lógicas.\n1.1.4. Quantificadores.\n1.1.5. Predicados.\n1.2. Conjuntos e suas operações.\n1.2.1. Diagramas.\n1.3. Números inteiros, racionais e reais, suas operações, porcentagem e juros.\n1.4. Proporcionalidade direta e inversa.\n1.5. Medidas.\n1.5.1. Comprimento.\n1.5.2. Área.\n1.5.3. Volume.\n1.5.4. Massa.\n1.5.5. Tempo.\n1.6. Estrutura lógica de relações arbitrárias entre pessoas, lugares, objetos ou eventos fictícios.\n1.6.1. Dedução de novas informações das relações fornecidas.\n1.6.2. Avaliação das condições usadas para estabelecer a estrutura das relações fornecidas.\n1.7. Compreensão e análise da lógica de uma situação, utilizando as funções intelectuais.\n1.7.1. Raciocínio verbal.\n1.7.2. Raciocínio matemático.\n1.7.3. Raciocínio sequencial.\n1.7.4. Orientação espacial.\n1.7.5. Orientação temporal.\n1.7.6. Formação de conceitos.\n1.7.7. Discriminação de elementos.\n1.8. Compreensão de dados apresentados em gráficos e tabelas.\n1.9. Raciocínio lógico envolvendo problemas aritméticos, geométricos e matriciais.\n1.10. Problemas de contagem e noções de probabilidade.\n1.11. Geometria básica.\n1.11.1. Ângulos.\n1.11.2. Triângulos.\n1.11.3. Polígonos.\n1.11.4. Distâncias.\n1.11.5. Proporcionalidade.\n1.11.6. Perímetro.\n1.11.7. Área.\n1.12. Plano cartesiano.\n1.12.1. Sistema de coordenadas.\n1.12.2. Distância.\n1.13. Problemas de lógica e raciocínio.\n2. Estatística.\n2.1. Estatística descritiva.\n2.1.1. Tabelas.\n2.1.2. Gráficos.\n2.1.3. Medidas de tendência central.\n2.1.4. Dispersão.\n2.1.5. Posição.\n2.2. Probabilidade.\n2.2.1. Probabilidade condicional.\n2.2.2. Independência.\n2.2.3. Teorema de Bayes.\n2.2.4. Distribuições de probabilidade.\n2.2.4.1. Binomial.\n2.2.4.2. Poisson.\n2.2.4.3. Normal.\n2.2.4.4. Exponencial.\n2.3. Inferência estatística.\n2.3.1. Amostragem.\n2.3.2. Estimação pontual.\n2.3.3. Estimação intervalar.\n2.3.4. Testes de hipóteses.\n2.3.5. Valor-p.\n2.3.6. Poder do teste.\n2.4. Correlação e regressão.\n2.4.1. Correlação.\n2.4.2. Regressão linear simples.\n2.4.3. Regressão linear múltipla.\n2.4.4. Regressão logística."}, {"name": "Direito Constitucional", "questions": 8, "weight": 8, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 48", "note": "Módulo I · Básicas · 8 questões × 1 = 8 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Teoria Geral do Estado.\n2. Os Poderes do Estado e as respectivas funções.\n3. Teoria geral da Constituição.\n3.1. Conceito.\n3.2. Origens.\n3.3. Conteúdo e elementos.\n3.4. Estrutura.\n3.5. Classificação.\n3.6. Hermenêutica e interpretação constitucional.\n4. Supremacia da Constituição.\n5. Aplicabilidade e eficácia das normas constitucionais.\n5.1. Normas de eficácia plena, contida e limitada.\n5.2. Normas programáticas.\n6. Poder constituinte.\n7. Os princípios constitucionais.\n8. Controle de constitucionalidade.\n8.1. Conceito, espécies e modelos de controle de constitucionalidade.\n8.2. Inconstitucionalidade por ação e por omissão.\n8.3. Controle difuso e controle concentrado.\n8.4. Competência dos tribunais.\n8.5. Efeitos das decisões no controle de constitucionalidade.\n9. Emenda, reforma e revisão constitucional.\n10. Hierarquia das normas jurídicas.\n11. Dos princípios fundamentais da Constituição da República Federativa do Brasil.\n12. Dos direitos e garantias fundamentais.\n13. Da organização político-administrativa do Estado: União, Estados, Distrito Federal e Municípios.\n13.1. Repartição constitucional de competências.\n13.2. Da Administração Pública: princípios e disposições gerais.\n13.3. Dos servidores públicos.\n14. A organização dos Poderes.\n14.1. O Poder Legislativo.\n14.1.1. A fiscalização contábil, financeira e orçamentária.\n14.1.2. Controle externo e sistemas de controle interno.\n14.1.3. Tribunal de Contas da União.\n14.1.4. Processo legislativo.\n14.2. O Poder Executivo.\n14.2.1. O Presidente e o Vice-Presidente da República.\n14.2.2. As atribuições do Presidente da República.\n14.2.3. A responsabilidade do Presidente da República.\n14.2.4. Os Ministros de Estado.\n14.3. O Poder Judiciário.\n14.3.1. Disposições gerais.\n14.3.2. O Supremo Tribunal Federal.\n14.3.3. O Superior Tribunal de Justiça.\n14.3.4. Os Tribunais Regionais Federais e os Juízes Federais.\n15. Funções essenciais à Justiça: Ministério Público, Advocacia Pública, Advocacia e Defensoria Pública.\n16. A defesa do Estado e das instituições democráticas.\n17. Da tributação e do orçamento.\n17.1. Sistema Tributário Nacional.\n17.1.1. Disposições gerais.\n17.1.2. Repartição das receitas tributárias.\n17.2. Das finanças públicas.\n17.2.1. Do orçamento.\n18. Da ordem econômica e financeira.\n19. Da ordem social.\n20. Das disposições constitucionais gerais e do Ato das Disposições Constitucionais Transitórias (ADCT)."}, {"name": "Direito Administrativo", "questions": 8, "weight": 8, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 48–49", "note": "Módulo I · Básicas · 8 questões × 1 = 8 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Administração pública: princípios básicos.\n2. Poderes administrativos.\n2.1. Poder hierárquico.\n2.2. Poder disciplinar.\n2.3. Poder regulamentar.\n2.4. Poder de polícia.\n2.5. Uso e abuso do poder.\n3. Ato administrativo.\n3.1. Conceito, requisitos e atributos.\n3.2. Anulação, revogação e convalidação.\n3.3. Discricionariedade e vinculação.\n4. Organização administrativa.\n4.1. Administração direta e indireta.\n4.2. Administração centralizada e descentralizada.\n4.2.1. Autarquias.\n4.2.2. Fundações.\n4.2.3. Empresas públicas.\n4.2.4. Sociedades de economia mista.\n5. Consórcios públicos (Lei nº 11.107/2005).\n6. Órgãos públicos.\n6.1. Conceito.\n6.2. Natureza.\n6.3. Classificação.\n7. Servidores públicos.\n7.1. Cargo.\n7.2. Emprego público.\n7.3. Função pública.\n8. Regime Jurídico dos Servidores Públicos Civis da União (Lei nº 8.112/1990).\n8.1. Disposições preliminares.\n8.1.1. Provimento.\n8.1.2. Vacância.\n8.1.3. Remoção.\n8.1.4. Redistribuição.\n8.1.5. Substituição.\n8.2. Direitos e vantagens.\n8.2.1. Vencimento.\n8.2.2. Remuneração.\n8.2.3. Vantagens.\n8.2.4. Férias.\n8.2.5. Licenças.\n8.2.6. Afastamentos.\n8.2.7. Direito de petição.\n8.3. Regime disciplinar.\n8.3.1. Deveres e proibições.\n8.3.2. Acumulação.\n8.3.3. Responsabilidades.\n8.3.4. Penalidades.\n8.4. Processo administrativo disciplinar.\n9. Processo administrativo (Lei nº 9.784/1999).\n10. Controle e responsabilização da administração.\n10.1. Controle administrativo.\n10.2. Controle judicial.\n10.3. Controle legislativo.\n11. Responsabilidade extracontratual do Estado.\n12. Improbidade Administrativa (Lei nº 8.429/1992).\n13. Lei de Licitações e Contratos da Administração Pública (Lei nº 14.133/2021).\n14. Serviços públicos.\n14.1. Disposições Preliminares.\n14.1.1. Conceito.\n14.1.2. Pressupostos constitucionais.\n14.1.3. Regime jurídico.\n14.1.4. Princípios do serviço público.\n14.1.5. Usuário.\n14.1.6. Titularidade.\n14.2. Delegação de serviço público.\n14.2.1. Autorização.\n14.2.2. Permissão.\n14.2.3. Concessão.\n15. Bens públicos.\n15.1. Disposições Preliminares.\n15.1.1. Regime jurídico.\n15.1.2. Classificação.\n15.1.3. Administração.\n15.1.4. Aquisição.\n15.1.5. Alienação.\n15.2. Utilização por terceiros.\n15.2.1. Autorização de uso.\n15.2.2. Permissão de uso.\n15.2.3. Concessão de uso.\n15.2.4. Concessão de direito real de uso.\n15.2.5. Cessão de uso.\n16. Intervenção do Estado na propriedade.\n16.1. Desapropriação.\n16.2. Servidão administrativa.\n16.3. Tombamento.\n16.4. Requisição administrativa.\n16.5. Ocupação temporária.\n16.6. Limitação administrativa.\n17. Terceiro Setor.\n17.1. Entes paraestatais.\n18. Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).\n19. Lei de Acesso à Informação (Lei nº 12.527/2011)."}, {"name": "Administração Geral e Pública e Finanças Públicas", "questions": 8, "weight": 8, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 49", "note": "Módulo I · Básicas · 8 questões × 1 = 8 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Administração Geral:\n1.1. Fundamentos da Administração e das Organizações.\n1.1.1. Abordagem clássica.\n1.1.2. Abordagem burocrática.\n1.1.3. Abordagem das relações humanas.\n1.1.4. Abordagem sistêmica.\n1.1.5. Abordagem contingencial.\n1.2. Funções da administração.\n1.2.1. Planejamento.\n1.2.2. Organização.\n1.2.3. Direção.\n1.2.4. Controle.\n1.3. Níveis de planejamento.\n1.3.1. Planejamento estratégico.\n1.3.2. Planejamento tático.\n1.3.3. Planejamento operacional.\n1.4. Comportamento Organizacional e Gestão de Pessoas.\n1.4.1. Comportamento organizacional.\n1.4.1.1. Cultura organizacional.\n1.4.1.2. Motivação.\n1.4.1.3. Liderança.\n1.4.1.4. Comunicação organizacional.\n1.4.1.5. Trabalho em equipe.\n1.4.1.6. Gestão de conflitos e negociação.\n1.4.2. Gestão de pessoas.\n1.4.2.1. Planejamento da força de trabalho.\n1.4.2.2. Gestão por competências.\n1.4.2.3. Gestão do desempenho.\n1.5. Gestão Organizacional.\n1.5.1. Gestão por resultados.\n1.5.1.1. Objetivos e metas.\n1.5.1.2. Indicadores de desempenho.\n1.5.1.3. Monitoramento e avaliação de resultados.\n1.5.2. Gestão de processos.\n1.5.2.1. Abordagem por processos.\n1.5.2.2. Mapeamento e análise de processos.\n1.5.2.3. Racionalização e melhoria de processos.\n1.5.2.4. Gerenciamento de Processos de Negócio (Business Process Management – BPM).\n1.5.3. Gestão de projetos.\n1.5.3.1. Ciclo de vida de projetos.\n1.5.3.2. Planejamento, execução, monitoramento e encerramento de projetos.\n1.5.4. Gestão de riscos.\n1.5.4.1. Identificação de riscos.\n1.5.4.2. Avaliação de riscos.\n1.5.4.3. Tratamento de riscos.\n1.5.4.4. Monitoramento de riscos.\n2. Administração Pública:\n2.1. Administração e Governança Públicas.\n2.1.1. Evolução da Administração Pública.\n2.1.1.1. Modelo patrimonial.\n2.1.1.2. Modelo burocrático.\n2.1.1.3. Modelo gerencial.\n2.1.2. Nova Gestão Pública (New Public Management – NPM).\n2.1.3. Governança e gestão públicas.\n2.1.3.1. Conceitos, distinções e relações.\n2.1.3.2. Funções da governança pública: avaliar, direcionar e monitorar.\n2.1.3.3. Mecanismos de governança pública: liderança, estratégia e controle.\n2.1.3.4. Entregas, resultados e geração de valor público.\n2.1.4. Transparência, accountability, participação e controle social.\n2.2. Governo Digital, Serviços Públicos e Inovação.\n2.2.1. Princípios e diretrizes do governo digital e da eficiência pública.\n2.2.2. Transformação digital e integração de serviços e canais de atendimento.\n2.2.3. Prestação de serviços públicos com foco no usuário.\n2.2.3.1. Simplificação e acessibilidade.\n2.2.3.2. Experiência e satisfação dos usuários.\n2.2.4. Inovação e transformação de processos e serviços públicos.\n2.2.4.1. Redesenho e melhoria de processos e serviços.\n2.2.4.2. Incorporação de tecnologias aos processos de trabalho.\n2.3. Ciclo de políticas públicas.\n2.3.1. Formação da agenda.\n2.3.2. Formulação.\n2.3.3. Implementação.\n2.3.4. Monitoramento.\n2.3.5. Avaliação.\n3. Finanças Públicas:\n3.1. Funções econômicas do Estado.\n3.1.1. Função alocativa.\n3.1.2. Função distributiva.\n3.1.3. Função estabilizadora.\n3.2. Financiamento da atuação estatal.\n3.2.1. Ingressos e receitas públicos: conceitos, distinções e classificações fundamentais.\n3.2.2. Fontes tributárias e não tributárias de financiamento público.\n3.2.3. Tributação como instrumento de financiamento do Estado e de atuação econômica e social"}, {"name": "Fluência em Dados", "questions": 10, "weight": 10, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 49–50", "note": "Módulo I · Básicas · 10 questões × 1 = 10 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Conceitos.\n1.1. Atributos.\n1.2. Métricas.\n1.3. Transformação de dados.\n2. Análise de Dados.\n2.1. Conceitos de analytics.\n2.2. Agrupamentos.\n2.3. Tendências.\n2.4. Projeções.\n3. Visualização de dados.\n3.1. Microsoft Fabric.\n3.2. Bibliotecas de visualização de dados para Python, R e JavaScript.\n4. Governança de Dados.\n4.1. Conceitos.\n4.2. Papéis.\n4.3. Tipos: centralizada, compartilhada e federada.\n5. Qualidade de Dados.\n5.1. Conceitos.\n5.2. Dimensões.\n6. Versionamento de códigos.\n6.1. Ferramentas.\n6.2. Comandos.\n7. Linguagens de programação.\n7.1. SQL.\n7.2. Python.\n7.3. R.\n8. Bancos de dados.\n8.1. Bancos de dados relacionais.\n8.2. Bancos de dados não relacionais.\n8.3. Modelagem de dados.\n8.4. Principais SGBDs relacionais.\n8.5. Principais SGBDs não relacionais (NoSQL).\n9. Big Data.\n9.1. Soluções para Big Data.\n9.2. Big Data em relação a outras disciplinas.\n9.3. Arquitetura de Big Data.\n9.4. Modelos de entrega e distribuição de serviços de Big Data.\n10. Computação em nuvens.\n10.1. Plataformas de computação em nuvem para Big Data.\n11. Ciência de dados.\n11.1. Importância da informação.\n11.2. Ciclo de vida do processo de ciência de dados.\n11.3. Papéis dos envolvidos em projetos de ciência de dados.\n12. Inteligência Artificial.\n12.1. Conceitos e aplicações de inteligência artificial e de aprendizado de máquina.\n13. Inteligência artificial generativa.\n13.1. Modelos de linguagem de grande escala (LLMs).\n13.2. Capacidades e limitações.\n13.3. Erro probabilístico, alucinação e viés algorítmico.\n13.4. Conceitos básicos de engenharia de prompts e de verificação de resultados gerados.\n14. Ética, riscos e governança da inteligência artificial.\n14.1. Transparência e explicabilidade.\n14.2. Mitigação de vieses.\n14.3. Supervisão humana e responsabilidade decisória do agente público.\n14.4. Proteção de dados pessoais e protegidos por sigilo legal em sistemas de inteligência artificial.\n14.5. Política de Inteligência Artificial no âmbito da Secretaria Especial da Receita Federal do Brasil (Portaria RFB nº 647/2026).\n15. Processamento de linguagem natural.\n16. Segurança da informação aplicada à fluência em dados.\n16.1. Conceitos fundamentais de confidencialidade, integridade, disponibilidade e autenticidade.\n16.2. Classificação da informação.\n16.3. Privacidade e proteção de dados.\n16.4. Controle de acesso.\n16.5. Principais riscos em projetos orientados por dados: vazamento, alteração indevida, acesso não autorizado, perda de dados e uso inadequado.\n16.6. Compartilhamento seguro de arquivos, pastas, dashboards e relatórios.\n17. Criptografia e proteção técnica básica.\n17.1. Noções de criptografia em repouso e em trânsito.\n17.2. HTTPS, VPN e armazenamento criptografado.\n18. Riscos humanos e engenharia social: phishing, smishing, golpes por e-mail e mensagens falsas.\n18.1. Manipulação para obtenção de dados.\n19. Segurança em dados usados por IA e automação.\n19.1. Riscos ao inserir dados sensíveis em ferramentas de IA e vazamento de informações em prompts.\n19.2. Cuidados com bases usadas para treinamento, teste e validação."}, {"name": "Contabilidade Geral", "questions": 16, "weight": 32, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 50–51", "note": "Módulo II · Específicas · 16 questões × 2 = 32 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Estrutura Conceitual para Elaboração e Divulgação de Relatório Contábil-Financeiro aprovado pelo Conselho Federal de Contabilidade (Normas Brasileiras de Contabilidade – Técnicas Gerais (NBC TG)).\n1.1. Patrimônio: componentes patrimoniais, ativo, passivo e situação líquida. Equação fundamental do patrimônio.\n1.2. Características fundamentais e de melhoria da informação contábil.\n1.3. Entidade que Reporta versus Pessoa Jurídica.\n1.4. Ativos: conceitos, estrutura, classificações, contas, processos de avaliação, registros contábeis e evidenciações.\n1.5. Passivos: conceitos, estrutura, classificações, contas, processos de avaliação, registros contábeis e evidenciações.\n1.6. Patrimônio líquido: capital social, adiantamentos para aumento de capital, ajustes de avaliação patrimonial, ações em tesouraria, prejuízos acumulados, reservas de capital e de lucros, cálculos, constituição, utilização, reversão, registros contábeis e formas de evidenciação.\n2. Fatos contábeis e respectivas variações patrimoniais.\n3. Sistema de contas, contas patrimoniais, de resultado e plano de contas.\n4. Escrituração: conceito e métodos, partidas dobradas, lançamento contábil, rotina, fórmulas, processos de escrituração.\n4.1. Livros Contábeis Obrigatórios, SPED Contábil.\n5. Balancete de verificação: conceito, forma, apresentação, finalidade, elaboração.\n6. Provisões, Passivos Contingentes e Ativos Contingentes (NBC TG 25).\n7. Tratamento das Depreciações, amortização e exaustão, conceitos, determinação da vida útil, forma de cálculo e registros (NBC TG 27 (R4)).\n8. Operações financeiras ativas e passivas, tratamento contábil e cálculo das variações monetárias, das receitas e despesas financeiras, empréstimos e financiamentos: apropriação de principal, juros transcorridos e a transcorrer e tratamento técnico dos ajustes a valor presente.\n9. Despesas antecipadas e receitas antecipadas.\n10. Folha de pagamentos: cálculos, tratamento de encargos e contabilização.\n11. Operações com mercadorias, fatores que alteram valores de compra e venda, forma de registro e apuração do custo das mercadorias ou dos serviços vendidos (NBC TG 16 (R2)).\n12. Ativos Intangíveis, conceito, apropriação, forma de avaliação e registros contábeis (NBC TG 04(R4)).\n13. Apuração do Resultado, incorporação e distribuição do resultado, compensação de prejuízos, tratamento dos dividendos e juros sobre capital próprio, transferência do lucro líquido para reservas, forma de cálculo, utilização e reversão de Reservas (Lei n. 6.404/76 e NBC).\n14. Demonstrações Contábeis, obrigatoriedade de apresentação e elaboração (Lei n. 6.404/76 e NBC).\n14.1. Balanço Patrimonial: obrigatoriedade, apresentação, conteúdo dos grupos e subgrupos.\n14.2. Demonstração do Resultado do Exercício: estrutura, evidenciação, características e elaboração.\n14.3. Demonstração do Resultado Abrangente: conceito, conteúdo e forma de apresentação.\n14.4. Demonstração de Mutações do Patrimônio Líquido: conceito, conteúdo e forma de apresentação.\n14.5. Demonstração do Fluxo de Caixa: obrigatoriedade, conceito, métodos de elaboração e forma de apresentação.\n14.6. Demonstração do Valor Adicionado: conceito, forma de apresentação e elaboração."}, {"name": "Direito Tributário e Previdenciário", "questions": 20, "weight": 40, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 51–52", "note": "Módulo II · Específicas · 20 questões × 2 = 40 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina. Discursiva de 20 a 30 linhas, mínimo de 15 dos 30 pontos.", "body": "1. Direito Tributário.\n1.1. Competência tributária.\n1.2. Limitações constitucionais ao poder de tributar.\n1.2.1. Imunidades.\n1.2.2. Princípios constitucionais tributários.\n1.3. Tributos: conceito, espécies, elementos e classificação.\n1.4. Tributos de competência da União.\n1.5. Tributos de competência dos Estados e do Distrito Federal.\n1.6. Tributos de competência dos Municípios.\n1.7. Legislação tributária.\n1.7.1. Fontes do Direito Tributário.\n1.7.2. Vigência da legislação tributária.\n1.7.3. Aplicação da legislação tributária.\n1.7.4. Interpretação e integração da legislação tributária.\n1.8. Obrigação tributária principal e acessória.\n1.9. Fato gerador da obrigação tributária.\n1.10. Sujeição ativa e passiva.\n1.10.1. Solidariedade.\n1.10.2. Capacidade tributária.\n1.11. Domicílio tributário.\n1.12. Responsabilidade tributária.\n1.12.1. Conceito.\n1.12.2. Responsabilidade dos sucessores.\n1.12.3. Responsabilidade de terceiros.\n1.12.4. Responsabilidade por infrações.\n1.12.5. Substituição tributária.\n1.13. Crédito tributário.\n1.13.1. Conceito.\n1.13.2. Constituição do crédito tributário.\n1.13.3. Lançamento.\n1.13.3.1. Modalidades de lançamento.\n1.13.3.2. Hipóteses de alteração do lançamento.\n1.13.4. Suspensão da exigibilidade do crédito tributário.\n1.13.4.1. Modalidades.\n1.13.5. Extinção do crédito tributário.\n1.13.5.1. Modalidades.\n1.13.6. Exclusão do crédito tributário.\n1.13.6.1. Modalidades.\n1.14. Pagamento indevido, repetição do indébito e compensação.\n1.15. Garantias e privilégios do crédito tributário.\n1.16. Administração tributária.\n1.16.1. Fiscalização.\n1.16.2. Dívida ativa.\n1.16.3. Certidões negativas.\n1.17. Sigilo fiscal.\n1.18. Código de Defesa do Contribuinte (Lei Complementar nº 225/2026).\n1.19. Processo Administrativo Fiscal (Decreto nº 70.235/1972).\n2. Direito Previdenciário.\n2.1. Aspectos teóricos e conceituais da Seguridade Social e Previdência Social.\n2.2. Seguridade Social.\n2.2.1. Origem e evolução legislativa no Brasil.\n2.2.2. Conceituação e distinções: saúde, previdência e assistência.\n2.2.3. Organização e princípios constitucionais.\n2.3. Legislação previdenciária.\n2.3.1. Conteúdo, fontes e autonomia.\n2.3.2. Aplicação das normas previdenciárias.\n2.3.2.1. Vigência, hierarquia, interpretação, integração e eficácia das normas.\n2.3.2.2. Direito intertemporal, direito adquirido, expectativa de direito e proteção da confiança.\n2.3.3. Orientação dos tribunais superiores.\n2.4. Previdência Social: modelos, noções sobre Regime Geral, Regimes Próprios, Regimes Especiais e Previdência Complementar.\n2.5. Regime Geral de Previdência Social.\n2.5.1. Princípios e objetivos.\n2.5.2. O Conselho Nacional de Previdência Social (CNPS).\n2.5.3. Organização da Seguridade Social e Plano de Custeio (Lei nº 8.212/1991).\n2.5.4. Relação Jurídica de Previdência Social.\n2.5.4.1. Filiação e inscrição.\n2.5.4.2. Período de carência.\n2.5.5. Segurados obrigatórios.\n2.5.6. Conceito, características e abrangência de: empregado, empregado doméstico, empresário, contribuinte individual, equiparado ao contribuinte individual, microempreendedor individual (MEI), trabalhador avulso e segurado especial e segurado facultativo.\n2.5.7. Qualidade de segurado: manutenção e perda.\n2.5.7.1. Período de graça.\n2.5.8. Dependentes: conceito, características, filiação e inscrição.\n2.6. Trabalhadores excluídos do Regime Geral.\n2.7. Empresa e empregador doméstico: conceito previdenciário.\n2.8. Financiamento da seguridade social.\n2.8.1. Fontes de custeio.\n2.8.1.1. Contribuições sociais: natureza e espécies.\n2.8.2. Receitas da União.\n2.8.3. Receitas das contribuições sociais: dos segurados, das empresas, do empregador doméstico, do produtor rural, do clube de futebol profissional, de concursos de prognósticos e de outras fontes.\n2.8.4. Prescrição e decadência.\n2.8.5. Salário de contribuição.\n2.8.5.1. Conceito.\n2.8.5.2. Parcelas integrantes e parcelas não integrantes.\n2.8.5.3. Limites mínimo e máximo.\n2.8.5.4. Salário-base: enquadramento, fracionamento, progressão e regressão.\n2.8.5.5. Proporcionalidade.\n2.8.5.6. Reajustamento.\n2.8.6. Arrecadação e recolhimento das contribuições destinadas à seguridade social.\n2.8.6.1. Obrigações da empresa e demais contribuintes.\n2.8.6.2. Prazo de recolhimento.\n2.9. Responsabilidade solidária: conceito, natureza jurídica e características.\n2.9.1. Aplicação na construção civil, na cessão de mão de obra e em grupo econômico.\n2.10. Isenções e parcelamentos de contribuições: requisitos, manutenção e perda.\n2.11. Ilícito tributário: ilícito administrativo tributário, infrações à legislação previdenciária, ilícito penal previdenciário, crimes contra a seguridade social."}, {"name": "Legislação Tributária", "questions": 22, "weight": 44, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 52", "note": "Módulo II · Específicas · 22 questões × 2 = 44 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Imposto sobre a Renda e Proventos de Qualquer Natureza.\n1.1. Princípios e regras constitucionais aplicáveis ao imposto.\n1.2. Critérios orientadores.\n1.2.1. Renda e Proventos. Conceito.\n1.2.2. Disponibilidade econômica ou jurídica.\n1.2.3. Acréscimo patrimonial.\n1.3. Tributação das Pessoas Físicas.\n1.3.1. Fato Gerador.\n1.3.2. Sujeição Passiva.\n1.3.3. Base de Cálculo.\n1.3.4. Deduções.\n1.3.5. Tributação exclusiva.\n1.3.6. Sistema de bases correntes.\n1.3.7. Recolhimento mensal obrigatório (carnê-leão).\n1.3.8. Tributação definitiva.\n1.3.9. Ajuste anual.\n1.4. Tributação das Pessoas Jurídicas.\n1.4.1. Fato Gerador.\n1.4.2. Sujeição Passiva.\n1.4.3. Base de Cálculo.\n1.4.4. Despesas dedutíveis e indedutíveis.\n1.4.5. Lucro Real.\n1.4.6. Lucro Presumido.\n1.4.7. Lucro Arbitrado.\n1.4.8. Lucros, rendimentos e ganhos de capital obtidos no exterior.\n1.4.9. Preços de transferência.\n1.4.10. Investimentos em sociedades coligadas e controladas avaliados pelo método do patrimônio líquido.\n1.4.11. Reorganizações societárias.\n1.4.12. Tributação na fonte.\n1.4.13. Regime de caixa e regime de competência.\n1.4.14. Apuração.\n2. Contribuição Social sobre o Lucro Líquido.\n2.1. Princípios e regras constitucionais aplicáveis à contribuição.\n2.2. Fato Gerador.\n2.3. Sujeição Passiva.\n2.4. Base de Cálculo.\n2.5. Apuração.\n3. Contribuições Sociais.\n3.1. Princípios e regras constitucionais aplicáveis às contribuições sociais.\n3.2. Contribuição para o PIS/Pasep e Contribuição para o Financiamento da Seguridade Social – COFINS.\n3.2.1. Princípios e regras constitucionais aplicáveis às contribuições.\n3.2.2. Regime de apuração cumulativa.\n3.2.2.1. Fato Gerador.\n3.2.2.2. Sujeição Passiva.\n3.2.2.3. Base de Cálculo.\n3.2.2.4. Apuração.\n3.2.3. Regime de apuração não cumulativa.\n3.2.3.1. Fato Gerador.\n3.2.3.2. Sujeição Passiva.\n3.2.3.3. Créditos.\n3.2.3.4. Base de Cálculo.\n3.2.3.5. Apuração.\n4. Imposto sobre Produtos Industrializados.\n4.1. Princípios e regras constitucionais aplicáveis ao imposto.\n4.2. Fato Gerador.\n4.3. Sujeição Passiva.\n4.4. Base de Cálculo.\n4.5. Apuração.\n5. Imposto sobre Operações de Crédito, Câmbio e Seguro, ou relativas a Títulos ou Valores Mobiliários.\n5.1. Princípios e regras constitucionais aplicáveis ao imposto.\n5.2. Fato Gerador.\n5.3. Sujeição Passiva.\n5.4. Base de Cálculo.\n5.5. Apuração.\n6. Imposto sobre a Propriedade Territorial Rural.\n6.1. Princípios e regras constitucionais aplicáveis ao imposto.\n6.2. Fato Gerador.\n6.3. Sujeição Passiva.\n6.4. Base de Cálculo.\n6.5. Apuração.\n7. Contribuição de Intervenção no Domínio Econômico incidente sobre a comercialização de petróleo e seus derivados, gás natural e seus derivados, e álcool etílico combustível.\n7.1. Princípios e regras constitucionais aplicáveis à contribuição.\n7.2. Fato Gerador.\n7.3. Sujeição Passiva.\n7.4. Base de Cálculo.\n7.5. Apuração.\n8. Contribuição Social sobre Bens e Serviços nas Operações sobre Bens e Serviços.\n8.1. Princípios e regras constitucionais aplicáveis à contribuição.\n8.2. Hipóteses de Incidência.\n8.3. Imunidades.\n8.4. Fato Gerador.\n8.5. Local da operação.\n8.6. Base de Cálculo.\n8.7. Alíquotas.\n8.8. Sujeição passiva.\n8.9. Modalidades de extinção dos débitos.\n8.10. Pagamento indevido ou a maior.\n8.11. Ressarcimento.\n8.12. Regimes de Apuração.\n8.13. Não Cumulatividade.\n8.14. Devolução e Cancelamento.\n8.15. Correção do valor do débito.\n8.16. Bens e Serviços de uso ou consumo pessoal.\n9. Imposto Seletivo.\n9.1. Princípios e regras constitucionais aplicáveis ao imposto.\n9.2. Fato Gerador.\n9.3. Sujeição Passiva.\n9.4. Base de Cálculo.\n9.5. Apuração.\n10. Simples Nacional.\n10.1. Definição de Microempresa e Empresa de Pequeno Porte.\n10.2. Inscrição e Baixa.\n10.3. Tributos e Contribuições.\n10.3.1. Instituição e Abrangência.\n10.3.2. Vedações ao ingresso.\n10.3.3. Alíquotas e Base de Cálculo.\n10.3.4. Recolhimento dos tributos devidos.\n10.3.5. Repasse da arrecadação.\n10.3.6. Créditos.\n10.3.7. Obrigações Fiscais Acessórias.\n10.3.8. Exclusão.\n10.3.9. Fiscalização.\n10.3.10. Omissão de receita.\n10.3.11. Acréscimos legais.\n10.3.12. Processo Administrativo.\n10.3.13. Processo Judicial."}, {"name": "Legislação Aduaneira", "questions": 22, "weight": 44, "basis": "pontos", "source": "Edital RFB 1/2026 · itens 9.6 e 9.7 · Anexo I, p. 52–53", "note": "Módulo II · Específicas · 22 questões × 2 = 44 pontos. Mínimo de 50% no módulo e pelo menos um acerto por disciplina.", "body": "1. Jurisdição Aduaneira.\n1.1. Território Aduaneiro.\n1.2. Locais e Recintos Alfandegados.\n1.3. Sujeitos de Comércio Exterior.\n1.3.1. Administração Aduaneira.\n1.3.2. Órgãos Públicos Intervenientes no Comércio Exterior.\n1.3.3. Pessoas Intervenientes no Comércio Exterior.\n1.3.4. Coordenação e Cooperação dos Sujeitos de Comércio Exterior.\n2. Controle Aduaneiro de Veículos.\n3. Controle Aduaneiro de Mercadorias.\n3.1. Despacho Aduaneiro.\n3.1.1. Despacho Aduaneiro de Importação.\n3.1.2. Despacho Aduaneiro de Exportação.\n3.1.3. Novos Procedimentos de Importação e Exportação - Portal Único de Comércio Exterior.\n3.1.4. Casos Especiais.\n3.2. Normas Especiais.\n3.2.1. Abandono de Mercadoria.\n3.2.2. Mercadorias Presumidas Idênticas.\n3.2.3. Tráfego Postal.\n3.2.4. Mercadoria de Importação não Autorizada.\n4. Regimes Aduaneiros Especiais e Aplicados em Áreas Especiais.\n4.1. Regimes Aduaneiros Especiais.\n4.1.1. Trânsito Aduaneiro.\n4.1.2. Regimes de Permanência Temporária.\n4.1.2.1. Admissão Temporária.\n4.1.2.2. Exportação Temporária.\n4.1.3. Regimes de Depósito Aduaneiro.\n4.1.3.1. Entreposto Aduaneiro.\n4.1.3.2. Depósito Especial.\n4.1.3.3. Depósito Afiançado.\n4.1.3.4. Depósito Franco.\n4.1.3.5. Depósito Alfandegado Certificado.\n4.1.3.6. Loja Franca.\n4.1.3.7. Entreposto Industrial da Zona Franca de Manaus.\n4.1.4. Regimes de Aperfeiçoamento.\n4.1.4.1. Drawback Suspensão.\n4.1.4.2. Regime de Entreposto Aduaneiro sob Controle Aduaneiro Informatizado – Recof.\n4.1.4.3. Admissão Temporária para Aperfeiçoamento Ativo.\n4.1.4.4. Exportação Temporária para Aperfeiçoamento Passivo.\n4.1.5. Regime Aduaneiro Especial de Exportação e de Importação de Bens Destinados às Atividades de Pesquisa e Lavra das Jazidas de Petróleo e Gás Natural – Repetro.\n4.2. Regimes Aduaneiros Aplicados em Áreas Especiais.\n4.2.1. Zona Franca de Manaus.\n4.2.2. Áreas de Livre Comércio.\n4.2.3. Zonas de Processamento de Exportação (ZPE).\n5. Tributos Incidentes sobre as Mercadorias nas Operações de Comércio Exterior.\n5.1. Imposto de Importação.\n5.1.1. Incidência e Fato Gerador.\n5.1.2. Sujeição Passiva.\n5.1.3. Cálculo e Pagamento.\n5.1.4. Imunidades, Isenções e Reduções.\n5.2. Imposto de Exportação.\n5.2.1. Incidência e Fato Gerador.\n5.2.2. Sujeição Passiva.\n5.2.3. Cálculo e Pagamento.\n5.2.4. Isenções e Incentivos Fiscais na Exportação.\n5.3. Demais Tributos nas Operações de Comércio Exterior.\n5.3.1. Imposto sobre Produtos Industrializados Vinculados à Importação.\n5.3.1.1. Incidência e Fato Gerador.\n5.3.1.2. Sujeição Passiva.\n5.3.1.3. Cálculo e Pagamento.\n5.3.1.4. Imunidades, Isenções e Suspensões.\n5.3.1.5. Impactos da Reforma Tributária.\n5.3.2. Imposto Seletivo Vinculado à Importação.\n5.3.2.1. Incidência e Fato Gerador.\n5.3.2.2. Sujeição Passiva.\n5.3.2.3. Cálculo e Pagamento.\n5.3.2.4. Isenções.\n5.3.3. Contribuição Social sobre Bens e Serviços na Importação e na Exportação.\n5.3.3.1. Contribuição Social sobre Bens e Serviços na Importação.\n5.3.3.1.1. Incidência e Fato Gerador.\n5.3.3.1.2. Sujeição Passiva.\n5.3.3.1.3. Cálculo e Pagamento.\n5.3.3.1.4. Isenções.\n5.3.3.1.5. Regimes Aduaneiros Especiais, Zonas de Processamento de Exportação (ZPE) e Bens de Capital.\n5.3.3.2. Contribuição Social sobre Bens e Serviços na Exportação.\n5.3.4. Contribuição de Intervenção no Domínio Econômico – Combustíveis na Importação (CIDE-Combustíveis Importação).\n5.3.4.1. Incidência e Fato Gerador.\n5.3.4.2. Sujeição Passiva.\n5.3.4.3. Cálculo e Pagamento.\n5.3.4.4. Isenções.\n5.3.5. Adicional ao Frete para Renovação da Marinha Mercante (AFRMM).\n5.3.5.1. Incidência e Fato Gerador.\n5.3.5.2. Sujeição Passiva.\n5.3.5.3. Cálculo e Pagamento.\n5.3.5.4. Isenções.\n5.3.6. Taxa de Utilização do Siscomex.\n5.3.7. Taxa de Utilização do Mercante.\n5.4. Regimes de Tributação Diferenciada.\n5.4.1. Regime de Tributação Especial (RTE).\n5.4.2. Regime de Tributação Simplificada (RTS).\n5.4.3. Regime de Tributação Unificada (RTU).\n5.4.4. Tributação das Mercadorias não Identificadas.\n5.5. Extravio e Acréscimo.\n5.6. Restituição e Compensação.\n6. Noções sobre Infrações e Penalidades Aduaneiras.\n6.1. Definição de Infração e Aplicação e Graduação das Penalidades.\n6.2. Denúncia Espontânea e Autorregularização.\n6.3. Espécies de Penalidades.\n7. Noções sobre Processos Administrativos Específicos da Área Aduaneira.\n7.1. Processo de Determinação e Exigência de Salvaguardas.\n7.2. Processo de Perdimento.\n7.3. Processo de Aplicação de Penalidade pelo Transporte Rodoviário de Mercadoria Sujeita à Pena de Perdimento.\n7.4. Processo de Aplicação de Sanções Administrativas aos Intervenientes nas Operações de Comércio Exterior.\n8. Atividades Relacionadas aos Serviços Aduaneiros.\n9. Noções sobre Facilitação do Comércio.\n9.1. Acordo sobre Facilitação de Comércio (AFC/OMC).\n9.2. Convenção de Quioto Revisada (CQR/OMA).\n10. Programas de Conformidade na Área Aduaneira.\n10.1. Operador Econômico Autorizado (OEA).\n10.2. Programa Remessa Conforme (PRC)."}], "examRules": {"nonZero": true, "modules": [{"groups": ["Português", "Inglês", "Raciocínio Lógico-Matemático e Estatística", "Direito Constitucional", "Direito Administrativo", "Administração Geral e Pública e Finanças Públicas", "Fluência em Dados"], "minimum": 50}, {"groups": ["Contabilidade Geral", "Direito Tributário e Previdenciário", "Legislação Tributária", "Legislação Aduaneira"], "minimum": 50}], "discursive": {"groups": ["Direito Tributário e Previdenciário"], "points": 30, "minimum": 50}}, "strategy": {"mode": "intensive", "deadline": "2027-03-21", "coverage": 85, "unknownShare": 20}};
const link26='https://conhecimento.fgv.br/sites/default/files/concursos/rfb_concuro_edital_2026_minuta_rev_mw_17_12_26-1-1_0.pdf';
function compact26(s){return s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function signature26(s){let h=2166136261;for(const c of compact26(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function verify26(p){
 if(p.groups.length!==11)throw Error('Confira as 11 disciplinas de Analista.');
 p.groups.forEach((g,i)=>{
 const rows=g.body.trim().split(/\r?\n/),ref=checks26[i];
 if(g.name!==subjects[i].name||rows.length!==ref.length)throw Error(subjects[i].name+' · esperadas '+ref.length+' entradas. Recebi '+rows.length+'.');
 const literal=base26.groups[i].body.split('\n');rows.forEach((s,j)=>{const [id,sig]=ref[j];if(!s.startsWith(id+'. ')||signature26(s)!==sig||s!==literal[j])throw Error('Reveja o item '+id+' de '+g.name+'. O texto diverge da edição de referência.');});
 });return p
}
function extract26(pages){
 const text=pages.map(p=>p.text.replace(/^\s*\d+\s+MINISTÉRIO DA FAZENDA\s*[–—-]\s*SECRETARIA\s+ESPECIAL DA RECEITA FEDERAL DO BRASIL\s*EDITAL\s*[–—-]\s*N[ºo°]\s*1\s*\/\s*2026\s*/i,'').replace(/^(?:Consulte a página de autenticação|APYC\.98SF|Documento de 56 página\(s\))[^\n]*/gmi,'')).join('\n').normalize('NFC').replace(/\u00ad/g,'').replace(/\s+/g,' ')
 .replace(/MINISTÉRIO DA FAZENDA\s*[–—-]\s*SECRETARIA ESPECIAL DA RECEITA FEDERAL DO BRASIL\s*EDITAL\s*[–—-]\s*N[ºo°]\s*1\s*\/\s*2026\s*(?:\d+\s*)?FGV CONHECIMENTO/gi,' ')
 .replace(/MÓDULO II\s*[–—-]\s*CONHECIMENTOS ESPECÍFICOS/gi,' ').replace(/\s+/g,' ');
 const start=/CONTEÚDO PROGRAMÁTICO\s*[–—-]\s*ANALISTA[-– ]TRIBUTÁRIO/i.exec(text);
 if(!start)throw Error('Não encontrei o Anexo I de Analista. Use o PDF integral da FGV, edição original.');
 let rest=text.slice(start.index).replace(/político- administrativa/g,'político-administrativa');
 const p=structuredClone(base26);
 const starts=subjects.map((g,i)=>{const name=['Língua Portuguesa','Língua Inglesa'][i]||g.name;const pos=rest.search(new RegExp(name+' *[.:]\\s*1\\.\\s','i'));if(pos<0)throw Error('Não localizei '+name+'.');return [pos,pos+name.length]});
 const last=/10\.2\.\s*Programa Remessa Conforme\s*\(PRC\)\./i.exec(rest.slice(starts[10][1]));
 if(!last)throw Error('Não localizei o final de Legislação Aduaneira.');
 starts.forEach(([pos,end],i)=>{
 const part=rest.slice(end,starts[i+1]?.[0]??(end+last.index+last[0].length)).replace(/^[\s:.]+/,'').trim();
 p.groups[i].body=part.replace(/(\d+(?:\.\d+)*)\.(?=[A-ZÀ-Ú])/g,'$1. ').split(/\s+(?=\d+(?:\.\d+)*\.\s+)/).join('\n');
 });
 return verify26(p)
}
function isRfb26(p){
 if(!p.ref?.startsWith(base26.source.split(' · FGV')[0])||!p.examRules?.nonZero||p.ids.length-(p.practiceOnly?.length||0)!==766)return false;
 const r=p.examRules,d=r.discursive;
 return r.modules?.length===2&&r.modules[0].groups?.length===7&&r.modules[1].groups?.length===4&&
  d?.points===30&&d.minimum===50&&d.groups?.length===1&&d.groups[0]===subjects[8].name&&
  subjects.every(({name,n,points,k})=>p.weights[name]===points&&p.examWeights?.[name]?.questions===n&&r.modules[k<7?0:1].minimum===50&&r.modules[k<7?0:1].groups.includes(name));
}
function group26(g){
 const k=normal(g);
 if(k==='administracao geral e publica')return 5;
 if(k==='raciocinio logico e estatistica')return 2;
 return identify(g);
}
function related26(p,list,conf=base26){
 const old=list.filter(t=>p.ids.includes(t.id)&&!p.practiceOnly?.includes(t.id));
 const active=conf.groups.flatMap(g=>g.body.split('\n').map(name=>({name,group:g.name})));
 const links=correlate(old,active),seen=new Set(links.map(l=>l.prev));
 const less=active.map(t=>({...t,name:t.name.split(' Observação:')[0]}));
 for(const a of correlate(old.filter(t=>!seen.has(t)),less)){
   const block=a.block.map(t=>active[less.indexOf(t)]);
   if(!block.some(t=>t.name.includes(' Observação:')))continue;
   links.push({...a,block,detail:'Observação nova'});seen.add(a.prev);
 }
 for(const prev of old.filter(t=>!seen.has(t))){
  const value=normal(prev.name),group=normal(prev.group);
  let idx,ids;
  if(group==='fluencia em dados'&&value.includes('ia generativa')&&value.includes('647 2026')){idx=6;ids=['13','13.2','13.3','13.4','14.3','14.5']}
  if(group.startsWith('administracao geral e publica')&&value.includes('funcoes alocativa distributiva e estabilizadora')&&value.includes('fontes tributarias')){idx=5;ids=['3.1.1','3.1.2','3.1.3','3.2.1','3.2.2']}
  if(group==='direito tributario e previdenciario'&&value.includes('codigo de defesa do contribuinte')&&value.includes('225 2026')){idx=8;ids=['1.18']}
  if(!ids)continue;
  const block=active.filter(t=>t.group===subjects[idx].name&&ids.includes(t.name.split(' ')[0].slice(0,-1)));
  if(block.length===ids.length)links.push({prev,block,v:block[0],detail:'Relação parcial'});
 }
 return links;
}
function linkSummary(links){
 const exact=links.filter(t=>!t.detail),split=exact.filter(t=>t.block.length>1);
 return '<p>'+exact.length+' correspondências de texto, incluindo '+split.length+' blocos divididos. '+links.filter(t=>t.detail==='Observação nova').length+' com observação nova e '+links.filter(t=>t.detail==='Relação parcial').length+' relações parciais. O histórico original permanece acessível. A comparação não atribui domínio aos novos subitens.</p>';
}
// Apply completion only when a completed legacy block matches every item verbatim
// through the existing validated hierarchy matcher. Never duplicate its study records.
function completionCarry(p){
 const extras=new Set(p.practiceOnly||[]),relevant=p.ids.filter(id=>p.edital?.bindings?.[id]);
 const rows=relevant.map(id=>({...p.edital.bindings[id],id}));
 const previous=rows.filter(t=>extras.has(t.id)&&p.stages?.[t.id]===2);
 if(!previous.length)return [];
 return correlate(previous,rows.filter(t=>!extras.has(t.id))).map(m=>({...m,
  pending:m.block.filter(t=>(p.stages?.[t.id]||0)<2)
 })).filter(m=>m.pending.length);
}
function reuseCompletion(p){
 const ids=new Set(completionCarry(p).flatMap(m=>m.pending.map(t=>t.id)));
 if(ids.size){p.stages={...p.stages};for(const id of ids)p.stages[id]=2}
 return ids.size;
}
// An unchanged item can reuse an actual Analista sample. Do not propagate a single
// category percentage over split items or pass Auditor proxies off as Analista data.
function carryExactIncidence(previous,next,source){
 const extra=new Set(next.practiceOnly||[]),valid=p=>p&&Number.isFinite(p.value)&&typeof p.source==='string'&&p.source.trim()&&!/afrfb|auditor fiscal|proxy/i.test(normal(p.source));
 const exact=source.filter(t=>previous.ids.includes(t.id)&&valid(previous.incidence?.[t.id]));
 const targets=next.ids.filter(id=>!extra.has(id)&&next.edital?.bindings?.[id]).map(id=>({...next.edital.bindings[id],id}));
 for(const m of correlate(exact,targets)){
  if(m.block.length!==1||next.incidence?.[m.v.id])continue;
  (next.incidence??={})[m.v.id]=structuredClone(previous.incidence[m.prev.id]);
 }
}
function update26(x,conf=base26){
 verify26(conf);
 const p=x.plans[x.active];
 if(isRfb26(p)||x.plans.some(a=>a.timer))throw Error('Confira o objetivo e finalize a sessão em andamento.');
 if(!isRevenueAnalyst(p))throw Error('Selecione o objetivo de Analista da Receita.');
 const draft=contestPresetDraft(conf,'RFB.json');draft.role=p.name;
 const imported=makePlan(draft,false);applyPreset(imported,draft.preset);
 const previous=topics(),next=updateContestPlan(p,imported.plan,previous,false);
 carryExactIncidence(p,next,previous);
 next.priorityConfig={...priorityConfig(p),mode:'intensive',deadline:conf.examDay};
 reuseCompletion(next);
 next.post26=true;next.mentor={reserve:25,unit:0,...p.mentor};
 x.topics.push(...imported.created);x.plans[x.active]=next;return next;
}
function postSetup(root,save,p){
 const d=popup('Conferir o edital de Analista', '<p>O programa da edição original da FGV de dezembro de 2026 já está incluído. A leitura de outro arquivo é opcional. <a href="'+link26+'" target="_blank" rel="noopener noreferrer">Abrir edital na FGV</a></p><label>Conferir novamente com o PDF ou TXT da mesma edição<input type="file" id="pdf26" accept=".pdf,.txt"></label><p id="res26" role="status"></p><div id="review26"></div><button id="down26" hidden>Baixar JSON do edital</button> <button id="apply26" class="primary" hidden>Ativar neste objetivo</button>');
 const el=id=>d.querySelector('#'+id),input=el('pdf26'),notice=el('res26'),review=el('review26'),download=el('down26'),activate=el('apply26');
 async function load26(preloaded=false){
 const f=input.files[0];download.hidden=activate.hidden=true;review.replaceChildren();if(!preloaded&&!f)return;input.disabled=true;notice.textContent='Lendo e verificando a edição…';
 try{
 const conf=validateContestPreset(preloaded?verify26(structuredClone(base26)):extract26(await extractPages(f)));
 const links=related26(p,topics(),conf);
 notice.textContent='766 entradas numeradas · 140 questões · 220 pontos. Confira os itens e eventuais retificações antes de usar.';
 review.innerHTML=linkSummary(links)+coursePanel()+conf.groups.map(g=>'<details><summary>'+esc(g.name)+' · '+g.body.split('\n').length+'</summary><p style="white-space:pre-wrap">'+esc(g.body)+'</p></details>').join('')+'<details><summary>Comparar com a base anterior</summary>'+links.map(({prev,v,block,detail})=>'<p>'+esc((detail||'Mesmo conteúdo textual')+' · '+v.group+' · '+prev.name+' → '+block.map(x=>x.name).join(' / '))+'</p>').join('')+'</details>';
 download.hidden=activate.hidden=false;download.onclick=()=>downloadStudyFile(JSON.stringify(conf,null,2),'Receita_Analista_2026_Conferir.json');
 activate.onclick=async()=>{if(await save(d,(_,x)=>update26(x,conf))){root.close();open()}};
 }catch(e){notice.textContent=e.message}finally{input.disabled=false;input.value=''}
 }
 input.onchange=()=>load26(false);load26(true);
}
function evidence26(p,now){
 const cut=dayPlus(new Date(now),-27);cut.setHours(0,0,0,0);
 const exam=Object.values(p.externalMocks||{}).filter(m=>m.date<=dayKey(new Date(now))&&mockReadiness(m)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const stale=!!exam&&calendarGap(dayKey(new Date(now)),exam.date)>=28;
 const checks=exam&&!stale&&mockReadiness(exam);
 const age=checks?calendarGap(dayKey(new Date(now)),exam.date):0;
 const scores=subjects.map(()=>({n:0,ok:0})),ids=new Map(topics().map(t=>[t.id,group26(t.group)]));
 const later=scores.map(()=>({n:0,ok:0,dates:new Set()}));
 for(const l of planLogs(p)){
  const i=ids.get(l.id),s=scores[i];
  if(!s||!l.fresh||!Number.isFinite(l.time)||l.time>now||l.time<+cut||!(l.n>0))continue;
  s.n+=l.n;s.ok+=l.ok;
  if(!checks)continue;
  const date=dayKey(new Date(l.time));
  if(date>exam.date){
   later[i].n+=l.n;later[i].ok+=Math.max(0,l.ok-(l.uncertain||0));later[i].dates.add(date);
  }
 }
 return scores.map((s,i)=>{
  const row=exam?.rows.find(r=>identify(r.subject)===i);
  const moduleBelow=!!checks&&(i<7?checks.basic<30:checks.specific<40);
  const zero=!!checks&&row?.correct===0,r=later[i];
  const retested=zero&&r.n>=20&&r.dates.size>=2;
  const recovered=retested&&observedRange(r.ok,r.n).lower>=.5;
  const confirmed=retested&&observedRange(r.ok,r.n).upper<.5;
  const decay=1+Math.min(1,(28-age)/21);
  const zeroFactor=!zero?1:confirmed?2:Math.min(decay,recovered?1.15:retested&&r.ok/r.n>=.5?1.5:2);
  const danger=moduleBelow&&!!row&&row.correct*2<row.total&&!recovered;
  const factor=(danger?1.25:1)*zeroFactor*(s.n>=20&&s.ok*2<s.n?1.2:1);
  return {...s,zero,zeroFactor,recovered,confirmed,danger,moduleBelow,stale,factor,exam:exam?.date,correct:row?.correct}
 })
}
function postInfo(p,now){
 const data=evidence26(p,+now);
 const old=topics().filter(t=>p.practiceOnly?.includes(t.id)&&p.stages?.[t.id]===2);

 const days=Math.max(0,Math.round((localDay(priorityConfig(p).deadline||'2027-03-21')-localDay(dayKey(now)))/86400000));
 return `<section><p class="tag">PÓS-EDITAL · ANALISTA · ${days} DIAS</p><h3>Onde concentrar seu tempo</h3>
 <details><summary>${old.length} assuntos concluídos preservados no acervo anterior</summary><p>O programa contém 766 entradas, inclusive títulos numerados. Consulte abaixo as referências antigas. Confira a cobertura e ajuste em Assuntos quando necessário.</p>${old.map(t=>'<p>'+esc(t.subject+' · '+t.name)+'</p>').join('')||'Nenhum assunto anterior marcado como concluído.'}</details>
 <p>Específicas valem 160 de 220 pontos. Mínimos de 30/60 nas básicas e 40/80 nas específicas. Nenhuma disciplina pode ficar zerada.</p>
 <p>Discursiva pela manhã · 20 a 30 linhas sobre Tributário e Previdenciário. Mínimo de 15/30. A correção depende da classificação.</p>
 <p>${data[0].exam?'Último simulado compatível em '+br(data[0].exam)+(data[0].stale?' · histórico antigo, refaça o diagnóstico. Sem prioridade automática por este resultado':''):'Ainda sem simulado compatível'}. Inéditas dos últimos 28 dias incluem o histórico da disciplina.</p>
 ${[0,7].map((start,i)=>'<details><summary>'+(i?'Específicas · 160 pontos':'Básicas · 60 pontos')+(data[start].moduleBelow?' · abaixo do mínimo':'')+'</summary>'+subjects.slice(start,i?11:7).map(s=>{
  const a=data[s.k];return '<p><strong>'+esc(s.name)+' · '+s.points+' pts</strong><br>'+(a.n?a.ok+'/'+a.n+' inéditas':'Sem inéditas recentes')+(a.exam?' · simulado '+a.correct+'/'+s.n:'')+(a.zero?(a.recovered?' · recuperação no reteste':a.confirmed?' · risco confirmado':' · zero, confira com inéditas')+' · fator do zero ×'+a.zeroFactor.toLocaleString('pt-BR',{maximumFractionDigits:2}):'')+'</p>'
 }).join('')+'</details>').join('')}
 <small>Critérios do Mentor, ajustados sobre os pesos oficiais. O zero no simulado compatível mais recente vale até ×2 e perde força após sete dias, até expirar aos 28. Com 20 inéditas em dois dias posteriores, o reteste pode confirmar o risco ou reduzir o efeito. Recuperação sustentada retira a urgência do simulado. Aplicamos ×1,25 se o módulo falhou e a matéria ficou abaixo de 50% sem recuperação e por 1,2 se os acertos recentes ficaram abaixo da metade em pelo menos 20 inéditas. Os fatores podem se combinar. Não são previsões de nota.</small>
 <p><a href="${link26}" target="_blank" rel="noopener noreferrer">Edital oficial e conteúdo detalhado ↗</a></p></section>`
}

function mockReadiness(test){
 if(test.own?.model==='personalizado')return null;
 const map=new Map();
 for(const r of test.rows){const k=identify(r.subject);if(k===undefined||map.has(k))return null;map.set(k,r)}
 if(map.size!==11||!test.weighted||test.penalty!==0||subjects.some(s=>map.get(s.k).total!==s.n||map.get(s.k).weight!==s.weight))return null;
 const basic=sum(subjects.slice(0,7).map(s=>map.get(s.k).correct));
 const specific=sum(subjects.slice(7).map(s=>map.get(s.k).correct));
 const zeros=subjects.filter(s=>map.get(s.k).correct===0).map(s=>s.name);
 return {basic,specific,zeros,passes:basic>=30&&specific>=40&&!zeros.length};
}
 function facts(p,items,now,advice=null){
  const current=followMetrics(now),last=followMetrics(new Date(new Date(now).setDate(now.getDate()-7))),today=dayKey(now);
  const ids=new Set(p.ids),selected=new Map(items.map(t=>[t.id,t]));
  const byId=new Map(),spent=new Map();let due=0;
  for(const c of state.cards)if(ids.has(c.id)&&!c.removed&&!c.ankiHeld&&c.due<=+now)due++;
  for(const f of focusTimeSummary(p,0,+now).sessions)if(!f.mixed&&!f.review&&!f.discursive)spent.set(f.id,(spent.get(f.id)||0)+f.ms/60000);
  for(const l of planLogs(p)){
   if(!selected.has(l.id)||!l.fresh||!Number.isFinite(l.time)||l.time>+now||dayKey(new Date(l.time))<current.start)continue;
   const r=byId.get(l.id)||{name:selected.get(l.id).name,n:0,ok:0,id:l.id};
   r.ok+=l.ok;r.n+=l.n;byId.set(l.id,r);
  }
  const samples=items.filter(t=>p.stages?.[t.id]===2&&spent.get(t.id)>=1).map(t=>spent.get(t.id)).sort((a,b)=>a-b);
  const median=samples.length>=3?Math.max(1,Math.round((samples[Math.floor(samples.length/2)]+samples[Math.floor((samples.length-1)/2)])/2)):0;
  const overrun=!!median&&items.some(t=>p.stages?.[t.id]!==2&&spent.get(t.id)>median);
  const unit=overrun?0:median;
  const mocks=Object.values(p.externalMocks||{}).filter(m=>m.date<=today).sort((a,b)=>b.date.localeCompare(a.date)).map(m=>({...m,result:Simulados.score(m)}));
  const weaknesses=[...byId.values()].filter(r=>r.n>=20&&r.ok<r.n).sort((a,b)=>a.ok/a.n-b.ok/b.n);
  const acts=[];
  const reinforcement=weaknesses.find(r=>r.id!==advice?.stalled.entry.t.id);
  if(reinforcement){
   const r=reinforcement;acts.push(r.name+' merece atenção entre os assuntos com ao menos 20 inéditas ('+r.ok+'/'+r.n+'). Reserve até 30 min para revisar os erros e compare com novas questões na próxima semana.');
  }
  if(mocks.length){
   const row=[...mocks[0].result.rows].sort((a,b)=>a.points/a.max-b.points/b.max)[0];
   if(row.points<row.max)acts.push('Use até 20 min para conferir os erros do último simulado em '+row.subject+' ('+row.correct+'/'+row.total+'). Compare apenas com provas de regras e conteúdos semelhantes.');
  }
  if(due)acts.push('Há '+due+' cartões vencendo ou vencidos. Use até 15 min da reserva na fila de Flashcards e confira o saldo depois.');
  if(!acts.length)acts.push('Se houver tempo disponível, registre 20 min de prática e compare os acertos em inéditas na próxima semana.');
  return {current,last,unit,overrun,samples,weaknesses,sample:samples.length,mocks,acts,due,pending:items.filter(t=>p.stages?.[t.id]!==2).length,spent}
 }
 const keys=t=>['t:'+t.id,'g:'+JSON.stringify([t.group,t.subject])];
const nitCourses={
1:['lingua-portuguesa','Português'],2:['nocoes-de-informatica-tecnologia-da-informacao','Informática'],3:['direito-constitucional','Constitucional'],4:['direito-administrativo','Administrativo'],5:['direito-civil','Direito Civil'],6:['direito-empresarial','Empresarial'],7:['direito-tributario','Direito Tributário'],8:['legislacao-tributaria-municipal-codigo-tributario-do-municipio-de-niteroi-lei-no-2-597-08','Legislação municipal · Niterói'],9:['analise-das-demonstracoes-contabeis','Análise das demonstrações'],11:['contabilidade-geral-e-societaria','Contabilidade Geral e Societária'],12:['matematica-financeira','Matemática Financeira']};
function nitURL(i){
 const suffix=i===4?'municipal-de-niteroi-fiscal-de-tributos':i===2||i===12?'de-niteroi-rj':'de-niteroi-rj-iss-niteroi-fiscal-de-tributos';
 return 'https://concursos.estrategia.com/ldi/'+nitCourses[i][0]+'-para-prefeitura-'+suffix+'-pre-edital?from_id=d5f5194c-552e-4e72-9e1f-8a749ea1a701&from_type=goal';
}
const nitChapters=[
 ['12','10 e 13','11','2–5','7','5–6','','','9','','4','10','1','','8','',''],
 ['1–2','3','5','5','3','3','6','4','2–3','7','7'],
 ['17','17','1–2','11–14','18','19','3','6–7','8–9','4–5','15–16'],
 ['1','4','2–3','1 e 14–16','19','5','6','3 e 6','6–7','','8','9–11','13','13','13','20','8–12','17–18'],
 ['1–2','1 e 15','3','4–7','8','8','8','11','11','12','10','13','','14'],
 ['1','2–3','2–3','4','','','6','5','10','7–9','11–12','','14','16','13 e 15'],
 ['1','','2–3','4–5','5–6','7','8–9','10–11','12','13–14','13–14','13–14','15','16'],
 ['1–2','1','2','3–4','3','4','6–7','6–7','12–13','10–11','8–9'],
 ['1–2','3–5','3–5','6 e 17','','22','23','7 e 17','19','18 e 20','8–13','9–11','3–5','6–7','29']
];
function nitPair(i,j){
 let k=[1,12,2,7,3,4,5,6,11][i];
 if(i===3&&(j===14||j===16))k=8;
 if(i===8&&(j===12||j===13))k=9;
 return [k,nitChapters[i][j]];
}
function nitA(k,cap=''){
 return '<a target="_blank" rel="noopener noreferrer" href="'+esc(nitURL(k))+'">'+esc(nitCourses[k][1])+' ↗</a>'+(cap?' · cap. '+esc(cap):' · consultar índice');
}
function nitPanel(){
 return '<details><summary>Estratégia · 11 cursos do ISS Niterói</summary><p>Pré-edital · referência de 2015 e pesos específicos estimados. Em Hoje e Assuntos, use as aulas verificadas da área antiga. Os índices abaixo também ficam disponíveis quando não houver aula direta confirmada.</p>'+[1,12,2,7,8,3,4,5,6,11,9].map(k=>'<p>'+nitA(k)+'</p>').join('')+'</details>';
}

const nitPreset={"format": "assistente-concurso-v1", "name": "ISS Niterói — Fiscal de Tributos | Pré-edital", "source": "Edital SMF Niterói nº 1, 06/10/2015, FGV, itens 9.9 e Anexo I, pp. 23–25. Conteúdo sintetizado e atualizações complementares identificadas. Pesos específicos provisórios: estimativa de planejamento, não oficiais. https://conhecimento.fgv.br/concursos/smfniteroi", "examDay": "Novo edital e data da prova não confirmados.", "groups": [{"name": "Língua Portuguesa", "weight": 20, "note": "20 questões no edital de 2015.", "body": "Interpretação de textos e gêneros textuais\nEstrutura e organização textual\nSemântica e vocabulário\nClasses gramaticais e flexões\nFormação de palavras\nTempos e modos verbais\nSintaxe da oração e do período\nCoordenação e subordinação\nConcordância nominal e verbal\nRegência e transitividade\nColocação pronominal\nCoesão textual\nOrtografia e acentuação\nCrase\nPontuação\nFiguras de linguagem\nReescrita, paralelismo e variação linguística"}, {"name": "Matemática Financeira", "weight": 10, "note": "10 questões no edital de 2015.", "body": "Juros simples e compostos; valor presente e futuro\nTaxas e prazos, inclusive fracionários\nEquivalência de capitais e fluxo de caixa\nSéries uniformes de pagamentos e perpetuidades\nTaxas proporcionais, equivalentes, nominais e efetivas\nTaxas reais, aparentes, brutas e líquidas; inflação\nAmortização: Price, SAC, misto e variável\nDescontos comerciais e racionais, simples e compostos\nTaxa implícita de juros\nAnálise de investimentos: VPL, TIR e fluxo incremental\nProjetos independentes e mutuamente excludentes"}, {"name": "Noções de Informática", "weight": 10, "note": "10 questões no edital de 2015.", "body": "Hardware, armazenamento e representação de dados\nPeriféricos\nRedes, equipamentos e protocolos\nAmeaças digitais e segurança da informação\nSistemas de informação e documentação\nFundamentos de bancos de dados e Access\nComputação em nuvem\nPlanilhas eletrônicas e Excel avançado\nEditores de texto\nNavegadores e mecanismos de busca\nSistemas operacionais"}, {"name": "Direito Tributário", "weight": 32, "note": "Peso de planejamento estimado, incluindo legislação municipal; o edital não individualizou os 80 pontos específicos.", "body": "Receitas públicas e Sistema Tributário Nacional\nCompetência e capacidade tributária\nPrincípios e limitações constitucionais ao poder de tributar\nEspécies tributárias e tributos federais, estaduais e municipais\nRepartição de receitas tributárias\nFontes, vigência, aplicação, interpretação e integração da legislação tributária\nObrigação principal e acessória; fato gerador\nIncidência, imunidade e isenção; domicílio tributário\nSujeitos ativo e passivo; responsabilidade e substituição tributária\nBase de cálculo e alíquota\nCrédito tributário e modalidades de lançamento\nSuspensão, extinção e exclusão do crédito tributário\nFiscalização, administração e sigilo fiscal; sonegação\nDívida ativa, certidões e restituição de indébito\nProcesso administrativo e judicial tributário\nExecução fiscal e Lei 6.830/1980; ações tributárias\nCódigo Tributário de Niterói (Lei 2.597/2008, texto vigente)\nReforma tributária e transição: atualização complementar pré-edital"}, {"name": "Direito Constitucional", "weight": 8, "note": "Peso estimado de planejamento, não distribuição oficial.", "body": "Teoria constitucional, poder constituinte e eficácia das normas\nInterpretação constitucional, emendas e limites à reforma\nPrincípios fundamentais e controle de constitucionalidade\nDireitos e garantias fundamentais e direitos sociais\nOrganização federativa e repartição de competências\nAutonomia e intervenção dos entes federados\nMunicípios e Lei Orgânica de Niterói\nControle externo e Tribunais de Contas\nPoder Legislativo, imunidades e CPIs\nProcesso legislativo e medidas provisórias\nPoder Executivo, regulamentação e prestação de contas\nPoder Judiciário e Ministério Público\nSistema Tributário Nacional e limitações constitucionais\nOrdem econômica, financeira e social"}, {"name": "Direito Administrativo", "weight": 8, "note": "Peso estimado; estudar legislação atualizada.", "body": "Conceito, fontes e princípios administrativos\nAdministração direta e indireta; descentralização e desconcentração\nAutarquias, agências, fundações, estatais e consórcios\nEntidades paraestatais e organizações sociais; órgãos públicos\nAgentes públicos; cargos, provimento e concurso\nRegime dos servidores: acumulação, estabilidade, remuneração e responsabilidade\nAtos administrativos: elementos, atributos, classificação e invalidação\nPoderes administrativos e poder de polícia; abuso de poder\nServiços públicos, concessão, permissão e autorização\nLicitações e contratos administrativos (legislação vigente, incluindo Lei 14.133/2021)\nConvênios, consórcios e contratos de gestão\nBens públicos\nResponsabilidade civil do Estado\nImprobidade e anticorrupção (legislação vigente)\nControle administrativo interno e externo"}, {"name": "Direito Civil", "weight": 8, "note": "Peso estimado de planejamento.", "body": "Normas jurídicas, interpretação e aplicação da lei no tempo e no espaço\nDireito subjetivo, potestativo, adquirido e expectativa de direito\nPessoas naturais e jurídicas, desconsideração e domicílio\nBens e fatos jurídicos\nNegócios jurídicos, atos ilícitos e abuso de direito\nPrescrição e decadência\nObrigações: modalidades, transmissão, adimplemento e inadimplemento\nContratos em geral e espécies; atos unilaterais\nResponsabilidade civil\nPosse, propriedade e direitos reais\nSuperfície, servidões, usufruto, uso e habitação\nPromessa de compra, penhor, hipoteca e anticrese\nDireito de família, união estável, tutela e curatela\nSucessão legítima e testamentária; inventário e partilha"}, {"name": "Direito Empresarial", "weight": 8, "note": "Peso estimado de planejamento; atualizar institutos revogados.", "body": "Empresário, registro, requisitos, impedimentos e escrituração\nEmpresário individual e sociedades limitadas unipessoais (atualização da antiga EIRELI)\nEstabelecimento empresarial e trespasse\nSociedades simples e empresárias\nSociedade em conta de participação\nSociedade limitada: capital, administração, sócios e dissolução\nSociedade anônima: capital, valores mobiliários, órgãos e acionistas\nTransformação, incorporação, fusão e cisão\nContratos empresariais: compra e venda, leasing, franquia e factoring\nTítulos de crédito: princípios, letra de câmbio, duplicata, cheque e cédulas\nInsolvência, falência e recuperação judicial e extrajudicial"}, {"name": "Contabilidade Geral e Societária", "weight": 16, "note": "Peso estimado; estudar CPC e normas vigentes.", "body": "Patrimônio, ativo, passivo e patrimônio líquido\nFatos contábeis, contas patrimoniais e de resultado\nPlano de contas, partidas dobradas, caixa e competência\nApuração de resultados e controle de estoques\nLegislação societária e pronunciamentos CPC vigentes\nEstrutura conceitual das demonstrações contábeis\nApresentação das demonstrações e notas explicativas\nBalanço patrimonial e DRE\nDFC pelos métodos direto e indireto\nDVA e DMPL\nMensuração de ativos e passivos\nImobilizado, depreciação e intangível\nAnálise vertical e horizontal e indicadores de liquidez, estrutura, rentabilidade e lucratividade\nPrazos e ciclos\nConsolidação de demonstrações e destinação do resultado"}], "incidences": [], "strategy": {"mode": "adaptive", "deadline": "", "coverage": 85, "unknownShare": 20}, "minimums": {}};
function isNit(p){return normal(p.name)===normal(nitPreset.name)||(/niteroi/.test(normal(p.name))&&/fiscal de tributos/.test(normal(p.name))&&p.ref===nitPreset.source)}
let nitCache;const nitTable=()=>nitCache??=new Map(nitPreset.groups.flatMap((g,i)=>g.body.split('\n').map((name,j)=>[normal(g.name)+'|'+normal(name),nitPair(i,j)])));
// Only stable, directly observed lesson routes from the ISS Niterói legacy catalog.
const nitLegacy={"Direito Tributário":{"Receitas públicas e Sistema Tributário Nacional":[[303146,2859349,"Aula 00 · Sistema Tributário e tributos municipais (parcial)"],[302950,2857067,"Aula 18 · Repartição de receitas (parcial)"]],"Competência e capacidade tributária":[[302950,2857052,"Aula 03 · Competência tributária (parcial)"]],"Princípios e limitações constitucionais ao poder de tributar":[[302950,2857050,"Aula 01 · Princípios e limitações"],[302950,2857051,"Aula 02 · Imunidades"]],"Espécies tributárias e tributos federais, estaduais e municipais":[[302950,2857049,"Aula 00 · Espécies tributárias"],[302950,2857062,"Aula 13 · Tributos da União"],[302950,2857063,"Aula 14 · Tributos dos Estados e do DF"],[302950,2857064,"Aula 15 · Tributos municipais"]],"Repartição de receitas tributárias":[[302950,2857067,"Aula 18 · Repartição de receitas tributárias"]],"Fontes, vigência, aplicação, interpretação e integração da legislação tributária":[[302950,2857053,"Aula 04 · Fontes e legislação tributária (parcial)"]],"Obrigação principal e acessória; fato gerador":[[302950,2857054,"Aula 05 · Obrigação tributária e fato gerador"]],"Incidência, imunidade e isenção; domicílio tributário":[[302950,2857054,"Aula 05 · Incidência, isenção e domicílio"],[302950,2857051,"Aula 02 · Imunidades"]],"Sujeitos ativo e passivo; responsabilidade e substituição tributária":[[302950,2857055,"Aula 06 · Responsabilidade e substituição tributária (parcial)"]],"Base de cálculo e alíquota":[[302950,2857055,"Aula 06 · Base de cálculo e alíquota"]],"Crédito tributário e modalidades de lançamento":[[302950,2857056,"Aula 07 · Lançamento: efeitos e modalidades"]],"Suspensão, extinção e exclusão do crédito tributário":[[302950,2857057,"Aula 08 · Suspensão"],[302950,2857058,"Aula 09 · Extinção"],[302950,2857059,"Aula 10 · Exclusão"]],"Fiscalização, administração e sigilo fiscal; sonegação":[[302950,2857061,"Aula 12 · Administração, fiscalização e sigilo fiscal (parcial)"]],"Dívida ativa, certidões e restituição de indébito":[[302950,2857061,"Aula 12 · Dívida ativa, certidões e repetição de indébito"]],"Processo administrativo e judicial tributário":[[302950,2857068,"Aula 19 · Processo judicial tributário (parcial; PDF)"]],"Execução fiscal e Lei 6.830/1980; ações tributárias":[[302950,2857068,"Aula 19 · Execução fiscal e ações tributárias (PDF)"]],"Código Tributário de Niterói (Lei 2.597/2008, texto vigente)":[[303146,2859356,"Aula 07 · ISS no Código Tributário Municipal (parcial)"],[303146,2859357,"Aula 08 · IPTU no Código Tributário Municipal (parcial)"],[303146,2859358,"Aula 09 · ITBI no Código Tributário Municipal (parcial)"]],"Reforma tributária e transição: atualização complementar pré-edital":[[302950,2857065,"Aula 16 · IBS (parcial)"],[302950,2857066,"Aula 17 · CBS (parcial)"]]},"Direito Civil":{"Normas jurídicas, interpretação e aplicação da lei no tempo e no espaço":[[302954,2857143,"Aula 00 · Normas jurídicas, interpretação e aplicação"]],"Direito subjetivo, potestativo, adquirido e expectativa de direito":[[302954,2857143,"Aula 00 · Direito subjetivo e situações jurídicas (parcial)"]],"Pessoas naturais e jurídicas, desconsideração e domicílio":[[302954,2857144,"Aula 01 · Pessoas naturais"],[302954,2857145,"Aula 02 · Pessoas jurídicas, desconsideração e domicílio"]],"Bens e fatos jurídicos":[[302954,2857146,"Aula 03 · Bens"],[302954,2857147,"Aula 04 · Fatos e atos jurídicos"]],"Negócios jurídicos, atos ilícitos e abuso de direito":[[302954,2857147,"Aula 04 · Negócios jurídicos"],[302954,2857148,"Aula 05 · Ilícitos e abuso de direito"]],"Prescrição e decadência":[[302954,2857149,"Aula 06 · Prescrição e decadência"]],"Obrigações: modalidades, transmissão, adimplemento e inadimplemento":[[302954,2857150,"Aula 07 · Modalidades e transmissão das obrigações"],[302954,2857151,"Aula 08 · Adimplemento e inadimplemento"]],"Contratos em geral e espécies; atos unilaterais":[[302954,2857152,"Aula 09 · Contratos em geral"],[302954,2857153,"Aula 10 · Espécies de contrato e atos unilaterais"]],"Responsabilidade civil":[[302954,2857154,"Aula 11 · Responsabilidade civil"]],"Posse, propriedade e direitos reais":[[302954,2857155,"Aula 12 · Posse, propriedade e direitos reais"]],"Superfície, servidões, usufruto, uso e habitação":[[302954,2857156,"Aula 13 · Superfície, servidões, usufruto, uso e habitação"]],"Promessa de compra, penhor, hipoteca e anticrese":[[302954,2857156,"Aula 13 · Promitente comprador, penhor e hipoteca (parcial)"]],"Direito de família, união estável, tutela e curatela":[[302954,2857157,"Aula 14 · Família, união estável, tutela e curatela"]],"Sucessão legítima e testamentária; inventário e partilha":[[302954,2857158,"Aula 15 · Sucessão, inventário e partilha"]]},"Direito Empresarial":{"Empresário, registro, requisitos, impedimentos e escrituração":[[303208,2860319,"Aula 00 · Teoria da empresa e empresário"],[303208,2860320,"Aula 01 · Registro e escrituração"]],"Empresário individual e sociedades limitadas unipessoais (atualização da antiga EIRELI)":[[303208,2860319,"Aula 00 · Empresário (parcial)"],[303208,2860322,"Aula 03 · Sociedade limitada (parcial)"]],"Estabelecimento empresarial e trespasse":[[303208,2860320,"Aula 01 · Estabelecimento empresarial (parcial)"]],"Sociedades simples e empresárias":[[303208,2860321,"Aula 02 · Classificação das sociedades"],[303208,2860322,"Aula 03 · Sociedades simples e limitadas"]],"Sociedade em conta de participação":[[303208,2860321,"Aula 02 · Sociedade em conta de participação"]],"Sociedade limitada: capital, administração, sócios e dissolução":[[303208,2860322,"Aula 03 · Sociedade limitada"],[303208,2860325,"Aula 06 · Dissolução, liquidação e extinção"]],"Sociedade anônima: capital, valores mobiliários, órgãos e acionistas":[[303208,2860323,"Aula 04 · Sociedade anônima I"],[303208,2860324,"Aula 05 · Sociedade anônima II"]],"Transformação, incorporação, fusão e cisão":[[303208,2860325,"Aula 06 · Operações societárias"]],"Contratos empresariais: compra e venda, leasing, franquia e factoring":[[303208,2860330,"Aula 11 · Compra e venda e contratos empresariais (parcial)"]],"Títulos de crédito: princípios, letra de câmbio, duplicata, cheque e cédulas":[[303208,2860328,"Aula 09 · Títulos de crédito (parcial)"]],"Insolvência, falência e recuperação judicial e extrajudicial":[[303208,2860326,"Aula 07 · Falência"],[303208,2860327,"Aula 08 · Recuperação judicial e extrajudicial"]]},"Matemática Financeira":{"Juros simples e compostos; valor presente e futuro":[[303203,2860238,"Aula 00 · Juros simples"],[303203,2860239,"Aula 01 · Juros compostos"]],"Taxas e prazos, inclusive fracionários":[[303203,2860241,"Aula 03 · Taxas (correspondência parcial)"]],"Equivalência de capitais e fluxo de caixa":[[303203,2860242,"Aula 04 · Equivalência de capitais (correspondência parcial)"]],"Taxas proporcionais, equivalentes, nominais e efetivas":[[303203,2860241,"Aula 03 · Taxas"]],"Taxas reais, aparentes, brutas e líquidas; inflação":[[303203,2860241,"Aula 03 · Taxas (correspondência parcial)"]],"Amortização: Price, SAC, misto e variável":[[303203,2860244,"Aula 06 · Sistemas de amortização"]],"Descontos comerciais e racionais, simples e compostos":[[303203,2860240,"Aula 02 · Operações de desconto"]],"Análise de investimentos: VPL, TIR e fluxo incremental":[[303203,2860243,"Aula 05 · Análise de investimentos"]],"Projetos independentes e mutuamente excludentes":[[303203,2860243,"Aula 05 · Análise de investimentos (correspondência parcial)"]]},"Contabilidade Geral e Societária":{"Patrimônio, ativo, passivo e patrimônio líquido":[[303213,2860404,"Aula 04 · Balanço: ativo circulante"],[303213,2860406,"Aula 06 · Ativo não circulante"],[303213,2860408,"Aula 08 · Passivo"],[303213,2860410,"Aula 10 · Patrimônio líquido I"],[303213,2860411,"Aula 11 · Patrimônio líquido II"]],"Fatos contábeis, contas patrimoniais e de resultado":[[303213,2860401,"Aula 02 · Plano de contas e lançamentos (correspondência parcial)"],[303213,2860403,"Aula 03 · Apuração do resultado (correspondência parcial)"]],"Plano de contas, partidas dobradas, caixa e competência":[[303213,2860401,"Aula 02 · Plano de contas, partidas dobradas e lançamentos"],[303213,2860402,"Aula 02 · Plano de contas e lançamentos II"],[303213,2860403,"Aula 03 · Regimes de caixa e de competência"]],"Apuração de resultados e controle de estoques":[[303213,2860403,"Aula 03 · Apuração de resultados"],[303213,2860405,"Aula 05 · Estoques"],[303213,2860424,"Aula 24 · Estoques (CPC 16)"]],"Legislação societária e pronunciamentos CPC vigentes":[[303213,2860404,"Aula 04 · Demonstrações pela legislação societária e CPC (correspondência parcial)"]],"Estrutura conceitual das demonstrações contábeis":[[303213,2860417,"Aula 17 · Estrutura conceitual (CPC 00)"]],"Apresentação das demonstrações e notas explicativas":[[303213,2860421,"Aula 21 · Apresentação das demonstrações (CPC 26)"]],"Balanço patrimonial e DRE":[[303213,2860404,"Aula 04 · Balanço patrimonial"],[303213,2860412,"Aula 12 · Demonstração do resultado do exercício"]],"DFC pelos métodos direto e indireto":[[303213,2860414,"Aula 14 · DFC: métodos direto e indireto"]],"DVA e DMPL":[[303213,2860415,"Aula 15 · Demonstração do valor adicionado"],[303213,2860413,"Aula 13 · Mutações do patrimônio líquido"]],"Mensuração de ativos e passivos":[[303213,2860418,"Aula 18 · Redução ao valor recuperável (correspondência parcial)"],[303213,2860420,"Aula 20 · Provisões e passivos contingentes (correspondência parcial)"]],"Imobilizado, depreciação e intangível":[[303213,2860422,"Aula 22 · Imobilizado (CPC 27)"],[303213,2860419,"Aula 19 · Intangível (CPC 04)"]],"Análise vertical e horizontal e indicadores de liquidez, estrutura, rentabilidade e lucratividade":[[303214,2860464,"Aula 02 · Análise vertical e horizontal (correspondência parcial)"]],"Consolidação de demonstrações e destinação do resultado":[[303213,2860429,"Aula 29 · Demonstrações consolidadas"],[303213,2860413,"Aula 13 · Lucros ou prejuízos acumulados (correspondência parcial)"]]},"Língua Portuguesa":{"Interpretação de textos e gêneros textuais":[[302841,2855749,"Aula 14 · Gêneros, construção e sentido do texto"]],"Estrutura e organização textual":[[302841,2855749,"Aula 14 · Elementos de construção do texto"],[302841,2855747,"Aula 12 · Coesão e reescrita"]],"Semântica e vocabulário":[[302841,2855748,"Aula 13 · Semântica e campos semânticos"]],"Classes gramaticais e flexões":[[302841,2855736,"Aula 01 · Classes gramaticais e flexão nominal"],[302841,2855737,"Aula 02 · Preposições e conjunções"],[302841,2855738,"Aula 03 · Pronomes"],[302841,2855739,"Aula 04 · Verbos e flexão verbal"]],"Formação de palavras":[[302841,2855741,"Aula 06 · Formação de palavras"]],"Tempos e modos verbais":[[302841,2855739,"Aula 04 · Tempos e modos verbais"]],"Sintaxe da oração e do período":[[302841,2855742,"Aula 07 · Frase, oração, período e seus termos"],[302841,2855743,"Aula 08 · Coordenação e subordinação"]],"Coordenação e subordinação":[[302841,2855743,"Aula 08 · Coordenação e subordinação"]],"Concordância nominal e verbal":[[302841,2855745,"Aula 10 · Concordância nominal e verbal"]],"Regência e transitividade":[[302841,2855746,"Aula 11 · Transitividade e regência"]],"Colocação pronominal":[[302841,2855738,"Aula 03 · Colocação pronominal"]],"Coesão textual":[[302841,2855747,"Aula 12 · Coesão textual"]],"Ortografia e acentuação":[[302841,2855735,"Aula 00 · Ortografia e acentuação"]],"Crase":[[302841,2855746,"Aula 11 · Emprego da crase"]],"Pontuação":[[302841,2855744,"Aula 09 · Pontuação"]],"Figuras de linguagem":[[302841,2855748,"Aula 13 · Figuras de linguagem"]],"Reescrita, paralelismo e variação linguística":[[302841,2855747,"Aula 12 · Reescrita"],[302841,2855743,"Aula 08 · Paralelismo"],[302841,2855750,"Aula 15 · Variação linguística"]]},"Noções de Informática":{"Hardware, armazenamento e representação de dados":[[302843,2855791,"Aula 15 · Componentes, armazenagem e dados"]],"Redes, equipamentos e protocolos":[[302843,2855776,"Aula 00 · Redes: protocolos e equipamentos"],[302843,2855777,"Aula 01 · Redes: protocolos e equipamentos"]],"Ameaças digitais e segurança da informação":[[302843,2855786,"Aula 10 · Boas práticas de segurança"],[302843,2855787,"Aula 11 · Ataques maliciosos"],[302843,2855788,"Aula 12 · Mecanismos de defesa"]],"Sistemas de informação e documentação":[[302843,2855792,"Aula 16 · Sistemas de informação e documentação"]],"Fundamentos de bancos de dados e Access":[[302843,2855793,"Aula 17 · Princípios de bancos de dados"],[302843,2855785,"Aula 09 · MS Access"]],"Computação em nuvem":[[302843,2855778,"Aula 02 · Computação em nuvem"]],"Planilhas eletrônicas e Excel avançado":[[302843,2855781,"Aula 05 · Planilhas e Excel avançado"],[302843,2855782,"Aula 06 · Planilhas e Calc"]],"Editores de texto":[[302843,2855783,"Aula 07 · Word"],[302843,2855784,"Aula 08 · Writer"]],"Navegadores e mecanismos de busca":[[302843,2855779,"Aula 03 · Mecanismos de busca"],[302843,2855780,"Aula 04 · Navegadores"]],"Sistemas operacionais":[[302843,2855789,"Aula 13 · Windows"],[302843,2855790,"Aula 14 · Linux"]]},"Direito Constitucional":{"Teoria constitucional, poder constituinte e eficácia das normas":[[302944,2856957,"Aula 00 · Teoria da Constituição, poder constituinte e eficácia"]],"Interpretação constitucional, emendas e limites à reforma":[[302944,2856965,"Aula 08 · Emendas e limites à reforma (parte do tópico)"]],"Princípios fundamentais e controle de constitucionalidade":[[302944,2856973,"Aula 16 · Controle de constitucionalidade (parte do tópico)"]],"Direitos e garantias fundamentais e direitos sociais":[[302944,2856961,"Aula 04 · Direitos sociais (parte do tópico)"]],"Organização federativa e repartição de competências":[[302944,2856962,"Aula 05 · Organização federativa e competências"]],"Controle externo e Tribunais de Contas":[[302944,2856964,"Aula 07 · Controle parlamentar (parte do tópico)"],[302944,2856966,"Aula 09 · Prestação de contas dos prefeitos (parte do tópico)"]],"Poder Legislativo, imunidades e CPIs":[[302944,2856964,"Aula 07 · Legislativo, imunidades e CPIs"]],"Processo legislativo e medidas provisórias":[[302944,2856965,"Aula 08 · Processo legislativo (parte do tópico)"]],"Poder Executivo, regulamentação e prestação de contas":[[302944,2856966,"Aula 09 · Poder Executivo, regulamentação e contas"]],"Poder Judiciário e Ministério Público":[[302944,2856967,"Aula 10 · Poder Judiciário (parte do tópico)"]],"Sistema Tributário Nacional e limitações constitucionais":[[302944,2856969,"Aula 12 · Sistema Tributário, competências e limites"]],"Ordem econômica, financeira e social":[[302944,2856970,"Aula 13 · Orçamento e finanças (parte do tópico)"],[302944,2856972,"Aula 15 · Ordem social (parte do tópico)"]]},"Direito Administrativo":{"Conceito, fontes e princípios administrativos":[[302956,2857191,"Aula 00 · Regime e princípios administrativos"],[302956,2857192,"Aula 01 · Conceito, objeto e fontes"]],"Administração direta e indireta; descentralização e desconcentração":[[302956,2857196,"Aula 05 · Organização, descentralização e desconcentração"]],"Autarquias, agências, fundações, estatais e consórcios":[[302956,2857196,"Aula 05 · Autarquias, agências e fundações"],[302956,2857197,"Aula 06 · Consórcios públicos"]],"Entidades paraestatais e organizações sociais; órgãos públicos":[[302956,2857198,"Aula 07 · Paraestatais e organizações sociais (parte do tópico)"]],"Agentes públicos; cargos, provimento e concurso":[[302956,2857199,"Aula 08 · Agentes públicos, cargos e concurso"]],"Regime dos servidores: acumulação, estabilidade, remuneração e responsabilidade":[[302956,2857199,"Aula 08 · Regime de servidores, acumulação e estabilidade (parte do tópico)"]],"Poderes administrativos e poder de polícia; abuso de poder":[[302956,2857193,"Aula 02 · Poderes administrativos e de polícia"]],"Serviços públicos, concessão, permissão e autorização":[[302956,2857204,"Aula 13 · Serviços públicos, concessão, permissão e autorização"]],"Licitações e contratos administrativos (legislação vigente, incluindo Lei 14.133/2021)":[[302956,2857200,"Aula 09 · Licitações na Lei 14.133/2021, parte I"],[302956,2857202,"Aula 11 · Contratos administrativos na Lei 14.133/2021"]],"Convênios, consórcios e contratos de gestão":[[302956,2857203,"Aula 12 · Convênios"],[302956,2857197,"Aula 06 · Consórcios públicos"],[302956,2857202,"Aula 11 · Contratos de gestão"]],"Bens públicos":[[302956,2857208,"Aula 17 · Bens públicos"]],"Responsabilidade civil do Estado":[[302956,2857205,"Aula 14 · Responsabilidade civil do Estado"]],"Improbidade e anticorrupção (legislação vigente)":[[302956,2857207,"Aula 16 · Improbidade administrativa"],[302956,2857209,"Aula 18 · Lei Anticorrupção"]],"Controle administrativo interno e externo":[[302956,2857206,"Aula 15 · Controle administrativo interno e externo"]]}};
function nitLesson(t){
 const courses=Object.entries(nitLegacy).find(([group])=>normal(group)===normal(t.group))?.[1];
 const verified=courses&&Object.entries(courses).find(([topic])=>normal(topic)===normal(t.name))?.[1];
 if(verified?.length)return '<div class="actions"><small>Estratégia · área antiga · aulas relacionadas</small>'+verified.map(([c,a,label])=>materialAnchor({url:'https://www.estrategiaconcursos.com.br/app/dashboard/cursos/'+c+'/aulas/'+a},label)).join(' ')+'</div>';
 const pair=nitTable().get(normal(t.group)+'|'+normal(t.name));
 return pair?'<p>Estratégia · índice do curso (sem aula direta confirmada) · '+nitA(...pair)+'</p>':'';
}

const course26={
0:['direito-constitucional','Direito Constitucional'],1:['financas-publicas-itens-3-1-ao-3-2','Finanças Públicas'],3:['lingua-inglesa','Inglês'],4:['direito-administrativo','Direito Administrativo'],5:['fluencia-em-dados','Fluência em Dados'],6:['contabilidade-geral','Contabilidade Geral','-profs-julio-cardozo-luciano-rosa-e-silvio-sande'],7:['direito-previdenciario','Previdenciário','-prof-rubens-mauricio'],9:['raciocinio-logico-matematico','Raciocínio Lógico'],10:['direito-tributario','Direito Tributário'],11:['financas-publicas-itens-3-2-1-a-3-2-3','Receitas públicas'],13:['passo-estrategico-de-lingua-portuguesa','Português · Passo Estratégico'],14:['discursiva','Discursiva'],16:['estatistica','Estatística'],17:['administracao-geral','Administração Geral'],18:['administracao-publica','Administração Pública'],21:['legislacao-tributaria','Legislação Tributária'],28:['legislacao-aduaneira','Legislação Aduaneira','-equipe-comercio-exterior-e-legislacao-aduaneira'],29:['portugues','Português · Felipe Luccas','-prof-felipe-luccas']};
function courseUrl(i){
 const [slug,,tail='']=course26[i];
 return 'https://concursos.estrategia.com/ldi/'+slug+'-para-receita-federal-analista-tributario'+tail+(i>=28?'-pre-edital':'-pos-edital')+(i===29?'/':'')+'?from_id=266ceb91-ea45-442f-87d6-c486c7528363&from_type=goal'
}
function courseAnchor(i,cap=''){
 const title=course26[i][1]+' · '+(i>=28?'pré-edital':'pós-edital');
 return '<a href="'+esc(courseUrl(i))+'" rel="noopener noreferrer" target="_blank">'+esc(title)+' ↗</a>'+(cap?' · cap. '+esc(cap):' · consultar índice');
}
function coursePanel(){
 return '<details><summary>Estratégia · 18 materiais por disciplina</summary><p>Abra o LDI e selecione o capítulo indicado. A plataforma mantém a mesma URL entre capítulos. Os números são referências de estudo e podem mudar. Confira atualizações, especialmente nos cursos pré-edital.</p>'+[13,29,3,9,16,0,4,17,18,1,11,5,6,10,7,21,28,14].map(i=>'<p>'+courseAnchor(i)+'</p>').join('')+'</details>';
}
function isProvisionalRfb26(p){
 return isRevenueAnalyst(p)&&/\bprovisorio(?: 2026)?\b/.test(normal(p.name+' '+p.ref))&&!isRfb26(p);
}
// Only public-shaped lesson routes observed in the authenticated legacy index.
const legacyRfbCourses={
 244709:'Português',244710:'Inglês',244711:'Raciocínio Lógico',244712:'Estatística',
 244713:'Direito Constitucional',244714:'Direito Administrativo',
 244715:'Direito Tributário',244716:'Legislação Aduaneira',
 244717:'Administração Geral',244719:'Administração Pública',244720:'Legislação Tributária',
 244722:'Fluência em Dados',244724:'Contabilidade Geral',244727:'Direito Previdenciário',
 336337:'Reforma Tributária',389110:'Reforma Tributária · LC 227/2026'
};
const legacyRuleSets=[],officialRuleSets=[];
let legacyRules,officialRules;
function legacyGroup(group){
 const k=normal(group);
 if(k==='lingua portuguesa'||k==='portuguesa')return 0;
 if(k==='lingua inglesa'||k==='inglesa')return 1;
 if(k==='direito tributario'||k==='direito previdenciario')return 8;
 if(k==='estatistica'||k==='raciocinio logico'||k==='raciocinio logico matematico'||k==='raciocinio logico e matematica')return 2;
 if(k==='administracao geral'||k==='administracao publica'||k==='financas publicas')return 5;
 if(k==='contabilidade')return 7;
 return group26(group);
}
function add(group,pairs){legacyRuleSets.push([group,pairs])}
function addOfficial(group,pairs){officialRuleSets.push([group,pairs])}
function legacyMap(official=false){
 const prior=official?officialRules:legacyRules;
 if(prior)return prior;
 const result=new Map();
 for(const [group,pairs] of official?officialRuleSets:legacyRuleSets){
  const key=legacyGroup(group);
  if(Number.isInteger(key)&&key>=0&&key<=10)result.set(key,[...(result.get(key)||[]),...pairs]);
 }
 if(official)officialRules=result;else legacyRules=result;
 return result;
}
add('Língua Portuguesa', [
  [/^1 compreensao e interpretacao de textos de generos variados/, [['244709','2289681','14','Gêneros e construção do texto']]],
  [/^2 tipos ou modos de organizacao textual/, [['244709','2289681','14','Tipos e gêneros de texto']]],
  [/^3 organizacao e estruturacao do texto/, [['244709','2289680','12','Coesão textual']]],
  [/^4 semantica /, [['244709','2289683','13','Semântica e sentido das palavras']]],
  [/^5 morfologia /, [['244709','2289668','01','Classes de palavras'],['244709','2289669','02','Preposição e conjunção'],['244709','2289670','03','Pronomes'],['244709','2289674','06','Formação de palavras'],['244709','2289671','04','Tempos e modos verbais']]],
  [/^6 sintaxe /, [['244709','2289675','07','Frase, oração e período'],['244709','2289676','08','Coordenação e subordinação'],['244709','2289678','10','Concordância'],['244709','2289679','11','Transitividade e regência'],['244709','2289670','03','Colocação pronominal']]],
  [/^7 ortografia e acentuacao grafica/, [['244709','2289667','00','Ortografia e acentuação']]],
  [/^8 emprego do sinal indicativo de crase$/, [['244709','2289679','11','Regência e crase']]],
  [/^9 pontuacao /, [['244709','2289677','09','Pontuação']]],
  [/^10 reescrita de frases periodos e paragrafos/, [['244709','2289683','13','Semântica e reescrita'],['244709','2289676','08','Paralelismo']]],
  [/^11 variacao linguistica /, [['244709','2289684','15','Variação linguística e norma-padrão']]]
]);
add('Português', [
  [/^generos e interpretacao de textos$/, [['244709','2289681','14','Gêneros e construção do texto']]],
  [/^coesao (textual|e coerencia)$/, [['244709','2289680','12','Coesão textual']]],
  [/^semantica$/, [['244709','2289683','13','Semântica']]],
  [/^pontuacao$/, [['244709','2289677','09','Pontuação']]],
  [/^estrutura das palavras$/, [['244709','2289674','06','Formação de palavras']]],
  [/^classes de palavras$/, [['244709','2289668','01','Classes de palavras'],['244709','2289669','02','Preposição e conjunção'],['244709','2289670','03','Pronomes'],['244709','2289671','04','Verbos']]],
  [/^sintaxe$/, [['244709','2289675','07','Sintaxe e termos da oração']]],
  [/^oracoes$/, [['244709','2289675','07','Frase, oração e período'],['244709','2289676','08','Coordenação e subordinação']]],
  [/^regencia crase$/, [['244709','2289679','11','Regência e crase']]],
  [/^concordancia$/, [['244709','2289678','10','Concordância']]],
  [/^vozes verbais$/, [['244709','2289672','05','Vozes verbais']]]
]);
add('Língua Inglesa', [
  [/^1 compreensao e interpretacao de textos em lingua inglesa/, [['244710','2289686/videos/323145','00','Interpretação de textos e cognatos']]]
]);
add('Inglês', [
  [/^interpretacao de textos e cognatos$/, [['244710','2289686/videos/323145','00','Interpretação de textos e cognatos']]],
  [/^verbos conjuncoes e tempos verbais$/, [['244710','2289690/videos/218285','04','Tempos verbais I'],['244710','2289691/videos/217843','05','Tempos verbais II']]],
  [/^adjetivos e adverbios$/, [['244710','2289688/videos/210403','02','Adjetivos e advérbios']]]
]);
add('Raciocínio Lógico-Matemático e Estatística', [
  [/^1 raciocinio logico matematico 1 1 logica /, [['244711','2289696','00','Estruturas lógicas'],['244711','2289697','01','Equivalências'],['244711','2289699','03','Quantificadores e predicados']]],
  [/^1 raciocinio logico matematico 1 2 conjuntos e suas operacoes/, [['244711','2289707','11','Teoria dos conjuntos'],['244711','2289698','02','Diagramas lógicos']]],
  [/^1 raciocinio logico matematico 1 3 numeros inteiros racionais e reais/, [['244711','2289708','12','Conjuntos numéricos'],['244711','2289709','13','Operações básicas'],['244711','2289715','19','Porcentagem'],['244711','2289716','20','Juros simples'],['244711','2289717','21','Juros compostos']]],
  [/^1 raciocinio logico matematico 1 4 proporcionalidade direta e inversa$/, [['244711','2289712','16','Razão e proporção'],['244711','2289713','17','Regra de três']]],
  [/^1 raciocinio logico matematico 1 5 medidas /, [['244711','2289710','14','Unidades de medida']]],
  [/^1 raciocinio logico matematico 1 6 estrutura logica de relacoes arbitrarias/, [['244711','2289705','09','Associações lógicas']]],
  [/^1 raciocinio logico matematico 1 7 compreensao e analise da logica de uma situacao/, [['244711','2289701','05','Formação de conceitos e discriminação'],['244711','2289702/videos/121190','06','Raciocínio sequencial'],['244711','2289703','07','Orientação temporal'],['244711','2289704','08','Orientação espacial']]],
  [/^1 raciocinio logico matematico 1 8 compreensao de dados apresentados em graficos e tabelas$/, [['244712','2289723','00','Apresentação de dados: gráficos e tabelas']]],
  [/^1 raciocinio logico matematico 1 9 raciocinio logico envolvendo problemas aritmeticos geometricos e matriciais$/, [['244711','2289709','13','Operações básicas'],['244711','2289718','22','Geometria plana'],['244711','2289719','23','Matrizes e determinantes']]],
  [/^1 raciocinio logico matematico 1 10 problemas de contagem e nocoes de probabilidade$/, [['244712','2289728','05','Análise combinatória'],['244712','2289729','06','Probabilidade']]],
  [/^1 raciocinio logico matematico 1 11 geometria basica /, [['244711','2289718','22','Geometria plana']]],
  [/^1 raciocinio logico matematico 1 12 plano cartesiano /, [['244711','2289721/videos/46845','25','Plano cartesiano e distâncias']]],
  [/^2 estatistica 2 1 estatistica descritiva /, [['244712','2289723','00','Apresentação de dados'],['244712','2289724','01','Médias'],['244712','2289725','02','Mediana e demais quantis'],['244712','2289726','03','Moda'],['244712','2289727','04','Variabilidade e dispersão']]],
  [/^2 estatistica 2 2 probabilidade /, [['244712','2289729','06','Probabilidade'],['244712','2289731','08','Distribuições discretas'],['244712','2289738/videos/163335','10','Distribuições contínuas']]],
  [/^2 estatistica 2 3 inferencia estatistica /, [['244712','2289733','11','Estimação pontual e intervalar'],['244712','2289734','12','Testes de hipóteses']]],
  [/^2 estatistica 2 4 correlacao e regressao /, [['244712','2289736','14','Regressão linear simples'],['244712','2289737','15','Regressão linear múltipla'],['244712','2289740','16','Regressão logística (PDF)']]]
]);
add('Raciocínio lógico e estatística', [
  [/^probabilidade$/, [['244712','2289729','06','Probabilidade']]],
  [/^analise combinatoria$/, [['244712','2289728','05','Análise combinatória']]],
  [/^medidas de dispersao$/, [['244712','2289727','04','Variabilidade e dispersão']]],
  [/^conjuntos numericos$/, [['244711','2289708','12','Conjuntos numéricos']]],
  [/^porcentagem$/, [['244711','2289715','19','Porcentagem']]],
  [/^logica de argumentacao$/, [['244711','2289700','04','Lógica de argumentação']]]
]);
add('Raciocínio Lógico', [
  [/^introducao a logica proposicional$/, [['244711','2289696','00','Estruturas lógicas']]],
  [/^negacao de proposicoes logicas$/, [['244711','2289696','00','Estruturas lógicas'],['244711','2289697','01','Equivalências lógicas']]],
  [/^tipos de proposicoes e equivalencia logica$/, [['244711','2289696','00','Estruturas lógicas'],['244711','2289697','01','Equivalências lógicas']]],
  [/^argumento logico$/, [['244711','2289700','04','Lógica de argumentação']]]
]);
add('Estatística', [
  [/^media mediana e moda$/, [['244712','2289724','01','Médias'],['244712','2289725','02','Mediana e demais quantis'],['244712','2289726','03','Moda']]],
  [/^organizacao e apresentacao dos dados$/, [['244712','2289723','00','Apresentação de dados']]],
  [/^amplitude variancia desvio padrao e coeficiente de variacao$/, [['244712','2289727','04','Variabilidade e dispersão']]]
]);

add('Administração Geral e Pública e Finanças Públicas', [
  [/^1 administracao geral 1 1 fundamentos da administracao/, [['244717','2289819','01','Teorias da administração e das organizações']]],
  [/^1 administracao geral 1 2 funcoes da administracao/, [['244717','2289818','00','Funções da administração']]],
  [/^1 administracao geral 1 3 niveis de planejamento/, [['244717','2289820','02','Níveis e métodos de planejamento · I'],['244717','2289821','03','Níveis e métodos de planejamento · II']]],
  [/^1 administracao geral 1 4 comportamento organizacional/, [['244717','2289827','09','Cultura organizacional'],['244717','2289824','06','Motivação'],['244717','2289823','05','Direção e liderança'],['244717','2289825','07','Comunicação'],['244717','2289832','14','Equipes de trabalho'],['244717','2289833','15','Gestão de pessoas'],['244717','2289835','17','Gestão por competências'],['244717','2289834','16','Gestão do desempenho']]],
  [/^1 administracao geral 1 5 gestao organizacional/, [['244717','2289826','08','Controle e indicadores de desempenho'],['244717','2289829','11','Mapeamento, análise e melhoria de processos'],['244717','2289830','12','Etapas da gestão de projetos']]],
  [/^2 administracao publica 2 1 administracao e governanca publicas/, [['244719','2289844','00','Reformas e modelos de administração pública · I'],['244719','2289845','01','Reformas e modelos de administração pública · II'],['244719','2289846','02','Governança pública e accountability'],['244719','2289847','03','Transparência, controle social e cidadania']]],
  [/^2 administracao publica 2 2 governo digital/, [['244719','2289848','04','Governo eletrônico']]],
  [/^2 administracao publica 2 3 ciclo de politicas publicas/, [['244719','2289854','10','Agenda, formulação e implementação das políticas públicas'],['244719','2289859','15','Avaliação e controle das políticas públicas']]]
]);

add('Administração geral e pública', [
  [/^planejamento estrategico tatico e operacional bsc$/, [['244717','2289820','02','Planejamento e Balanced Scorecard · I'],['244717','2289821','03','Planejamento e Balanced Scorecard · II']]],
  [/^direcao e lideranca$/, [['244717','2289823','05','Direção e liderança']]],
  [/^gestao de processos$/, [['244717','2289829','11','Gestão de processos']]],
  [/^governanca publica e accountability$/, [['244719','2289846','02','Governança pública e accountability']]],
  [/^reformas administrativas$/, [['244719','2289844','00','Reformas administrativas · I'],['244719','2289845','01','Reformas administrativas · II']]],
  [/^ciclo de politicas publicas$/, [['244719','2289854','10','Agenda, formulação e implementação das políticas públicas'],['244719','2289859','15','Avaliação e controle das políticas públicas']]]
]);

add('Fluência em Dados', [
  [/^1 conceitos 1 1 atributos/, [['244722','2289882','03','Atributos, métricas e transformação de dados']]],
  [/^2 analise de dados 2 1 conceitos de analytics/, [['244722','2289886','07','Analytics, agrupamentos, tendências e projeções']]],
  [/^4 governanca de dados 4 1 conceitos/, [['244722','2289882','03','Governança de dados: conceitos e modelos']]],
  [/^7 linguagens de programacao 7 1 sql 7 2 python 7 3 r$/, [['244722','2289880','01','Python'],['244722','2289881','02','Linguagem R']]],
  [/^8 bancos de dados 8 1 bancos de dados relacionais/, [['244722','2289884','05','Modelagem de dados relacionais'],['244722','2289892','12','Principais SGBDs relacionais']]],
  [/^9 big data 9 1 solucoes para big data|^11 ciencia de dados 11 1 importancia da informacao|^ciencia de dados e big data$/, [['244722','2289889','10','Big Data e Ciência de Dados · I'],['244722','2289890','11','Big Data e Ciência de Dados · II']]],
  [/^10 computacao em nuvens 10 1 plataformas/, [['244722','2289879','00','Computação em nuvens']]],
  [/^12 inteligencia artificial 12 1 conceitos e aplicacoes|^inteligencia artificial e aprendizado de maquina$/, [['244722','2289887','08','Inteligência artificial e aprendizado de máquina']]],
  [/^15 processamento de linguagem natural$/, [['244722','2289888','09','Processamento de linguagem natural']]],
  [/^modelo relacional$/, [['244722','2289884','05','Modelagem de dados relacionais']]]
]);

add('Contabilidade Geral', [
  [/^1 estrutura conceitual .* 1 [123] (patrimonio componentes|caracteristicas fundamentais|entidade que reporta)/, [['244724','2289924','17','CPC 00: Estrutura Conceitual']]],
  [/^1 estrutura conceitual .* 1 4 ativos conceitos/, [['244724','2289911/videos/174933','04','Estrutura, classificação e avaliação do ativo']]],
  [/^1 estrutura conceitual .* 1 5 passivos conceitos/, [['244724','2289915/videos/182720','08','Passivo']]],
  [/^1 estrutura conceitual .* 1 6 patrimonio liquido/, [['244724','2289917/videos/185298','10','Patrimônio Líquido · I'],['244724','2289918/videos/184454','11','Patrimônio Líquido · II']]],
  [/^2 fatos contabeis e respectivas variacoes patrimoniais$/, [['244724','2289906/videos/174548','01','Atos e fatos administrativos'],['244724','2289907','01','Atos e fatos administrativos · II (PDF)']]],
  [/^3 sistema de contas contas patrimoniais|^4 escrituracao conceito e metodos/, [['244724','2289908/videos/174549','02','Escrituração, lançamentos e contas'],['244724','2289909','02','Escrituração e contas · II (PDF)']]],
  [/^6 provisoes passivos contingentes e ativos contingentes/, [['244724','2289927/videos/183780','20','CPC 25: provisões e contingências']]],
  [/^7 tratamento das depreciacoes amortizacao e exaustao|^imobilizado e depreciacao$/, [['244724','2289914/videos/178275','07','Imobilizado e depreciação']]],
  [/^11 operacoes com mercadorias|^estoques$/, [['244724','2289912/videos/175654','05','Estoques e critérios de avaliação']]],
  [/^12 ativos intangiveis conceito/, [['244724','2289926/videos/180107','19','CPC 04: ativo intangível']]],
  [/^13 apuracao do resultado incorporacao e distribuicao/, [['244724','2289910/videos/174771','03','Apuração do resultado'],['244724','2289917/videos/185298','10','Patrimônio Líquido · I'],['244724','2289918/videos/184454','11','Patrimônio Líquido · II']]],
  [/^14 demonstracoes contabeis .* 14 1 balanco patrimonial|^balanco patrimonial$/, [['244724','2289911/videos/174933','04','Estrutura do ativo e do passivo'],['244724','2289928/videos/191849','21','CPC 26: apresentação das demonstrações']]],
  [/^14 demonstracoes contabeis .* 14 2 demonstracao do resultado do exercicio/, [['244724','2289919/videos/185424','12','Demonstração do Resultado do Exercício']]],
  [/^14 demonstracoes contabeis .* 14 4 demonstracao de mutacoes/, [['244724','2289920/videos/193707','13','DLPA e Mutações do Patrimônio Líquido']]],
  [/^14 demonstracoes contabeis .* 14 5 demonstracao do fluxo de caixa|^demonstracao dos fluxos de caixa$/, [['244724','2289921','14','Demonstração dos Fluxos de Caixa']]],
  [/^14 demonstracoes contabeis .* 14 6 demonstracao do valor adicionado/, [['244724','2289922/videos/193711','15','Demonstração do Valor Adicionado']]]
]);

{
  const aula=(course,part,number,label)=>[String(course),String(part),number,label];
  const C=(...x)=>aula(244713,...x), A=(...x)=>aula(244714,...x), T=(...x)=>aula(244715,...x), P=(...x)=>aula(244727,...x), L=(...x)=>aula(244720,...x), D=(...x)=>aula(244716,...x), R=(...x)=>aula(336337,...x), N=(...x)=>aula(389110,...x);
  const C00=C(2289742,'00','Teoria geral da Constituição'), C02=C('2289744/videos/209055','02','Direitos individuais e coletivos I'), C03=C('2289745/videos/210780','03','Direitos individuais e coletivos II');
  add('Direito Constitucional', [
    [/(?:teoria geral do estado|teoria do estado|poderes do estado e as respectivas funcoes|organizacao politico administrativa|bens dos entes federados|organizacao do estado entes federados)/,[C(2289750,'08','Organização do Estado')]],
    [/(?:teoria geral da constituicao|conceitos de constituicao|classificacao das constituicoes|poder constituinte|aplicabilidade (?:e eficacia )?das normas constitucionais|supremacia da constituicao|hierarquia das normas)/,[C00]],
    [/principios (?:constitucionais|fundamentais)/,[C('2289743/videos/208646','01','Princípios fundamentais')]],
    [/(?:emenda reforma e revisao|organizacao dos poderes processo legislativo|^processo legislativo$)/,[C(2289753,'11','Processo legislativo')]],
    [/(?:dos direitos e garantias fundamentais$|direitos e garantias fundamentais caracteristicas|direitos e deveres individuais e coletivos|remedios constitucionais)/,[C02,C03]],
    [/direitos sociais/,[C(2289746,'04','Direitos sociais')]],
    [/nacionalidade/,[C(2289747,'05','Nacionalidade')]],
    [/direitos politicos/,[C(2289748,'06','Direitos políticos')]],
    [/partidos politicos/,[C(2289749,'07','Partidos políticos')]],
    [/poder legislativo/,[C(2289752,'10','Legislativo e fiscalização'),C(2289753,'11','Processo legislativo')]],
    [/poder executivo/,[C(2289754,'12','Poder Executivo')]],
    [/poder judiciario/,[C(2289755,'13','Poder Judiciário')]],
    [/funcoes essenciais a justica/,[C('2289756/videos/262479','14','Ministério Público (parte do tópico)')]],
    [/defesa do estado e das instituicoes democraticas/,[C(2289757,'15','Defesa do Estado')]],
    [/tributacao e do orcamento/,[C(2289758,'16','Sistema tributário'),C(2289759,'17','Finanças públicas')]],
    [/ordem economica e financeira/,[C('2289760/videos/301514','18','Ordem econômica')]],
    [/ordem social/,[C(2289761,'19','Ordem social')]],
    [/disposicoes constitucionais gerais/,[C(2289762,'20','Disposições gerais e transitórias')]],
    [/controle de constitucionalidade/,[C(2289763,'21','Controle de constitucionalidade')]]
  ]);
  const A09=A('2289774/videos/186439','09','Licitações I'), A10=A('2289775/videos/186440','10','Licitações II'), A11=A(2289776,'11','Contratos administrativos');
  add('Direito Administrativo', [
    [/(?:administracao publica principios basicos|principios da administracao publica)/,[A('2289765/videos/157200','00','Princípios da Administração Pública')]],
    [/poder(?:es)? administrativo(?:s)?/,[A('2289766/videos/158283','01','Poderes administrativos')]],
    [/(?:ato administrativo 3 1 conceito|^atos administrativos$)/,[A('2289767/videos/169463','02','Atos administrativos I'),A('2289768/videos/169464','03','Atos administrativos II')]],
    [/(?:organizacao administrativa|organizacao da administracao publica|orgaos publicos 6 1 conceito)/,[A('2289769/videos/157202','04','Organização administrativa')]],
    [/consorcios publicos/,[A(2289770,'05','Consórcios públicos')]],
    [/terceiro setor/,[A(2289771,'06','Terceiro setor')]],
    [/(?:servidores publicos cargo|7 servidores publicos|^agentes publicos$)/,[A('2289772/videos/185627','07','Agentes públicos')]],
    [/regime juridico dos servidores publicos civis/,[A('2289773/videos/158282','08','Lei 8.112')]],
    [/processo administrativo lei n?o? ?9 784/,[A(2289778,'13','Lei 9.784 — Processo administrativo')]],
    [/(?:controle e responsabilizacao da administracao|controles? da administracao)/,[A('2289780/videos/158284','15','Controle da Administração')]],
    [/responsabilidade (?:extracontratual|civil) do estado/,[A('2289779/videos/158286','14','Responsabilidade do Estado')]],
    [/improbidade administrativa/,[A(2289781,'16','Improbidade administrativa')]],
    [/(?:lei de licitacoes e contratos|licitacoes e contratos administrativos)/,[A09,A10,A11]],
    [/^licitacoes publicas$/,[A09,A10]],
    [/servicos? publicos?/,[A('2289777/videos/158285','12','Serviços públicos')]],
    [/bens publicos/,[A(2289782,'17','Bens públicos')]],
    [/intervencao do estado na propriedade/,[A(2289783,'18','Intervenção na propriedade')]],
    [/lei geral de protecao de dados/,[A(2289787,'20','LGPD')]],
    [/lei de acesso a informacao/,[A(2289784,'19','Lei de Acesso à Informação')]]
  ]);
  const credito=T(2289801,'07','Constituição e lançamento'), susp=T(2289802,'08','Suspensão da exigibilidade'), ex=T(2732894,'09','Exclusão do crédito'), ext=T(2289804,'10','Extinção do crédito'), rgps=P(2289997,'01','RGPS, segurados e inscrição'), segur=P(2289996,'00','Seguridade Social: conceito e princípios'), orig=P(2290005,'09','Origem e evolução da Seguridade'), simples=T(2732902,'19','Simples Nacional');
  const tributario=[
    [/competencia tributaria/,[T(2289797,'03','Competência tributária')]],
    [/(?:^limitacoes ao poder de tributar$|limitacoes constitucionais ao poder de tributar)/,[T(2289795,'01','Limitações e princípios'),T(2289796,'02','Imunidades')]],
    [/limitacoes ao poder de tributar principios tributarios/,[T(2289795,'01','Princípios tributários')]],
    [/limitacoes ao poder de tributar imunidades tributarias/,[T(2289796,'02','Imunidades')]],
    [/(?:conceito e classificacao dos tributos|tributos conceito especies elementos|introducao ao direito tributario)/,[T(2289794,'00','Conceito e classificação dos tributos')]],
    [/tributos de competencia da uniao/,[T(2732896,'13','Tributos da União')]],
    [/tributos de competencia dos estados/,[T(2732897,'14','Tributos dos Estados e DF')]],
    [/tributos de competencia dos municipios/,[T(2732898,'15','Tributos municipais')]],
    [/(?:legislacao tributaria 1 7 1 fontes|^legislacao tributaria$)/,[T(2289798,'04','Fontes, vigência e interpretação')]],
    [/(?:obrigacao tributaria|sujeicao ativa e passiva|domicilio tributario)/,[T(2289799,'05','Obrigação tributária')]],
    [/responsabilidade tributaria/,[T(2289800,'06','Responsabilidade tributária')]],
    [/(?:constituicao e lancamento do credito|^credito tributario$)/,[credito]],
    [/direito tributario 1 13 credito tributario/,[credito,susp,ex,ext]],
    [/(?:^suspensao da exigibilidade$|suspensao extincao e exclusao suspensao do credito)/,[susp]],
    [/(?:^exclusao do credito tributario$|suspensao extincao e exclusao exclusao do credito)/,[ex]],
    [/(?:^extincao do credito tributario$|suspensao extincao e exclusao extincao do credito|pagamento indevido repeticao do indebito e compensacao)/,[ext]],
    [/garantias e privilegios/,[T(2289805,'11','Garantias e privilégios')]],
    [/(?:administracao tributaria|sigilo fiscal|^divida ativa$)/,[T(2732895,'12','Fiscalização, dívida ativa e sigilo')]],
    [/processo administrativo fiscal decreto/,[T(2732903,'20','Processo Administrativo Fiscal')]],
    [/reparticao das receitas/,[T(2732901,'18','Repartição de receitas')]],
    [/reforma tributaria ec 132 2023/,[R(3278357,'00','EC 132 — estrutura de IBS e CBS')]],
    [/reforma tributaria lc 214 2025 introducao/,[R(3278358,'01','Incidência, imunidades e fato gerador')]],
    [/reforma tributaria lc 214 2025 local da operacao/,[R(3278359,'02','Local, base, alíquotas e sujeição')]],
    [/reforma tributaria lc 214 2025 extincao/,[R(3278360,'03','Extinção, apuração e não cumulatividade')]],
    [/reforma tributaria lc 214 2025 operacionalizacao/,[R(3278361,'04','Operacionalização, importação e exportação')]],
    [/reforma tributaria lc 214 2025 cashback/,[R(3278362,'05','Cashback e cesta básica nacional')]],
    [/reforma tributaria lc 214 2025 regimes especificos/,[R(3278363,'06','Regimes específicos I'),R(3278364,'07','Regimes específicos II'),R(3278365,'08','Regimes específicos III')]],
    [/reforma tributaria lc 214 2025 regimes aduaneiros/,[R(3278368,'11','Regimes aduaneiros (parte do tópico)')]],
    [/reforma tributaria lc 214 2025 administracao/,[R(3278366,'09','Administração do IBS e da CBS')]],
    [/reforma tributaria lc 214 2025 zona franca/,[R(3278370,'13','Zona Franca e Áreas de Livre Comércio')]],
    [/reforma tributaria lc 227 2026 comite gestor/,[N('3898929/videos/326956','04','Comitê Gestor do IBS I'),N(3898930,'05','Comitê Gestor do IBS II')]],
    [/reforma tributaria lc 227 2026 processo administrativo/,[N('3898927/videos/319687','02','Processo Administrativo do IBS I'),N('3898928/videos/319688','03','Processo Administrativo do IBS II')]]
  ];
  add('Direito Tributário', tributario);
  add('Direito Tributário e Previdenciário', tributario.concat([
    [/^seguridade social$/,[segur,orig]],
    [/aspectos teoricos e conceituais da seguridade social/,[segur]],
    [/direito previdenciario 2 2 seguridade social/,[segur,orig]],
    [/direito previdenciario 2 3 legislacao previdenciaria/,[P(2290004,'08','Legislação previdenciária')]],
    [/^rgps e segurados$/,[rgps]],
    [/direito previdenciario 2 5 regime geral de previdencia social/,[rgps,P(2290002,'06','Dependentes'),P(2290003,'07','Manutenção e perda da qualidade de segurado')]],
    [/financiamento da seguridade social/,[P(2289998,'02','Financiamento da Seguridade I'),P(2289999,'03','Financiamento da Seguridade II'),P(2290000,'04','Salário de contribuição'),P(2290001,'05','Arrecadação e recolhimento')]],
    [/^salario de contribuicao$/,[P(2290000,'04','Salário de contribuição')]],
    [/isencoes e parcelamentos de contribuicoes/,[P(2290004,'08','Parcelamentos (parte do tópico)')]],
    [/ilicito tributario ilicito administrativo tributario infracoes a legislacao/,[P(2290006,'10','Infrações e crimes previdenciários')]]
  ]));
  const I0=L(2289862,'00','IPI: princípios'), I1=L(2289863,'01','IPI: contribuintes'), I2=L(2289864,'02','IPI: fato gerador e base'), CBS1=R(3278358,'01','CBS: incidência, imunidades e fato gerador'), CBS2=R(3278359,'02','CBS: local, base, alíquotas e sujeição'), CBS3=R(3278360,'03','CBS: extinção, apuração e não cumulatividade');
  add('Legislação Tributária', [
    [/^ipi principios/,[I0]], [/^ipi contribuintes/,[I1]], [/^ipi fato gerador/,[I2]],
    [/4 imposto sobre produtos industrializados/,[I0,I1,I2]],
    [/imposto sobre a renda e proventos de qualquer natureza 1 [12] /,[L(2289865,'03','Imposto sobre a Renda: conceitos')]],
    [/imposto sobre a renda e proventos de qualquer natureza 1 3 /,[L(2289866,'04','IRPF: fato gerador e contribuintes'),L(2289867,'05','IRPF: base e deduções'),L(2289868,'06','IRPF: recolhimento e ajuste anual')]],
    [/imposto sobre a renda e proventos de qualquer natureza 1 4 /,[L(2289869,'07','IRPJ: contribuintes'),L(2289870,'08','IRPJ: fato gerador e lucro real'),L(2289871,'09','IRPJ: lucro presumido e arbitrado'),L('2289872/videos/182519','10','IRPJ: exterior e preços de transferência')]],
    [/(?:contribuicao social sobre o lucro liquido|contribuicao de intervencao no dominio economico incidente sobre a comercializacao)/,[L(2289874,'12','CSLL e CIDE')]],
    [/contribuicao para o pis pasep/,[L(2289875,'13','PIS/Pasep e Cofins')]],
    [/imposto sobre a propriedade territorial rural/,[L(2289873,'11','ITR')]],
    [/8 contribuicao social sobre bens e servicos nas operacoes sobre bens e servicos 8 1 /,[R(3278357,'00','CBS: regras constitucionais')]],
    [/8 contribuicao social sobre bens e servicos nas operacoes sobre bens e servicos 8 [234] /,[CBS1]],
    [/8 contribuicao social sobre bens e servicos nas operacoes sobre bens e servicos 8 [5678] /,[CBS2]],
    [/8 contribuicao social sobre bens e servicos nas operacoes sobre bens e servicos 8 (?:9|1[0-6]) /,[CBS3]],
    [/imposto seletivo/,[R(3278367,'10','Imposto Seletivo')]],
    [/simples nacional/,[simples]]
  ]);
  const re1=D(2289813,'04','Trânsito, admissão temporária e drawback'), re2=D('2289814/videos/157789','05','Entreposto e Recof'), imp=D(2289810,'01','Imposto de Importação'), exp=D(2289811,'02','Imposto de Exportação'), des=D(2289812,'03','Despacho aduaneiro'), normas=D(2289815,'08','Normas especiais, extravio e avaria');
  add('Legislação Aduaneira', [
    [/jurisdicao aduaneira/,[D('2289809/videos/278093','00','Jurisdição e alfandegamento')]],
    [/(?:^controle aduaneiro$|controle aduaneiro de mercadorias 3 1 )/,[des]],
    [/controle aduaneiro de mercadorias 3 2 /,[normas]],
    [/(?:^regimes aduaneiros especiais$|4 1 regimes aduaneiros especiais)/,[re1,re2]],
    [/^tributacao sobre o comercio exterior$/,[imp,exp]],
    [/4 2 regimes aduaneiros aplicados em areas especiais/,[R(3278370,'13','Zona Franca de Manaus e Áreas de Livre Comércio (parte do tópico)')]],
    [/5 1 imposto de importacao/,[imp]],
    [/5 2 imposto de exportacao/,[exp]],
    [/5 5 extravio e acrescimo/,[normas]],
    [/infracoes e penalidades aduaneiras/,[D('2289816/videos/168714','06','Infrações e penalidades')]],
    [/7 1 processo de determinacao e exigencia/,[D('2289817/videos/168715','07','Exigência de crédito aduaneiro')]]
  ]);
}
add('Legislação Aduaneira', [
  [/^2 controle aduaneiro de veiculos(?: |$)/, [['244716','2289809/videos/278093','00','Controle aduaneiro de veículos']]]
]);

addOfficial("Português", [
  [/^1 compreensao e interpretacao de textos de generos variados$/, [["244709", "2289681", "14", "Tipos, gêneros e construção do texto"]]],
  [/^2 tipos ou modos de organizacao textual$/, [["244709", "2289681", "14", "Tipos, gêneros e construção do texto"]]],
  [/^2 1 narracao$/, [["244709", "2289681", "14", "Tipos, gêneros e construção do texto"]]],
  [/^2 2 descricao$/, [["244709", "2289681", "14", "Tipos, gêneros e construção do texto"]]],
  [/^2 3 argumentacao$/, [["244709", "2289681", "14", "Tipos, gêneros e construção do texto"]]],
  [/^3 organizacao e estruturacao do texto$/, [["244709", "2289680", "12", "Coesão textual"]]],
  [/^3 1 coerencia e coesao textual$/, [["244709", "2289680", "12", "Coesão textual"]]],
  [/^3 1 1 referenciacao substituicao e repeticao$/, [["244709", "2289680", "12", "Coesão textual"]]],
  [/^3 1 2 emprego de conectores e relacoes de sentido por eles estabelecidas$/, [["244709", "2289680", "12", "Coesão textual"], ["244709", "2289669", "02", "Preposição e conjunção"]]],
  [/^3 1 3 encadeamento e progressao das ideias no texto$/, [["244709", "2289680", "12", "Coesão textual"]]],
  [/^4 semantica$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^4 1 significado e emprego de palavras e expressoes no contexto$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^4 2 sinonimia antonimia e polissemia$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^4 3 sentido literal e figurado$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^5 morfologia$/, [["244709", "2289668", "01", "Classes de palavras"], ["244709", "2289669", "02", "Preposição e conjunção"], ["244709", "2289670", "03", "Pronomes e colocação pronominal"], ["244709", "2289674", "06", "Formação de palavras"], ["244709", "2289671", "04", "Tempos e modos verbais"]]],
  [/^5 1 reconhecimento emprego e sentido das classes de palavras$/, [["244709", "2289668", "01", "Classes de palavras"], ["244709", "2289669", "02", "Preposição e conjunção"], ["244709", "2289670", "03", "Pronomes e colocação pronominal"], ["244709", "2289671", "04", "Tempos e modos verbais"]]],
  [/^5 2 processos de formacao e flexao de palavras$/, [["244709", "2289674", "06", "Formação de palavras"]]],
  [/^5 3 emprego de tempos e modos verbais$/, [["244709", "2289671", "04", "Tempos e modos verbais"]]],
  [/^6 sintaxe$/, [["244709", "2289675", "07", "Frase, oração, período e termos da oração"], ["244709", "2289676", "08", "Coordenação, subordinação e paralelismo"], ["244709", "2289678", "10", "Concordância nominal e verbal"], ["244709", "2289679", "11", "Transitividade, regência e crase"], ["244709", "2289670", "03", "Pronomes e colocação pronominal"]]],
  [/^6 1 frase oracao e periodo$/, [["244709", "2289675", "07", "Frase, oração, período e termos da oração"]]],
  [/^6 2 termos da oracao$/, [["244709", "2289675", "07", "Frase, oração, período e termos da oração"]]],
  [/^6 3 relacoes de coordenacao e subordinacao$/, [["244709", "2289676", "08", "Coordenação, subordinação e paralelismo"]]],
  [/^6 4 concordancia nominal e verbal$/, [["244709", "2289678", "10", "Concordância nominal e verbal"]]],
  [/^6 5 transitividade verbal e regencia nominal e verbal$/, [["244709", "2289679", "11", "Transitividade, regência e crase"]]],
  [/^6 6 colocacao dos pronomes atonos$/, [["244709", "2289670", "03", "Pronomes e colocação pronominal"]]],
  [/^7 ortografia e acentuacao grafica$/, [["244709", "2289667", "00", "Ortografia e acentuação"]]],
  [/^7 1 ortografia$/, [["244709", "2289667", "00", "Ortografia e acentuação"]]],
  [/^7 2 acentuacao grafica$/, [["244709", "2289667", "00", "Ortografia e acentuação"]]],
  [/^8 emprego do sinal indicativo de crase$/, [["244709", "2289679", "11", "Transitividade, regência e crase"]]],
  [/^9 pontuacao$/, [["244709", "2289677", "09", "Pontuação"]]],
  [/^9 1 emprego dos sinais de pontuacao$/, [["244709", "2289677", "09", "Pontuação"]]],
  [/^9 2 efeitos de sentido decorrentes da pontuacao$/, [["244709", "2289677", "09", "Pontuação"]]],
  [/^10 reescrita de frases periodos e paragrafos$/, [["244709", "2289683", "13", "Semântica e reescrita"], ["244709", "2289676", "08", "Coordenação, subordinação e paralelismo"]]],
  [/^10 1 substituicao de palavras e trechos$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^10 2 deslocamento e reorganizacao de estruturas$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^10 3 paralelismo$/, [["244709", "2289676", "08", "Coordenação, subordinação e paralelismo"]]],
  [/^10 4 preservacao e alteracao de sentidos$/, [["244709", "2289683", "13", "Semântica e reescrita"]]],
  [/^11 variacao linguistica$/, [["244709", "2289684", "15", "Variação linguística e norma-padrão"]]],
  [/^11 1 niveis de formalidade$/, [["244709", "2289684", "15", "Variação linguística e norma-padrão"]]],
  [/^11 2 adequacao a norma padrao(?: |$)/, [["244709", "2289684", "15", "Variação linguística e norma-padrão"]]],
]);
addOfficial("Inglês", [
  [/^1 compreensao e interpretacao de textos em lingua inglesa$/, [["244710", "2289686/videos/323145", "00", "Interpretação de textos e cognatos"]]],
  [/^1 1 vocabulario e estruturas gramaticais relevantes a construcao dos sentidos do texto$/, [["244710", "2289686/videos/323145", "00", "Interpretação de textos e cognatos"], ["244710", "2289687/videos/203568", "01", "Substantivos, artigos, pronomes e preposições"], ["244710", "2289688/videos/210403", "02", "Adjetivos, advérbios e afixos"], ["244710", "2289689/videos/226046", "03", "Verbos frasais"], ["244710", "2289690/videos/218285", "04", "Tempos verbais I"], ["244710", "2289691/videos/217843", "05", "Tempos verbais II"], ["244710", "2289692/videos/217089", "06", "Expressões idiomáticas"]]],
  [/^1 2 identificacao de ideias principais e secundarias$/, [["244710", "2289686/videos/323145", "00", "Interpretação de textos e cognatos"]]],
  [/^1 3 identificacao de informacoes explicitas e implicitas e realizacao de inferencias$/, [["244710", "2289686/videos/323145", "00", "Interpretação de textos e cognatos"]]],
  [/^1 4 relacoes entre informacoes e ideias apresentadas em um mesmo texto ou em textos distintos(?: |$)/, [["244710", "2289686/videos/323145", "00", "Interpretação de textos e cognatos"]]],
]);
addOfficial("Raciocínio Lógico-Matemático e Estatística", [
  [/^1 1 logica$/, [["244711", "2289696", "00", "Estruturas lógicas"], ["244711", "2289697", "01", "Equivalências lógicas"], ["244711", "2289699", "03", "Lógica de primeira ordem"]]],
  [/^1 1 1 proposicoes$/, [["244711", "2289696", "00", "Estruturas lógicas"]]],
  [/^1 1 2 conectivos$/, [["244711", "2289696", "00", "Estruturas lógicas"]]],
  [/^1 1 3 equivalencias logicas$/, [["244711", "2289697", "01", "Equivalências lógicas"]]],
  [/^1 1 4 quantificadores$/, [["244711", "2289699", "03", "Lógica de primeira ordem"]]],
  [/^1 1 5 predicados$/, [["244711", "2289699", "03", "Lógica de primeira ordem"]]],
  [/^1 2 conjuntos e suas operacoes$/, [["244711", "2289707", "11", "Teoria dos conjuntos"]]],
  [/^1 2 1 diagramas$/, [["244711", "2289707", "11", "Teoria dos conjuntos"], ["244711", "2289698", "02", "Diagramas lógicos"]]],
  [/^1 3 numeros inteiros racionais e reais suas operacoes porcentagem e juros$/, [["244711", "2289708", "12", "Conjuntos numéricos"], ["244711", "2289709", "13", "Operações básicas"], ["244711", "2289715", "19", "Porcentagem"], ["244711", "2289716", "20", "Juros simples"], ["244711", "2289717", "21", "Juros compostos"]]],
  [/^1 4 proporcionalidade direta e inversa$/, [["244711", "2289712", "16", "Razão e proporção"], ["244711", "2289713", "17", "Regra de três"]]],
  [/^1 5 medidas$/, [["244711", "2289710", "14", "Unidades de medida"]]],
  [/^1 5 1 comprimento$/, [["244711", "2289710", "14", "Unidades de medida"]]],
  [/^1 5 2 area$/, [["244711", "2289710", "14", "Unidades de medida"], ["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 5 3 volume$/, [["244711", "2289710", "14", "Unidades de medida"]]],
  [/^1 5 4 massa$/, [["244711", "2289710", "14", "Unidades de medida"]]],
  [/^1 5 5 tempo$/, [["244711", "2289710", "14", "Unidades de medida"]]],
  [/^1 6 estrutura logica de relacoes arbitrarias entre pessoas lugares objetos ou eventos ficticios$/, [["244711", "2289705", "09", "Associações lógicas"]]],
  [/^1 6 1 deducao de novas informacoes das relacoes fornecidas$/, [["244711", "2289705", "09", "Associações lógicas"]]],
  [/^1 6 2 avaliacao das condicoes usadas para estabelecer a estrutura das relacoes fornecidas$/, [["244711", "2289705", "09", "Associações lógicas"]]],
  [/^1 7 compreensao e analise da logica de uma situacao utilizando as funcoes intelectuais$/, [["244711", "2289702/videos/121190", "06", "Raciocínio sequencial"], ["244711", "2289704", "08", "Orientação espacial"], ["244711", "2289703", "07", "Orientação temporal"], ["244711", "2289701", "05", "Formação de conceitos e discriminação de elementos"]]],
  [/^1 7 3 raciocinio sequencial$/, [["244711", "2289702/videos/121190", "06", "Raciocínio sequencial"]]],
  [/^1 7 4 orientacao espacial$/, [["244711", "2289704", "08", "Orientação espacial"]]],
  [/^1 7 5 orientacao temporal$/, [["244711", "2289703", "07", "Orientação temporal"]]],
  [/^1 7 6 formacao de conceitos$/, [["244711", "2289701", "05", "Formação de conceitos e discriminação de elementos"]]],
  [/^1 7 7 discriminacao de elementos$/, [["244711", "2289701", "05", "Formação de conceitos e discriminação de elementos"]]],
  [/^1 8 compreensao de dados apresentados em graficos e tabelas$/, [["244712", "2289723", "00", "Apresentação de dados: tabelas e gráficos"]]],
  [/^1 9 raciocinio logico envolvendo problemas aritmeticos geometricos e matriciais$/, [["244711", "2289709", "13", "Operações básicas"], ["244711", "2289718", "22", "Geometria plana"], ["244711", "2289719", "23", "Matrizes e determinantes"]]],
  [/^1 10 problemas de contagem e nocoes de probabilidade$/, [["244712", "2289728", "05", "Análise combinatória"], ["244712", "2289729", "06", "Probabilidade"]]],
  [/^1 11 geometria basica$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 11 1 angulos$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 11 2 triangulos$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 11 3 poligonos$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 11 5 proporcionalidade$/, [["244711", "2289718", "22", "Geometria plana"], ["244711", "2289712", "16", "Razão e proporção"]]],
  [/^1 11 6 perimetro$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 11 7 area$/, [["244711", "2289718", "22", "Geometria plana"]]],
  [/^1 12 plano cartesiano$/, [["244711", "2289721/videos/46845", "25", "Plano cartesiano e distâncias"]]],
  [/^1 12 1 sistema de coordenadas$/, [["244711", "2289721/videos/46845", "25", "Plano cartesiano e distâncias"]]],
  [/^1 12 2 distancia$/, [["244711", "2289721/videos/46845", "25", "Plano cartesiano e distâncias"]]],
  [/^2 1 estatistica descritiva$/, [["244712", "2289723", "00", "Apresentação de dados: tabelas e gráficos"], ["244712", "2289724", "01", "Médias"], ["244712", "2289725", "02", "Mediana e demais quantis"], ["244712", "2289726", "03", "Moda"], ["244712", "2289727", "04", "Variabilidade e dispersão"]]],
  [/^2 1 1 tabelas$/, [["244712", "2289723", "00", "Apresentação de dados: tabelas e gráficos"]]],
  [/^2 1 2 graficos$/, [["244712", "2289723", "00", "Apresentação de dados: tabelas e gráficos"]]],
  [/^2 1 3 medidas de tendencia central$/, [["244712", "2289724", "01", "Médias"], ["244712", "2289725", "02", "Mediana e demais quantis"], ["244712", "2289726", "03", "Moda"]]],
  [/^2 1 4 dispersao$/, [["244712", "2289727", "04", "Variabilidade e dispersão"]]],
  [/^2 1 5 posicao$/, [["244712", "2289725", "02", "Mediana e demais quantis"]]],
  [/^2 2 probabilidade$/, [["244712", "2289729", "06", "Probabilidade"], ["244712", "2289731", "08", "Distribuições discretas"], ["244712", "2289738/videos/163335", "10", "Distribuições contínuas"]]],
  [/^2 2 1 probabilidade condicional$/, [["244712", "2289729", "06", "Probabilidade"]]],
  [/^2 2 2 independencia$/, [["244712", "2289729", "06", "Probabilidade"]]],
  [/^2 2 3 teorema de bayes$/, [["244712", "2289729", "06", "Probabilidade"]]],
  [/^2 2 4 distribuicoes de probabilidade$/, [["244712", "2289731", "08", "Distribuições discretas"], ["244712", "2289738/videos/163335", "10", "Distribuições contínuas"]]],
  [/^2 2 4 1 binomial$/, [["244712", "2289731", "08", "Distribuições discretas"]]],
  [/^2 2 4 2 poisson$/, [["244712", "2289731", "08", "Distribuições discretas"]]],
  [/^2 2 4 3 normal$/, [["244712", "2289738/videos/163335", "10", "Distribuições contínuas"]]],
  [/^2 2 4 4 exponencial$/, [["244712", "2289738/videos/163335", "10", "Distribuições contínuas"]]],
  [/^2 3 inferencia estatistica$/, [["244712", "2289733", "11", "Estimação pontual e intervalar"], ["244712", "2289734", "12", "Testes de hipóteses"]]],
  [/^2 3 2 estimacao pontual$/, [["244712", "2289733", "11", "Estimação pontual e intervalar"]]],
  [/^2 3 3 estimacao intervalar$/, [["244712", "2289733", "11", "Estimação pontual e intervalar"]]],
  [/^2 3 4 testes de hipoteses$/, [["244712", "2289734", "12", "Testes de hipóteses"]]],
  [/^2 3 5 valor p$/, [["244712", "2289734", "12", "Testes de hipóteses"]]],
  [/^2 4 correlacao e regressao$/, [["244712", "2289736", "14", "Regressão linear simples"], ["244712", "2289737", "15", "Regressão linear múltipla"], ["244712", "2289740", "16", "Regressão logística (PDF)"]]],
  [/^2 4 2 regressao linear simples$/, [["244712", "2289736", "14", "Regressão linear simples"]]],
  [/^2 4 3 regressao linear multipla$/, [["244712", "2289737", "15", "Regressão linear múltipla"]]],
  [/^2 4 4 regressao logistica$/, [["244712", "2289740", "16", "Regressão logística (PDF)"]]],
]);

addOfficial('Administração Geral e Pública e Finanças Públicas', [
  [/^1 1(?: fundamentos da administracao| [1-5] abordagem )/, [['244717','2289819','01','Teorias da administração e das organizações']]],
  [/^1 2(?: funcoes da administracao| [1-4] (?:planejamento|organizacao|direcao|controle)\b)/, [['244717','2289818','00','Funções da administração']]],
  [/^1 3(?: niveis de planejamento| [1-3] planejamento )/, [['244717','2289820','02','Níveis e métodos de planejamento · I'],['244717','2289821','03','Níveis e métodos de planejamento · II']]],
  [/^1 4 1 1 cultura organizacional$/, [['244717','2289827','09','Cultura organizacional']]],
  [/^1 4 1 2 motivacao$/, [['244717','2289824','06','Motivação']]],
  [/^1 4 1 3 lideranca$/, [['244717','2289823','05','Direção e liderança']]],
  [/^1 4 1 4 comunicacao organizacional$/, [['244717','2289825','07','Comunicação']]],
  [/^1 4 1 5 trabalho em equipe$/, [['244717','2289832','14','Equipes de trabalho']]],
  [/^1 4 2 gestao de pessoas$/, [['244717','2289833','15','Gestão de pessoas']]],
  [/^1 4 2 2 gestao por competencias$/, [['244717','2289835','17','Gestão por competências']]],
  [/^1 4 2 3 gestao do desempenho$/, [['244717','2289834','16','Gestão do desempenho']]],
  [/^1 5 1 2 indicadores de desempenho$/, [['244717','2289826','08','Controle e indicadores de desempenho']]],
  [/^1 5 2(?: gestao de processos| [1-3] (?:abordagem por processos|mapeamento e analise de processos|racionalizacao e melhoria de processos))$/, [['244717','2289829','11','Mapeamento, análise e melhoria de processos']]],
  [/^1 5 3(?: gestao de projetos| 1 ciclo de vida de projetos| 2 planejamento execucao monitoramento e encerramento de projetos)$/, [['244717','2289830','12','Etapas da gestão de projetos']]],
  [/^2 1 1(?: evolucao da administracao publica| [1-3] modelo )/, [['244719','2289844','00','Reformas e modelos de administração pública · I'],['244719','2289845','01','Reformas e modelos de administração pública · II']]],
  [/^2 1 3(?: governanca e gestao publicas| 1 conceitos distincoes e relacoes)$/, [['244719','2289846','02','Governança pública e accountability']]],
  [/^2 1 4 transparencia accountability participacao e controle social$/, [['244719','2289846','02','Governança pública e accountability'],['244719','2289847','03','Transparência, controle social e cidadania']]],
  [/^2 2 governo digital servicos publicos e inovacao$/, [['244719','2289848','04','Governo eletrônico']]],
  [/^2 3 ciclo de politicas publicas$/, [['244719','2289854','10','Agenda, formulação e implementação'],['244719','2289859','15','Avaliação e controle']]],
  [/^2 3 (?:1 formacao da agenda|2 formulacao|3 implementacao)$/, [['244719','2289854','10','Agenda, formulação e implementação']]],
  [/^2 3 5 avaliacao$/, [['244719','2289859','15','Avaliação e controle']]]
]);

addOfficial('Fluência em Dados', [
  [/^1(?: conceitos| [1-3] (?:atributos|metricas|transformacao de dados))$/, [['244722','2289882','03','Atributos, métricas e transformação de dados']]],
  [/^2(?: analise de dados| [1-4] (?:conceitos de analytics|agrupamentos|tendencias|projecoes))$/, [['244722','2289886','07','Analytics, agrupamentos, tendências e projeções']]],
  [/^4(?: governanca de dados| 1 conceitos| 3 tipos centralizada compartilhada e federada)$/, [['244722','2289882','03','Governança de dados: conceitos e modelos']]],
  [/^7 2 python$/, [['244722','2289880','01','Python']]],
  [/^7 3 r$/, [['244722','2289881','02','Linguagem R']]],
  [/^8 1 bancos de dados relacionais$/, [['244722','2289884','05','Modelagem de dados relacionais'],['244722','2289892','12','Principais SGBDs relacionais']]],
  [/^8 3 modelagem de dados$/, [['244722','2289884','05','Modelagem de dados relacionais']]],
  [/^8 4 principais sgbds relacionais$/, [['244722','2289892','12','Principais SGBDs relacionais']]],
  [/^9 big data$|^11(?: ciencia de dados| 2 ciclo de vida do processo de ciencia de dados| 3 papeis dos envolvidos em projetos de ciencia de dados)$/, [['244722','2289889','10','Big Data e Ciência de Dados · I'],['244722','2289890','11','Big Data e Ciência de Dados · II']]],
  [/^10 computacao em nuvens$/, [['244722','2289879','00','Computação em nuvens']]],
  [/^12(?: inteligencia artificial| 1 conceitos e aplicacoes de inteligencia artificial e de aprendizado de maquina)$/, [['244722','2289887','08','Inteligência artificial e aprendizado de máquina']]]
]);

addOfficial('Contabilidade Geral', [
  [/^1 estrutura conceitual para elaboracao e divulgacao de relatorio contabil financeiro|^1 [123] (?:patrimonio componentes|caracteristicas fundamentais|entidade que reporta)/, [['244724','2289924','17','CPC 00: Estrutura Conceitual']]],
  [/^1 4 ativos conceitos/, [['244724','2289911/videos/174933','04','Estrutura, classificação e avaliação do ativo']]],
  [/^1 5 passivos conceitos/, [['244724','2289915/videos/182720','08','Passivo']]],
  [/^1 6 patrimonio liquido/, [['244724','2289917/videos/185298','10','Patrimônio Líquido · I'],['244724','2289918/videos/184454','11','Patrimônio Líquido · II']]],
  [/^4 1 livros contabeis obrigatorios sped contabil$/, [['244724','2289908/videos/174549','02','Escrituração e livros contábeis'],['244724','2289909','02','Escrituração e livros contábeis · II (PDF)']]],
  [/^14 demonstracoes contabeis obrigatoriedade/, [['244724','2289928/videos/191849','21','CPC 26: apresentação das demonstrações']]],
  [/^14 1 balanco patrimonial/, [['244724','2289911/videos/174933','04','Estrutura do balanço: ativo e passivo'],['244724','2289928/videos/191849','21','CPC 26: apresentação das demonstrações']]],
  [/^14 2 demonstracao do resultado do exercicio/, [['244724','2289919/videos/185424','12','Demonstração do Resultado do Exercício']]],
  [/^14 4 demonstracao de mutacoes/, [['244724','2289920/videos/193707','13','DLPA e Mutações do Patrimônio Líquido']]],
  [/^14 5 demonstracao do fluxo de caixa/, [['244724','2289921','14','Demonstração dos Fluxos de Caixa']]],
  [/^14 6 demonstracao do valor adicionado/, [['244724','2289922/videos/193711','15','Demonstração do Valor Adicionado']]]
]);

{
  const aula=(course,part,number,label)=>[String(course),String(part),number,label];
  const C=(...x)=>aula(244713,...x), A=(...x)=>aula(244714,...x), T=(...x)=>aula(244715,...x), P=(...x)=>aula(244727,...x), L=(...x)=>aula(244720,...x), D=(...x)=>aula(244716,...x), R=(...x)=>aula(336337,...x);
  // "3.1" matches only that official item. "3.1+" also matches numbered descendants.
  const k=(numbers,...links)=>[new RegExp('^(?:'+numbers.split(',').map(n=>n.replace(/\./g,' ').replace(/\+$/,'(?: [0-9]+)*')).join('|')+') [a-z]'),links];
  const estado=C(2289750,'08','Organização do Estado'), constitui=C(2289742,'00','Teoria geral da Constituição'), principios=C('2289743/videos/208646','01','Princípios e interpretação constitucional'), direitos1=C('2289744/videos/209055','02','Direitos individuais e coletivos I (relacionada)'), direitos2=C('2289745/videos/210780','03','Direitos individuais e coletivos II (relacionada)');
  const legis=C(2289752,'10','Legislativo e fiscalização'), proc=C(2289753,'11','Processo legislativo'), executivo=C(2289754,'12','Poder Executivo'), jud=C(2289755,'13','Poder Judiciário'), sist=C(2289758,'16','Sistema Tributário Nacional'), fin=C(2289759,'17','Finanças públicas');
  addOfficial('Direito Constitucional',[
    k('1,2,13,13.1',estado),k('3,3.1,3.2,3.3,3.4,3.5,4,5+,6,10',constitui),k('3.6,7,11',principios),
    k('8+',C(2289763,'21','Controle de constitucionalidade')),k('9,14.1.4',proc),k('12',direitos1,direitos2),
    k('13.2,13.3',C(2289751,'09','Administração Pública e servidores')),k('14',legis,executivo,jud),
    k('14.1',legis,proc),k('14.1.1,14.1.2,14.1.3',legis),k('14.2+',executivo),k('14.3+',jud),
    k('15',C('2289756/videos/262479','14','Ministério Público (parte do tópico)')),
    k('16',C(2289757,'15','Defesa do Estado')),k('17',sist,fin),k('17.1+',sist),k('17.2+',fin),
    k('18',C('2289760/videos/301514','18','Ordem econômica e financeira')),k('19',C(2289761,'19','Ordem social')),k('20',C(2289762,'20','Disposições constitucionais gerais e transitórias'))
  ]);
  const atos1=A('2289767/videos/169463','02','Atos administrativos: conceito, atributos e requisitos'), atos2=A('2289768/videos/169464','03','Atos administrativos: anulação, revogação e convalidação'), organiz=A('2289769/videos/157202','04','Organização administrativa (relacionada)'), servicos=A('2289777/videos/158285','12','Serviços públicos (relacionada)');
  addOfficial('Direito Administrativo',[
    k('1',A('2289765/videos/157200','00','Princípios da Administração')),
    k('2+',A('2289766/videos/158283','01','Poderes e abuso do poder')),
    k('3',atos1,atos2),k('3.1,3.3',atos1),k('3.2',atos2),k('4+,6+',organiz),
    k('5',A(2289770,'05','Consórcios públicos')),k('7+',A('2289772/videos/185627','07','Servidores: cargo, emprego e função')),
    k('8+',A('2289773/videos/158282','08','Lei 8.112: Regime Jurídico (relacionada)')),
    k('9',A(2289778,'13','Lei 9.784: Processo administrativo')),k('10+',A('2289780/videos/158284','15','Controle da Administração')),
    k('11',A('2289779/videos/158286','14','Responsabilidade do Estado')),k('12',A(2289781,'16','Lei de Improbidade')),
    k('13',A('2289774/videos/186439','09','Licitações I'),A('2289775/videos/186440','10','Licitações II'),A(2289776,'11','Contratos administrativos')),
    k('14+',servicos),k('15+',A(2289782,'17','Bens públicos (relacionada)')),k('16+',A(2289783,'18','Intervenção na propriedade (relacionada)')),
    k('17+',A(2289771,'06','Terceiro setor e entes paraestatais')),k('18',A(2289787,'20','LGPD')),k('19',A(2289784,'19','Lei de Acesso à Informação'))
  ]);
  const limites=T(2289795,'01','Limitações e princípios'), imunes=T(2289796,'02','Imunidades tributárias'), lanc=T(2289801,'07','Constituição e lançamento'), susp=T(2289802,'08','Suspensão da exigibilidade'), excl=T(2732894,'09','Exclusão do crédito'), ext=T(2289804,'10','Extinção do crédito'), adm=T(2732895,'12','Administração tributária, fiscalização e sigilo');
  const segur=P(2289996,'00','Seguridade Social: conceito, organização e princípios'), origem=P(2290005,'09','Seguridade Social: origem e evolução legislativa'), rg=P(2289997,'01','RGPS: princípios, segurados e inscrição'), p2=P(2289998,'02','Financiamento da seguridade I'), p3=P(2289999,'03','Financiamento da seguridade II'), salario=P(2290000,'04','Salário de contribuição'), arrec=P(2290001,'05','Arrecadação e recolhimento (relacionada)'), qual=P(2290003,'07','Manutenção e perda da qualidade de segurado');
  addOfficial('Direito Tributário e Previdenciário',[
    k('1.1',T(2289797,'03','Competência tributária')),k('1.2',limites,imunes),k('1.2.1',imunes),k('1.2.2',limites),
    k('1.3',T(2289794,'00','Conceito, espécies e classificação de tributos')),k('1.4',T(2732896,'13','Tributos da União')),
    k('1.5',T(2732897,'14','Tributos dos Estados e DF')),k('1.6',T(2732898,'15','Tributos municipais')),
    k('1.7+',T(2289798,'04','Legislação tributária: fontes, vigência e interpretação')),
    k('1.8,1.9,1.10+,1.11',T(2289799,'05','Obrigação tributária (relacionada)')),k('1.12+',T(2289800,'06','Responsabilidade tributária')),
    k('1.13',lanc,susp,ext,excl),k('1.13.1,1.13.2,1.13.3+',lanc),k('1.13.4+',susp),k('1.13.5+,1.14',ext),k('1.13.6+',excl),
    k('1.15',T(2289805,'11','Garantias e privilégios')),k('1.16+,1.17',adm),k('1.19',T(2732903,'20','Processo Administrativo Fiscal (Decreto 70.235)')),
    k('2.1,2.2.2,2.2.3',segur),k('2.2',segur,origem),k('2.2.1',origem),
    k('2.3,2.3.1,2.3.2,2.3.2.1',P(2290004,'08','Legislação previdenciária (relacionada)')),
    k('2.5',rg,qual,P(2290002,'06','Dependentes')),k('2.5.1,2.5.2,2.5.4,2.5.4.1,2.5.5,2.5.6',rg),k('2.5.3',segur,p2),k('2.5.7+',qual),k('2.5.8',P(2290002,'06','Dependentes')),
    k('2.8',p2,p3,salario,arrec),k('2.8.1+,2.8.2',p2),k('2.8.3',p2,p3),k('2.8.5,2.8.5.1,2.8.5.2,2.8.5.3',salario),k('2.8.6+',arrec),
    k('2.10',P(2290004,'08','Parcelamentos (parte do tópico)')),k('2.11',P(2290006,'10','Infrações e crimes previdenciários'))
  ]);
  const ir=L(2289865,'03','IR: noções e critérios'), pf1=L(2289866,'04','IRPF: fato gerador e contribuintes'), pf2=L(2289867,'05','IRPF: base e deduções'), pf3=L(2289868,'06','IRPF: regimes, recolhimento e ajuste anual (relacionada)'), pj1=L(2289869,'07','IRPJ: contribuintes'), pj2=L(2289870,'08','IRPJ: fato gerador, lucro real e deduções'), pj3=L(2289871,'09','IRPJ: lucro presumido, arbitrado e fonte'), pj4=L('2289872/videos/182519','10','IRPJ: exterior e preços de transferência'), cide=L(2289874,'12','CSLL e CIDE (relacionada)');
  const I0=L(2289862,'00','IPI: princípios'), I1=L(2289863,'01','IPI: contribuintes'), I2=L(2289864,'02','IPI: fato gerador e base de cálculo'), CBS0=R(3278357,'00','CBS: regras constitucionais'), CBS1=R(3278358,'01','CBS: incidência, imunidades e fato gerador'), CBS2=R(3278359,'02','CBS: local, base, alíquotas e sujeição'), CBS3=R(3278360,'03','CBS: extinção, apuração e não cumulatividade (relacionada)'), is=R(3278367,'10','Imposto Seletivo (relacionada)');
  addOfficial('Legislação Tributária',[
    k('1,1.1,1.2+',ir),k('1.3',pf1,pf2,pf3),k('1.3.1,1.3.2',pf1),k('1.3.3,1.3.4',pf2),k('1.3.5,1.3.6,1.3.7,1.3.8,1.3.9',pf3),
    k('1.4',pj1,pj2,pj3,pj4),k('1.4.2',pj1),k('1.4.1,1.4.3,1.4.4,1.4.5',pj2),k('1.4.6,1.4.7,1.4.12',pj3),k('1.4.8,1.4.9',pj4),
    k('2+,7+',cide),k('3.2+',L(2289875,'13','PIS/Pasep e Cofins (relacionada)')),
    k('4',I0,I1,I2),k('4.1',I0),k('4.3',I1),k('4.2,4.4',I2),
    k('6+',L(2289873,'11','Imposto Territorial Rural (relacionada)')),
    k('8',CBS0,CBS1,CBS2,CBS3),k('8.1',CBS0),k('8.2,8.3,8.4',CBS1),k('8.5,8.6,8.7,8.8',CBS2),k('8.9,8.10,8.11,8.12,8.13,8.14,8.15,8.16',CBS3),
    k('9+',is),k('10,10.1,10.2,10.3,10.3.1,10.3.2,10.3.3,10.3.4,10.3.6,10.3.8',T(2732902,'19','Simples Nacional (relacionada)'))
  ]);
  const jur=D('2289809/videos/278093','00','Jurisdição e alfandegamento'), des=D(2289812,'03','Despacho de importação e exportação'), normas=D(2289815,'08','Abandono, extravio e mercadorias idênticas'), rt=D(2289813,'04','Trânsito, admissão temporária e drawback'), rec=D('2289814/videos/157789','05','Entreposto e Recof'), areas=R(3278370,'13','Zona Franca e Áreas de Livre Comércio (LC 214)'), imp=D(2289810,'01','Imposto de Importação (relacionada)'), expt=D(2289811,'02','Imposto de Exportação (relacionada)'), cbsim=R(3278361,'04','CBS/IBS: importações e exportações (relacionada)'), penal=D('2289816/videos/168714','06','Infrações, penalidades e perdimento (relacionada)');
  addOfficial('Legislação Aduaneira',[
    k('1,1.1,1.2',jur), k('3,3.1,3.1.1,3.1.2',des),k('3.2,3.2.1,3.2.2,5.5',normas),
    k('4,4.1',rt,rec,areas),k('4.1.1,4.1.2,4.1.2.1,4.1.4.1,4.1.4.3',rt),k('4.1.3,4.1.3.1,4.1.4.2',rec),k('4.1.4',rt,rec),
    k('4.2,4.2.1,4.2.2',areas),k('5',imp,expt),k('5.1+',imp),k('5.2+',expt),
    k('5.3.2+',R(3278367,'10','Imposto Seletivo (relacionada)')),k('5.3.3,5.3.3.1,5.3.3.1.1,5.3.3.1.2,5.3.3.1.3,5.3.3.1.4,5.3.3.2',cbsim),
    k('6,6.1,6.3',penal)
  ]);
}

const legacyBase='https://www.estrategiaconcursos.com.br/app/dashboard/cursos/';
function legacyLessonRows(t,p){
 if(!(isProvisionalRfb26(p)||isRfb26(p))||!p.ids?.includes(t.id)||p.practiceOnly?.includes(t.id))return [];
 const group=legacyGroup(t.group), title=normal(t.name), rows=new Map();
 const official=isRfb26(p);
 for(const [pattern,lessons] of legacyMap(official).get(group)||[]){
  if(!pattern.test(title))continue;
  for(const [course,route,number,description] of lessons){
   if(!Object.hasOwn(legacyRfbCourses,course)||!/^\d+(?:\/videos\/\d+)?$/.test(route))continue;
   rows.set(course+'/'+route,{url:legacyBase+course+'/aulas/'+route,label:'Aula '+number+' · '+description,course});
  }
 }
 return Array.from(rows.values());
}
function legacyCoursePanel(){
 return '<details><summary>Estratégia · Área do Aluno antiga</summary><p>Nos assuntos com aulas identificadas, abra os links diretos em Hoje ou Assuntos. Aqui ficam os índices completos dos cursos. As versões antigas não cobrem necessariamente todas as novidades do edital.</p>'+
 Object.entries(legacyRfbCourses).map(([id,label])=>'<p><a href="'+legacyBase+id+'/aulas" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a></p>').join('')+'</details>';
}
function automaticLesson(t,slot){
 if(isNit(plan())&&!plan().practiceOnly?.includes(t.id))return nitLesson(t);
 const p=plan(), rows=slot?.discursive?[]:legacyLessonRows(t,p);
 if(!rows.length)return '';
 return '<div class="actions"><small>Estratégia · plataforma antiga · aulas relacionadas</small>'+rows.map(m=>materialAnchor(m,m.label)).join(' ')+'</div>';
}

 function materialAnchor(m,label){
  return '<a target="_blank" rel="noopener noreferrer" href="'+esc(m.url)+'">'+esc(label)+' ↗</a>';
 }
 function materialFor(t,p=plan()){
  return keys(t).map(k=>p.materials?.[k]).find(m=>m&&safe(m.url));
 }
 function setMaterial(p,k,m){
  if(m){
   if(!safe(m.url))throw Error('Link inválido.');
   (p.materials??={})[k]=m;
   if(p.hiddenLessons)delete p.hiddenLessons[k];
  }else{
   if(p.materials)delete p.materials[k];
   if(isNit(p)||isRfb26(p)||isProvisionalRfb26(p))(p.hiddenLessons??={})[k]=true;
  }
 }
 function link(t,slot,offer=false){
  const p=plan(),m=materialFor(t,p);
  if(m){
   const label=[m.label||new URL(m.url).hostname,m.ref].filter(Boolean).join(' · ');
   return '<div class="actions">'+materialAnchor(m,'Abrir material · '+label)+btn('Editar material','mentorLink',t.id)+'</div>';
  }
  const suggested=p.hideCourseSuggestions||keys(t).some(k=>p.hiddenLessons?.[k])?'':automaticLesson(t,slot);
  return suggested?suggested+btn('Editar material','mentorLink',t.id):offer?btn('Adicionar link da aula','mentorLink',t.id):'';
 }
 function rowMaterial(t){
  const m=materialFor(t);
  if(m)return materialAnchor(m,'Abrir aula')+' '+btn('Editar material','mentorLink',t.id);
  if(isProvisionalRfb26(plan())||isRfb26(plan())||isNit(plan()))return link(t,null,false)||btn('Material','mentorLink',t.id);
  return btn('Material','mentorLink',t.id);
 }
 const entry=()=>'<section class="box between"><div><h2>Mentor · '+phaseLabel(cycle(plan()))+'</h2><small>Desempenho, agenda e descanso</small></div>'+btn('Ver análise','mentorOpen')+'</section>';
 function popup(title,html){
  const d=document.createElement('dialog');d.className='mentorSheet';
  d.innerHTML='<style>.mentorSheet{width:min(680px,95vw);max-height:90dvh;overflow:auto;padding:20px;overflow-wrap:anywhere}.mentorSheet section{border-top:1px solid #87949a55;margin-top:16px;padding-top:14px}.mentorSheet .mg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:10px}.mentorSheet .mg>div{min-width:0;border:1px solid #87949a66;padding:12px;border-radius:12px}.mentorSheet b{color:var(--blue);margin:5px 0;display:block;font-size:1.15em}.mentorSheet label{display:block;margin:10px 0}.mentorSheet input:not([type=checkbox]),.mentorSheet select{width:100%;min-width:0}.mentorSheet input[type=checkbox]{width:auto}.mentorSheet summary{cursor:pointer;padding:10px 0;font-weight:700}.mentorSheet p{line-height:1.5}.mentorSheet li{margin:10px 0;line-height:1.45}.mentorSheet .mtop{background:var(--panel);position:sticky;top:-20px;z-index:2;padding:10px 0;display:flex;align-items:center;justify-content:space-between;gap:10px}.mentorSheet [role=alert]{color:inherit;font-weight:bold}</style><div class="mtop"><h2>'+esc(title)+'</h2><button type="button" aria-label="Fechar mentor">Fechar</button></div>'+html+'<p role="alert"></p>';
  document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d;
 }
 function guard(){
  const owner=plan(),edit=driveEdit,previous=state,today=dayKey(new Date()),snapshot=JSON.stringify(owner),logs=state.logs.length,cards=state.cards.length;
  return async(d,modify)=>{
   const check=()=>{if(state.logs.length!==logs||state.cards.length!==cards||state!==previous||plan()!==owner||driveEdit!==edit||dayKey(new Date())!==today||JSON.stringify(owner)!==snapshot||driveBusy||!d.open)throw Error('Os estudos mudaram ou estão sincronizando. Reabra para conferir antes de aplicar.')};
   try{
    check();const next=structuredClone(state);modify(next.plans[next.active],next);validate(next);
    if(next.plans[next.active].post26&&!owner.post26||!owner.mentor&&!owner.materials){await createStudyCheckpoint('manual',previous);check()}
    await commitStudyReplacement(next,{previous,edit,keepSubjectView:true});d.close();return true;
   }catch(e){d.querySelector('[role=alert]').textContent=e.message||'Não foi possível salvar.'}
  }
 }
 function edit(id){
  const t=topics().find(x=>x.id===id);if(!t)return;
  const save=guard(),k=keys(t),p=plan(),suggested=automaticLesson(t);
  const d=popup('Material de estudo','<p>'+esc(t.name)+'</p><form><label>Usar em<select name="scope"><option value="0">Neste assunto</option><option value="1">Na disciplina · '+esc(t.subject)+'</option></select></label><small>O link do assunto tem preferência sobre o da disciplina. Vale apenas neste objetivo.</small><label>Link da aula ou do curso<input name="url" required type="url" maxlength="2048" placeholder="https://"></label><small>Copie o endereço da aula no seu cursinho. Se o login levar à página inicial, entre na conta e abra o link novamente.</small><label>Nome do material (opcional)<input name="label" maxlength="200" placeholder="Nome do curso"></label><label>Referência (opcional)<input name="ref" maxlength="200" placeholder="Capítulo ou aula"></label><div class="actions"><button class="primary">Salvar</button><button type="button" id="unlink">Remover vínculo</button><button type="button" id="restoreLesson">Restaurar sugestão</button></div></form>');
  const form=d.querySelector('form'),f=form.elements,remove=d.querySelector('#unlink'),restore=d.querySelector('#restoreLesson');
  const key=()=>k[f.scope.value];
  const load=()=>{
   const m=p.materials?.[key()],hidden=p.hiddenLessons?.[key()];
   for(const field of ['label','url','ref'])f[field].value=m?.[field]||'';
   const hasSuggestion=suggested&&!p.hideCourseSuggestions&&!hidden;
   remove.hidden=!m&&!hasSuggestion;remove.textContent=m?'Remover vínculo':'Ocultar sugestão do Estratégia';
   restore.hidden=!hidden||p.hideCourseSuggestions||!suggested;
  };
  f.scope.value=!p.materials?.[k[0]]&&p.materials?.[k[1]]?'1':'0';f.scope.onchange=load;load();
  remove.onclick=()=>save(d,target=>setMaterial(target,key(),null));
  restore.onclick=()=>save(d,target=>{delete target.hiddenLessons[key()]});
  form.onsubmit=e=>{e.preventDefault();const m={url:f.url.value.trim(),label:f.label.value.trim(),ref:f.ref.value.trim()};
   if(!safe(m.url)){d.querySelector('[role=alert]').textContent='Use um link HTTP ou HTTPS sem senha ou chave de acesso.';return}
   save(d,target=>setMaterial(target,key(),m))
  }
 }
 // Advice only: no writes, no agenda changes, no forecast of exam points.
 function progressWindows(ctx,logs,sessions,now){
  if(!['pre','post'].includes(ctx?.cycle?.phase))return [];
  const from=+dayPlus(localDay(dayKey(new Date(now))),-27);
  const split=+dayPlus(localDay(dayKey(new Date(now))),-13);
  const rows=new Map(),newWindow=()=>({n:0,ok:0,uncertain:0,ms:0,last:0,days:new Set(),focusDays:new Set()});
  for(const l of logs){
   if(!l.fresh||!Number.isFinite(l.time)||l.time<from||l.time>+now||!Number.isSafeInteger(l.n)||l.n<1||!Number.isSafeInteger(l.ok)||l.ok<0||l.ok>l.n||!ctx.entries.has(l.id))continue;
   if(!rows.has(l.id))rows.set(l.id,[newWindow(),newWindow()]);
   const r=rows.get(l.id)[l.time>=split?1:0];
   r.n+=l.n;r.ok+=l.ok;r.uncertain+=Math.min(l.ok,Math.max(0,l.uncertain||0));r.days.add(dayKey(new Date(l.time)));r.last=Math.max(r.last,l.time);
  }
  for(const f of sessions){
   if(f.mixed||f.discursive||f.review||!Number.isFinite(f.ms)||f.ms<=0||!Number.isFinite(f.ended)||f.ended<from||f.ended>+now||!rows.has(f.id))continue;
   const r=rows.get(f.id)[f.ended>=split?1:0];
   const start=f.ended-f.ms;
   if(f.ended<=r.last&&start>=(f.ended>=split?split:from)){r.ms+=f.ms;r.focusDays.add(dayKey(new Date(f.ended)))}
  }
  const candidates=[];
  for(const [id,[before,after]] of rows){
   const entry=ctx.entries.get(id),rule=entry.decision;
   if(!rule||entry.blockAdviceProtected||['Proteger mínimo eliminatório','Destravar conteúdo prioritário'].includes(rule.action))continue;
   if(![before,after].every(w=>w.n>=20&&w.days.size>=2&&w.ms>0))continue;
   const raw=observedRange(before.ok,before.n),recent=observedRange(after.ok,after.n);
   const secure=observedRange(after.ok-after.uncertain,after.n),target=rule.goal/100;
   candidates.push({entry,before,after,
    stalled:rule.band==='Baixo'&&before.focusDays.size+after.focusDays.size>=2&&raw.upper<target&&recent.upper<target&&recent.value<=raw.value,
    improving:secure.lower>raw.upper&&recent.value<target});
  }
  return candidates;
 }
 function nextBlockAdvice(ctx,logs,sessions,now){
  const candidates=progressWindows(ctx,logs,sessions,now);
  // Same discipline and incidence sample, or a shared exam denominator with
  // sourced inputs and no estimated split. Unknown or proxy data stay unknown.
  function comparison(a,b){
   if(a.sample&&a.sample===b.sample&&a.t.group===b.t.group&&a.sampleScope===b.sampleScope&&!a.proxy&&!b.proxy)return b.inc-a.inc;
   const reliable=e=>!e.proxy&&!e.estimatedShare&&e.sample&&Number.isFinite(e.examPercent)&&e.examPercent>0&&ctx.weights.get(e.t.group)?.kind==='Pontos informados';
   if(a.sampleScope==='prova'&&b.sampleScope==='prova'&&a.examSample&&a.examSample===b.examSample&&Number.isFinite(a.examPercent)&&Number.isFinite(b.examPercent))return b.examPercent-a.examPercent;
   if(ctx.weights.size&&[...ctx.weights.values()].every(w=>w.kind==='Pontos informados'&&!/estimad|provis[oó]ri/i.test(w.source||''))&&reliable(a)&&reliable(b)&&a.sampleScope===b.sampleScope&&a.examSample&&a.examSample===b.examSample)return b.examPercent-a.examPercent;
   return null;
  }
  for(const stalled of candidates.filter(x=>x.stalled).sort((a,b)=>b.after.ms-a.after.ms)){
   const alternative=candidates.filter(x=>x.improving&&!x.entry.blockAdviceNeedsPrerequisite&&x.after.ms<=stalled.after.ms&&x!==stalled)
    .map(x=>({x,delta:comparison(stalled.entry,x.entry)})).filter(x=>x.delta!==null&&x.delta>=-1e-9)
    .sort((a,b)=>b.delta-a.delta||a.x.after.ms-b.x.after.ms)[0];
   if(alternative)return {stalled,alternative:alternative.x};
  }
  return null;
 }
 // Novelty is verified against an edition, not inferred from missing history.
 function officialNovelty(p,t,phase,official=false){
  if(phase?.phase!=='post'||!(official||p.edital?.examDay===phase.exam&&phase.exam)||!p.edital?.bindings?.[t.id]||p.practiceOnly?.includes(t.id))return '';
  const mark=p.incidence?.[t.id]?.novelty;
  if(mark&&mark.edition===p.ref&&mark.exam===phase.exam){
   if(mark.hidden===true)return '';
   if(typeof mark.source==='string'&&mark.source.trim())return 'Comparação informada por você: '+mark.source.trim().slice(0,240);
  }
  if(!official)return '';
  const name=normal(t.name),group=normal(t.group);
  if(group==='direito tributario e previdenciario'&&/^1 18 codigo de defesa do contribuinte/.test(name)&&/225 2026/.test(name))return 'LC nº 225/2026 · Anexo I, item 1.18 · novo em relação ao edital de 2022';
  if(group==='fluencia em dados'&&/^14 5 politica de inteligencia artificial/.test(name)&&/647 2026/.test(name))return 'Portaria RFB nº 647/2026 · Anexo I, item 14.5 · nova em relação ao edital de 2022';
  return '';
 }
 function earlyTopic(ctx,p,allowed,regular,{size,done=false,carried=false}={}){
  if(done||carried||size<30||!regular||ctx.cycle.phase!=='post')return null;
  const same=ctx.entries.get(regular.id);
  if(same?.measuredMinimumRisk||same?.decision?.action==='Destravar conteúdo prioritário'
   ||same?.decision?.action==='Recuperação prioritária'||p.stages?.[regular.id]===1)return null;
  return allowed.find(t=>{
   const e=ctx.entries.get(t.id);
   return e?.earlyNovelty&&!e.noveltySeen&&!e.blockAdviceNeedsPrerequisite&&(t.id===regular.id||t.group===regular.group&&t.subject===regular.subject);
  })||null;
 }
 function noveltyPanel(ctx){
  const marked=[...(ctx?.entries.values()||[])].filter(e=>e.novelty);
  if(!marked.length)return '';
  const show=marked.slice(0,12).map(e=>'<li><b>'+esc(e.t.name)+'</b> · '+esc(e.novelty)+(e.noveltySeen?' · já iniciado; siga pelo desempenho':e.earlyNovelty?' · vale diagnosticar cedo':' · no ciclo normal, sem aumento automático')+'</li>').join('');
  return '<section><h3>Novos no edital</h3><ul>'+show+'</ul>'+(marked.length>12?'<p>Mostrando 12 de '+marked.length+' assuntos sinalizados. Veja os demais em Assuntos.</p>':'')+'<small>Novidade não é frequência de prova. Quando couber na mesma matéria, reserve até 15 min do bloco já previsto para uma primeira leitura ou algumas inéditas. Não use esse trecho para substituir uma recuperação prioritária.</small></section>';
 }
 function nextBlockPanel(advice){
  if(!advice)return '';
  const {stalled:a,alternative:b}=advice;
  const name=x=>esc(x.entry.t.subject+' · '+x.entry.t.name);
  const evidence=x=>x.before.ok+'/'+x.before.n+' → '+x.after.ok+'/'+x.after.n+' inéditas, com '+time(Math.round(x.after.ms/60000))+' registrados no período mais recente';
  return '<section><h3>Próximo bloco: vale trocar?</h3><p>Se as séries tinham dificuldade parecida e você já tentou corrigir os erros de <b>'+name(a)+'</b> de outra forma, considere usar um próximo bloco livre em <b>'+name(b)+'</b>. A referência indica relevância igual ou maior e você avançou nas inéditas sem registrar mais tempo no período recente.</p>'+
   '<ul><li>'+name(a)+': '+evidence(a)+'.</li><li>'+name(b)+': '+evidence(b)+'.</li></ul><p>Mantenha uma revisão curta do assunto que travou e reavalie com inéditas. Se a dificuldade das séries mudou ou você ainda não mudou a forma de estudar, faça um reteste comparável antes de trocar.</p>'+
   '<small>Compara dois períodos de 14 dias; o atual pode estar incompleto. Dificuldade das questões e tempo sem registro podem variar. Não prevê pontos, não troca a agenda e não mexe nos intervalos dos flashcards.</small></section>';
 }
 function matrixPanel(items,ctx,advice){
  if(!ctx)return '';
  const {entries}=ctx;
  const ordered=adaptiveRank(items,undefined,undefined,scheduleConfig().block,ctx);
  const measured=ordered.map(t=>entries.get(t.id)).filter(e=>e?.decision&&(e.decision.observed!==null||['Proteger mínimo eliminatório','Destravar conteúdo prioritário'].includes(e.decision.action)));
  const alerts=[...new Set(ordered.filter(t=>entries.get(t.id)?.moduleAttention).map(t=>t.group))];
  const attention=alerts.length?'<p><strong>Risco possível · medir com prioridade</strong><br>'+esc(alerts.join(', '))+'. Use o próximo diagnóstico disponível para conferir o módulo.</p>':'';
  return attention+noveltyPanel(ctx)+nextBlockPanel(advice)+'<details><summary>Matriz de decisão do Mentor</summary><p>Fraqueza e relevância são coisas diferentes. Se faltam dados, o Mentor sugere diagnóstico, não recuperação longa.</p>'+
   (!advice?'<p><small>Troca de bloco: a medir. Sem evidência suficiente para sugerir uma troca, mantenha o plano e compare novas séries de dificuldade parecida.</small></p>':'')+
   (measured.length?'<ul>'+measured.slice(0,8).map(e=>'<li><b>'+esc(e.t.subject+' · '+e.t.name)+'</b>: '+esc(e.decision.action)+' · relevância '+esc(e.decision.relevance.toLowerCase())+' · '+esc(evidenceLabel(e.decision))+(e.performance.recentN?' ('+e.performance.recentOK+'/'+e.performance.recentN+' inéditas recentes)':'')+'</li>').join('')+'</ul>':'<p>A medir: ainda falta amostra individual suficiente para classificar desempenho.</p>')+
   '<small>A referência compara pesos registrados e incidências comparáveis; não prevê o percentual de questões da próxima prova. A meta de prática, configurável por matéria, não é mínimo eliminatório. Para classificar desempenho, a regra pede pelo menos 20 inéditas recentes em dois dias e mantém casos limítrofes no meio.</small></details>';
 }
 function open(){
  const p=plan(),save=guard(),now=new Date(),items=syllabusTopics(),cfg=scheduleConfig(),pref=p.mentor||{};
  const ctx=typeof planningContext==='function'?planningContext(items,p,+now):null;
  const advice=nextBlockAdvice(ctx,planLogs(p),p.focusHistory||[],now),data=facts(p,items,now,advice);
  const phase=cycle(p,now),live=phase.phase==='post',off=['exam','rest'].includes(phase.phase);
  const {current:c,last,mocks}=data,deadline=live?phase.exam:'',today=dayKey(now);
  const q=m=>m.questions?m.correct+'/'+m.questions+' · '+Math.round(100*m.correct/m.questions)+'%':'Sem amostra';
  const field=(name,label,type,value,extra='')=>'<label>'+label+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';
  const fmt=externalMockText;
  const rule=m=>JSON.stringify([m.penalty,m.rows.map(r=>[r.subject,r.total,m.weighted?r.weight:1]).sort((a,b)=>a[0].localeCompare(b[0]))]);
  const previous=mocks.find(m=>m.date<mocks[0].date&&rule(m)===rule(mocks[0]));
  const trend=previous?'Variação de '+fmt(mocks[0].result.scorePct-previous.result.scorePct)+' pontos percentuais desde '+br(previous.date)+' com as mesmas matérias, quantidades e regras. A dificuldade pode variar.':mocks.length?'Sem prova anterior do mesmo formato.':'';
  const history=mocks.slice(0,5).map(m=>{
   const r=m.result,check=mockReadiness(m);
   const minimum=check&&isRfb26(p)?'<p>Analista · Edital RFB 1/2026. Básicas '+check.basic+'/60 (mínimo 30), específicas '+check.specific+'/80 (mínimo 40). '+(check.zeros.length?'Zero em '+esc(check.zeros.join(', '))+'. ':'')+(check.passes?'Mínimos objetivos atendidos.':'Abaixo de algum mínimo objetivo.')+' Discursiva separada.</p>':'';
   return '<details><summary>'+br(m.date)+' · '+esc(m.name)+' · '+r.correct+'/'+r.total+'</summary>'+minimum+fmt(r.points)+' de '+fmt(r.max)+' pontos'+(m.penalty?' · '+r.wrong+' erros · '+r.blank+' em branco':'')+r.rows.map(l=>'<p>'+esc(l.subject)+' · '+l.correct+'/'+l.total+' · '+fmt(l.points)+' pts</p>').join('')+'</details>';
  }).join('');
  const done=items.filter(t=>p.stages?.[t.id]===2);
  const recover=isRfb26(p)?completionCarry(p):[];
  const d=popup('Mentor · '+phaseLabel(phase),`
   <section><h3>Próximos passos</h3><ol>${(off?['Retome a partir de '+br(phase.resume)+', no próximo horário disponível.']:data.acts).map(a=>'<li>'+esc(a)+'</li>').join('')}</ol></section>
   <details><summary>Dados, critérios e descanso</summary>
   ${cyclePanel(phase)}
   ${recover.length?'<section><h3>Conclusões do plano anterior</h3><p>Os itens abaixo têm o mesmo conteúdo de blocos que você já marcou como concluídos. Reaproveitar muda só a situação dos itens. Não duplica horas, questões ou cartões.</p><ul>'+[...new Map(recover.flatMap(m=>m.pending.map(t=>[t.id,t.name]))).values()].map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul><button class="primary" type="button" id="reuseCompletion">Aproveitar conclusões</button></section>':''}
   ${isRfb26(p)?(live?postInfo(p,now):''):today<'2027-03-21'&&isRevenueAnalyst(p)?'<section><p class="tag">EDITAL RFB 1/2026 · ANALISTA</p><h3>Prova prevista para 21/03/2027</h3><button type="button" id="post26" class="primary">Revisar e ativar pós-edital</button><p>Confira os vínculos antes de atualizar os pesos e a agenda neste objetivo. Os números abaixo ainda usam o objetivo anterior.</p></section>':''}
   <p>${esc(p.name)} · ${br(c.start)} até ${br(today)}</p>
   ${phase.announced?'<p><small>Base provisória: '+items.length+' entradas de planejamento. O Anexo I oficial tem 766 entradas numeradas; assuntos de prática complementar ficam fora dessa contagem.</small></p>':''}
   <div class="mg"><div>Tempo registrado na semana<b>${time(c.minutes)}</b>Disponibilidade semanal atual de ${time(c.weeklyGoal)}</div><div>Questões inéditas<b>${q(c)}</b>${c.days.filter(v=>v.min>0).length} dias com tempo registrado</div><div>${subjectsOnly(p,items)?'Matérias encerradas':'Assuntos concluídos'}<b>${c.complete} de ${c.total}</b>${data.due} cartões na fila do objetivo</div></div>
   <p>Semana anterior até o mesmo horário · ${time(last.minutes)} · ${q(last)}</p>
   ${data.weaknesses.length?'<details><summary>Assuntos com erros · amostra de 20 ou mais inéditas</summary>'+data.weaknesses.map(r=>'<p>'+esc(r.name)+' · '+r.ok+'/'+r.n+' acertos</p>').join('')+'</details>':'<small>Sem assunto com erros e pelo menos 20 inéditas nesta semana. O corte de 20 é uma regra de triagem.</small>'}
   ${isRfb26(p)?'<p><small>Área antiga do Estratégia: '+items.filter(t=>legacyLessonRows(t,p).length).length+' de '+items.length+' entradas têm ao menos uma aula relacionada. Um item amplo pode ter cobertura parcial no curso pré-edital.</small></p>':''}
   ${isRfb26(p)||isProvisionalRfb26(p)||isNit(p)?'<section>'+(p.hideCourseSuggestions?'':isNit(p)?nitPanel():legacyCoursePanel())+'<button type="button" id="toggleCourses">'+(p.hideCourseSuggestions?'Mostrar sugestões de cursos':'Ocultar sugestões do Estratégia neste objetivo')+'</button></section>':''}${priorPanel(items,now)}${matrixPanel(items,ctx,advice)}${report(items,now)}
   </details>
   <details><summary>Organizar a semana</summary><p>Desconte trabalho, deslocamentos, refeições, sono e compromissos antes de informar os minutos disponíveis. Reserve tempo para corrigir erros. O objetivo ativo concentra a agenda.</p><p>Nas quatro semanas finais, se houver pelo menos 60 minutos livres, o plano pode reservar um bloco misto de até 90 minutos. Use questões de assuntos diferentes da mesma disciplina. O tempo faz parte da agenda.</p></details>
   <section><h3>Simulados externos</h3><p>${trend}</p>${history||'Sem simulados até hoje.'}<small>Até cinco provas recentes. Pontuação de cada prova separada das questões inéditas.</small></section>
   <details ${live?'':'open'}><summary>Simular agenda e ajustar horários</summary><section><h3>${live?'O que cabe até a prova?':'Planejar a continuidade'}</h3><p>${data.pending} assuntos sem conclusão. ${data.overrun?'Um assunto em andamento já ultrapassou a mediana. Informe os minutos restantes por assunto para simular.':data.unit?'Mediana de '+data.sample+' assuntos concluídos com tempo registrado, incluindo prática.':'Com menos de três assuntos concluídos e cronometrados, informe o esforço médio se souber.'}</p>
   <form><div class="mg">
   ${field('deadline','Data da prova · simulação','date',deadline,'max="9999-12-31"')}
   ${field('unit',isRfb26(p)?'Minutos por entrada':'Minutos restantes por assunto','number',pref.unit||data.unit||'','min="1" max="6000"')}
   ${field('reserve','Reserva para revisão e prática (%)','number',pref.reserve??(data.unit?0:20),'required min="0" max="90"')}
   </div><small>Estimativa uniforme para os assuntos pendentes. A projeção desconta o maior valor entre a reserva e os blocos de prática, discursiva ou revisão já planejados para o dia; não desconta os dois. Também respeita o limite de teoria da capacidade diária. Não cria blocos extras; as pausas ficam fora dos minutos líquidos. Se já incluiu prática na média, ajuste para evitar dupla contagem. A projeção começa ${off?'na retomada':'hoje, descontando o que já foi usado ou comprometido'}.</small>
   <details><summary>Separar teoria, questões e revisão</summary><p>Preencha as três médias em minutos por assunto. Elas substituem a média única e já incluem a revisão dos cartões. Use zero quando não se aplicar.</p><div class="mg">${['Teoria','Questões','Revisão'].map((label,i)=>field('part'+i,label,'number',pref.parts?.[i]??'','min="0" max="2000"')).join('')}</div></details>
   <details><summary>Disponibilidade por dia</summary><div class="mg">${dayNames.map((n,i)=>field('day'+i,n,'number',cfg.minutes[i],'required min="0" max="720"')).join('')}</div></details>
   ${done.length?'<details><summary>Reestudar um assunto concluído</summary><label>Bloco extra de até 30 min, sem apagar o progresso<select name="again"><option value="">Nenhum</option>'+done.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.subject+' · '+t.name)+'</option>').join('')+'</select></label></details>':''}
   <h3>Pausa opcional</h3><div class="mg">${field('start','Primeiro dia','date',pref.pause?.start||'')}${field('end','Último dia','date',pref.pause?.end||'')}</div>
   <p>Deixe as duas datas vazias para remover a pausa. A fila de flashcards mantém os vencimentos.</p>
   ${verifiedCycle(p,phase)?'<label><input type="checkbox" name="prioritize" value="yes" '+(pref.prioritize?'checked':'')+'> Usar o recorte até a prova ao aplicar. Assuntos adiados continuam no objetivo.</label>':''}
   <button class="primary" type="submit">Simular sem alterar</button></form>
   <div id="mResult" aria-live="polite"></div></section></details>
   <section><details><summary>Explicar com IA</summary>
   <p>Texto opcional para colar na IA de sua escolha. Confira os totais antes de compartilhar. A interpretação pode conter erros e não altera sua agenda.</p>
   <textarea readonly rows="7" id="mPayload" style="width:100%"></textarea>
   <button id="mAI">Copiar resumo</button><p id="mAnswer" aria-live="polite"></p></details></section>`);
  const form=d.querySelector('form'),out=d.querySelector('#mResult'),msg=d.querySelector('[role=alert]');
  form.oninput=()=>{out.replaceChildren();msg.textContent=''};
  function simulate(){
   out.replaceChildren();msg.textContent='';
   const v=Object.fromEntries(new FormData(form)),pause=v.start||v.end?{start:v.start,end:v.end}:null;
   if(pause&&(!date(v.start)||!date(v.end)||v.start>v.end)){msg.textContent='Preencha o início e o fim da pausa em ordem.';return}
   if(v.deadline&&(!date(v.deadline)||v.deadline>dayKey(dayPlus(now,3653)))){msg.textContent='Use uma data de prova dentro dos próximos dez anos.';return}
   if(v.deadline&&v.deadline<=today){msg.textContent='A prova é hoje ou já passou. Escolha uma data futura.';return}
   const raw=[v.part0,v.part1,v.part2],parts=raw.some(Boolean)?raw.map(Number):null;
   if(parts&&(raw.includes('')||!sum(parts))){msg.textContent='Preencha as três atividades com um total positivo ou deixe todas vazias.';return}
   const minutes=dayNames.map((_,i)=>Number(v['day'+i])),proposed={...cfg,minutes};
   const unit=parts?sum(parts):Number(v.unit),reserve=parts?0:Number(v.reserve),work=data.pending*unit;
   const start=off&&phase.resume>today?localDay(phase.resume):now;
   const blocks=overdue(p,today),old=p.week?.days||[];
   const queue=structuredClone(blocks);
   for(const day of old)if(day.date>=today)for(const s of day.slots)if((!phase.exam||live||day.date>=phase.resume)&&s.recovered&&retainsRecovery(phase,s,p)&&!s.done&&!p.practiceOnly?.includes(s.id)&&!p.focusHistory?.some(f=>(f.date||dayKey(new Date(f.ended)))===day.date&&f.id===s.id))queue.push({...s});
   const repeat=done.find(t=>t.id===v.again);
   if(repeat&&!queue.some(row=>row.id===repeat.id))queue.push({id:repeat.id,min:30,discursive:false,requested:true});
   const baseline=makeWeek(now,old,null,{cfg:proposed,strategy:{deadline:v.deadline||phase.exam},pause:pause||false,queue:structuredClone(queue),rebuild:true,selection:{}});
   const known=projectionSpecials(baseline,p,!!parts);
   const committed=projectionCommit(p,now,old);
   const scenarios=projection(start,v.deadline,minutes,pause,work,reserve,committed.minutes,known.minutes,committed.high,known.high,p.dayChange);
   const postContext=verifiedCycle(p,phase)?planningContext(items,p,+now):null;
   const selection=postContext?selectedFor(items,p,now,proposed,pause,postContext,{unit,reserve,deadline:v.deadline,previous:old,known}):null;
   const useCut=v.prioritize==='yes'&&selection?.fits&&v.deadline===deadline;
   const keepApproved=v.prioritize==='yes'&&!useCut&&pref.cut?.exam===phase.exam;
   const days=makeWeek(now,old,null,{cfg:proposed,strategy:{deadline:v.deadline||phase.exam},pause:pause||false,queue,rebuild:true,selection:useCut?selection:keepApproved?{allow:new Set(pref.cut.ids)}:{}});
   const names=new Map(items.map(t=>[t.id,t.subject+' · '+t.name]));
   const seen=new Set(days.flatMap(day=>day.slots.map(s=>s.id)));
   const missing=items.filter(t=>p.stages?.[t.id]!==2&&!seen.has(t.id));
   const range=data.samples.length>=5&&unit===data.unit&&!parts?'<p>Metade central dos tempos observados por assunto concluído · '+Math.round(data.samples[Math.floor((data.sample-1)*.25)])+' a '+Math.round(data.samples[Math.ceil((data.sample-1)*.75)])+' min. Inclui as sessões de revisão registradas.</p>':'';
   const coverage=work&&v.deadline?'<p>Com os horários indicados cabem até '+Math.min(data.pending,Math.floor(scenarios[0].net/unit))+' de '+data.pending+' assuntos à média informada. Reposições e reestudo consomem parte desse tempo.</p>':'';
   const pending=sum(blocks.map(x=>x.min)),extra=sum(queue.map(x=>x.min));
   let cut='';
   if(postContext){
    const totalMin=sum(days.flatMap(d=>d.slots.map(s=>s.min)));
    const writing=sum(days.flatMap(d=>d.slots.filter(s=>s.discursive).map(s=>s.min)));
    cut='<p><b>'+totalMin+' min na agenda de sete dias</b>'+ (writing?writing+' min de discursiva incluídos.':'Sem nova discursiva nesta prévia.')+'</p>';
    if(!selection)cut+='<p>Informe os minutos médios por assunto para estimar o que cabe.</p>';
    else{
     const show=(label,list)=>'<details><summary>'+label+' · '+list.length+'</summary>'+list.map(t=>'<p>'+esc(names.get(t.id)||t.name)+'</p>').join('')+'</details>';
     cut+='<h3>Se o tempo acabar</h3>'+
      (selection.fits?(useCut?'<p>A prévia de sete dias usa este mesmo recorte.</p>':'<p>Marque “Usar o recorte até a prova” e simule para alinhar a semana antes de aplicar.</p>'):
       '<p>O tempo não cobre nem um bloco por disciplina pendente. O novo recorte não será aplicado automaticamente; revise o tempo médio ou a disponibilidade. Um recorte já aprovado só é retirado se você desmarcar essa opção.</p>')+
      '<small>Uma primeira passagem por disciplina antes de concentrar nas mais pesadas. Erros consistentes e risco nos mínimos sobem na fila. Incidência só muda a ordem quando a referência é comparável. Itens adiados continuam no objetivo.</small>'+
      show('Priorizar até a prova',selection.keep)+show('Revisar o que já concluiu',selection.review)+show('Fora do tempo estimado',selection.later);
    }
   }
   const frozen=state.plans.some(a=>a.timer)||v.deadline!==deadline;
   out.innerHTML=range+coverage+(parts?'<p>Teoria '+time(parts[0]*data.pending)+' · questões '+time(parts[1]*data.pending)+' · revisão '+time(parts[2]*data.pending)+'. Sem reserva adicional.</p>':'')+'<p>'+(work?'Esforço estimado de '+time(work):data.pending?'Esforço desconhecido. Informe os minutos por assunto.':'Teoria concluída segundo as marcações. Mantenha a prática.')+'</p>'+
    '<div class="mg">'+scenarios.map(r=>'<div>'+(r.extra?'+'+r.extra+' min por dia ativo':'Ritmo planejado')+'<b>'+(work?(r.finish?br(r.finish):v.deadline?'Faltam '+time(Math.max(0,work-r.net)):'Além de 10 anos'):'Sem projeção')+'</b>'+(v.deadline?time(r.net)+' úteis até a véspera':'Sem prazo definido')+'</div>').join('')+'</div>'+
    '<small>Limite de 12h por dia. Estes cenários não alteram sua disponibilidade nem representam chance de aprovação.</small>'+
    cut+'<h3>Prévia dos próximos sete dias</h3><p>'+(phase.manual?'Estudo livre: faltas não acumulam horas. '+extra+' min de reestudo solicitado fora desta semana.':pending+' min de reposições registradas · '+extra+' min de reposição fora desta semana.')+'</p>'+
    days.map(day=>'<details><summary>'+br(day.date)+' · '+sum(day.slots.map(s=>s.min))+' min</summary>'+day.slots.map(s=>'<p>'+esc(names.get(s.id)||'Atividade')+' · '+s.min+' min'+(s.done?' · feito':s.review?' · revisão':s.resumed?' · retomada':s.requested?' · reestudo solicitado':s.recovered?' · reposição':s.mixed?' · simulado misto':s.discursive?' · discursiva':'')+'</p>').join('')+'</details>').join('')+
    (missing.length?'<details><summary>'+missing.length+' assuntos pendentes sem bloco nesta semana</summary>'+missing.map(t=>'<p>'+esc(names.get(t.id))+'</p>').join('')+'</details>':'')+
    '<p>A agenda respeita os horários e os dias de descanso. Blocos feitos e já iniciados ficam preservados. '+(phase.manual?'O rodízio é recalculado pelo estudo registrado; só reestudos solicitados ficam pendentes.':'As reposições ficam no fim e só entram depois de preservar o primeiro bloco prioritário. O excedente fica pendente para o próximo replanejamento.')+'</p>'+
    (frozen?(deadline!==v.deadline?'A data é só para simulação. A prévia usa a data simulada. Para aplicar, use a mesma data configurada no objetivo.':'Conclua o cronômetro antes de aplicar.'):'<button type="button" class="primary">Aplicar semana, horários, pausa e estimativas</button>');
   const b=out.querySelector('button');
   if(b)b.onclick=()=>save(d,target=>{
    if(minutes.some((n,i)=>n!==cfg.minutes[i]))target.capacity={...proposed,auto:cfg.auto!==false};
    target.mentor={unit:!parts&&v.unit&&unit!==data.unit?unit:0,reserve,pause,parts,...(useCut?{prioritize:true,cut:{exam:phase.exam,ids:selection.keep.map(t=>t.id)}}:keepApproved?{prioritize:true,cut:pref.cut}:{})};
    target.week={start:today,sig:weekSignature(target,target.capacity?{auto:false,...target.capacity}:cfg,pause),days,backlog:queue};
   });
  }
  const rest=d.querySelector('#restDays');
  if(phase.exam&&rest){
   const hint=d.querySelector('#resumeHint'),button=d.querySelector('#saveRest');
   const preview=()=>{
    const days=Number(rest.value);
    const ok=rest.value!==''&&Number.isSafeInteger(days)&&days>=0&&days<=365000;
    button.disabled=!ok||days===phase.days;hint.textContent=ok?phaseText(cycle(p,now,days)):'Informe dias inteiros a partir de zero.';
    return ok
   };
   rest.oninput=preview;preview();
   button.onclick=async()=>{
    if(!preview()||button.disabled)return;
    const days=Number(rest.value);
    if(await save(d,target=>{target.restDays=days}))open()
   }
  }
  const reuse=d.querySelector('#reuseCompletion');
  if(recover.length&&reuse)reuse.onclick=async()=>{if(await save(d,target=>reuseCompletion(target)))open()};
  const toggle=d.querySelector('#toggleCourses');
  if(toggle)toggle.onclick=async()=>{if(await save(d,target=>{target.hideCourseSuggestions=!p.hideCourseSuggestions}))open()};
  const post=d.querySelector('#post26');
  if(post)post.onclick=()=>postSetup(d,save,p);
  form.onsubmit=e=>{e.preventDefault();simulate();(msg.textContent?msg:out).scrollIntoView({block:'start'})};simulate();
  const totals={minutos:c.minutes,meta:c.weeklyGoal,inéditas:c.questions,acertos:c.correct,pendentes:data.pending,cartões:data.due,simulados:mocks.length};
  const payload=d.querySelector('#mPayload'),answer=d.querySelector('#mAnswer');
  payload.value='Explique meu estudo de segunda até agora. Diferencie fatos de hipóteses. Sugira uma ação verificável sem estimar chance de aprovação. A meta é a disponibilidade semanal atual. '+Object.entries(totals).map(([k,v])=>k+' '+v).join(' · ')+'. Semana anterior até o mesmo horário: '+last.minutes+' min, '+q(last)+' em inéditas.';
  d.querySelector('#mAI').onclick=async()=>{
   payload.select();
   try{await navigator.clipboard.writeText(payload.value);answer.textContent='Resumo copiado.'}
   catch{answer.textContent='Use Copiar no texto selecionado.'}
  }
 }
 return {practicePlan,moduleSignals,evidenceLabel,reviewUsed,minContinuation,rememberRoute,untouchedRoute,projectionCommit,projectionSpecials,dayFit,isTheorySlot,isHighSlot,activityLabel,slotActivity,manualPlan,plannedSubjects,priorities,rotation,groupRank,compareGroups,reviewBudget,planLogs,officialNovelty,earlyTopic,nextBlockAdvice,nextBlockPanel,decisionMatrix,priorEvidenceTotals,rowMaterial,setMaterial,nitLesson,studySelection,selectedFor,savedSelection,completionCarry,reuseCompletion,revenueConfig:()=>structuredClone(base26),isRfb26,mockReadiness,nitConfig:()=>structuredClone(nitPreset),isNit,nitPanel,correlate,coursePanel,courseUrl,courseAnchor,linkSummary,groupedEvidence,priorPanel,extract26,verify26,guideToday,sessionData,sessionFields,reviewList,cycle,phaseLabel,phaseText,records,update26,group26,evidence26,related26,entry,open,edit,link,valid,safe,projection,dayCapacity,theoryLimit,committedMinutes,facts,overdue,retainsRecovery}
})();
if(typeof module!=='undefined')module.exports=Mentor;
