'use strict';
// Deterministic scheduling test. Uses the real function source and fake clock;
// no account, browser, network, Drive or database traffic.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.QA_ROOT||path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const from=html.indexOf('function driveBankPriority()'),to=html.indexOf("window.addEventListener('storage'",from);
assert.ok(from>=0&&to>from,'Drive priority scheduler is present');
const source=html.slice(from,to);
function harness({connected=true,priority=true,active=false,token='fake-drive',paused=false}={}){
 let now=1000,nextId=0;const timers=new Map(),starts=[],state={connected,priority,active,paused,onStart:null};
 const c=vm.createContext({Date:{now:()=>now},mentorCloud:{bankPriority:()=>state.priority,bankActive:()=>state.active,connected:()=>state.connected},driveToken:token,
 driveRecoveryBlocked:()=>state.paused,driveBusy:false,driveClock:null,driveStatus(){},updateDriveRecovery(){},
 clearTimeout:id=>timers.delete(id),setTimeout:(fn,ms)=>{const id=++nextId;timers.set(id,{fn,at:now+ms});return id},
 driveSync(mode){starts.push({mode,elapsed:now-1000});if(state.onStart)state.onStart(mode)}});
 vm.runInContext(source,c);
 function advance(ms){const end=now+ms;for(;;){const due=[...timers.entries()].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!due)break;timers.delete(due[0]);now=due[1].at;due[1].fn()}now=end}
 return {state,starts,timers,advance,run:code=>vm.runInContext(code,c)};
}
test('active bank pass is never interrupted, even after deferral limit',()=>{
 const h=harness({active:true});h.run('runBackgroundDrive(true)');h.advance(31000);assert.deepEqual(h.starts,[]);
 h.state.active=false;h.advance(1000);assert.equal(h.starts.length,1);assert.equal(h.starts[0].mode,'fallback');
});
test('inactive and unconfirmed bank yields to legacy Drive after bounded wait',()=>{
 const h=harness();h.run('runBackgroundDrive(true)');h.advance(14999);assert.deepEqual(h.starts,[]);h.advance(1000);assert.equal(h.starts.length,1);assert.equal(h.starts[0].mode,'fallback');assert.ok(h.starts[0].elapsed>=15000&&h.starts[0].elapsed<=15100);
});
test('bank confirmation makes Drive eligible promptly',()=>{
 const h=harness({active:true});h.run('runBackgroundDrive(true)');h.advance(3000);assert.deepEqual(h.starts,[]);h.state.priority=false;h.state.active=false;h.advance(700);assert.deepEqual(h.starts.map(x=>x.mode),[true]);
});
test('preflight abort does not reset first deferral timestamp',()=>{
 const h=harness();h.run('runBackgroundDrive(true)');h.advance(1000);h.state.priority=false;
 h.state.onStart=mode=>{if(mode===true){h.state.priority=true;h.run('deferBackgroundDrive(true)')}};
 h.advance(700);assert.equal(h.starts.length,1);assert.equal(h.starts[0].mode,true);h.advance(15000);
 const fallback=h.starts.find(x=>x.mode==='fallback');assert.ok(fallback);assert.ok(fallback.elapsed<=15100);
});
test('Drive-only profile starts immediately on resume, ordinary debounce intact',()=>{
 const h=harness({connected:false,priority:false,active:false});h.run('resumeBackgroundDrive()');assert.deepEqual(h.starts,[{mode:true,elapsed:0}]);
 h.run('queueDrive(false)');h.advance(3999);assert.equal(h.starts.length,1);h.advance(1);assert.deepEqual(h.starts[1],{mode:true,elapsed:4000});
});
test('paused Drive or absent token never starts a fallback',()=>{
 for(const cfg of [{paused:true},{token:null}]){const h=harness(cfg);h.run('runBackgroundDrive(true)');h.advance(30000);assert.deepEqual(h.starts,[]);assert.equal(h.timers.size,0)}
});
test('repeated focus/queue events cannot move the inactive fallback deadline forever',()=>{
 const h=harness();h.run('runBackgroundDrive(true)');
 for(let i=0;i<350&&!h.starts.length;i++){h.advance(50);h.run(i%2?'resumeBackgroundDrive()':'queueDrive(false)')}
 assert.equal(h.starts.length,1);assert.equal(h.starts[0].mode,'fallback');assert.ok(h.starts[0].elapsed<=15100);
});
