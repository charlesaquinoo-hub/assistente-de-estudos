const vm=require('node:vm'),fs=require('node:fs'),read=f=>fs.readFileSync(f,'utf8')
const dom=new Proxy(function(){},{get:()=>dom,apply:()=>dom})
const env=vm.createContext({console,crypto,structuredClone,document:dom,window:dom,location:{protocol:'file:'},navigator:{},localStorage:{getItem(){return null}},addEventListener(){},setInterval(){},setTimeout(){},URL,TextEncoder,TextDecoder,Intl})
for(const f of ['exam-programmatic-parser.js','missions.js','mentor.js','study-review.js','simulados.js','simulados-anexos.js','rotacao-drive.js'])vm.runInContext(read(f),env,{filename:f})
vm.runInContext(read(process.argv[2]||'index.html').split('<script>').pop().split('\ninitStorage();')[0],env,{filename:'app'})
function pilot(){
 const Clock=Date,start=+new Date(2027,0,15,8)
 let now=start
 globalThis.Date=class extends Clock{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
 const results=[]
 for(const type of (fixture==='rfb'?['ruim','bom']:['manual','pre','pos','incompleto','risco','controle','estagnada','dupla'])){
 if(onlyType&&type!==onlyType)continue
 for(const minutes of [30,60,180,360,480]){
 if(onlyMinutes&&minutes!==onlyMinutes)continue
 for(const habit of ['integral','faltas','parcial']){
 if(onlyHabit&&habit!==onlyHabit)continue
 now=start
 state=initial()
 let p=plan()
 const rfb=['ruim','bom'].includes(type),post=!['manual','pre','dupla'].includes(type)
 if(rfb){
  Object.assign(p,{name:'Analista Tributário Receita Federal',ref:'Receita Federal'})
  p=Mentor.update26(state)
  const rows=Object.entries(p.examWeights).map(([subject,w],i)=>({subject,total:w.questions,weight:p.weights[subject]/w.questions,correct:i===0?0:i<7?2:w.questions}))
  const mock={rows,weighted:true,penalty:0,date:dayKey(dayPlus(new Date(),-3))}
  if(!Mentor.mockReadiness(mock))throw Error('simulado incompatível')
  p.externalMocks={mock}
 }else{
  const free=['manual','dupla'].includes(type)
  Object.assign(p,{name:'Objetivo fictício',ref:free?'Cadastro manual':post?'Prova':'Pré-edital',own:free,setupOnly:false,incidence:{},examWeights:{}})
  if(post)p.priorityConfig={deadline:'2027-03-20'}
  for(let i=0;i<(type==='dupla'?2:6);i++){
   const group='M'+i
   if(!free&&type!=='pos'){p.weights[group]=[22,20,16,12,8,4][i];p.examWeights[group]={questions:10}}
   for(let k=0;k<4;k++){
    const id=group+k
    p.ids.push(id);state.topics.push({id,group,subject:group,name:k===3?'Assunto longo':'Tema '+k,inc:25,source:'Amostra'})
   }
  }
  if(['risco','incompleto'].includes(type))p.examRules={modules:[{minimum:50,groups:['M0','M1','M2']}]}
 }
 p.capacity={auto:true,minutes:Array(7).fill(minutes),block:60}
 p.stages={};p.focusHistory=[]
 const by=new Map(studyItems().map(t=>[t.id,t.group])),groups=[...new Set(by.values())]
 const id0=p.ids[0]
 function evidence(id,age,ok,n=10){
  const time=+dayPlus(new Date(),-age)
  state.logs.push({id,time,n,ok,fresh:true})
  p.focusHistory.push({id,sessionId:id+age,date:dayKey(new Date(time)),ms:age===24?6000000:1200000,ended:time-1})
 }
 if(rfb)for(const age of [2,1])evidence(id0,age,type==='bom'?10:1)
 if(type==='incompleto')evidence(id0,1,1)
 if(type==='risco')for(const id of ['M00','M10','M20'])for(const age of [2,1])evidence(id,age,1)
 if(['controle','estagnada'].includes(type)){
  for(const id of ['M00','M01','M02']){p.stages[id]=2;evidence(id,24,9)}
  for(const age of [20,16,5,2])evidence('M03',age,1)
  if(type==='estagnada')p.sessionChecks={M035:{corrected:true,comparable:true}}
 }
 const out={type,minutes,habit,groups,days:[],errors:{},repeat:0,returns:0}
 const fail=k=>out.errors[k]=(out.errors[k]||0)+1
 for(let day=0;day<28;day++){
  now=start+86400000*day
  const ctx=planningContext(studyItems()),fit=Mentor.dayFit(minutes,ctx.cycle.phase)
  const slots=weekly()[0].slots
  if((p.week.offers||[]).length>13)fail('ofertas')
  if(!day){
   const row=ctx.balance.rows.get(groups[0])
   out.start=[ctx.cycle.phase,row.factor,row.holdFinish,row.risk,ctx.entries.get(id0).moduleAttention]
   if(rfb)out.zero=Mentor.evidence26(p,now)[0]
  }
  const a=groups.map(()=>0),b=a.slice(),risk=groups.map(g=>ctx.balance.rows.get(g).risk)
  const absent=habit==='faltas'&&[3,4,5,6,16,17,18].includes(day)
  let heavy=0,count=0,last=null
  for(const [j,s] of slots.entries()){
   const i=groups.indexOf(by.get(s.id))
   a[i]+=s.min
   if(Mentor.isHighSlot(s)){heavy+=s.min;count++}
   if(s.activity&&s.min<fit.minimum[s.activity])fail('piso')
   if(s.min>90)fail('bloco')
   const light=!Mentor.isHighSlot(s)&&!s.review&&!s.recovered
   if(light&&last===i)out.repeat++
   last=light?i:null
   if(absent||habit==='parcial'&&j>=Math.ceil(slots.length/2))continue
   const m=habit==='parcial'&&slots.length===1?Math.ceil(s.min/2):s.min
   b[i]+=m;s.done=m===s.min
   p.focusHistory.push({id:s.id,ms:m*60000,ended:now+3600000*(j+1),date:dayKey(new Date()),review:!!s.review,mixed:!!s.mixed,discursive:!!s.discursive})
   if(!rfb&&!s.review&&!s.mixed&&!s.discursive)p.stages[s.id]??=1
  }
  if(!slots.length)fail('dia vazio')
  if(heavy>fit.theoryMinutes||count>fit.theories)fail('carga')
  if(a.reduce((n,v)=>n+v,0)>minutes)fail('tempo')
  if(habit==='faltas'&&[7,19].includes(day)&&b.some(Boolean))out.returns++
  out.days.push({a,b,risk})
 }
 results.push(out)
 }
 }
 }
 return results
}
if(process.argv[3]==='retorno'){
 vm.runInContext(`(()=>{
 const Clock=Date,now=+new Date(2027,0,18,9)
 globalThis.Date=class extends Clock{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
 const ago=n=>dayKey(dayPlus(new Date(),-n))
 function setup(minutes,n=6){
  state=initial()
  const p=plan()
  Object.assign(p,{name:'Teste',ref:'Prova',own:false,setupOnly:false,incidence:{},examWeights:{},priorityConfig:{deadline:'2027-03-20'},capacity:{auto:true,minutes:Array(7).fill(minutes),block:60},stages:{},focusHistory:[]})
  for(let i=0;i<n;i++){
   const g='M'+i
   p.weights[g]=[22,20,16,12,8,4][i];p.examWeights[g]={questions:10}
   const id=g+'0';p.ids.push(id);state.topics.push({id,group:g,subject:g,name:'Tema',inc:25,source:'Amostra'})
   p.stages[id]=1
  }
  return p
 }
 function add(p,id,age,m){p.focusHistory.push({id,ms:m*60000,date:ago(age),ended:+dayPlus(new Date(),-age)})}
 for(const gap of [7,14,28])for(const minutes of [30,180,239]){
  const p=setup(minutes)
  for(const id of p.ids){add(p,id,gap+2,30);recordStudyDay(p,id,ago(gap+2),true,'theoryDays');recordStudyReview(p,id,ago(gap+1),true);add(p,id,gap+1,15);Object.assign(p.focusHistory.at(-1),{review:true,reviewDone:true})}
  const queue=p.ids.map(id=>({id,min:60,requested:true}))
  const slots=makeWeek(new Date(),[],null,{queue})[0].slots
  const sum=f=>slots.filter(f).reduce((n,s)=>n+s.min,0)
  console.log(gap,minutes,sum(()=>true),sum(s=>s.recovered),sum(s=>s.review))
  if(!sum(s=>s.review)||sum(()=>true)>minutes||sum(()=>true)<minutes-15||sum(s=>s.recovered)>30||sum(s=>s.review)>20||sum(s=>s.activity==='diagnostic')>30)throw Error('retomada')
 }
 {
  const p=setup(180)
  p.examRules={modules:[{minimum:50,groups:['M0','M1']}]}
  for(const id of ['M00','M10'])for(const age of (id==='M00'?[10,11]:[1,2])){
   add(p,id,age,15)
   state.logs.push({id,time:+dayPlus(new Date(),-age),n:10,ok:1,fresh:true})
  }
  for(const id of ['M20','M30','M40','M50'])add(p,id,8,15)
  const week=weekly()
  if(week[0].slots[0].id!=='M00'||!week[0].slots[1].catchUp||week[0].slots[1].id!=='M20'||week.slice(1,3).some(d=>d.slots.some(s=>s.catchUp)))throw Error('prioridade de atraso')
  console.log(week.map(d=>d.slots.map(s=>s.id+(s.catchUp?'*':''))))
 }
 for(const n of [1,2,6]){
  const p=setup(360,n)
  for(let age=1;age<=14;age++)add(p,'M00',age,60)
  const slots=weekly()[0].slots
  if(n===1&&!slots.some(s=>s.distribution?.includes('35%')))throw Error('exceção sem justificativa')
  if(n===6&&slots.some(s=>s.id==='M00'&&!Mentor.isHighSlot(s)))throw Error('concentração')
  console.log(n,'matérias, tempo preservado')
  if(!slots.length||slots.reduce((a,s)=>a+s.min,0)<330)throw Error('tempo vazio')
 }
})()`,env)
 process.exit(0)
}
if(process.argv[3]==='painel'){
 vm.runInContext(`(()=>{
const data=new Map()
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
state=initial();Object.assign(plan(),{name:'Analista Tributário Receita Federal',ref:'Receita Federal'})
const p=Mentor.update26(state);p.capacity={auto:true,minutes:Array(7).fill(360),block:60}
const d=weekly()[0]
pilotObserve(p,d)
if(pilotRead(p))throw Error('opt-in')
pilotIds.set(p,crypto.randomUUID());smallSet(pilotKey(p),'{"days":[]}')
pilotObserve(p,d);pilotObserve(p,d)
const id=d.slots[0].id,sessionId=crypto.randomUUID()
p.focusHistory=[{id,ended:Date.now(),date:d.date,ms:1200000,sessionId}]
p.sessionChecks={[sessionId]:{comparable:true,corrected:true}}
d.slots[0].done=true
pilotObserve(p,d)
const r=pilotReport(p,pilotRead(p))
if(r.dias!==1||r.realizado!==20||r.disponivel!==360||r.correcoes!==1||r.comparaveis!==1||r.concluidos!==1||r.mudancas!==0)throw Error(JSON.stringify(r))
const sig=p.week.sig
smallSet('mentor-distribuicao','anterior')
const html=weekView()
if(!html.includes('Usar prática alternada')||sig===p.week.sig||!p.week.days[0].slots.some(s=>s.done&&s.id===id)||p.focusHistory.length!==1)throw Error('rollback')
const restored=validate(JSON.parse(JSON.stringify(state))).plans[state.active]
if(restored.focusHistory.length!==1||restored.focusHistory[0].ms!==1200000||!restored.sessionChecks[sessionId].corrected||restored.ids.length!==766)throw Error('restauração')
return 'OK'
})()
`,env)
 console.log('Painel e reversão OK')
 process.exit(0)
}
env.onlyMinutes=Number(process.argv[4]);env.fixture=process.argv[3];env.onlyType=process.env.PILOT_TYPE;env.onlyHabit=process.env.PILOT_HABIT;const results=vm.runInContext('('+pilot.toString()+')()',env)
console.log(JSON.stringify(results))
