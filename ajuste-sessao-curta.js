'use strict';
const status=document.getElementById('status'),list=document.getElementById('records');
let db;
const stop=msg=>{status.textContent=msg};
function hasTimer(s){return !!s.freeTimer||s.plans.some(p=>p.timer)}
function exactDuration(f){return Number.isFinite(f.ms)&&f.ms>=2000&&f.ms<3000&&!f.reviewDone}
function openLocal(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('assistente-estudos-local-v2',1);
  r.onupgradeneeded=()=>r.transaction.abort();
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  r.onblocked=()=>reject(Error('Feche as outras abas do Assistente.'));
 })
}
function listLocal(){
 const tx=db.transaction('records','readonly'),r=tx.objectStore('records').get('history');
 r.onerror=()=>stop('Não consegui ler o registro local.');
 r.onsuccess=()=>{
  const record=r.result,s=record?.state;
  if(!Array.isArray(s?.plans)||!Array.isArray(s.topics))return stop('Não encontrei os estudos neste navegador. Abra no mesmo perfil do navegador em que salvou os 2 segundos.');
  if(hasTimer(s))return stop('Há um cronômetro ativo. Encerre essa sessão no Assistente e volte a este endereço.');
  const now=Date.now(),cut=now-86400000,rows=[];
  s.plans.forEach((p,pi)=>(p.focusHistory||[]).forEach((f,i)=>{
   if(!exactDuration(f)||!Number.isFinite(f.ended)||f.ended<cut||f.ended>now)return;
   const title=p.edital?.bindings?.[f.id]?.name||s.topics.find(t=>t.id===f.id)?.name;
   if(title)rows.push({pi,i,f,title,plan:p.name,rev:record.rev})
  }));
  rows.sort((a,b)=>b.f.ended-a.f.ended);
  if(!rows.length)return stop('Não encontrei registro de 2 segundos nas últimas 24 horas. Nenhum dado foi alterado.');
  stop('Escolha somente a sessão que foi salva sem querer.');
  for(const item of rows){
   const a=document.createElement('article'),name=document.createElement('strong'),when=document.createElement('small'),b=document.createElement('button');
   name.textContent=item.title;
   when.textContent=item.plan+' · '+new Date(item.f.ended).toLocaleString('pt-BR')+' · 2 segundos';
   b.type='button';b.textContent='Desfazer esta sessão';
   b.onclick=()=>{
    if(!confirm('Remover somente os 2 segundos de “'+item.title+'”?'))return;
    list.querySelectorAll('button').forEach(x=>x.disabled=true);undoLocal(item)
   };
   a.append(name,when,b);list.append(a)
  }
 }
}
function undoLocal(item){
 const tx=db.transaction('records','readwrite'),store=tx.objectStore('records'),r=store.get('history');
 let reason='Nenhum dado foi alterado. Reabra esta página e confira o registro.';
 r.onsuccess=()=>{
  const current=r.result,s=current?.state,plan=s?.plans?.[item.pi],f=plan?.focusHistory?.[item.i];
  if(!s||!f||current.rev!==item.rev||hasTimer(s)||plan.name!==item.plan||f.id!==item.f.id||f.ended!==item.f.ended||f.ms!==item.f.ms||!exactDuration(f)){tx.abort();return}
  // Save only the removed row for audit, in the same transaction as the correction.
  store.put({plan:item.plan,index:item.i,session:{...f},at:Date.now()},'short-focus-undo-'+current.rev);
  plan.focusHistory.splice(item.i,1);
  // Keep the Drive revision, every other row, and the scheduler data.
  store.put({...current,rev:current.rev+1,state:s},'history');
 };
 tx.onabort=()=>stop(reason);
 tx.oncomplete=()=>{
  list.replaceChildren();
  stop('Removi só os 2 segundos de “'+item.title+'” neste navegador. Volte ao Assistente e toque em Hoje para recalcular a fila.');
 };
}
openLocal().then(x=>{db=x;listLocal()}).catch(()=>stop('O histórico não está disponível neste navegador. Nenhum dado foi alterado.'));
