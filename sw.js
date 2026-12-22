// 인터넷이 되면 새 말씀을 받고, 안 되거나 느리면 저장해 둔 것을 연다.
const NAME = 'malssum-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== NAME).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function page(e) {
  const cache = await caches.open(NAME);
  const net = fetch(e.request, {cache: 'no-cache'}).then(async r => {
    if (r.ok) await cache.put('./', r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await cache.match('./');
  if (!saved) return net;
  const slow = new Promise(r => setTimeout(r, 5000, saved));
  return Promise.race([net.then(r => r.ok ? r : saved).catch(() => saved), slow]);
}

// 더한 녹음과 빈칸 목록은 늘 새것을 먼저 받는다.
async function fresh(req) {
  const cache = await caches.open(NAME);
  try {
    const r = await fetch(req);
    if (r.ok) await cache.put(req, r.clone());
    return r;
  } catch (x) {
    const saved = await cache.match(req);
    if (saved) return saved;
    throw x;
  }
}

async function asset(req) {
  const cache = await caches.open(NAME);
  const saved = await cache.match(req);
  if (saved) return saved;
  const r = await fetch(req);
  if (r.ok) await cache.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (/[?&][vt]=/.test(u.search) && u.origin === location.origin) return; // 새 버전 확인은 저장하지 않는다
  if (e.request.mode === 'navigate') return e.respondWith(page(e));
  if (u.origin === location.origin && u.pathname.endsWith('/more.bin')) return e.respondWith(fresh(e.request));
  if (u.origin === location.origin || /^fonts\.(googleapis|gstatic)\.com$/.test(u.host)) e.respondWith(asset(e.request));
});
