/* 社内アプリ：一度開いたアプリを端末に控えておき、次からは電波を待たずにすぐ開く。
   ・開くとき  ：控えをすぐ出す（圏外でも開く）→ 裏で新しい版があるか確かめ、あれば控えを入れかえる（次に開いたときから新しい版）
   ・控えるもの：下の PAGES（よく使うアプリ）と PARTS（その部品）だけ。ほかのページ・Google への送信や読み取りには手を出さない
   ・すぐ新しい版を見たいとき：URLの後ろに ?数字（例：?123）を付けて開くと、控えを使わずに取りに行く
   ・アプリを増やすとき：PAGES に1つ足す。このファイルを直したら tc_sw.js の ?v= の数字も1つ増やす
   ・やめたいとき：このファイルと tc_sw.js の中身を「self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));」に入れかえる */
const CACHE = 'app-shell-v1';
const PAGES = ['index', 'timecard', 'nippou_app', 'zaizai', 'alcohol_app', '現場調査入力'];
const PARTS = ['lib/app_base.js', 'lib/shiji_pick.js', 'lib/tc_today.js', 'lib/exceljs.min.js', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png'];
const BASE = new URL('./', self.location.href).href;
const WAIT = 60000;   // 裏で新しい版を取りに行くとき、あきらめるまで

/* この URL は控える対象か。対象でなければ null（手を出さない） */
function target(u) {
  if (!u.href.startsWith(BASE)) return null;
  let p; try { p = decodeURIComponent(u.pathname.slice(new URL(BASE).pathname.length)); } catch (e) { return null; }
  if (PARTS.includes(p)) return { id: p, page: false };
  const n = p === '' ? 'index' : p.replace(/\.html$/, '');
  return PAGES.includes(n) ? { id: n, page: true } : null;
}
const keyOf = x => BASE + '__shell/' + encodeURIComponent(x.id);
const urlOf = x => BASE + (x.page ? encodeURIComponent(x.id) + '.html' : x.id);
const open = () => caches.open(CACHE);
const saved = async x => (await open()).match(keyOf(x));

/* 受け取ったものを控えの形にする。途中で切れたページ・ちがうページは控えない（null を返す） */
async function pack(x, r, q) {
  if (!r || r.status !== 200 || (r.type !== 'basic' && r.type !== 'default')) return null;
  const b = await r.arrayBuffer(); if (!b.byteLength) return null;
  const type = r.headers.get('Content-Type') || '';
  if (x.page && (!/html/.test(type) || !/<\/html>\s*$/i.test(new TextDecoder().decode(b.slice(-400))))) return null;
  if (!x.page && /html/.test(type)) return null;
  return new Response(b, { status: 200, headers: { 'Content-Type': type, 'X-Tag': r.headers.get('ETag') || '', 'X-Q': q || '' } });
}
async function same(a, b) {
  const ta = a.headers.get('X-Tag'), tb = b.headers.get('X-Tag'); if (ta && ta === tb) return true;
  const [x, y] = await Promise.all([a.clone().arrayBuffer(), b.clone().arrayBuffer()]); if (x.byteLength !== y.byteLength) return false;
  const p = new Uint8Array(x), q = new Uint8Array(y); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; return true;
}
async function tell(x, type) {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) { const t = target(new URL(c.url)); if (t && t.id === x.id) c.postMessage({ type, id: x.id }); }
}

