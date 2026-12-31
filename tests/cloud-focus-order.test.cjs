'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const match=new RegExp('^ *function '+name+'\\s*\\(','m').exec(source);assert.ok(match,name);
 for(let end=source.indexOf('\n',match.index);end!==-1;end=source.indexOf('\n',end+1)){
  const code=source.slice(match.index,end);try{new vm.Script('('+code+'\n)');return code}catch(e){if(!(e instanceof SyntaxError))throw e}
 }
 throw Error('Incomplete '+name);
}
const ctx=vm.createContext({equalStudy:(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b)});
vm.runInContext(['weekFactRows','weekRequestRows','weekFactQueue','projectWeekRequests','derivedWeekRecheck','weekFactSignature','weekUnprovenMarkRemoval','normalizeWeekMarkAliases','weekReviewFacts','weekReviewDispute','weekReviewOutcome','weekReviewAlternativesKey','weekReviewKey','projectWeekDecision','syncReviewIndex','replayWeekDecisions','mergeDerivedWeek','mergeMentor28','driveMerge','canonicalFocusOrder','mergeCloudHistory'].map(extract).join('\n'),ctx);
const row=(sessionId,ended,ms=94000)=>({sessionId,ended,id:'x',ms});
const state=rows=>({plans:[{name:'Goal',ids:['x'],focusHistory:rows}],active:0,topics:[],cards:[],logs:[]});
const merge=(b,l,r)=>JSON.parse(JSON.stringify(ctx.mergeCloudHistory(state(b),state(l),state(r)))).plans[0].focusHistory;
test('focus fast-lane order converges deterministically, including late older records',()=>{
 const a=row('A',500),b=row('B',100),c=row('C',900);
 assert.deepEqual(merge([a],[a,b],[b,a]),[b,a]);
 assert.deepEqual(merge([a],[b,a],[a,c]),[b,a,c]);
 assert.deepEqual(merge([b,a,c],[c,a,b],[a,b,c]),[b,a,c]);
});
test('simultaneous divergent session records remain conflicts, not silently normalized',()=>{
 const a=row('A',500),b=row('B',100),changed=row('B',100,95000);
 assert.throws(()=>merge([a],[a,b],[a,changed]),/Conflito|incompatíveis/);
 assert.throws(()=>merge([a,b],[a,row('B',100,95000)],[a,row('B',100,96000)]),/Conflito|incompatíveis/);
});
