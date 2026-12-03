'use strict';
// Missões: visual exercise using exact question IDs missed in the real Quiz.
// No study writes, no separate review scheduler, no modifications to FSRS.
const MISSION_TIMEOUT=Symbol('tempo encerrado');
const MISSION_SCENES=['agua','bomba','chefe'];
let missionScreen=false,mission=null,missionQuestionCount=0,missionClockHandle=null;

function quizMissedItems(pool=quizPool(),rounds=quizHistory()){
 const forms=new Map();
 for(const round of rounds)if(Array.isArray(round?.missed))
  for(const id of round.missed)forms.set(id,round.form===1?1:0);
 return pool.filter(q=>forms.has(q.id)).map(q=>({q,form:forms.get(q.id)}));
}
function missionResult(ok,total){
 const target=Math.ceil(total*.7);
 return {target,won:total>0&&ok>=target};
}
function missionDeck(items){
 return shuffled(items).slice(0,20).map(({q,form})=>({q,form,order:shuffled(q.forms[form].options)}));
}
function missionScene(){
 if(!mission)return 'agua';
 return mission.mode==='auto'?MISSION_SCENES[Math.floor(missionQuestionCount/20)%MISSION_SCENES.length]:mission.mode;
}
function missionPauseTimer(){
 if(missionClockHandle){clearInterval(missionClockHandle);missionClockHandle=null;}
 if(mission?.deadline!=null){
  mission.remainingMs=Math.max(0,mission.deadline-Date.now());
  mission.deadline=null;
 }
}
function missionClockText(ms){
 const seconds=Math.ceil(ms/1000);
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
function missionTick(){
 if(!mission||mission.deadline===null)return;
 const left=Math.max(0,mission.deadline-Date.now());
 const clockNode=document.getElementById('missionClock');
 if(clockNode)clockNode.textContent=missionClockText(left);
 const fill=document.getElementById('missionStageFill');
 if(fill&&missionScene()==='agua')fill.style.height=Math.min(100,100*(1-left/150000))+'%';
 if(!left)missionPick(MISSION_TIMEOUT);
}
function missionSyncTimer(){
 const ready=mission&&mission.timed&&mission.pick===null&&mission.i<mission.items.length&&
  mission.owner===plan()&&tab==='Praticar'&&practiceTab==='play'&&!document.hidden;
 if(!ready){
  missionPauseTimer();
  if(mission?.owner===plan()&&mission.i<mission.items.length&&mission.pick!==null&&document.getElementById('missionChoices'))missionShowAnswer(mission);
  return;
 }
 if(missionClockHandle)return;
 mission.deadline=Date.now()+(mission.remainingMs??150000);
 missionClockHandle=setInterval(missionTick,250);
 missionTick();
}
document.addEventListener('visibilitychange',missionSyncTimer);
function missionLobby(){
 missionPauseTimer();mission=null;missionScreen=true;practice=null;pairing=null;
 practiceTab='play';tab='Praticar';render();
}
function missionStart(mode){
 if(!['auto',...MISSION_SCENES].includes(mode))return;
 const items=missionDeck(quizMissedItems());
 if(!items.length)return;
 const timed=!!document.getElementById('missionTimed')?.checked;
 missionPauseTimer();
 mission={owner:plan(),mode,items,i:0,pick:null,ok:0,timed,remainingMs:150000,deadline:null};
 missionScreen=true;practice=null;pairing=null;practiceTab='play';tab='Praticar';render();
}
function missionPick(value){
 const s=mission;
 if(!s||s.owner!==plan()||s.pick!==null||s.i>=s.items.length)return;
 const item=s.items[s.i];
 if(value!==MISSION_TIMEOUT&&!item.order.includes(value))return;
 if(s.deadline!==null&&Date.now()>=s.deadline)value=MISSION_TIMEOUT;
 s.pick=value;missionPauseTimer();
 if(value===item.q.forms[item.form].options[0])s.ok++;
 missionShowAnswer(s);
}
function missionShowAnswer(s){
 const item=s.items[s.i],right=item.q.forms[item.form].options[0],value=s.pick,won=value===right;
 const clock=document.getElementById('missionClock');
 if(clock)clock.textContent=missionClockText(s.remainingMs);
 const box=document.getElementById('missionChoices');
 if(box)box.querySelectorAll('button').forEach(b=>{
  b.disabled=true;
  if(b.dataset.id===right)b.classList.add('isRight');
  if(b.dataset.id===value&&!won)b.classList.add('isWrong');
 });
 const stage=document.getElementById('missionStage');
 if(stage)stage.classList.add(won?'missionStage--win':'missionStage--loss');
 const note=document.getElementById('missionFeedback');
 if(note)note.innerHTML=(won?'✓ Acertou!':value===MISSION_TIMEOUT?'Tempo encerrado. Resposta: '+esc(right):'Resposta correta: '+esc(right))+
  (item.q.why?'<details><summary>Explicação</summary><p>'+esc(item.q.why)+'</p></details>':'');
 const next=document.getElementById('missionNext');if(next)next.disabled=false;
 // No recordQuizError, fsrsGrade, persist, quizHistory write, or streak update.
}
function missionNext(){
 const s=mission;if(!s||s.owner!==plan()||s.pick===null)return;
 missionPauseTimer();missionQuestionCount++;s.i++;s.pick=null;s.remainingMs=150000;s.deadline=null;render();
}
function missionExit(){
 missionPauseTimer();mission=null;missionScreen=false;practice=null;pairing=null;render();
}
function missionView(){
 const s=mission;
 if(!s||s.owner!==plan()){
  const count=quizMissedItems().length;
  return '<section class="arena missionArena"><div class="missionHead"><strong>Missões · erros do Quiz</strong><span>'+count+' questões</span></div>'+
   (count?'<div class="missionChoices">'+btn('Automático','missionStart','auto',true)+btn('Água','missionStart','agua')+btn('Bomba','missionStart','bomba')+btn('Chefe','missionStart','chefe')+'</div><label class="missionTimerChoice"><input id="missionTimed" type="checkbox"> Cronômetro de 2min30s (opcional)</label>':'<p>Nenhum erro de rodada concluída do Quiz.</p>')+
   '<div class="actions">'+btn('Voltar ao Quiz','missionExit')+'</div></section>';
 }
 if(s.i>=s.items.length){
  const result=missionResult(s.ok,s.items.length);
  return '<section class="arena missionArena"><p class="tag">Missão concluída</p><h2>'+(result.won?'Chefe derrotado!':'Chefe escapou')+'</h2>'+
   '<p>'+s.ok+'/'+s.items.length+' acertos · Meta: '+result.target+'</p><div class="actions">'+btn('Nova missão','missionLobby','',true)+btn('Voltar ao Quiz','missionExit')+'</div></section>';
 }
 const item=s.items[s.i],form=item.q.forms[item.form],scene=missionScene();
 const icons={agua:['🧑‍🚀','🚪'],bomba:['🧑‍🔧','💣'],chefe:['🛡️','👾']};
 const label={agua:'Água subindo',bomba:'Desarme a bomba',chefe:'Derrote o chefe'}[scene];
 const pct=Math.round(100*s.i/s.items.length);
 return '<section class="arena missionArena"><div class="missionHead"><strong>'+label+'</strong><span>'+(s.i+1)+'/'+s.items.length+' · '+s.ok+' acertos'+(s.timed?' · <span id="missionClock">02:30</span>':'')+'</span></div>'+
  '<div id="missionStage" class="missionStage missionStage--'+scene+'" role="img" aria-label="'+label+'"><div id="missionStageFill" class="missionStageFill" style="height:'+pct+'%"></div><span class="missionStageIcon" aria-hidden="true">'+icons[scene][0]+'</span><span class="missionStageOther" aria-hidden="true">'+icons[scene][1]+'</span></div>'+
  '<h2 class="quizPrompt">'+esc(form.q)+'</h2><div id="missionChoices" class="missionOptions">'+item.order.map((v,i)=>'<button type="button" data-act="missionPick" data-id="'+esc(v)+'" class="choice c'+i+'">'+esc(v)+'</button>').join('')+'</div>'+
  '<div id="missionFeedback" class="missionResponse" role="status" aria-live="polite"></div><div class="actions"><button id="missionNext" type="button" data-act="missionNext" disabled>'+(s.i===s.items.length-1?'Concluir':'Próxima questão')+'</button>'+btn('Sair','missionExit')+'</div></section>';
}
