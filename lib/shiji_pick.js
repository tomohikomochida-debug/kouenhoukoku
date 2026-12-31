/* 「指示を選ぶ」— 公園報告・工事写真・残材処分で使う共通の部品
   ・指示書は「案件（指示書）」アプリだけが持つ。ここは一覧を読むだけで、書きかえない
   ・一度読んだ一覧は端末に控えておき、電波がないときもそこから選べる
   ・使うときは window.ShijiPick があるか確かめる（この部品が届いていなくても、番号の手入力で続けられるように） */
(function (root) {
  'use strict';
  var GAS = 'https://script.google.com/macros/s/AKfycbzCkxdDCT3hnSEbtpcbQcvOcsehvX5pLUzZ8xFBIxQ40qvRmwmnixJ3q_vEr7X0v-vm7A/exec';
  var KEY = 'shiji_pick_cache', FRESH = 120000, D = null, at = 0, doing = null;
  try { D = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { D = null; }
  if (!D || !Array.isArray(D.items)) D = { items: [], ties: {} };

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nz = function (s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s・･,，、。\-－_/／（）()「」]/g, ''); };
  var pk = function (s) { return nz(String(s || '').normalize('NFKC').replace(/第([一二三四五六七八九])/g, function (m, c) { return '第' + ('一二三四五六七八九'.indexOf(c) + 1); }).replace(/[ケが](?=丘|谷|崎|原|台)/g, 'ヶ')); };
  var md = function (s) { var m = String(s || '').match(/^\d{4}-(\d\d)-(\d\d)/); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; };
  /* 番号の読み方は、共通GASの shijiNo_ と同じ */
  function noOf(s) {
    var t = String(s == null ? '' : s).normalize('NFKC').replace(/^'/, '');
    var m = t.match(/(\d+)\s*回/) || t.match(/\d{6,}\s*[-‐–—_\/]\s*(\d{1,4})(?!\d)/) || t.match(/指示\D{0,4}(\d+)/) || t.match(/(\d+)/);
    return m ? String(Number(m[1])) : '';
  }
  function sameCon(a, b) { a = nz(a); b = nz(b); if (!a || !b) return false; return a === b || (Math.min(a.length, b.length) >= 4 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); }
  function samePark(x, name) { var n = pk(name); return !!n && (pk(x.park) === n || pk(x.site) === n); }

  function load(force) {
    if (doing) return doing;
    if (!force && at && Date.now() - at < FRESH) return Promise.resolve(D);
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 20000);
    doing = fetch(GAS + '?app=shiji&action=pick', { cache: 'no-store', signal: ac.signal }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.error) || '');
      D = { items: r.items || [], ties: r.ties || {} }; at = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {}
      return D;
    }).catch(function () { return D; }).then(function (d) { clearTimeout(tm); doing = null; return d; });
    return doing;
  }
  /* o：contract・park・fy で絞る。done:true なら提出済も入れる。新しい回が先 */
  function list(o) {
    o = o || {};
    return D.items.filter(function (x) {
      return (o.done || x.state !== '提出済') && (!o.fy || Number(x.fy) === Number(o.fy)) && (!o.contract || sameCon(x.contract, o.contract)) && (!o.park || samePark(x, o.park));
    }).sort(function (a, b) { return Number(b.fy) - Number(a.fy) || Number(b.no) - Number(a.no); });
  }
  function find(contract, no, fy) { no = noOf(no); return no ? list({ contract: contract, fy: fy, done: true }).filter(function (x) { return String(x.no) === no; })[0] || null : null; }
  var label = function (x) { return '第' + x.no + '回　' + (x.site || x.park); };
  var sub = function (x) { return [x.date ? '指示 ' + md(x.date) : '', x.item, x.target].filter(Boolean).join('・'); };

  var CSS = '#shpBg{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}' +
    '#shpBox{background:#fff;color:#22231F;width:min(560px,100%);max-height:86vh;max-height:86dvh;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;border-radius:16px 16px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom));font-family:"Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;font-size:15px;line-height:1.5;text-align:left}' +
    '@media(min-width:640px){#shpBg{align-items:center}#shpBox{border-radius:16px}}' +
    '#shpBox h3{margin:0 0 8px;font-size:18px;color:#214A37}#shpBox .shpS{font-size:13px;font-weight:700;color:#5B5750;margin:12px 0 6px}' +
    '#shpBox input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:10px 12px;border:1px solid #DCD9D0;border-radius:8px;background:#FBFAF6;color:#22231F;margin:0}' +
    '#shpBox button{font:inherit;cursor:pointer;color:#22231F}' +
    '#shpBox .shpI{display:block;width:100%;text-align:left;background:#fff;border:1px solid #DCD9D0;border-radius:10px;padding:11px 13px;margin:0 0 8px;min-height:48px}#shpBox .shpI.on{border:2px solid #214A37;background:#E5EDE7}' +
    '#shpBox .shpI b{display:block;font-size:16px}#shpBox .shpI small{display:block;font-size:12.5px;color:#5B5750;overflow-wrap:anywhere}' +
    '#shpBox .shpB{display:block;width:100%;min-height:44px;border-radius:10px;border:1px solid #DCD9D0;background:#fff;font-weight:700;margin-top:8px}#shpBox .shpE{font-size:14px;color:#5B5750;padding:10px 2px}' +
    '#shpSn{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483001;background:#22231F;color:#fff;border-radius:12px;padding:10px 14px;display:flex;gap:12px;align-items:center;max-width:calc(100% - 24px);box-sizing:border-box;font-size:14px;line-height:1.5;box-shadow:0 6px 20px rgba(0,0,0,.35)}' +
    '#shpSn button{flex:none;background:#fff;color:#214A37;border:none;border-radius:8px;padding:8px 12px;font-weight:700;font-size:14px;cursor:pointer}';
  function css() { if (!document.getElementById('shpCss')) { var s = document.createElement('style'); s.id = 'shpCss'; s.textContent = CSS; document.head.appendChild(s); } }

  /* 選ぶ画面。o：title／contract・park・fy（先に出すもの）／current（いまの番号）／onPick(x)／onManual（番号を手で入れる）／onClear（指示を外す） */
  function open(o) {
    o = o || {}; css(); close();
    var bg = document.createElement('div'), q = '', all = false, busy = true; bg.id = 'shpBg';
    bg.innerHTML = '<div id="shpBox" role="dialog" aria-modal="true"><h3>' + esc(o.title || 'どの指示ですか') + '</h3><div id="shpQ" style="display:none"><input type="text" autocomplete="off" placeholder="公園名・番号でさがす"></div><div id="shpL"></div>' +
      (o.onManual ? '<button type="button" class="shpB" data-a="manual">指示書がまだ・番号を手で入れる</button>' : '') + (o.onClear && o.current ? '<button type="button" class="shpB" data-a="clear">指示を外す</button>' : '') + '<button type="button" class="shpB" data-a="close">やめる</button></div>';
    document.body.appendChild(bg);
    bg.addEventListener('touchmove', function (e) { var b = document.getElementById('shpBox'); if (e.target === bg || (b && b.scrollHeight <= b.clientHeight)) e.preventDefault(); }, { passive: false });   // 後ろの画面が動かないように
    var draw = function () {
      var L = list({ done: all }), hit = function (x) { return !q || nz(label(x) + x.park + x.item + x.contract).indexOf(nz(q)) >= 0; };
      var here = o.park ? L.filter(function (x) { return samePark(x, o.park) && (!o.contract || sameCon(x.contract, o.contract)); }) : [];
      var rest = L.filter(function (x) { return here.indexOf(x) < 0; }), con = o.contract ? rest.filter(function (x) { return sameCon(x.contract, o.contract); }) : rest, other = rest.filter(function (x) { return con.indexOf(x) < 0; });
      document.getElementById('shpQ').style.display = L.length > 6 ? '' : 'none';
      var sec = function (t, a, withCon) { a = a.filter(hit); return a.length ? (t ? '<div class="shpS">' + esc(t) + '</div>' : '') + a.map(function (x) {
        var on = o.current && String(x.no) === noOf(o.current) && (!o.contract || sameCon(x.contract, o.contract)) && (!o.park || samePark(x, o.park));
        return '<button type="button" class="shpI' + (on ? ' on' : '') + '" data-id="' + esc(x.id) + '"><b>' + esc(label(x)) + (x.state === '提出済' ? '（提出済）' : '') + '</b><small>' + esc(sub(x)) + (withCon ? '<br>' + esc(x.contract) : '') + '</small></button>'; }).join('') : ''; };
      var h = sec(o.park ? 'この現場の指示' : '', here) + sec(here.length ? '同じ委託のほかの指示' : '', con, !o.contract) + sec(o.contract ? 'ほかの委託の指示' : '', other, true);
      if (!h) h = '<div class="shpE">' + (busy ? '読み込み中…' : D.items.length ? (q ? '当てはまる指示がありません。' : 'まだ出していない指示はありません。') : 'まだ指示書が登録されていません。「案件（指示書）」で読み込むと、ここから選べます。') + '</div>';
      if (!all && D.items.some(function (x) { return x.state === '提出済'; })) h += '<button type="button" class="shpB" data-a="all" style="margin:4px 0 0">提出済の指示も出す</button>';
      document.getElementById('shpL').innerHTML = h;
    };
    bg.querySelector('#shpQ input').oninput = function () { q = this.value.trim(); draw(); };
    bg.onclick = function (e) {
      if (e.target === bg) return close();
      var b = e.target.closest('button'); if (!b) return; var a = b.dataset.a;
      if (a === 'all') { all = true; return draw(); }
      if (a) { close(); if (a === 'manual') o.onManual(); if (a === 'clear') o.onClear(); return; }
      var x = D.items.filter(function (i) { return String(i.id) === b.dataset.id; })[0]; close(); if (x && o.onPick) o.onPick(x);
    };
    draw(); load(true).then(function () { busy = false; if (document.body.contains(bg)) draw(); });
  }
  function close() { var b = document.getElementById('shpBg'); if (b) b.remove(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

  var snT = null;
  function snack(msg, undo) {   // 「元に戻す」つきのお知らせ
    css(); var o = document.getElementById('shpSn'); if (o) o.remove(); clearTimeout(snT);
    o = document.createElement('div'); o.id = 'shpSn'; o.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button">元に戻す</button>' : ''); document.body.appendChild(o);
    if (undo) o.querySelector('button').onclick = function () { o.remove(); undo(); };
    snT = setTimeout(function () { o.remove(); }, undo ? 9000 : 4000);
  }
  root.ShijiPick = { load: load, list: list, find: find, open: open, close: close, snack: snack, noOf: noOf, sameCon: sameCon, samePark: samePark, label: label, sub: sub, tieOf: function (id) { var t = D.ties[id]; return t ? D.items.filter(function (x) { return x.id === t; })[0] || null : null; } };
})(window);
