import os, sys
import gzip,json
from copy import deepcopy
from datetime import datetime,timedelta,timezone
from email import policy
from email.parser import BytesParser
from pathlib import Path
from urllib.parse import urlparse,parse_qs,unquote
from playwright.sync_api import sync_playwright
app=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(app/'tests'))
from drive_v2_fixture import metadata_v2
modern="const driveRetentionAPI=" in (app/'index.html').read_text()
origin='http://127.0.0.1:8766'
files={};data={};ops=[];counter=0;break_index=False
def encode(o):return gzip.compress(json.dumps(o,ensure_ascii=False,separators=(',',':')).encode())
def add(i,value,props,days=0,name='estudos-revisao-v1'):
 stamp=(datetime.now(timezone.utc)-timedelta(days=days,minutes=2)).isoformat()
 f=dict(id=i,createdTime=stamp,name=name,appProperties=props,headRevisionId='rev1',trashed=False,size=str(len(encode(value))))
 files[i]=f;data[i]=value
def match_safe_patch(body):
 props=json.loads(body)["appProperties"];return props.get("ponte")=="1" and props.get("q") in files
def route(r):
 global counter
 req=r.request
 if req.url.startswith(origin+'/'):
  path=app/(urlparse(req.url).path.lstrip('/') or 'index.html')
  if path.name=='index.html':
   if 'legado' in parse_qs(urlparse(req.url).query):return r.fulfill(path=os.environ.get('ESTUDOS_LEGACY_HTML','/tmp/estudos-browser-antigo.html'))
   s=path.read_text().replace("const driveRotationMode='candidate'","const driveRotationMode='active'")
   return r.fulfill(body=s,content_type='text/html; charset=utf-8')
  return r.fulfill(path=str(path)) if path.is_file() else r.abort()
 u=urlparse(req.url);q=parse_qs(u.query)
 if u.hostname!='www.googleapis.com':return r.abort()
 if u.path.endswith('/about'):return r.fulfill(json={'user':{'permissionId':'teste-conta-unica'}})
 if req.method=='POST':
  raw=('Content-Type: '+req.headers['content-type']+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+req.post_data_buffer
  segments=list(BytesParser(policy=policy.default).parsebytes(raw).iter_parts())
  meta=json.loads(segments[0].get_payload(decode=True)); payload=json.loads(gzip.decompress(segments[1].get_payload(decode=True)))
  counter+=1;i='adicionado_'+str(counter)
  add(i,payload,meta.get('appProperties',{}),name=meta['name']);ops.append(('POST',i,meta['name']))
  return r.fulfill(json={'id':i})
 if u.path.endswith('/files'):
  qry=q.get('q',[''])[0];name=qry.rsplit("'",2)[1]
  return r.fulfill(json={'files':[f for f in files.values() if f['name']==name]})
 i=unquote(u.path.split('/')[-1]);f=files.get(i)
 if not f:return r.fulfill(status=404,json={'error':'not found'})
 if req.method=='PATCH':
  assert f['appProperties'].get('rotacao')=='r1' and match_safe_patch(req.post_data)
  f['appProperties']=json.loads(req.post_data)['appProperties']
  ops.append(('PATCH',i,f['name']))
  return r.fulfill(json=f)
 if req.method=='DELETE':
  if modern:
   assert u.path.startswith('/drive/v2/files/') and req.headers.get('if-match')=='"'+i+'"'
   assert f['name']=='estudos-indice-rotacao-r1' or len([v for v in files.values() if v['name']==f['name']])>8
  else:
   assert f['name']=='estudos-indice-rotacao-r1' or f['appProperties'].get('rotacao')=='r1',f
  ops.append(('DELETE',i,f['name']));del files[i];del data[i]
  return r.fulfill(status=204)
 if q.get('alt')==['media']:
  o=data[i]
  if break_index and f['name']=='estudos-indice-rotacao-r1':o={'bad':True}
  return r.fulfill(body=encode(o),content_type='application/gzip')
 if u.path.startswith('/drive/v2/files/'):return r.fulfill(json=metadata_v2(f,'"'+i+'"'))
 return r.fulfill(json=f,headers={'etag':'"r1"'})
def page(b,legacy=False):
 c=b.new_context(service_workers='block');c.route('**/*',route);p=c.new_page();p.on('pageerror',lambda e:print('error',e))
 p.goto(origin+('/?legado=1' if legacy else '/'));p.wait_for_function("typeof storageMode!=='undefined' && storageMode==='IndexedDB'")
 return p
def sync(p,snapshot,base):
 return p.evaluate("""async ([s,base])=>{
  state=validate(s);await scheduleSave(state,base);await studyQueue;driveToken='synthetic-token';
  driveRotationLast=0;await driveSync();await studyQueue;
  return {message:driveMessage,base:driveBase,logs:state.logs.length,step:state.cards[0].step};
 }""",[snapshot,base])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 a=page(b);other=page(b)
 base=a.evaluate("""()=>{
 const t={id:'x1',name:'Teste',group:'Matéria',subject:'Matéria',source:'Teste',inc:null};
 return {topics:[t],plans:[{name:'Receita',ref:'Teste',ids:[t.id],weights:{Matéria:1},own:true}],active:0,logs:[],reviewDays:[],cards:Array.from({length:1200},(_,i)=>({id:t.id,q:'Questão '+i,a:'Resposta para '+i,due:0,step:0}))}
 }""")
 original={}
 for i in range(15):
  s=deepcopy(base);s['cards'][0]['step']=i
  if i:s['logs']=[dict(id='x1',n=1,ok=1,fresh=True,time=10+i)]
  original['r'+str(i)]=s
  props={'p':'r'+str(i-1)} if i else {}
  if i>=3:props['rotacao']='r1'
  add('r'+str(i),s,props,days=15-i)
 old=deepcopy(original['r4']);old['cards'][1]['step']=17
 for _ in range(2):print('synced',sync(a,original['r14'],'r14'))
 live=[f for f in files.values() if f['name']=='estudos-revisao-v1' and f['appProperties'].get('rotacao')=='r1']
 print('kept',len(live),'ops',ops)
 if modern:
  assert len([f for f in files.values() if f['name']=='estudos-revisao-v1'])==8
  assert all('r'+str(i) in files for i in range(8,15))
 else:
  assert len(live)==7
  assert all(i in files for i in ['r0','r1','r2'])
 assert 'r4' not in files
 live_physical=[f for f in files.values() if f['name']=='estudos-revisao-v1']
 used={f['appProperties'].get(k) for k in ('p','q') for f in live_physical}
 assert len([f for f in live_physical if f['id'] not in used])==1
 legacy=page(b,legacy=True);before=len(ops)
 held=sync(legacy,old,'r4')
 assert 'Sincronizado' not in held['message'] and len(ops)==before
 assert legacy.evaluate('state.cards[1].step')==17
 legacy.goto(origin+'/')
 legacy.wait_for_function("typeof storageMode!=='undefined' && storageMode==='IndexedDB'")
 assert legacy.evaluate('state.cards[1].step')==17
 if modern:
  # r3 must refuse to guess a missing ancestor. Restore a verified offline
  # snapshot of the original base, as kept by a migration-capable client.
  blocked=sync(legacy,old,'r4')
  assert 'Sincronizado' not in blocked['message'] and len(ops)==before
  assert legacy.evaluate('state.cards[1].step')==17
  legacy=other
  legacy.evaluate('''async ([snapshot,local])=>{
   state=validate(local);await scheduleSave(state,'r4');await studyQueue;
   driveToken='synthetic-token';const w=openDriveWorker();
   try{await storeOfflineDriveBase(await makeOfflineDriveBase('r4',await driveOfflineAccount(driveToken),snapshot,w),driveToken)}finally{w.close()}
  }''',[original['r4'],old])
 end=sync(legacy,old,'r4')
 other=legacy
 print('offline reconciled',end)
 assert 'Sincronizado' in end['message']
 assert other.evaluate('state.cards[1].step')==17
 assert other.evaluate('state.cards[0].step')==14
 assert 'r4' not in files
 assert sum(f['name']=='estudos-indice-rotacao-r1' for f in files.values())<=1
 print('Fluxo de rotação verificado em Chromium com Drive simulado.')
