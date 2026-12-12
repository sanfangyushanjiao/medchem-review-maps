const STATIC_CACHE='medchem-static-v2';
const IMAGE_CACHE='medchem-images-v1';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  const image=/\.(?:webp|svg|jpg)$/.test(url.pathname);
  const script=/\.(?:js|css)$/.test(url.pathname)&&!url.pathname.endsWith('/sw.js');
  const page=request.mode==='navigate';
  if(!image&&!script&&!page)return;
  event.respondWith((async()=>{
    const cache=await caches.open(image?IMAGE_CACHE:STATIC_CACHE),cached=await cache.match(request);
    // Pages refresh in the background; image/script URLs are versioned.
    if(page){
      const update=fetch(request).then(async response=>{if(response.ok)await cache.put(request,response.clone());return response});
      if(cached){event.waitUntil(update.catch(()=>{}));return cached;}
      return update;
    }
    if(cached)return cached;
    const response=await fetch(request);
    if(response.ok)await cache.put(request,response.clone());
    return response;
  })());
});
