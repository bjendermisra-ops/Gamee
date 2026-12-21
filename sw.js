'use strict';
const VERSION = 2026122101;
const SCOPE = self.registration.scope;
const PREFIX = 'rabbit-adventure-' + SCOPE + '-v';
const CACHE = PREFIX + VERSION;
const LEGACY_PREFIX = 'c3offline-' + SCOPE + '-v';
const offlineChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('offline') : null;
const broadcast = type => { if (offlineChannel) offlineChannel.postMessage({type}); };
const absolute = file => new URL(file, SCOPE).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Activate only when the complete release is available offline.
    broadcast('downloading');
    const response = await fetch(absolute('offline.json'), {cache:'no-store'});
    if (!response.ok) throw new Error('Offline manifest unavailable');
    const manifest = await response.json();
    if (manifest.version !== VERSION) throw new Error('Release version mismatch');
    const urls = [...new Set(['./','index.html','game.html','offline.json',...manifest.fileList])].map(absolute);
    const cache = await caches.open(CACHE);
    try {
      for (let i=0;i<urls.length;i+=8) {
        await Promise.all(urls.slice(i,i+8).map(async url => {
          const res = await fetch(url,{cache:'reload'});
          if (!res.ok) throw new Error('Offline asset unavailable: '+url);
          await cache.put(url,res);
        }));
      }
    } catch (err) {
      await caches.delete(CACHE);
      throw err;
    }
    broadcast('offline-ready');
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name !== CACHE && (name.startsWith(PREFIX) || name.startsWith(LEGACY_PREFIX))) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function rangedResponse(response, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return response;
  const blob = await response.blob();
  const total = blob.size;
  const start = match[1] ? Number(match[1]) : Math.max(0,total-Number(match[2]));
  const end = match[1] && match[2] ? Math.min(total-1,Number(match[2])) : total-1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start<0 || end<start || start>=total) {
    return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  }
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+total);
  headers.set('Content-Length',String(end-start+1));
  headers.set('Accept-Ranges','bytes');
  return new Response(blob.slice(start,end+1),{status:206,headers});
}
self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(SCOPE)||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith((async () => {
    const cache=await caches.open(CACHE);
    // Query parameters are player configuration; they must not require a new offline copy.
    const cached=await cache.match(request,{ignoreSearch:true});
    if(cached){
      const range=request.headers.get('Range');
      return range ? rangedResponse(cached,range) : cached;
    }
    try{return await fetch(request);}
    catch(err){
      if(request.mode==='navigate'){
        const fallback=await cache.match(absolute('index.html'));
        if(fallback)return fallback;
      }
      throw err;
    }
  })());
});
