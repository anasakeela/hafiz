/* مصحف الحافظ — يحفظ الموقع وبياناته في جهاز الزائر ليعمل دون إنترنت */
const C = 'mushaf-v3';
const SHELL = ['./', 'index.html', 'sources.html', 'assets/style.css', 'assets/app.css', 'assets/app.js', 'manifest.webmanifest',
  'data/meta.json', 'fonts/QCF4_QBSML.woff2', 'fonts/uthmanic_hafs_v22.woff2', 'img/icons/icon-192.png', 'img/icons/icon.svg'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(fonts|data|img)\//.test(u.pathname)) {
    // الخطوط والبيانات لا تتغير: من الجهاز أولاً
    e.respondWith(caches.open(C).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  // واجهة الموقع: من الإنترنت إن وُجد لتصل التحديثات، وإلا من الجهاز
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) caches.open(C).then((c) => c.put(e.request, r.clone()));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((h) => h || caches.match('index.html'))));
});
