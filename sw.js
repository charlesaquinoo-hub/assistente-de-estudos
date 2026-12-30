// Cache only the local app shell. Never cache Drive, Gemini, authentication or personal records.
const VERSION='assistente-estudos-shell-20261230-loop2';
const scope=new URL(self.registration.scope),shell=new URL('index.html',scope).href;
const assets=['mentor.js?v=20261228-convergencia1','study-review.js?v=20261228-semana1','exam-programmatic-parser.js?v=estabilizacao-20261201','missions.js?v=20261202','simulados.js?v=20261228-lote1','simulados-anexos.js?v=20261205','rotacao-drive.js?v=20261220-r3','missions.css?v=20261202','manifest.webmanifest?v=farol1','icon-192.png?v=farol1','icon-512.png?v=farol1'].map(url=>new URL(url,scope).href);
const patchLoop=html=>html.replace('return}status(msg)}','return new Error(msg)}status(msg);return new Error(msg)}').replace(/status\((['"])Correções declaradas.*?\1\);/,m=>'pendingAgain('+m.slice(7)).replace('</html>','<small id="appVersion">v2026-12-30-loop2</small></html>');
const htmlResponse=text=>new Response(text,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch(shell+'?shell=20261230-loop2',{cache:'no-store',credentials:'same-origin'});
  if(!response.ok||response.redirected||!(response.headers.get('content-type')||'').includes('text/html'))throw new Error('Shell inválido');
  const text=patchLoop(await response.text());if(!text.includes('mentor.js?v=20261228-convergencia1')||!text.includes('/rpc/mentor_sync94')||!text.includes('mentor-session-incremental-v6')||!text.includes('personalRelease')||!text.includes('assistente-estudos-v1')||!text.includes('function priorityConfig')||!text.includes('v2026-12-30-loop2'))throw new Error('Shell incompleto');
  const cache=await caches.open(VERSION);await cache.put(shell,htmlResponse(text));await cache.addAll(assets.map(url=>new Request(url,{cache:'reload',credentials:'same-origin'})));
  // Do not force a refresh of an open study session; activation on closing older tabs.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith('assistente-estudos-shell-')&&key!==VERSION)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==scope.origin||!url.href.startsWith(scope.href))return;
  if(req.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL(shell).pathname)){
    event.respondWith((async()=>{try{const response=await fetch(req,{cache:'no-store'});if(response.ok)return htmlResponse(patchLoop(await response.text()));return response}catch(e){const cache=await caches.open(VERSION);return await cache.match(shell,{ignoreVary:true})||Response.error()}})());
  }
  if(assets.includes(url.href))event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    const found=await cache.match(url.href,{ignoreVary:true});
    return found||fetch(req);
  })());
});
