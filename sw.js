/* Offline-first application shell. Never cache personal files or BLE data. */
const CACHE='nfc-lab-shell-offline-r1';
const MARKER='<meta name="flipper-offline-release" content="r1">';
const ROOT=new URL('./',self.registration.scope).href;
const INDEX=new URL('index.html',ROOT).href;
async function validShell(response){
  return response.ok && response.type!=='opaque' && (response.headers.get('content-type')||'').includes('text/html') && (await response.clone().text()).includes(MARKER);
}
async function refreshShell(){
  const response=await fetch(ROOT,{cache:'no-store'});
  if(!await validShell(response))throw Error('Interfaccia non valida o versione diversa');
  const cache=await caches.open(CACHE);
  await cache.put(ROOT,response);
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  await refreshShell();
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('nfc-lab-shell-')&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,u=new URL(request.url);
  if(request.method!=='GET'||request.mode!=='navigate'||![ROOT,INDEX].includes(u.origin+u.pathname))return;
  event.respondWith((async()=>{
    // Cache lookup first: ordinary navigations need no application network request.
    const cached=await caches.match(ROOT,{cacheName:CACHE});
    if(cached)return cached;
    // Do not recreate a removed cache while an unregistered worker still controls a tab.
    return fetch(request);
  })());
});
self.addEventListener('message',event=>{
  if(event.data?.type!=='FLIPPER_REFRESH_SHELL'||!event.ports?.[0])return;
  const port=event.ports[0];
  event.waitUntil((async()=>{
    try{await refreshShell();port.postMessage({ok:true});}
    catch(e){port.postMessage({ok:false,error:String(e?.message||e)});}
  })());
});