/* 裏で新しい版があるか確かめる（同じものを同時に2回は取りに行かない） */
const doing = new Map();
function renew(x) {
  if (!doing.has(x.id)) doing.set(x.id, renew1(x).catch(() => null).then(() => { doing.delete(x.id); }));
  return doing.get(x.id);
}
async function renew1(x) {
  const c = await open(), k = keyOf(x), old = await c.match(k), ac = new AbortController(), tm = setTimeout(() => ac.abort(), WAIT);
  let r;
  try {
    r = await fetch(urlOf(x), { cache: 'no-cache', credentials: 'same-origin', signal: ac.signal });
    if (old && (r.status === 404 || r.status === 410)) {   // ページがなくなった：3回続けて「ない」なら控えも消す（一時的な不調では消さない）
      const n = Number(old.headers.get('X-Gone') || 0) + 1; if (n >= 3) { await c.delete(k); return; }
      const h = new Headers(old.headers); h.set('X-Gone', String(n)); await c.put(k, new Response(await old.arrayBuffer(), { status: 200, headers: h })); return;
    }
    const nw = await pack(x, r, old ? old.headers.get('X-Q') : x.ver); if (!nw) return;
    const eq = !!old && await same(old, nw); if (eq && !old.headers.get('X-Gone')) return;
    await c.put(k, nw); if (old && !eq && x.page) await tell(x, 'app-new');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    // ログインが必要な場所に移したあと、ログインの期限が切れると「別のサイトへ回される」ので取りに行けない。圏外と見分けて知らせる
    if (!r && old && x.page) { try { const p = await fetch(urlOf(x), { redirect: 'manual', cache: 'no-store', credentials: 'same-origin' }); if (p.type === 'opaqueredirect') await tell(x, 'app-login'); } catch (er) {} }
  } finally { clearTimeout(tm); }
}

/* 控えを使わずに取りに行く（はじめて開くとき・URLに ?数字 を付けたとき）。つながらなければ控えを出す */
async function fromNet(q, x, hit, ver) {
  try {
    const r = await fetch(q);
    if (r.ok && !r.redirected) { const w = await pack(x, r.clone(), ver); if (w) await (await open()).put(keyOf(x), w); }
    if (r.status >= 500 && hit) return hit;
    return r;
  } catch (e) { return hit || (x.page ? noPage() : Response.error()); }
}
const noPage = () => new Response('<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>つながりません</title><body style="font-family:sans-serif;background:#F6F5F0;color:#22231F;padding:48px 20px;text-align:center;line-height:1.8"><p style="font-size:18px;font-weight:700">電波が届かないため、開けませんでした</p><p>このアプリは、まだこの端末に控えがありません。<br>一度電波のある所で開くと、次からは圏外でも開きます。</p><p><button onclick="location.reload()" style="font-size:17px;padding:14px 28px;border:0;border-radius:10px;background:#214A37;color:#fff">もう一度開く</button></p></body></html>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

self.addEventListener('install', e => { e.waitUntil((self.PRELOAD ? renew({ id: self.PRELOAD, page: true }) : Promise.resolve()).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('app-shell-') && k !== CACHE) await caches.delete(k);
  if (self.PRELOAD === 'timecard') {   // 前の仕組みの控えを引きつぐ（圏外で切りかわっても開けるように）
    const x = { id: 'timecard', page: true }, o = await caches.open('timecard-v1'), m = await o.match('timecard.html');
    if (m && !(await saved(x))) { const w = await pack(x, new Response(await m.arrayBuffer(), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })); if (w) await (await open()).put(keyOf(x), w); }
    await caches.delete('timecard-v1');
  }
  await self.clients.claim();
})()); });
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range')) return;
  const u = new URL(q.url), x = target(u); if (!x) return;
  if (x.page && q.mode !== 'navigate') return;
  const ver = x.page ? '' : u.search;   // 部品は ?v= の数字が変わったら取り直す
  const force = x.page && (/^\?(v=)?\d+$/.test(u.search) || u.searchParams.has('fresh'));
  const hitP = saved(x).catch(() => null), use = h => h && !force && (x.page || h.headers.get('X-Q') === ver);
  e.respondWith(hitP.then(h => use(h) ? h : fromNet(q, x, h, ver)));
  e.waitUntil(hitP.then(h => use(h) && (x.page || !ver) ? renew(x) : null));
});
/* アプリの側から「先に控えておいて」と頼まれたとき（電波のあるうちに、よく使うアプリをそろえておく） */
self.addEventListener('message', e => {
  const d = e.data || {}; if (d.type !== 'app-warm') return;
  e.waitUntil((async () => { for (const s of d.ids || []) { const [id, v] = String(s).split('?'), x = PAGES.includes(id) ? { id, page: true } : PARTS.includes(id) ? { id, page: false, ver: v ? '?' + v : '' } : null; if (x && !(await saved(x))) await renew(x); } })());
});
