// Service worker: the whole app is precached at install, so it opens instantly and works offline.
// A new version installs in the background and WAITS; the page offers «حدّث الآن» and only then switches.
const VERSION=__VERSION__,CACHE='rafiq-hifz-'+VERSION,FILES=__PRECACHE__;
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('rafiq-hifz-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{
  const rq=e.request;
  if(rq.method!=='GET')return;
  const url=new URL(rq.url);
  if(url.origin!==self.location.origin)return;                 // recitations etc. go straight to the network
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    // any page navigation is answered with the app shell
    const hit=await cache.match(rq.mode==='navigate'?'./':rq,{ignoreSearch:rq.mode==='navigate'});
    if(hit)return hit;
    try{return await fetch(rq);}catch(err){return (await cache.match('./'))||Response.error();}
  })());
});
