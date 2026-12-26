// Sammy Cycles, offline. Written into the build by tools/offline.ts, which fills in the two lists.
const VERSION = '__VERSION__';
const CORE = __CORE__;
const EXTRA = __EXTRA__;
const CACHE = `sammy-cycles-${VERSION}`;
const HOME = new URL('./', self.registration.scope).href;
// Servers disagree about headers; the file is the file.
const ANY = { ignoreSearch: true, ignoreVary: true };

// The game itself is needed before anything else. Music can follow while Sammy is already riding.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sammy-cycles-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page asks for the rest once it is up and running.
let filling = false;
self.addEventListener('message', (e) => {
  if (e.data !== 'fill' || filling) return;
  filling = true;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const queue = [...EXTRA];
    const work = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        // Asks the server whether the browser's own copy is still the right one.
        if (!(await c.match(f, ANY))) await c.add(new Request(f, { cache: 'no-cache' })).catch(() => {});
      }
    };
    await Promise.all([work(), work(), work()]);
    filling = false;
    for (const w of await self.clients.matchAll()) w.postMessage('offline-ready');
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return;
  e.respondWith((async () => {
    // A store that is broken or full must not stand between the page and the network.
    const c = await caches.open(CACHE).catch(() => null);
    const hit = await c?.match(request.mode === 'navigate' ? './' : request, ANY).catch(() => null);
    if (hit) return hit;
    const fresh = await fetch(request);
    if (c && fresh.ok && fresh.type === 'basic') void c.put(request, fresh.clone()).catch(() => {});
    return fresh;
  })());
});
