'use strict';
(function(g,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.Simulados=api})(globalThis,function(){
 const key=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{8,200}$/.test(v);
 const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
 const name=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>=1&&s.length<=max;
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 function validDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const dt=new Date(value+'T12:00:00Z');
  return Number.isFinite(dt.getTime())&&dt.toISOString().slice(0,10)===value;
 }
 function validate(r){
  if(!r||!key(r.id)||!name(r.name,120)||!validDate(r.date)||typeof r.weighted!=='boolean'||!finite(r.penalty,0,10)||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>100)throw Error('Confira o nome, a data e a regra de pontuação do simulado.');
  const subjects=new Set();
  for(const l of r.rows){
   if(!l||!name(l.subject,100)||!int(l.total,1,10000)||!int(l.correct,0,l.total)||!int(l.wrong,0,l.total-l.correct)||!finite(l.weight,.01,100))throw Error('Confira as matérias, acertos, erros, total e pesos.');
   const label=l.subject.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
   if(subjects.has(label))throw Error('A matéria “'+l.subject+'” está repetida. Use uma linha por matéria.');
   subjects.add(label);
   if(r.penalty===0&&l.wrong!==0)throw Error('Informe erros somente quando houver desconto por erro.');
  }
  if(r.attachment!==undefined&&(!r.attachment||!key(r.attachment.id)||!name(r.attachment.name,260)))throw Error('O anexo não é válido.');
  return r;
 }
 function validCollection(value){
  if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length>10000)return false;
  try{return Object.entries(value).every(([id,rec])=>id===validate(rec).id)}catch{return false}
 }
 function score(r){
  validate(r);
  const totals={correct:0,total:0,wrong:0,blank:0,points:0,max:0};
  const rows=r.rows.map(l=>{
   const w=r.weighted?l.weight:1;
   const row={subject:l.subject,total:l.total,correct:l.correct,wrong:r.penalty?l.wrong:null,blank:r.penalty?l.total-l.correct-l.wrong:null,points:(l.correct-r.penalty*l.wrong)*w,max:l.total*w};
   totals.correct+=l.correct;totals.total+=l.total;totals.wrong+=l.wrong;totals.blank+=row.blank??0;totals.points+=row.points;totals.max+=row.max;
   return row;
  });
  return {...totals,rawPct:100*totals.correct/totals.total,scorePct:100*totals.points/totals.max,rows};
 }
 return {validate,validCollection,score};
});
