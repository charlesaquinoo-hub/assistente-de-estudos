const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs');
const s=fs.readFileSync('index.html','utf8');
test('onlyDeclared nao bloqueia combine nem paused-proof',()=>{assert(!s.includes('if(!onlyDeclared)next=await combine'));assert(!s.includes('if(onlyDeclared||'));assert(s.includes("cpu.run('paused-proof'"))});
test('quebra de loop apos repeticoes sem progresso',()=>{assert(s.includes('pendingCount>=3'));assert(s.includes('loopStopped=true'));assert(s.includes('mentorCloudReconcile'));assert(s.includes('if(loopStopped)return;'))});
test('pendente usa pendingAgain',()=>{assert(/pendingAgain\(['\"]Correções declaradas no banco/.test(s)||s.includes('pendingAgain('))});
