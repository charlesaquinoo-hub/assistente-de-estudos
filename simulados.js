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
 function questionKey(value){
  return String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim();
 }
 function completeItem(q){
  return !!q&&['number','string'].includes(typeof q.id)&&typeof q.bucket==='string'&&typeof q.prompt==='string'&&q.prompt.trim().length>0&&Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=5&&q.options.every(v=>typeof v==='string'&&v.trim())&&new Set(q.options.map(questionKey)).size===q.options.length;
 }
 function roster(quotas,candidates,{seen=[],shuffle=x=>x,multipleChoice=false}={}){
  if(!Array.isArray(quotas)||!quotas.length||quotas.length>100||quotas.some(x=>!x||!name(x.subject,100)||!int(x.count,1,300)||!finite(x.weight,.01,100))||new Set(quotas.map(x=>questionKey(x.subject))).size!==quotas.length||quotas.reduce((n,q)=>n+q.count,0)>300)throw Error('Confira as matérias, pesos e quantidades. O total deve ficar entre 1 e 300.');
  const keys=new Map(),sourceKeys=new Map(),itemIds=new Set(),seenIds=new Set(seen),buckets=new Map(quotas.map(r=>[r.subject,[]]));
  // Exposição em qualquer objetivo descarta também outro identificador da mesma questão.
  const seenKeys=new Set(candidates.filter(q=>completeItem(q)&&seenIds.has(q.id)).flatMap(q=>[questionKey(q.prompt),...((q.sourceId||'').trim()?[questionKey(q.sourceId)]:[])]));
  for(const q of candidates){
   if(!completeItem(q)||multipleChoice&&q.options.length!==5||!buckets.has(q.bucket)||seenIds.has(q.id))continue;
   const k=questionKey(q.prompt),source=questionKey(q.sourceId);
   if(seenKeys.has(k)||source&&seenKeys.has(source))continue;
   const before=keys.get(k)||(source?sourceKeys.get(source):null);
   if(before&&before.bucket!==q.bucket){before.ambiguous=true;continue}
   if(before||itemIds.has(q.id))continue;
   const item={...q};keys.set(k,item);if(source)sourceKeys.set(source,item);itemIds.add(q.id);buckets.get(q.bucket).push(item);
  }
  const rows=quotas.map(q=>{const pool=buckets.get(q.subject).filter(x=>!x.ambiguous);return {...q,available:pool.length,shortage:Math.max(0,q.count-pool.length),pool}});
  const ready=rows.every(r=>!r.shortage);
  return {ready,coverage:rows.map(({pool,...row})=>row),questions:ready?rows.flatMap(r=>shuffle([...r.pool]).slice(0,r.count)):[]};
 }
 function previewImport(file,topics,existing,{five=false,reserved=true,quizOnly=false}={}){
  if(!file||file.format!=='assistente-questoes-v1'||!Array.isArray(file.questions)||!int(file.questions.length,1,2000))throw Error('Use o modelo assistente-questoes-v1 com 1 a 2.000 questões.');
  const label=v=>typeof v==='string'?v.trim().normalize('NFC'):'';
  const pair=(subject,topic)=>JSON.stringify([label(subject),label(topic)]);
  const byTopic=new Map(),knownPrompts=new Set(),knownSources=new Set(),accepted=[],rejected=[];
  for(const t of topics){
   const k=pair(t.subject,t.name);
   byTopic.set(k,byTopic.has(k)?null:t.id);
  }
  for(const q of existing){
   for(const text of [q.q,...(q.forms||[]).map(f=>f.q)])if(text)knownPrompts.add(questionKey(text));
   if(q.sourceId)knownSources.add(questionKey(q.sourceId));
  }
  for(const [i,q] of file.questions.entries()){
   const fail=reason=>rejected.push({row:i+1,reason});
   if(!q||typeof q!=='object'||!label(q.subject)||!label(q.topic)){fail('Informe matéria e assunto.');continue}
   const k=pair(q.subject,q.topic),topic=byTopic.get(k);
   if(!topic){fail(topic===null?'Matéria e assunto ambíguos neste objetivo.':'Matéria e assunto não encontrados neste objetivo.');continue}
   if(q.quizOnly!==undefined&&typeof q.quizOnly!=='boolean'){fail('O campo quizOnly deve ser true ou false.');continue}
   const prompt=label(q.prompt),why=label(q.explanation),sourceId=label(q.sourceId);
   if(!prompt||prompt.length>12000||why.length>12000||sourceId.length>180||(q.explanation!==undefined&&typeof q.explanation!=='string')||(q.sourceId!==undefined&&typeof q.sourceId!=='string')){fail('Confira enunciado, comentário e referência.');continue}
   const options=Array.isArray(q.options)?q.options.map(label):[],letter=label(q.correct),answer='ABCDE'.indexOf(letter);
   if(options.length<(five?5:2)||options.length>5||letter.length!==1||answer<0||answer>=options.length||options.some(x=>!x||x.length>6000)||new Set(options.map(questionKey)).size!==options.length){
    fail(five?'São necessárias 5 alternativas distintas e um gabarito de A a E.':'Use 2 a 5 alternativas distintas e indique a letra do gabarito.');continue;
   }
   const pk=questionKey(prompt),sk=questionKey(sourceId);
   if(knownPrompts.has(pk)||sk&&knownSources.has(sk)){fail('Questão repetida no acervo ou no arquivo.');continue}
   knownPrompts.add(pk);if(sk)knownSources.add(sk);
   accepted.push({q:prompt,topic,answers:[options[answer],...options.filter((_,j)=>j!==answer)],why:why||'Comentário não informado.',...(sourceId?{sourceId}:{}),...(quizOnly||q.quizOnly===true?{quizOnly:true}:reserved?{mockReserve:true}:{})});
  }
  return {accepted,rejected};
 }
 function parseQuestionPaste(text){
  if(typeof text!=='string'||text.length>2000000)throw Error('Cole até 2 milhões de caracteres.');
  const rows=[];let current=null,phase='',lastOption='';
  const begin=(n,type)=>({number:n,type,source:'',prompt:'',options:{},correct:'',explanation:'',errors:[]});
  const append=(a,b)=>a?a+'\n'+b:b;
  for(const raw of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)){
   const line=raw.trim(),header=line.match(/^Quest[aã]o\s+(\d+)\s*\(\s*(Erro|D[uú]vida)\s*\)\s*$/i);
   if(header){current=begin(header[1],questionKey(header[2])==='erro'?'Erro':'Dúvida');rows.push(current);phase='prompt';lastOption='';if(rows.length>2000)throw Error('Use até 2.000 questões por lote.');continue}
   if(!current){if(line)throw Error('Comece com Questão N (Erro) ou Questão N (Dúvida).');continue}
   if(phase==='explanation'){current.explanation=append(current.explanation,line);continue}
   const src=line.match(/^Fonte\s*:\s*(.*)$/i),ans=line.match(/^Gabarito\s*:\s*(.*)$/i),exp=line.match(/^Explica[cç][aã]o\s*:\s*(.*)$/i),opt=line.match(/^([A-E])\s*[).:\-]\s*(.*)$/i);
   if(src&&phase==='prompt'&&!current.prompt){current.source=src[1].trim();continue}
   if(ans){if(current.correct)current.errors.push('Gabarito repetido.');current.correct=ans[1].trim().toUpperCase();phase='answer';continue}
   if(exp){current.explanation=exp[1];phase='explanation';continue}
   if(opt&&phase!=='answer'){const k=opt[1].toUpperCase();if(Object.hasOwn(current.options,k))current.errors.push('Alternativa '+k+' repetida.');current.options[k]=opt[2];lastOption=k;phase='options';continue}
   if(phase==='options')current.options[lastOption]=append(current.options[lastOption],line);
   else if(phase==='prompt')current.prompt=append(current.prompt,line);
   else if(line)current.errors.push('Texto inesperado após o gabarito.');
  }
  if(!rows.length)throw Error('Nenhum cabeçalho Questão N (Erro/Dúvida) encontrado.');
  for(const r of rows){
   r.prompt=r.prompt.trim();r.explanation=r.explanation.trim();for(const k of Object.keys(r.options))r.options[k]=r.options[k].trim();
   const letters=Object.keys(r.options).sort().join('');
   if(!r.prompt||r.prompt.length>12000)r.errors.push('Enunciado ausente ou muito longo.');
   if(!['ABCD','ABCDE'].includes(letters)||Object.values(r.options).some(v=>!v||v.length>6000)||new Set(Object.values(r.options).map(questionKey)).size!==letters.length)r.errors.push('Use quatro ou cinco alternativas contínuas (A–D ou A–E), distintas e completas.');
   if(!/^[A-E]$/.test(r.correct)||!r.options[r.correct])r.errors.push('Gabarito ausente ou inválido.');
   if(!r.explanation||r.explanation.length>12000)r.errors.push('Explicação ausente ou muito longa.');
   if(r.source&&(r.source+' · questão '+r.number+' · #'+'0'.repeat(16)).length>180)r.errors.push('Fonte muito longa (máximo 180 caracteres com número e referência).');
  }
  return rows;
 }
 function evaluateMinimums(rows,rules){
  if(!rules)return null;
  const by=new Map(rows.map(r=>[r.subject,r]));
  const module=(names,minimum,label)=>{
   const assigned=names.map(n=>by.get(n));if(!assigned.length||assigned.some(x=>!x))return null;
   const max=assigned.reduce((n,x)=>n+x.max,0), points=assigned.reduce((n,x)=>n+x.points,0),required=max*minimum/100;
   return {label,points,max,required,pass:points+1e-9>=required};
  };
  const modules=(rules.modules||[]).filter(m=>Number.isFinite(m.minimum)&&Array.isArray(m.groups)).map((m,i)=>module(m.groups,m.minimum,m.name||('Módulo '+(i+1)))).filter(Boolean);
  const total=Number.isFinite(rules.totalMinimum)?module([...by.keys()],rules.totalMinimum,'Total'):null;
  const zero=rules.nonZero?rows.filter(r=>r.correct===0).map(r=>r.subject):[];
  return {modules,total,zero};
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
  if(r.review!==undefined&&(typeof r.review!=='string'||r.review.length>600||r.review!==r.review.trim()))throw Error('Confira as questões para revisar.');
  if(r.own!==undefined&&(!r.own||!['edital','personalizado'].includes(r.own.model)||!Array.isArray(r.own.ids)||r.own.ids.length!==r.rows.reduce((n,x)=>n+x.total,0)||r.own.ids.length>300||r.own.ids.some(i=>typeof i!=='string'&&!int(i,0,1000000)||typeof i==='string'&&!key(i))||new Set(r.own.ids).size!==r.own.ids.length||!Array.isArray(r.own.missed)||r.own.missed.length>r.own.ids.length||r.own.missed.some(n=>!int(n,1,r.own.ids.length))||new Set(r.own.missed).size!==r.own.missed.length))throw Error('Resultado do simulado próprio inválido.');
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
 return {validate,validCollection,score,questionKey,roster,evaluateMinimums,previewImport,parseQuestionPaste};
});
