/* Nook (blank copy) offline copy. Its cache names start with nookb-, so it never touches Dana's Nook (nook-). The page and its pictures are kept here so Nook opens without internet.
   data.json is not kept here: the page keeps its own copy of it (see DATA.md).
   The page is fetched fresh when online. Change V when a picture or sticker changes.
   (sw.js 3: waits up to 12 s for the page on a slow connection before using the kept copy.) */
const V = 'nookb-1', TIMEOUT = 12000;
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'images/icon-512.png', 'images/icon.png',
  'images/ahl_kisa_painting.jpg', 'images/ahl_rope_hands.jpg', 'images/imam_sadiq_painting_emc2.jpg', 'images/imam_sadiq_shrine_emc2.jpg'];
const STICKERS = Array.from({ length: 190 }, (_, i) => 'stickers/sticker_' + String(i + 1).padStart(3, '0') + '.png');

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V);
  await Promise.all(CORE.map(u => fetch(u, { cache: 'no-cache' }).then(res => { if (!res.ok) throw new Error(u + ' ' + res.status); return c.put(u, res); })));
  await Promise.allSettled(STICKERS.map(async u => { if (!await c.match(u)) await c.add(u); })); // kept ones are not fetched again; a missing one never stops the install
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nookb-') && k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const path = url.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (path === 'data.json') return; // always from the internet; the page keeps its own copy
  const page = r.mode === 'navigate' || path === '' || path === 'index.html' || path === 'manifest.webmanifest';
  e.respondWith(page ? fresh(r, path) : kept(r));
});

async function fresh(r, path) {        // the page: newest from the internet, the kept copy when offline or slow
  const c = await caches.open(V), key = path === 'manifest.webmanifest' ? 'manifest.webmanifest' : 'index.html';
  try {
    const res = await Promise.race([fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }), new Promise((_, no) => setTimeout(() => no(new Error('slow')), TIMEOUT))]); // no-cache: ask GitHub every time, never an old browser copy
    if (res.ok) await c.put(key, res.clone());
    return res;
  } catch {
    return (await c.match(key)) || (await c.match('./')) || Response.error();
  }
}

async function kept(r) {               // pictures: the kept copy first, else the internet (and keep it)
  const c = await caches.open(V), hit = await c.match(r, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) c.put(r, res.clone());
  return res;
}
