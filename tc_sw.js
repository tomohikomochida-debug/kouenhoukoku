/* タイムカード：電波の悪い現場や事務所でもアプリが開けるように、タイムカードのページを端末に保存しておく。
   ネットにつながるときは最新版を取りに行き（3.5秒で諦める）、つながらないときは保存しておいた版を出す。
   打刻（GASへの送信）には手を出さない（送れなかった打刻は、ページの中の控えから送り直す）。
   見るのは timecard.html だけ（scope: ./timecard）。 */
const CACHE = 'timecard-v1';
const FILES = ['timecard.html', 'manifest.webmanifest', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('timecard-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const name = u.pathname.split('/').pop();
  if (name !== 'timecard.html') return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await Promise.race([fetch(e.request, { cache: 'no-store' }), new Promise((_, ng) => setTimeout(() => ng(new Error('timeout')), 3500))]);
      if (r && r.ok) await c.put('timecard.html', r.clone());
      return r;
    } catch (err) {
      return (await c.match('timecard.html')) || Response.error();
    }
  })());
});
