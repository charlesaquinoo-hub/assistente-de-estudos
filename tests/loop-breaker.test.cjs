const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
const s=fs.readFileSync('index.html','utf8');
test('onlyDeclared nao bloqueia combine nem paused-proof',()=>{assert(!s.includes('if(!onlyDeclared)next=await combine'));assert(!s.includes('if(onlyDeclared||'));assert(s.includes("cpu.run('paused-proof'"))});
test('pendente usa pendingAgain',()=>{assert(/pendingAgain\(['\"]Correções declaradas no banco/.test(s)||s.includes('pendingAgain('))});

test('pausa imediata bloqueia agenda e botão não reinicia sincronização',()=>{
 const vm=require('node:vm'),nodes={};let calls=0,scheduled=0,alerts=0;
 const h=s.slice(s.indexOf(" const syncBuild="),s.indexOf("\n function retrySoon",s.indexOf(" const syncBuild=")));
 const c={Number,JSON,Error,studyRev:3,clearTimeout(){},setTimeout(){scheduled++},status(){},alert(){alerts++},sync(){calls++},document:{getElementById:id=>nodes[id],createElement:()=>({style:{}}),body:{appendChild:b=>nodes[b.id]=b}}};
 vm.createContext(c);vm.runInContext('let loopStopped=false,clock,waiting=true,confirmed={},partialProof={};'+h+";stopHistorySync('combine');schedule();",c);
 assert.equal(vm.runInContext('loopStopped && !waiting && confirmed===null && partialProof===null',c),true);
 nodes.mentorCloudDiagnostic.onclick();assert.equal(alerts,1);assert.equal(calls,0);assert.equal(scheduled,0);
 assert(s.includes('async function sync(){if(loopStopped)return;'));
});
