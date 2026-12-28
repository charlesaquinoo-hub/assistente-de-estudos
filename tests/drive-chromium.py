"""python tests/drive-chromium.py (Playwright + Chromium). All HTTP is intercepted."""
from drive_v2_fixture import metadata_v2
import os, asyncio, gzip, json, re, shutil
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright

root = Path(__file__).resolve().parents[1]
html = (root/'index.html').read_text()
def part(a,b):
    i = html.index(a)
    return html[i:html.index(b,i)]

code = '\n'.join([
    (root/'rotacao-drive.js').read_text(), (root/'simulados.js').read_text(),
    part('const driveAPI=', 'function updateReceiptDrive('),
    part('const driveOfflineBaseKey=', 'function chooseDriveRecovery('),
    part('async function driveSync()', 'function queueDrive('),
    part('function studyCheckpointRead(', 'async function listStudyCheckpoints('),
    part('function validate(x){','function persist()'),
    re.search('async function checkpointDigest[^\\n]+',html)[0],
    """
const initial=()=>({topics:[{id:'t',name:'T',group:'G',subject:'S',source:'F',inc:null}],
 plans:[{name:'A',ref:'A',ids:['t'],weights:{},externalMocks:{},focusHistory:[]}],
 active:0,logs:[],cards:[],reviewDays:[]});
const installOfficialProgram=x=>x,preserveReviewDays=x=>x,studyQueue=Promise.resolve(),
 driveRecoveryBlocked=()=>false,followCan=()=>false,updateDriveRecovery=()=>{},
 refreshDriveView=()=>{},driveConflictMessage=()=>'',driveStatus=m=>driveMessage=m,
 queueDrive=()=>{};
let state=initial(),driveBase='',storageBlocked=false,studyReplacementBusy=false,
 pendingWrites=0,followReady='',studyDB;
driveToken='dummy';
window.boot=new Promise((ok,fail)=>{
 const r=indexedDB.open('fixture',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('records');
 r.onerror=()=>fail(r.error);
 r.onsuccess=async()=>{studyDB=r.result;const h=await studyCheckpointRead('history');
 if(h){state=h.state;driveBase=h.base}ok(true)};
});
function scheduleSave(s,id){
 driveBase=id;
 return new Promise((ok,fail)=>{
  const tx=studyDB.transaction('records','readwrite');
  tx.objectStore('records').put({state:s,base:id},'history');
  tx.oncomplete=()=>ok();tx.onabort=()=>fail(tx.error);
 });
}
window.sync=async()=>{driveHistoryMeasure=null;await driveSync();return driveHistoryMeasure?.error||driveMessage};
window.addStudy=async n=>{
 const p=state.plans[0],id='simulado_'+n,date='2026-12-'+String(n).padStart(2,'0');
 state.logs.push({id:'t',time:n,n:10,ok:7,fresh:true});
 state.cards.push({id:'t',q:'Q'+n,a:'A'+n,due:n,step:n});
 state.reviewDays.push({id:'t',day:date});
 p.focusHistory.push({id:'t',ms:n*1000,ended:n});
 p.externalMocks[id]={id,name:id,date,weighted:false,penalty:0,
  rows:[{subject:'S',total:10,correct:7,wrong:0,weight:1}]};
 await scheduleSave(state,driveBase);
};
window.snapshot=()=>state;
"""])

