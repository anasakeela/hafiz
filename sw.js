/* مصحف الحافظ — يحفظ الموقع وبياناته وتلاواته المنزّلة في جهاز الزائر ليعمل دون إنترنت */
const SHELL_C = 'mushaf-shell-4', DATA_C = 'mushaf-data', AUDIO_C = 'mushaf-audio';
const KEEP = [SHELL_C, DATA_C, AUDIO_C];
const SHELL = ['./', 'index.html', 'sources.html', 'assets/style.css', 'assets/app.css', 'assets/app.js', 'manifest.webmanifest', 'img/icons/icon-192.png', 'img/icons/icon.svg'];
const AUDIO_HOSTS = ['everyayah.com', 'cdn.islamic.network'];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(SHELL_C).then((c) => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.includes(k) && k.startsWith('mushaf-')).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

/* التلاوة المنزّلة: تُقدَّم من الجهاز، مع دعم طلب جزء من الملف (يحتاجه سفاري) */
async function fromAudioCache(req) {
  const hit = await (await caches.open(AUDIO_C)).match(req.url);
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = m[1] ? +m[1] : 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (AUDIO_HOSTS.includes(u.hostname) && u.pathname.endsWith('.mp3')) { e.respondWith(fromAudioCache(e.request)); return; }
  if (u.origin !== location.origin) return;
  if (/\/(fonts|data|img)\//.test(u.pathname)) {
    // الخطوط والبيانات لا تتغير: من الجهاز أولاً
    e.respondWith(caches.open(DATA_C).then(async (c) => {
      const hit = await c.match(u.origin + u.pathname);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(u.origin + u.pathname, r.clone());
      return r;
    }));
    return;
  }
  // واجهة الموقع: من الإنترنت إن وُجد لتصل التحديثات، وإلا من الجهاز
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(SHELL_C).then((c) => c.put(u.origin + u.pathname, cp)); }
    return r;
  }).catch(async () => (await caches.match(u.origin + u.pathname)) || (await caches.match(new URL('index.html', location.href).href))));
});
