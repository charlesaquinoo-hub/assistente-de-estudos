// Cache only the local app shell. Never cache Drive, Gemini, authentication or personal records.
const VERSION='assistente-estudos-shell-20261231-week-canonical1';
const scope=new URL(self.registration.scope),shell=new URL('index.html',scope).href;
const assets=['mentor.js?v=20261231-week-canonical1','study-review.js?v=20261231-week-canonical1','exam-programmatic-parser.js?v=estabilizacao-20261201','missions.js?v=20261202','simulados.js?v=20261228-lote1','simulados-anexos.js?v=20261205','rotacao-drive.js?v=20261220-r3','missions.css?v=20261202','manifest.webmanifest?v=farol1','icon-192.png?v=farol1','icon-512.png?v=farol1'].map(url=>new URL(url,scope).href);
const htmlResponse=text=>new Response(text,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch(shell+'?shell=20261231-week-canonical1',{cache:'no-store',credentials:'same-origin'});
  if(!response.ok||response.redirected||!(response.headers.get('content-type')||'').includes('text/html'))throw new Error('Shell inválido');
  const text=await response.text();if(!text.includes('mentor.js?v=20261231-week-canonical1')||!text.includes('/rpc/mentor_sync94')||!text.includes('mentor-session-incremental-v6')||!text.includes('personalRelease')||!text.includes('assistente-estudos-v1')||!text.includes('function priorityConfig')||!text.includes("syncBuild='20261231-week-canonical1'"))throw new Error('Shell incompleto');
  const cache=await caches.open(VERSION);
  // addAll is atomic. The old active cache stays untouched even if one asset fails.
  await cache.addAll(assets.map(url=>new Request(url,{cache:'reload',credentials:'same-origin'})));
  await cache.put(shell,htmlResponse(text));
  // No unconditional skipWaiting: an idle, single in-scope client must request it.
})()));
// The waiting worker has an installed, validated shell before it can receive this request.
// Only a cooperative window may ask; an older/open second window vetoes activation.
self.addEventListener('message',event=>{
 const data=event.data,port=event.ports?.[0],source=event.source;
 if(!port||!source?.id||data?.protocol!==1)return;
 if(data.type==='SHELL_VERSION'){port.postMessage({version:VERSION});return}
 if(data.type!=='SKIP_WAITING'||data.version!==VERSION)return;
 event.waitUntil((async()=>{
  try{
   const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>c.url.startsWith(scope.href));
   if(windows.length!==1||windows[0].id!==source.id||windows[0].visibilityState!=='visible'){
    port.postMessage({ok:false,reason:'other-window'});return
   }
   const cache=await caches.open(VERSION);
   if(!await cache.match(shell,{ignoreVary:true})){port.postMessage({ok:false,reason:'shell'});return}
   // Replies are diagnostic protocol only. No history, tokens or study metadata.
   await self.skipWaiting();
   port.postMessage({ok:true})
  }catch{try{port.postMessage({ok:false,reason:'activation'})}catch{}}
 })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('assistente-estudos-shell-')&&key!==VERSION)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==scope.origin||!url.href.startsWith(scope.href))return;
  if(req.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)){
    event.respondWith((async()=>{try{const response=await fetch(req,{cache:'no-store'});if(response.ok)return htmlResponse(await response.text());return response}catch(e){const cache=await caches.open(VERSION);return await cache.match(shell,{ignoreVary:true})||Response.error()}})());
  }
  if(assets.includes(url.href))event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const found=await cache.match(url.href,{ignoreVary:true});
    return found||fetch(req);
  })());
});
