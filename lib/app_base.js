/* 社内アプリ 共通の小さな部品（どのアプリにも同じ1行で入れる：<script src="lib/app_base.js?v=1" defer></script>）
   1. 押した反応：ボタンを触った瞬間に色を変え、指の場所に丸い印を出す（描き直しの重い画面でも「押せた」と分かる）
   2. 通信中の印：押したあとの通信が続いている間、画面のいちばん上に動く線を出す。5秒たったら「もう少しお待ちください」と言葉で出す（遅いのは会社側の処理のことが多いので、電波のせいとは言わない）
   3. すぐ開く  ：app_sw.js（端末に控えておく仕組み）を動かす。新しい版が届いたら小さく知らせる
   ここが読み込めなくても、アプリはこれまでどおり動く（見た目の手伝いだけで、ボタンの働きは変えない）。
   直したら、各アプリの ?v= の数字を1つ増やす */
(function () {
  'use strict';
  if (window.AppBase) return;
  var me = document.currentScript, ROOT = new URL('../', me ? me.src : location.href).href, now = function () { return performance.now(); };

  /* ---- 見た目 ---- */
  var css = document.createElement('style');
  css.textContent =
    ':where(button,a[href],label,summary,select,.chip,[data-act]){touch-action:manipulation}' +   // 連打で画面が拡大しないように（個別の指定があればそちらが優先）
    '.ab-press{filter:brightness(.84)}' +
    '.ab-dot{position:fixed;z-index:2147483600;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;pointer-events:none;background:rgba(199,124,48,.34);box-shadow:0 0 0 2px rgba(199,124,48,.55);animation:abdot .42s ease-out forwards}' +
    '@keyframes abdot{0%{transform:scale(.35);opacity:1}55%{transform:scale(1);opacity:.9}100%{transform:scale(1.15);opacity:0}}' +
    '#ab-bar{position:fixed;left:0;right:0;top:0;height:calc(4px + env(safe-area-inset-top,0px));z-index:2147483500;pointer-events:none;overflow:hidden;display:none}' +
    '#ab-bar.on{display:block}#ab-bar i{position:absolute;bottom:0;left:0;height:4px;width:38%;background:linear-gradient(90deg,rgba(255,176,79,0),#FFB04F 40%,#E8711A);animation:abbar 1.1s ease-in-out infinite}' +
    '@keyframes abbar{from{transform:translateX(-100%)}to{transform:translateX(265%)}}' +
    '#ab-slow,#ab-new{position:fixed;left:50%;transform:translateX(-50%);z-index:2147483500;max-width:calc(100vw - 24px);box-sizing:border-box;border-radius:999px;font:700 13px/1.5 "Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.28)}' +
    '#ab-slow{background:#22231F;color:#fff;padding:7px 16px;pointer-events:none;display:none;width:max-content}#ab-slow.on{display:block}' +
    '#ab-new{background:#fff;color:#22231F;border:2px solid #214A37;padding:5px 6px 5px 14px;display:flex;align-items:center;gap:8px;width:max-content}' +
    '#ab-new button{font:inherit;border:0;border-radius:999px;padding:8px 14px;background:#214A37;color:#fff}#ab-new button.x{background:none;color:#5B5750;padding:8px 10px}' +
    '@media (prefers-reduced-motion:reduce){.ab-dot{animation:abfade .42s linear forwards}@keyframes abfade{to{opacity:0}}#ab-bar i{width:100%;animation:none}}' +
    '@media print{.ab-dot,#ab-bar,#ab-slow,#ab-new{display:none!important}}';
  document.head.appendChild(css);
  var add = function (id, tag) { var e = document.createElement(tag || 'div'); e.id = id; document.body.appendChild(e); return e; };
  /* 置く高さ：画面の下。保存ボタンの帯や、アプリのお知らせ（toast）が出ているときは、その上に置く（見出し・ボタンに重ねない） */
  var place = function (el) {
    var H = window.innerHeight, y = H;
    [window.innerWidth / 2, 20].forEach(function (x) { for (var e = document.elementFromPoint(x, H - 14); e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { var t = e.getBoundingClientRect().top; if (t > H * .5) y = Math.min(y, t); break; } });
    document.querySelectorAll('.toast.show,#gcToast').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.height && r.top > H * .5) y = Math.min(y, r.top); });
    el.style.bottom = 'calc(' + Math.max(14, Math.round(H - y + 12)) + 'px' + (y === H ? ' + env(safe-area-inset-bottom,0px)' : '') + ')';
  };

  /* ---- 1. 押した反応 ---- */
  var HIT = 'button,a[href],summary,.chip,[role="button"],[data-act],label.addph,label.iconbtn,label.photo-btn,.ed-item,.cfmain', cur = null, t0 = 0, dot = null;
  document.addEventListener('touchstart', function () {}, { passive: true });   // iPhone で「押している間の色」が出るように
  document.addEventListener('pointerdown', function (e) {
    if (e.button || !e.target || !e.target.closest) return;
    var b = e.target.closest(HIT); if (!b || b.disabled || /bg$/.test(b.getAttribute('data-act') || '')) return;
    if (cur) cur.classList.remove('ab-press');
    cur = b; t0 = now(); b.classList.add('ab-press');
    if (dot) dot.remove();
    var d = dot = document.createElement('span'); d.className = 'ab-dot'; d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px';
    (b.closest('dialog[open]') || document.body).appendChild(d); setTimeout(function () { d.remove(); }, 480);
  }, { capture: true, passive: true });
  var up = function (e) { if (!cur) return; var b = cur; cur = null; if (e.type === 'pointercancel' && dot) dot.remove(); setTimeout(function () { if (cur !== b) b.classList.remove('ab-press'); }, Math.max(0, 160 - (now() - t0))); };
  document.addEventListener('pointerup', up, { capture: true, passive: true });
  document.addEventListener('pointercancel', up, { capture: true, passive: true });

  /* ---- 2. 通信中の印（押してから1.2秒以内に始まった、Google への通信だけ。裏の自動の通信では出さない） ---- */
  var tap = -1e9, busy = 0, bar = null, slow = null, tBar = 0, tSlow = 0;
  var tapped = function () { tap = now(); };
  document.addEventListener('click', tapped, true); document.addEventListener('change', tapped, true);
  function start() {
    if (busy++) return;
    tBar = setTimeout(function () { bar = bar || add('ab-bar'); if (!bar.firstChild) bar.appendChild(document.createElement('i')); bar.classList.add('on'); }, 250);
    tSlow = setTimeout(function () { slow = slow || add('ab-slow'); slow.setAttribute('role', 'status'); slow.textContent = '通信中です。もう少しお待ちください…'; place(slow); slow.classList.add('on'); }, 5000);
  }
  function end() { if (busy > 0 && --busy) return; clearTimeout(tBar); clearTimeout(tSlow); if (bar) bar.classList.remove('on'); if (slow) slow.classList.remove('on'); }
  var of = window.fetch;
  if (of) window.fetch = function (i) {
    var p = of.apply(window, arguments);
    try { if (now() - tap < 1200 && /^https:\/\/script\.google(usercontent)?\.com\//.test(typeof i === 'string' ? i : (i && i.url) || '')) { start(); p.then(end, end); } } catch (e) {}
    return p;
  };

  /* ---- 3. すぐ開く ---- */
  var typed = false; document.addEventListener('input', function () { typed = true; }, { capture: true, passive: true });
  function news(text, label, go) {
    if (document.getElementById('ab-new')) return;
    var n = add('ab-new'); n.setAttribute('role', 'status'); place(n);
    var s = document.createElement('span'); s.textContent = text; var b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = function () { b.textContent = '開いています…'; b.disabled = true; go(); };
    var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = 'あとで'; x.onclick = function () { n.remove(); };
    n.appendChild(s); n.appendChild(b); n.appendChild(x);
    return n;
  }
  var pageId = function () { var p = decodeURIComponent(location.pathname.split('/').pop() || ''); return p === '' ? 'index' : p.replace(/\.html$/, ''); };
  var DAILY = ['index', 'timecard', 'nippou_app', 'zaizai', 'alcohol_app', '現場調査入力'];
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type === 'app-new' && !typed) { var n = news('新しい版が届きました', '切りかえる', function () { location.reload(); }); if (n) setTimeout(function () { n.remove(); }, 12000); }   // 押さなくても、次に開くと新しい版になる
      if (d.type === 'app-login') news('ログインの期限が切れています', 'ログインする', function () { location.href = location.pathname + '?fresh=1'; });
    });
    var reg = function () {
      navigator.serviceWorker.register(ROOT + 'app_sw.js', { scope: ROOT, updateViaCache: 'none' }).then(function (r) {
        var warm = function (sw) { if (!sw) return; sw.postMessage({ type: 'app-warm', ids: [pageId(), 'lib/app_base.js' + (me ? new URL(me.src).search : '')] });   // いま開いたアプリ（はじめて開いたときは、まだ控えがない）
          if (pageId() === 'index' && !(navigator.connection && navigator.connection.saveData)) setTimeout(function () { sw.postMessage({ type: 'app-warm', ids: DAILY.concat(['lib/tc_today.js', 'lib/exceljs.min.js']) }); }, 4000); };   // ほかのよく使うアプリも、電波のあるうちに裏でそろえる
        if (r.active) return warm(r.active);
        var w = r.installing || r.waiting; if (w) w.addEventListener('statechange', function () { if (w.state === 'activated') warm(w); });
      }).catch(function () {});
    };
    if (document.readyState === 'complete') setTimeout(reg, 300); else window.addEventListener('load', function () { setTimeout(reg, 300); });   // 画面を出すほうを先に
  }
  window.AppBase = { v: 1, start: start, end: end };
})();
