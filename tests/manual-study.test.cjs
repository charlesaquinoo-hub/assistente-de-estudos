'use strict';
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{runInNewContext}=require('node:vm');
const test=require('node:test'),assert=require('node:assert/strict');
const src=readFileSync(join(__dirname,'../index.html'),'utf8'),start=src.indexOf('const equalStudy='),end=src.indexOf('function driveWorkerMain()');
function extract(name){
 const from=src.indexOf('function '+name+'(');
 assert.ok(from>=0,name);
 const next=src.indexOf('\nfunction ',from+1);
 return src.slice(from,next);
}
function app(){
 const names=['dayKey','localDay','focusSessionKey','manualStudyRecord','journeyTime','generalFocusSummary'];
 return runInNewContext(names.map(extract).join('\n')+'\n'+src.slice(start,end)+'\n({manualStudyRecord,journeyTime,generalFocusSummary,driveMerge})');
}
test('dois aparelhos lançam minutos no mesmo assunto e dia, sem duplicar registros após reconciliar',()=>{
 const {manualStudyRecord,journeyTime,generalFocusSummary,driveMerge}=app();
 const p={name:'Aduaneira',ids:['juris'],stages:{juris:1},focusHistory:[]};
 const base={topics:[],plans:[p],active:0,cards:[{id:'juris'}],logs:[]},left=structuredClone(base),right=structuredClone(base);
 const now=new Date(2026,11,20,19,40);
 left.plans[0].focusHistory.push(manualStudyRecord(p,{id:'juris',minutes:'45',date:'2026-12-19'},now,()=> 'f2ecfbf0-91b1-4e4d-bbab-db3c039c8872'));
 right.plans[0].focusHistory.push(manualStudyRecord(p,{id:'juris',minutes:'15',date:'2026-12-19'},now,()=> '155d80e4-6a31-4c3e-a094-e315b547dc5f'));
 const m=driveMerge(base,left,right);
 assert.equal(m.plans[0].focusHistory.length,2);
 assert.equal(m.plans[0].focusHistory[0].ended,m.plans[0].focusHistory[1].ended);
 assert.equal(journeyTime(m.plans[0],m,+now).total,3600000);
 assert.equal(generalFocusSummary(m,now).total,3600000);
 assert.equal(generalFocusSummary(m,now).today,0);
 assert.equal(m.plans[0].stages.juris,1);
 assert.equal(m.cards.length,1);
 assert.equal(driveMerge(m,m,m).plans[0].focusHistory.length,2);
});
test('impede data inválida ou futura, assunto errado e tempo negativo',()=>{
 const {manualStudyRecord}=app(), p={ids:['juris']}, now=new Date(2026,11,20,0,7);
 for(const data of [{id:'outro'},{date:'2026-02-30'},{date:'2026-12-21'},{minutes:'0'},{minutes:'5.5'}]){
  assert.equal(manualStudyRecord(p,{id:'juris',date:'2026-12-20',minutes:'45',...data},now,()=>''),null)
 }
});
