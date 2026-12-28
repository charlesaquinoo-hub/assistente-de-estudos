"""Run with Python + playwright + chromium. Point OLD_APP at a checkout of main before migration."""
from drive_v2_fixture import metadata_v2
import gzip, json, os, shutil
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
old = Path(os.environ.get('OLD_APP', root))
files, payloads = {}, {}
origin = 'https://estudos.test/'
def save(meta, data):
    i = len(payloads)+1
    key = f'f{i}'
    payloads[key] = data
    files[key] = dict(meta, id=key, headRevisionId=f'r{i}', size=str(len(data)),
                      createdTime=f'2026-12-01T00:{i//60:02}:{i%60:02}Z')
    return key

def api(route):
    req = route.request
    url = urlsplit(req.url)
    key = url.path.split('/')[-1]
    query = parse_qs(url.query)
    assert req.headers.get('authorization') == 'Bearer teste'
    if key == 'about':
        return route.fulfill(json={'user':{'permissionId':'teste'}})
    if req.method == 'POST':
        meta,body = req.post_data_buffer.split(b'\r\n\r\n',2)[1:]
        obj = json.loads(meta.split(b'\r\n')[0])
        assert obj['parents'] == ['appDataFolder']
        data = body.rsplit(b'\r\n--',1)[0]
        gzip.decompress(data)
        return route.fulfill(json={'id': save(obj,data)})
    if key == 'files':
        rows = [v for v in files.values() if "'"+v['name']+"'" in query['q'][0]]
        start = int(query.get('pageToken',['0'])[0])
        page = dict(files=rows[start:start+40])
        if start+40<len(rows):
            page['nextPageToken'] = str(start+40)
        return route.fulfill(json=page)
    if key not in files:
        return route.fulfill(status=404)
    tag = '"'+key+'"'
    if req.method == 'DELETE':
        if req.headers.get('if-match') != tag: return route.fulfill(status=412)
        del files[key]
        return route.fulfill(status=204)
    if 'alt' in query:
        return route.fulfill(body=payloads[key])
    if url.path.startswith('/drive/v2/files/'):
        return route.fulfill(json=metadata_v2(files[key],tag))
    return route.fulfill(json=files[key], headers={'etag':tag,'Access-Control-Expose-Headers':'ETag'})

def open_app(ctx, path):
    page = ctx.new_page()
    def handle(route):
        url = route.request.url
        if url.startswith(origin):
            name = urlsplit(url).path[1:] or 'index.html'
            if '/' not in name and (path/name).is_file():
                return route.fulfill(path=path/name)
        if url.startswith('https://www.googleapis.com/'):
            return api(route)
        return route.abort()
    page.route('**/*', handle)
    page.on('pageerror', lambda e: print('page error',e))
    page.goto(origin,wait_until="domcontentloaded",timeout=8000)
    page.wait_for_function("typeof studyDB!=='undefined' && studyDB && storageMode==='IndexedDB' && !storageBlocked",timeout=5000)
    return page

def sync(page):
    msg = page.evaluate("""async()=>{await studyQueue;driveToken='teste';await driveSync();
        clearTimeout(driveClock);return driveHistoryMeasure?.error||driveMessage}""")
    assert msg.startswith('Sincronizado'),msg

def edit(page,n):
    page.evaluate("""async n=>{
      const p=state.plans[0], id='simulado'+n;
      (p.externalMocks??={})[id]={id,name:id,date:'2026-12-01',weighted:false,penalty:0,
        rows:[{subject:'G',total:10,correct:7,wrong:0,weight:1}]};
      (p.focusHistory??=[]).push({id:'t',ended:n,ms:10000});
      (state.reviewDays??=[]).push({id:'t',day:'2026-12-0'+n});
      state.cards[n].step=n;state.cards[n].due=100+n;
      state.logs.push({id:'t',time:n,n:10,ok:7,fresh:true});
      await scheduleSave(validate(state));
    }""",n)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
    a,b = [browser.new_context(service_workers='block') for _ in range(2)]
    phone=open_app(a,old)
    phone.evaluate("""async()=>{
      state.topics=[{id:'t',name:'Tema',group:'G',subject:'S',source:'F',inc:null}];
      state.plans=[{name:'A',ref:'A',ids:['t'],own:true,weights:{}}];
      state.cards=Array.from({length:10000},(_,i)=>({id:'t',q:'q'+i,a:'a'+i,due:0,step:0}));
      await scheduleSave(validate(state));
    }""")
    sync(phone)
    a.set_offline(True)
    edit(phone,1)
    phone.close()
    history=json.loads(gzip.decompress(payloads['f1']))
    for i in range(2,84):
        history['logs'].append(dict(id='t',time=100+i,n=10,ok=7,fresh=True))
        save(dict(name=files['f1']['name'],appProperties={'p':'f'+str(i-1)}),
             gzip.compress(json.dumps(history).encode(),compresslevel=1))
    pc=open_app(b,root)
    sync(pc)
    assert list(files)[:8]==['f'+str(i) for i in range(76,84)] and len(files)==9
    edit(pc,2)
    sync(pc)
    a.set_offline(False)
    phone=open_app(a,root)
    assert phone.evaluate('driveBase')=='f1'
    sync(phone)
    sync(pc)
    count=len(payloads)
    sync(phone)
    sync(pc)
    assert count==len(payloads) and len(files)==9
    current=pc.evaluate('state')
    assert phone.evaluate('state')==current
    assert json.loads(gzip.decompress(payloads[pc.evaluate('driveBase')]))==current
    assert sorted(l['time'] for l in current['logs'])==[1,2,*range(102,184)]
    assert len(current['cards'])==10000
    for i,c in enumerate(current['cards']):
        assert c==dict(id='t',q=f'q{i}',a=f'a{i}',step=i if i in (1,2) else 0,due=100+i if i in (1,2) else 0)
    p=current['plans'][0]
    assert sorted(p['externalMocks'])==['simulado1','simulado2']
    assert sorted(r['ended'] for r in p['focusHistory'])==[1,2]
    assert sorted(r['day'] for r in current['reviewDays'])==['2026-12-01','2026-12-02']
    print('OK Chromium',browser.version, 'old app:',old!=root,'83 -> 8, 10000 cards, 84 logs, 2 mocks, reviews and focus')
    browser.close()