class Drive:
    mode = ''
    gate = None
    deletes = 0
    def __init__(self):
        self.files = {}
        self.seq = 0

    def put(self,meta,data):
        self.seq += 1
        key = 'f'+str(self.seq)
        self.files[key] = (dict(meta,id=key,headRevisionId='r'+key,size=str(len(data)),
            createdTime=f'2026-10-01T00:{self.seq//60:02}:{self.seq%60:02}Z'),data)
        return key

    def copies(self):
        return [k for k,(m,_) in self.files.items() if m['name']=='estudos-revisao-v1']

    async def route(self,route):
        req = route.request
        u = urlparse(req.url)
        if u.hostname=='fixture.test':
            return await route.fulfill(content_type='text/html',body='<title>Offline</title>')
        if u.hostname!='www.googleapis.com':
            return await route.abort()
        key = u.path.split('/')[-1]
        q = parse_qs(u.query)
        headers = {'Access-Control-Allow-Origin':'*'}
        async def reply(data):
            return await route.fulfill(json=data,headers=headers)
        if key=='about':
            return await reply({'user':{'permissionId':'fixture'}})
        if req.method=='POST':
            body = req.post_data_buffer
            meta = json.loads(body.split(b'\r\n\r\n')[1].split(b'\r\n')[0])
            if self.gate and meta['name']=='estudos-revisao-v1':
                gate = self.gate
                if gate.n_waiting:
                    self.gate = None
                await asyncio.wait_for(gate.wait(),8)
            return await reply({'id':self.put(meta,body.split(b'\r\n\r\n',2)[2].rsplit(b'\r\n--',1)[0])})
        if key=='files':
            return await reply({'files':[m for m,_ in self.files.values() if "'"+m['name']+"'" in q['q'][0]]})
        if key not in self.files:
            return await route.fulfill(status=404,headers=headers)
        meta,data = self.files[key]
        tag = '"'+key+'"'
        if req.method=='DELETE':
            self.deletes += 1
            if req.headers.get('if-match')!=tag or self.mode=='changed':
                return await route.fulfill(status=412,headers=headers)
            del self.files[key]
            return await route.fulfill(status=204,headers=headers)
        if 'alt' in q:
            return await route.fulfill(body=data,headers=headers)
        if u.path.startswith('/drive/v2/files/'):
            record = metadata_v2(meta, None if self.mode=='hidden' else tag)
            if self.mode=='incomplete':
                del record['labels']
            return await reply(record)
        headers['ETag'] = tag
        if self.mode!='hidden':
            headers['Access-Control-Expose-Headers']='ETag'
        return await reply(meta)

async def run():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
        drive = Drive()
        async def boot(page):
            await page.goto('https://fixture.test/')
            await page.add_script_tag(content=code)
            await page.evaluate('boot')
        async def device():
            page = await browser.new_page()
            await page.route('**/*',drive.route)
            await boot(page)
            return page
        async def sync(page):
            msg = await page.evaluate('sync()')
            assert msg.startswith('Sincronizado'),msg
        pc,phone = await device(),await device()
        await pc.evaluate('addStudy(1)')
        await sync(pc)
        await sync(phone)
        await phone.context.set_offline(True)
        await phone.evaluate('addStudy(2)')
        state = await pc.evaluate('snapshot()')
        for i in range(2,84):
            state['logs'].append(dict(id='t',time=100+i,n=10,ok=7,fresh=True))
            props = {'p':'f'+str(i-1)}
            if i>78:
                props['rotacao']='r2'
            drive.put(dict(name='estudos-revisao-v1',appProperties=props),gzip.compress(json.dumps(state).encode()))
        del drive.files['f1'][0]['appProperties']['rotacao']
        drive.mode='incomplete'
        msg = await pc.evaluate('sync()')
        assert 'Versão alterada' in msg and drive.deletes==0 and len(drive.copies())==83,msg
        drive.mode='hidden'
        msg = await pc.evaluate('sync()')
        assert 'exclusão segura' in msg and drive.deletes==0,msg
        drive.mode='changed'
        msg = await pc.evaluate('sync()')
        assert '412' in msg and len(drive.copies())==83,msg
        drive.mode=''
        await sync(pc)
        assert drive.copies()==['f'+str(i) for i in range(76,84)]
        await pc.evaluate('addStudy(3)')
        await sync(pc)
        assert 'f1' not in [f['id'] for f in await pc.evaluate('driveRotationView.files')]
        await phone.context.set_offline(False)
        await boot(phone)
        await sync(phone)
        await sync(pc)
        print('ETag oculto, HTTP 412, 78 + 5 → 8, reinício offline OK')
        await pc.evaluate('addStudy(4)')
        await phone.evaluate('addStudy(5)')
        drive.gate = asyncio.Barrier(2)
        await asyncio.gather(pc.evaluate('sync()'),phone.evaluate('sync()'))
        assert drive.gate is None and len(drive.copies())==10
        for page in [pc,phone,pc,phone]:
            await sync(page)
        a = await pc.evaluate('snapshot()')
        assert a==await phone.evaluate('snapshot()')
        assert sorted(l['time'] for l in a['logs'])==[*range(1,6),*range(102,184)]
        p = a['plans'][0]
        assert sorted(c['step'] for c in a['cards'])==list(range(1,6))
        assert sorted(s['ended'] for s in p['focusHistory'])==list(range(1,6))
        assert sorted(p['externalMocks'])==['simulado_'+str(i) for i in range(1,6)]
        assert sorted(s['day'] for s in a['reviewDays'])==[f'2026-12-0{i}' for i in range(1,6)]
        assert len(drive.copies())==8 and len(drive.files)==9
        print('Gravações simultâneas, reconciliação e repetição OK',browser.version)
        await browser.close()

asyncio.run(run())
