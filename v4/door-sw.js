/* keeps the organiser page working when the hall's signal is weak */
const C='door-v1',F=['door.html','pass.js','../lib/qrcode.js','../lib/jsQR.js','../fonts/Amiri-Regular.woff2','../fonts/Amiri-Bold.woff2','../fonts/ArefRuqaa-Regular.woff2','a/door-192.png','door.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.pathname.includes('/zafaf/'))return;
  if(!/door\.html|pass\.js|qrcode|jsQR|fonts|door-|webmanifest/.test(u.pathname))return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(C).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
