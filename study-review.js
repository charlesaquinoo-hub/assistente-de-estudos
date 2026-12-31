'use strict';
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.StudyReview=api;
})(globalThis,()=>{

 // Theory, content review and card scheduling are independent. This module
 // only schedules short active-recall blocks inside the Planner's budget.
 // All dates are calendar days: no UTC conversion of the student's timezone.
 const DAY=86_400_000,STEPS=[3,7,14,30];
 function ordinal(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const ms=Date.parse(value+'T12:00:00Z');
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?Math.floor(ms/DAY):null
 }
 const dateString=n=>new Date(n*DAY).toISOString().slice(0,10);
 const validCount=n=>Number.isSafeInteger(n)&&n>=0;
 const unique=(a,b)=>a<b?-1:a>b?1:0;

 /**
  * items: active eligible topics {id,subject,priority?}; outside objectives and
  * supplemental-only topics must not be supplied by the caller.
  * studies: evidence of actual theory, not future calendar slots: {id,date}.
  * attempts: {id,date,quantity?,correct?,uncertain?,source?}. Qualitative
  * completion requires source 'marked'; numerical attempts and cards are
  * evidence, not confirmation. Confirmed days may use performance evidence.
  */
 function createQueue({items=[],studies=[],attempts=[],today,lookback=35}={}){
  const stop=ordinal(today);
  if(stop===null)return [];
  const age=lookback===null?Infinity:validCount(lookback)?Math.min(365,lookback):35;
  const byId=new Map();
  for(const item of items)if(item&&typeof item.id==='string'&&typeof item.subject==='string'&&!byId.has(item.id)){
   byId.set(item.id,{id:item.id,subject:item.subject,priority:Number.isFinite(item.priority)?item.priority:0,lastStudy:null,byDay:new Map()})
  }
  for(const row of studies){
   const topic=byId.get(row?.id),n=ordinal(row?.date);
   if(topic&&n!==null&&n<=stop&&n>=stop-age&&(topic.lastStudy===null||n>topic.lastStudy))topic.lastStudy=n;
  }
  for(const row of attempts){
   const topic=byId.get(row?.id),n=ordinal(row?.date);
   if(!topic||topic.lastStudy===null||n===null||n<topic.lastStudy||n>stop)continue;
   const numerical=validCount(row.quantity)&&row.quantity>0&&validCount(row.correct)&&row.correct<=row.quantity;
   if(!numerical&&row.source!=='cards'&&row.source!=='marked')continue;
   const rec=topic.byDay.get(n)??{bad:false,safe:false,retrieved:false};
   if(numerical){
    const uncertain=validCount(row.uncertain)?Math.min(row.uncertain,row.correct):0;
    // Any missed or doubtful retrieval calls for a shorter next interval.
    // Multiple correct events on that same day never count as multiple repetitions.
    if(row.correct-uncertain<row.quantity)rec.bad=true;
    else rec.safe=true
   }
   if(row.source==='marked')rec.retrieved=true;topic.byDay.set(n,rec);
  }
  const out=[];
  for(const t of byId.values()){
   if(t.lastStudy===null)continue;
   let due=t.lastStudy+1,stable=0,lastReview=null,weak=false;
   for(const [date,r] of [...t.byDay.entries()].sort(([a],[b])=>a-b)){
    // A question done with the same day's theory does not replace the first
    // spaced retrieval; it may still inform how soon to reinforce later.
    if(date<=t.lastStudy||!r.retrieved)continue;
    lastReview=date;
    if(r.bad){stable=0;weak=true;due=date+1}
    else if(r.safe){weak=false;due=date+STEPS[Math.min(stable++,STEPS.length-1)]}
    else {due=date+(weak?1:STEPS[Math.min(stable,STEPS.length-1)])}
   }
   out.push({id:t.id,subject:t.subject,priority:t.priority,due:dateString(due),
    lastStudy:dateString(t.lastStudy),lastReview:lastReview===null?null:dateString(lastReview),
    reason:weak?'reforço':lastReview===null?'primeira revisão':'revisão espaçada',weak});
  }
  return out;
 }

 /**
  * Allocate at most one review block for each id in this projection. Reusing
  * the same Set on successive available dates deduplicates when a theory slot
  * and a review coincide. No mutation of the evidence/history is allowed.
  * occupied is the set of topics already being retrieved today (or in an
  * existing review slot); a normal theory block alone is not retrieval.
  */
 function reserveForDay(queue,{date,minutes,planned,occupied,subjects,maxBlocks=3,maxMinutes=25,budget}={}){
  if(ordinal(date)===null||!Number.isFinite(minutes)||minutes<30)return {minutes:0,slots:[]};
  const booked=planned&&typeof planned.has==='function'&&typeof planned.add==='function'?planned:new Set(planned||[]);
  const reused=occupied&&typeof occupied.has==='function'?occupied:new Set(occupied||[]);
  const current=subjects&&typeof subjects.has==='function'?subjects:new Set(subjects||[]);
  // Reserve review first without allowing an old backlog to consume the day.
  const max=validCount(budget)?Math.min(Math.floor(minutes),budget):Math.max(0,Math.min(Math.floor(minutes),Math.max(minutes<60?10:15,Math.floor(minutes*.2)),Math.floor(maxMinutes)));
  const minimum=minutes<60?10:15, ceiling=minutes<120?minimum:minutes<180?20:minutes<240?25:30;
  const limit=validCount(maxBlocks)?maxBlocks:3;
  const eligible=queue.filter(t=>t.due<=date&&t.lastStudy<date&&t.lastReview!==date&&!reused.has(t.id)&&!booked.has(t.id))
   .sort((a,b)=>(a.due<b.due?-1:a.due>b.due?1:0)||Number(b.weak)-Number(a.weak)||
    b.priority-a.priority||Number(current.has(b.subject))-Number(current.has(a.subject))||unique(a.id,b.id));
  const slots=[];let used=0;
  for(const t of eligible){
   if(slots.length>=limit||max-used<minimum)break;
   const left=max-used;
   const min=Math.min(ceiling,left>=2*minimum&&slots.length+1<Math.min(limit,eligible.length)?minimum:left);
   slots.push({id:t.id,min,done:false,review:true,reviewReason:t.reason});
   used+=min;booked.add(t.id);
  }
  return {minutes:used,slots};
 }
 // An optional prompt is not a calendar slot and never sets a timer duration.
 function dailyRoute({items=[],studies=[],attempts=[],queue=[],today,topic,skipped=[]}={}){
  const itemsById=new Map(items.map(t=>[t.id,t])), skip=new Set(skipped);
  const todayOrdinal=ordinal(today);
  if(todayOrdinal===null)return {first:[],prior:null};
  const reviewed=new Set(attempts.filter(a=>a.date===today&&(a.source==='marked')).map(a=>a.id));
  const history=topic?studies.filter(s=>ordinal(s.date)!==null&&s.date<=today&&itemsById.get(s.id)?.subject===topic.subject)
   .sort((a,b)=>b.date.localeCompare(a.date)||(b.at||0)-(a.at||0)):[];
  let last=history[0];
  // If the new topic was started today, retain the previous reminder until explicitly confirmed.
  if(last&&topic&&last.id===topic.id&&last.date===today)last=history.find(s=>s.date<today||s.id!==topic.id)||last;
  const prior=last&&last.id!==topic.id&&!reviewed.has(last.id)?itemsById.get(last.id):null;
  const first=queue.filter(r=>r.lastReview===null&&r.due<=today&&r.id!==prior?.id&&!reviewed.has(r.id)&&!skip.has(r.id))
   .map(r=>({topic:itemsById.get(r.id),late:r.due<today})).filter(r=>r.topic)
   .sort((a,b)=>Number(a.late)-Number(b.late)||a.topic.subject.localeCompare(b.topic.subject));
  return {first,prior:prior??null};
 }
 return {createQueue,reserveForDay,dailyRoute};
});
