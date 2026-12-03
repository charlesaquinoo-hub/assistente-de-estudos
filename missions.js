'use strict';
// Missões: visual exercise using exact question IDs missed in the real Quiz.
// No study writes, no separate review scheduler, no modifications to FSRS.
const MISSION_DEFAULT_MS=150000;
const MISSION_TIMEOUT=Symbol('tempo encerrado');
const MISSION_SCENES=['agua','bomba','chefe'];
let missionsEnabled=true,missionScreen=false,mission=null,missionQuestionCount=0,missionClockHandle=null;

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
 missionDrawStage(mission,left);
 if(!left)missionPick(MISSION_TIMEOUT);
}
function missionSyncTimer(){
 const ready=mission&&mission.timed&&mission.pick===null&&mission.i<mission.items.length&&
  mission.owner===plan()&&tab==='Praticar'&&practiceTab==='play'&&!document.hidden;
 if(!ready){
  missionPauseTimer();
  if(mission?.owner===plan()&&mission.pick===null&&mission.i<mission.items.length&&document.getElementById('missionStage'))missionDrawStage(mission,mission.remainingMs);
  if(mission?.owner===plan()&&mission.i<mission.items.length&&mission.pick!==null&&document.getElementById('missionChoices'))missionShowAnswer(mission);
  return;
 }
 if(missionClockHandle){missionTick();return;}
 mission.deadline=Date.now()+(mission.remainingMs??MISSION_DEFAULT_MS);
 missionClockHandle=setInterval(missionTick,250);
 missionTick();
}
document.addEventListener('visibilitychange',missionSyncTimer);
function missionLobby(){
 missionPauseTimer();mission=null;missionScreen=true;practice=null;pairing=null;
 practiceTab='play';tab='Praticar';render();
}
function missionStart(mode){
 if(!missionsEnabled||!['auto',...MISSION_SCENES].includes(mode))return;
 const items=missionDeck(quizMissedItems());
 if(!items.length)return;
 const timed=!!document.getElementById('missionTimed')?.checked;
 missionPauseTimer();
 const seconds=Number(document.getElementById('missionDuration')?.value);
 const durationMs=[60,90,120,150,180,300].includes(seconds)?seconds*1000:MISSION_DEFAULT_MS;
 mission={owner:plan(),durationMs,mode,items,i:0,pick:null,ok:0,streak:0,water:20,timed,remainingMs:durationMs,deadline:null};
 missionScreen=true;practice=null;pairing=null;practiceTab='play';tab='Praticar';render();
}
function missionWaterLevel(s,left){
 const elapsed=s.timed?Math.max(0,1-left/(s.durationMs??MISSION_DEFAULT_MS)):0;
 return s.water+(96-s.water)*elapsed;
}
function missionPick(value){
 const s=mission;
 if(!s||s.owner!==plan()||s.pick!==null||s.i>=s.items.length)return;
 const item=s.items[s.i];
 if(value!==MISSION_TIMEOUT&&!item.order.includes(value))return;
 if(s.deadline!==null&&Date.now()>=s.deadline)value=MISSION_TIMEOUT;
 s.pick=value;missionPauseTimer();
 const correct=value===item.q.forms[item.form].options[0];
 if(correct)s.ok++;
 s.streak=correct?s.streak+1:0;
 if(missionScene()==='agua'){
  const level=missionWaterLevel(s,s.remainingMs);
  s.water=Math.max(8,Math.min(96,level+(correct?-34:40)));
 }
 missionShowAnswer(s);
}
function missionShowAnswer(s){
 const item=s.items[s.i],right=item.q.forms[item.form].options[0],value=s.pick,won=value===right;
 const streak=document.getElementById('missionStreak');
 if(streak)streak.textContent=s.streak;
 const clock=document.getElementById('missionClock');
 if(clock)clock.textContent=missionClockText(s.remainingMs);
 const box=document.getElementById('missionChoices');
 if(box)box.querySelectorAll('button').forEach(b=>{
  b.disabled=true;
  if(b.dataset.id===right)b.classList.add('isRight');
  if(b.dataset.id===value&&!won)b.classList.add('isWrong');
 });
 const stage=document.getElementById('missionStage');
 if(stage){
  stage.classList.add(won?'missionStage--win':'missionStage--loss');
  missionDrawStage(s,s.remainingMs);
 }
 const note=document.getElementById('missionFeedback');
 if(note)note.innerHTML=(won?'✓ Acertou!':value===MISSION_TIMEOUT?'Tempo encerrado. Resposta: '+esc(right):'Resposta correta: '+esc(right))+
  (item.q.why?'<details'+(!won&&missionScene()!=='agua'?' open':'')+'><summary>Explicação</summary><p>'+esc(item.q.why)+'</p></details>':'');
 const next=document.getElementById('missionNext');if(next)next.disabled=false;
 // No recordQuizError, fsrsGrade, persist, quizHistory write, or streak update.
}
function missionNext(){
 const s=mission;if(!s||s.owner!==plan()||s.pick===null)return;
 s.lastScene=missionScene();missionPauseTimer();missionQuestionCount++;s.i++;s.pick=null;s.remainingMs=s.durationMs??MISSION_DEFAULT_MS;s.deadline=null;render();
}
function missionExit(){
 missionPauseTimer();mission=null;missionScreen=false;practice=null;pairing=null;render();
}
// Presentation only: gauges reflect the existing 70% target, never study records.
function missionDuelState(s){
 const target=missionResult(s.ok,s.items.length).target;
 const maxShield=s.items.length-target+1;
 const answered=s.pick!==null;
 const errors=Math.max(0,s.i+Number(answered)-s.ok);
 const hp=Math.max(0,target-s.ok),shield=Math.max(0,maxShield-errors);
 return {target,maxShield,hp,shield,hpPercent:target?100*hp/target:0,shieldPercent:100*shield/maxShield,phase:hp===0?'defeated':hp/target<=.25?'critical':hp/target<=.6?'alert':'calm'};
}
function missionDuelSpeech(s,d,answered,correct){
 const lines=d.hp===0?['Você superou minhas defesas!','Combate vencido. Consolide o que aprendeu.']:
 d.shield===0?['Escudo esgotado. Continue a revisão.','Aprenda com os erros e conclua a missão.']:
 answered&&s.pick===MISSION_TIMEOUT?['Tempo esgotado. Confira a resposta.','Analise a solução antes de prosseguir.']:
 answered&&!correct?['Contra-ataque! Atenção aos detalhes.','Revise a explicação e prepare seu próximo ataque.','Identifique a pegadinha antes de continuar.']:
 answered&&s.streak>=5?['Sequência impressionante!','Sua precisão está fazendo a diferença!']:
 answered&&s.streak>=3?['Sua precisão está aumentando!','Bela sequência de ataques!']:
 d.phase==='critical'?['Alerta! Minhas defesas estão comprometidas!','Integridade estrutural em estado crítico!']:
 d.shield/d.maxShield<=.3?['Seu escudo está baixo. Leia com atenção.','Proteja-se com uma resposta bem analisada.']:
 d.phase==='alert'?['Minhas defesas estão enfraquecendo!','Estou registrando seus avanços.']:
 answered?['Impacto detectado!','Ataque certeiro!','Você encontrou a resposta correta.']:
 ['Mostre o que aprendeu com seus erros!','Analise a questão e prepare seu ataque.','Sistemas operacionais. Vamos ao desafio.'];
 return lines[s.i%lines.length];
}
// These gauges are derived from this round only. A missed answer costs one shield.
function missionStageView(s,scene){
 const d=missionDuelState(s);
 const robot='<div class="rescueBot"><i></i></div>';
 const scenes={
  agua:'<div class="tankGauge"></div><div class="swimmer"><span class="missionFace">🙂</span><i class="waterSplash"></i></div><div class="waterline"><i class="airBubble"></i></div><div class="lifering"></div>',
  bomba:'<div class="charge"><b id="chargeTime">'+(s.timed?missionClockText(s.remainingMs):'∞')+'</b></div><div class="fuseTrack"><i class="fuse"></i></div><div class="bombWitness"><span class="missionFace">🙂</span></div><div class="burst">✴</div>',
  chefe:'<div class="duelHud"><div class="duelGauge"><span>Seu escudo <b id="shieldHp">'+d.shield+'</b>/'+d.maxShield+'</span><div class="shieldMeter"><i style="width:'+d.shieldPercent+'%"></i></div></div><div class="duelGauge"><span>Chefe <b id="bossHp">'+d.hp+'</b>/'+d.target+' PV</span><div class="bossMeter"><i style="width:'+d.hpPercent+'%"></i></div></div></div>'+robot+'<div class="shot"></div><span class="damageMark">−1</span><div class="sentinel"><i></i></div>'
 };
 return '<div id="missionStage" class="missionStage missionStage--'+scene+'" data-pressure="calm" aria-label="'+({agua:'Poço de resgate',bomba:'Bancada de desarme',chefe:'Duelo de sentinelas'}[scene])+'"><div class="missionArt" aria-hidden="true">'+scenes[scene]+'</div><span class="stageCaption" id="sceneStatus"></span></div>'+(scene==='chefe'?'<div class="missionDialogue"><small>SENTINELA</small><span id="missionSpeech"></span></div>':'');
}
function missionFace(stage,mood){
  if(stage.dataset.mood!==mood){
   stage.dataset.mood=mood;
   stage.querySelector('.missionFace').textContent={calm:'🙂',worried:'😟',frightened:'😰',startled:'😱',breathless:'😵‍💫',relieved:'😌'}[mood];
  }
}
function missionDrawStage(s,left){
 const stage=document.getElementById('missionStage');
 if(!stage)return;
 const scene=missionScene(),spent=s.timed?1-Math.min(1,left/(s.durationMs??MISSION_DEFAULT_MS)):0;
 const answered=s.pick!==null;
 const correct=answered&&s.pick===s.items[s.i].q.forms[s.items[s.i].form].options[0];
 const pressure=spent>=.8?'critical':spent>=.45?'alert':'calm';
 stage.dataset.pressure=pressure;

 stage.style.setProperty('--fuse',(answered&&!correct?0:100*(1-spent))+'%');
 let caption;
 if(scene==='chefe'){
  const d=missionDuelState(s),{hp,shield,target,maxShield}=d;
  document.getElementById('bossHp').textContent=hp;
  document.getElementById('shieldHp').textContent=shield;
  stage.querySelector('.bossMeter i').style.width=d.hpPercent+'%';
  stage.querySelector('.shieldMeter i').style.width=d.shieldPercent+'%';
  stage.dataset.defeated=String(hp===0);
  stage.dataset.shieldEmpty=String(shield===0);
  stage.dataset.bossPhase=d.phase;
  const losesHp=correct&&s.ok<=target;
  const losesShield=!correct&&s.i+1-s.ok<=maxShield;
  stage.dataset.hit=answered?(losesHp?'boss':losesShield?'player':''):'';
  const speech=document.getElementById('missionSpeech'),line=missionDuelSpeech(s,d,answered,correct);
  if(speech.textContent!==line)speech.textContent=line;
  const accessible='Duelo de sentinelas. Escudo '+shield+' de '+maxShield+'. Chefe '+hp+' de '+target+' PV.';
  if(stage.getAttribute('aria-label')!==accessible)stage.setAttribute('aria-label',accessible);

  caption=hp===0?'Chefe derrotado · conclua a revisão':shield===0?'Escudo esgotado · continue a revisão':answered?(correct?'Ataque certeiro · −1 PV':'Contra-ataque · −1 escudo'):'Acerte para atacar';
 }else if(scene==='bomba'){
  const mood=answered?(correct?'relieved':'startled'):pressure==='critical'?'frightened':pressure==='alert'?'worried':'calm';
  missionFace(stage,mood);
  document.getElementById('chargeTime').textContent=answered?(correct?'OFF':'00:00'):(s.timed?missionClockText(left):'∞');
  caption=answered?(correct?'Circuito desarmado':'Carga detonada'):s.timed?(pressure==='critical'?'Pavio no fim!':'Pavio aceso'):'Desarme livre';
 }else{
  const level=answered?s.water:missionWaterLevel(s,left);
  stage.style.setProperty('--water',level+'%');
  stage.dataset.pressure=level>=70?'critical':level>=45?'alert':'calm';
  const mood=answered?(correct?'relieved':s.pick===MISSION_TIMEOUT?'breathless':'startled'):
   level>=70?'frightened':level>=45?'worried':'calm';
  missionFace(stage,mood);
  caption=answered?(correct?'Água baixando!':'Água subindo!'):level>=70?'Quase submerso!':level>=45?'Nível alto':s.timed?'Água subindo':'Resgate livre';
 }
 const status=document.getElementById('sceneStatus');
 if(status.textContent!==caption)status.textContent=caption;
}
function missionView(){
 const toggle='<label class="themeSwitch"><input id="missionsSwitch" type="checkbox" role="switch" '+(missionsEnabled?'checked':'')+'>Ativar Missões</label>';
 if(!missionsEnabled)return '<section class="arena missionArena"><div class="missionHead"><strong>Missões</strong>'+toggle+'</div><div class="actions">'+btn('Voltar ao Quiz','missionExit')+'</div></section>';
 const s=mission;
 if(!s||s.owner!==plan()){
  const count=quizMissedItems().length;
  return '<section class="arena missionArena"><div class="missionHead"><strong>Missões · erros do Quiz</strong><span>'+count+' questões</span>'+toggle+'</div>'+
   (count?'<div class="missionChoices">'+btn('Automático','missionStart','auto',true)+btn('Água','missionStart','agua')+btn('Bomba','missionStart','bomba')+btn('Chefe','missionStart','chefe')+'</div><label class="missionTimerChoice"><input id="missionTimed" type="checkbox" checked> Usar cronômetro</label><label>Tempo por questão<select id="missionDuration"><option value="60">1 min</option><option value="90">1 min 30 s</option><option value="120">2 min</option><option value="150" selected>2 min 30 s</option><option value="180">3 min</option><option value="300">5 min</option></select></label>':'<p>Nenhum erro de rodada concluída do Quiz.</p>')+
   '<div class="actions">'+btn('Voltar ao Quiz','missionExit')+'</div></section>';
 }
 if(s.i>=s.items.length){
  const result=missionResult(s.ok,s.items.length);
  return '<section class="arena missionArena">'+toggle+'<p class="tag">Missão concluída</p><h2>'+({agua:result.won?'Resgate concluído!':'Resgate incompleto',bomba:result.won?'Bancada desarmada!':'Desarme incompleto',chefe:result.won?'Chefe derrotado!':'O chefe resistiu'}[s.lastScene])+'</h2>'+
   '<p>'+s.ok+'/'+s.items.length+' acertos · Meta: '+result.target+'</p><div class="actions">'+btn('Nova missão','missionLobby','',true)+btn('Voltar ao Quiz','missionExit')+'</div></section>';
 }
 const item=s.items[s.i],form=item.q.forms[item.form],scene=missionScene();
 const label={agua:'Água subindo',bomba:'Desarme a bomba',chefe:'Derrote o chefe'}[scene];
 return '<section class="arena missionArena '+(scene==='agua'?'waterRound':'')+'"><div class="missionHead"><strong>'+label+'</strong><span>'+(s.i+1)+'/'+s.items.length+' · '+s.ok+' acertos'+(s.timed?' · <span id="missionClock"'+(scene==='bomba'?'':' class="missionClockEmphasis" role="timer" aria-label="Tempo restante"')+'>'+missionClockText(s.remainingMs)+'</span>' :'')+'</span>'+toggle+'</div>'+
  '<div class="streakPanel"><span aria-hidden="true">🔥</span> <strong id="missionStreak">'+s.streak+'</strong> acertos seguidos</div>'+missionStageView(s,scene)+
  '<h2 class="quizPrompt">'+esc(form.q)+'</h2><div id="missionChoices" class="missionOptions">'+item.order.map((v,i)=>'<button type="button" data-act="missionPick" data-id="'+esc(v)+'" class="choice c'+i+'">'+esc(v)+'</button>').join('')+'</div>'+
  '<div id="missionFeedback" class="missionResponse" role="status" aria-live="polite"></div><div class="actions"><button id="missionNext" type="button" data-act="missionNext" disabled>'+(s.i===s.items.length-1?'Concluir':'Próxima questão')+'</button>'+btn('Sair','missionExit')+'</div></section>';
}
