const CACHE='campus-route-shell-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['/uog-emblem.jpg','/manifest.webmanifest']))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||e.request.url.includes('/api/'))return; if(new URL(e.request.url).pathname==='/uog-emblem.jpg')e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
