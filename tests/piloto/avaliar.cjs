const fs=require('node:fs')
const data=process.argv.slice(2).flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')))
const failures=[],alerts=[]
function gap(a){
 let n=0,max=0
 for(const v of a){n=v?0:n+1;max=Math.max(max,n)}
 return max
}
function measure(days,i,key,w){
 let peak=0
 for(let j=0;j<=days.length-w;j++){
  const block=days.slice(j,j+w),n=block.reduce((a,d)=>a+d[key][i],0),total=block.reduce((a,d)=>a+d[key].reduce((s,v)=>s+v,0),0)
  if(total)peak=Math.max(peak,n/total)
 }
 return Math.round(peak*1000)/10
}
const report=data.map(x=>{
 const {type,minutes,habit,days,groups}=x,id=[type,minutes,habit].join('/')
 const seats=minutes<90?1:minutes<240?2:4
 const window=Math.max(7,Math.ceil(2*groups.length/seats))
 if(Object.keys(x.errors).length||x.repeat||habit==='faltas'&&x.returns!==2||days.length!==28)failures.push([id,x.errors,x.repeat,x.returns])
 if(type==='risco'&&!days[0].risk.slice(0,3).every(Boolean)||type==='incompleto'&&(!x.start[4]||x.start[3])||type==='estagnada'&&!x.start[2]||type==='ruim'&&!x.zero.confirmed||type==='bom'&&!x.zero.recovered)failures.push([id,'sinal inicial'])
 const rows=groups.map((name,i)=>{
  const row={name}
  for(const key of ['a','b']){
   const series=days.map(d=>d[key][i])
   row[key]={minutes:series.reduce((s,m)=>s+m,0),gap:gap(series),peaks:[7,14,28].map(w=>measure(days,i,key,w))}
  }
  row.activeGap=gap(days.filter(d=>d.b.some(Boolean)).map(d=>d.b[i]))
  if(row.activeGap>window)failures.push([id,name,'dias de estudo sem contato',row.activeGap])
  if(row.a.gap>window)failures.push([id,name,'intervalo',row.a.gap])
  if(habit!=='integral'&&row.b.gap>window)alerts.push([id,name,'sem registro',row.b.gap])
  if(groups.length>=4)for(const w of [7,14,28])for(let j=0;j<=28-w;j++){
   const block=days.slice(j,j+w)
   if(block.some(d=>d.risk[i]))continue
   const value=measure(block,i,'a',w)
   if(value>35){
    failures.push([id,name,w,j+1,value]);break
   }
  }
  return row
 })
 return {id,rows}
})
for(const bad of report.filter(x=>x.id.match(/^ruim\/(360|480)\/integral$/))){
 const good=report.find(x=>x.id===bad.id.replace('ruim','bom'))
 if(!good||bad.rows[0].a.minutes<=good.rows[0].a.minutes||bad.rows[0].a.gap>3)failures.push([bad.id,'proteção insuficiente'])
}
if(data.length!==150||new Set(report.map(x=>x.id)).size!==150)failures.push('Grade incompleta')
console.log(JSON.stringify({failures,alerts,report},null,2))
if(failures.length)process.exitCode=1
