'use strict';
// Synthetic, isolated 60-day forecast/replanning pilot. No network, no real data.
const vm=require('node:vm'),fs=require('node:fs'),cp=require('node:child_process');
const dom=new Proxy(function(){},{get:()=>dom,apply:()=>dom});
const env=vm.createContext({console,crypto,structuredClone,document:dom,window:dom,location:{protocol:'file:'},navigator:{},localStorage:{getItem(){return null}},addEventListener(){},setInterval(){},setTimeout(){},URL,TextEncoder,TextDecoder,Intl});
const files=['exam-programmatic-parser.js','missions.js','mentor.js','study-review.js','simulados.js','simulados-anexos.js','rotacao-drive.js'];
for(const f of files)vm.runInContext(fs.readFileSync(f,'utf8'),env,{filename:f});
const html=process.argv.includes('--base')?cp.execFileSync('git',['show','aac1544:index.html'],{maxBuffer:20*1024*1024}).toString():fs.readFileSync('index.html','utf8');
vm.runInContext(html.split('<script>').pop().split('\ninitStorage();')[0],env,{filename:'app'});
function pilot(){
 const Clock=Date,start=+new Date(2027,0,1,8);let now=start;
 globalThis.Date=class extends Clock{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};
 function run(rate,partial='equal',horizon=1,mode='adaptive',risk=false,missingDays=[]){
  now=start;state=initial();
  const p=plan(),known=[9,6,3],topics=[];
  for(let i=0;i<30;i++){
   const j=partial==='end'?29-i:i,inc=partial==='equal'?100/30:partial==='unequal'?i>=19?3:9:j<9?100/30:j<12?known[j-9]:null;
   const id='a'+j;topics.push({id,group:'A',subject:'A',name:'Tema '+j,inc,source:'Incidência própria'});
  }
  topics.push({id:'b',group:'B',subject:'B',name:'B',inc:null,source:'Amostra'});
  state.topics=topics;state.logs=[];
  Object.assign(p,{name:'Objetivo fictício',ref:'Prova',own:false,officialATRFB:false,setupOnly:false,ids:topics.map(t=>t.id),weights:{A:44,B:8},priorityConfig:{mode},capacity:{auto:true,minutes:Array(7).fill(60),block:60},incidence:Object.fromEntries(topics.map(t=>[t.id,{value:t.inc,source:t.source,priority:1,sampleId:'sample1',scope:'materia',sampleGroup:t.group}])),examWeights:{A:{questions:44},B:{questions:8}},stages:Object.fromEntries([...Array.from({length:9},(_,i)=>['a'+i,2]),['b',2]]),focusHistory:[],studyReviewDays:{},theoryDays:{}});
  if(risk){p.minimums={A:95};p.examRules={modules:[{groups:['A'],minimum:50}]};}
  const score=(id,at,n=100)=>state.logs.push({id,time:at,n,ok:Math.round(n*rate/100),fresh:true});
  for(let i=0;i<9;i++)for(const n of [2,1])score('a'+i,start-n*86400000);
  let route=null,advance=0,recovery=0,maintenance=0,other=0,actual=0,offered=0,fail=[],days=[],maxRisk=0;
  const minutes={},advanceMinutes={},recoveryMinutes={},visits={},knownMinutes={a9:0,a10:0,a11:0};
  const stateBefore=JSON.stringify(p.stages);
  for(let day=0;day<60;day++){
   now=start+day*86400000;
   if(day%horizon===0||!route){
    const before=JSON.stringify([p.stages,p.focusHistory,state.logs]),ctx=planningContext(studyItems(),p,now);
    maxRisk=Math.max(maxRisk,Number(ctx.balance.rows.get('A').risk||ctx.entries.get('a0').measuredMinimumRisk));
    route=makeWeek(new Date(),[],null,{cfg:p.capacity});
    if(before!==JSON.stringify([p.stages,p.focusHistory,state.logs]))fail.push('mutated');
   }
   const slots=route[day%horizon]?.slots||[];
   const sum=slots.reduce((t,s)=>t+s.min,0);
   offered+=sum;
   if(sum>60||slots.some(s=>s.min<15||s.min>90))fail.push('budget');
   if(missingDays.includes(day))continue;
   for(let k=0;k<slots.length;k++){
    const s=slots[k],id=s.id,stamp=now+(k+1)*60000;actual+=s.min;
    if(s.review||s.mixed||s.discursive){other+=s.min;continue;}
    minutes[id]=(minutes[id]||0)+s.min;visits[id]=(visits[id]||0)+1;
    const kind=stage(id)!==2?'advance':s.activity==='practiceHard'?'recovery':'maintenance';
    if(kind==='advance'){
     advance+=s.min;advanceMinutes[id]=(advanceMinutes[id]||0)+s.min;if(id in knownMinutes)knownMinutes[id]+=s.min;
    }else if(kind==='recovery'){
     recovery+=s.min;recoveryMinutes[id]=(recoveryMinutes[id]||0)+s.min;
     if(rate<100)score(id,stamp,20);
    }else maintenance+=s.min;
    p.focusHistory.push({id,ms:s.min*60000,ended:stamp,date:dayKey(new Date(now)),activity:s.activity,sessionId:'session-'+day+'-'+k});
   }
   days.push(slots.filter(s=>!s.review&&!s.mixed&&!s.discursive).map(s=>s.id+':'+s.activity));
  }
  if(stateBefore!==JSON.stringify(p.stages)||actual!==advance+recovery+maintenance+other)fail.push('fact');
  const pending=Object.values(advanceMinutes),completedIds=Object.keys(minutes).filter(id=>p.stages[id]===2);
  return {rate,partial,horizon,mode,risk,maxRisk,advance,recovery,maintenance,other,actual,offered,pending:pending.length,depth2:pending.filter(m=>m>=120).length,depth3:pending.filter(m=>m>=180).length,completed:completedIds.length,maxTopic:Math.max(...Object.values(minutes),0),knownMinutes,days:days.slice(0,5),fail};
 }
 const results=[];
 for(const rate of [40,50,60,70,75,80,100])results.push(run(rate));
 for(const rate of [40,70,100])for(const order of ['start','end'])results.push(run(rate,order));
 for(const rate of [70,100])for(const horizon of [1,7])results.push(run(rate,'unequal',horizon));
 for(const horizon of [1,7])results.push(run(70,'equal',horizon,'adaptive',false,[15,16]));
 results.push(run(70,'equal',1,'intensive'),run(40,'equal',1,'adaptive',true));
 return results;
}
const result=vm.runInContext('('+pilot.toString()+')()',env);
console.log(JSON.stringify(result,null,2));
