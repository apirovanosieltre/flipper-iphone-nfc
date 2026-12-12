/* Explicit opt-in; network-first shell only, no NFC or user data. */
const CACHE='nfc-lab-shell-v0.8-dev';
const ROOT=new URL('./',self.registration.scope).href;
const INDEX=new URL('index.html',ROOT).href;
async function validShell(response){
  return response.ok && response.type!=='opaque' && (response.headers.get('content-type')||'').includes('text/html') && (await response.clone().text()).includes('NFC WORKSPACE · v0.8-dev');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const response=await fetch(ROOT,{cache:'reload'});
  if(!await validShell(response))throw Error('Dev shell not found');
  const cache=await caches.open(CACHE);await cache.put(ROOT,response);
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
    try{
      const response=await fetch(request);
      if(await validShell(response)){const cache=await caches.open(CACHE);await cache.put(ROOT,response.clone());}
      else if(response.ok){await caches.delete(CACHE);await self.registration.unregister();}
      return response;
    }catch(error){const cached=await caches.match(ROOT,{cacheName:CACHE});if(cached)return cached;throw error;}
  })());
});
