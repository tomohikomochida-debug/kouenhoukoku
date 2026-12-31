/* 日報の集計の「分け方」— 画面（nippou_dashboard.html）から使う計算だけの部品
   ・定期（年間管理・季節のお手入れ）と、単発（別見積の工事）に分ける
   ・日付のかたまり（回）にまとめ、春夏秋冬に入れる（区切りは工事写真アプリと同じ）
   ・名前はあるのに本人の日報がない人の分を、見込みで足す
   決めているのは言葉の決まりだけ。手で直した分（kinds）がいつも優先 */
(function (root) {
  'use strict';
  var SEASONS = [['春', [4, 5, 6]], ['夏', [7, 8, 9]], ['秋', [10, 11]], ['冬', [12, 1, 2, 3]]];
  var GAP = 14;   // 日報がこの日数より長くあいたら、別の回とみなす
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  function nfkc(s) { return String(s == null ? '' : s).normalize('NFKC'); }
  function norm(s) { return nfkc(s).toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/[\s・･,，、。\-－_/／（）()「」]/g, ''); }
  function person(n) { return String(n || '').trim().replace(/(くん|さん|君)$/, ''); }
  function people(s) { return String(s || '').split(/[・、,，\s]+/).map(person).filter(Boolean); }
  function dayNo(d) { return Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5); }
  function fyOf(d) { return +d.slice(0, 4) - (+d.slice(5, 7) < 4 ? 1 : 0); }
  function seasonOf(d) { var m = +d.slice(5, 7); return SEASONS.filter(function (s) { return s[1].indexOf(m) >= 0; })[0][0]; }

  /* 委託名の表記ゆれをそろえる（年度・区名・「業務委託」などの違いを無視） */
  function conKey(s) {
    return norm(nfkc(s).replace(/黑/g, '黒').replace(/(令和|平成|r)\s*(\d+|元)\s*年度?/gi, '').replace(/(宮前|高津|中原|多摩|麻生|幸|川崎)区内?(?=市道)/, '')
      .replace(/市道/g, '').replace(/線?沿線/g, '線').replace(/樹形管理/g, '').replace(/(業務)?委託$/, '').replace(/業務$/, ''));
  }

  /* 作業の言葉 */
  var TEIKI = /除草|草刈|草取|刈り?払|刈り?っぱ|刈り?込|剪定|せん定|芝刈|薬剤|散布|消毒|防除|施肥|手入れ|つる|ツル|蔓|ジャスミン|生垣|藤棚|もみあげ|中芽|透かし/;
  var TANPATSU = /伐採|伐根|抜根|植え?替|植え?付|植え?込み|補植|新植|移植|植栽(?!帯|管理)|作庭|補修|舗装|インターロ|ｲﾝﾀｰﾛ|縁石|ブロック|石積|石組|モルタル|コンクリ|型枠|掘削|床堀|フェンス|手すり|デッキ|樹勢回復|土壌改良|土壌入|客土|改修|敷設|敷き直|階段|看板|塗装/;
  var ATO = /落ち?葉|集草|草回収|掃除|清掃|片付け/;   // 後片付け。工事の片付けかもしれないので、ほかに手がかりがないときだけ定期とみる
  var TSUIDE = /支柱|設置|杭|蜂|[ハバ]チ|丸太/;        // お手入れのついでにもやること。ほかに手がかりがないときだけ単発とみる
  function wordKind(work) {
    var w = nfkc(work), t = TEIKI.test(w), p = TANPATSU.test(w) || (!t && TSUIDE.test(w)); if (!t && !p) t = ATO.test(w);
    return t && p ? 'both' : t ? 'teiki' : p ? 'tanpatsu' : '';
  }

  /* 現場のまとめ方：公共は委託ごと（中に公園・路線）、ほかは現場ごと。社内・研修などは「現場以外」 */
  function resolver(recs, aliases) {   // 別名（現場マスタの「別名」）と、委託名の書き忘れを引き当てる
    var al = {}, by = {}, con = {};
    Object.keys(aliases || {}).forEach(function (k) { var o = aliases[k]; al[siteNo(k)] = o.name; (o.list || []).forEach(function (a) { var n = siteNo(a); if (n && !al[n]) al[n] = o.name; }); });
    recs.forEach(function (r) { var c = String(r.con || '').trim().replace(/^（委託なし）$/, ''), s = siteNo(r.site); if (c && s) { var k = conKey(c); by[s] = by[s] || {}; by[s][k] = (by[s][k] || 0) + 1; if (!con[k] || String(r.date) > con[k].d) con[k] = { n: c, d: String(r.date) }; } });
    return { site: function (s) { return al[siteNo(s)] || String(s || '').trim(); }, con: function (s) { var o = by[siteNo(s)]; if (!o) return ''; return con[Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0]].n; } };
  }
  function siteNo(s) { return norm(nfkc(s).replace(/第([一二三四五六七八九])/g, function (m, c) { return '第' + ('一二三四五六七八九'.indexOf(c) + 1); })).replace(/ヶ|ケ|が|ゖ|ゕ|け(?=谷|丘|崎)/g, 'ヶ').replace(/﨑/g, '崎'); }

  /* ---- 書き方がちがう同じ現場を見つける（まとめるかどうかは人が決める） ----
     list：[{name,cat,con,n,first,last,state}]（state は現場マスタの状態。マスタに無ければ空）
     opt：aliases＝現場マスタの別名（もうまとめたもの）、notSame＝別の現場と決めた組、since＝この日からあとに日報があるか、マスタで動いている現場だけを出す。nearSince＝near はこの日からあとの分だけ
     same＝漢字・送り・全角半角などの書き方だけがちがう。near＝打ちまちがい・書き忘れかもしれない */
  var KAN = {};
  '斉斎齋齊斊 辺邊邉 沢澤 高髙 崎﨑嵜 島嶋嶌 浜濱濵 広廣 桜櫻 国國 真眞 竜龍 滝瀧 蔵藏 栄榮 徳德 桑桒 富冨 曽曾 恵惠 条條 会會 寿壽 黒黑 吉𠮷 与與 亀龜 円圓 塩鹽 関關 実實 学學 鉄鐵 館舘 峰峯 船舩 渕淵渊 薮藪籔 桧檜 秋穐 緑綠 野埜 松枩'.split(' ').forEach(function (g) { var a = Array.from(g); a.slice(1).forEach(function (c) { KAN[c] = a[0]; }); });
  function siteKey(s) { return Array.from(siteNo(s)).map(function (c) { return KAN[c] || c; }).join('').replace(/[•‐–—]/g, ''); }
  function pairKey(a, b) { return [a, b].sort().join('|'); }
  var APART = /[0-9一二三四五六七八九十上中下東西南北前後左右大小新旧本内外]/;   // この字のちがいは、別の場所のことが多い
  function nearKey(a, b, cat) {
    if (a === b) return true; var s = a.length <= b.length ? a : b, l = s === a ? b : a;
    if (s.length >= 3 && l.indexOf(s) >= 0) return true;
    if (cat === '個人' || s.length < 4 || l.length - s.length > 1) return false;
    var i = 0, j = 0; while (i < s.length && s[i] === l[i]) i++; while (j < s.length - i && s[s.length - 1 - j] === l[l.length - 1 - j]) j++;
    var x = s.slice(i, s.length - j), y = l.slice(i, l.length - j); return x.length <= 1 && y.length === 1 && !APART.test(x + y);
  }
  function sameSites(list, opt) {
    opt = opt || {}; var rs = resolver([], opt.aliases), not = {}, E = {}, K = {}, out = { same: [], near: [] }; (opt.notSame || []).forEach(function (k) { not[k] = 1; });
    list.forEach(function (x) {
      var raw = String(x.name || '').trim(); if (!raw) return; var nm = rs.site(raw), e = E[nm] || (E[nm] = { name: nm, names: [], cat: '', con: '', n: 0, first: '', last: '', state: '' });
      if (e.names.indexOf(raw) < 0) e.names.push(raw); e.n += +x.n || 0; if (x.state && (!e.state || x.state === '稼働中')) e.state = x.state;
      if (x.first && (!e.first || x.first < e.first)) e.first = x.first; if (!e.cat || (x.last || '') >= e.last) { e.cat = x.cat || e.cat; e.con = x.con || e.con; } if ((x.last || '') > e.last) e.last = x.last;
    });
    var all = Object.keys(E).map(function (k) { var e = E[k]; e.key = siteKey(e.name); e.live = /稼働中|仮登録/.test(e.state) || (e.last && e.last >= (opt.since || '')); (K[e.key] = K[e.key] || []).push(e); return e; });
    var rank = function (e) { return (e.state === '稼働中' ? 0 : e.state === '仮登録' ? 1 : 2); }, order = function (a, b) { return rank(a) - rank(b) || b.n - a.n || (a.last < b.last ? 1 : -1); };
    var open = function (g) { return g.some(function (a, i) { return g.slice(i + 1).some(function (b) { return !not[pairKey(a.name, b.name)]; }); }); };
    var add = function (to, g) { g.sort(order); to.push({ id: g.map(function (e) { return e.name; }).sort().join('|'), items: g, last: g.reduce(function (m, e) { return e.last > m ? e.last : m; }, '') }); };
    Object.keys(K).forEach(function (k) { if (k && K[k].length > 1 && K[k].some(function (e) { return e.live; }) && open(K[k])) add(out.same, K[k].slice()); });
    if (opt.near !== false) {   // 似ている組：動いている現場どうし、種類（と委託）が同じものだけ。つながったものは1組に
      var L = all.filter(function (e) { return e.live && e.cat && e.cat !== 'その他' && e.key && !/[↓→]/.test(e.name) && (e.state === '稼働中' || e.state === '仮登録' || e.last >= (opt.nearSince || opt.since || '')); });
      L = L.filter(function (e) { var u = []; L.forEach(function (x) { if (x !== e && x.key.length >= 3 && x.key.length < e.key.length && e.key.indexOf(x.key) >= 0 && !u.some(function (q) { return q.indexOf(x.key) >= 0 || x.key.indexOf(q) >= 0; })) u.push(x.key); }); return u.length < 2; });   // 2か所を1つに書いた日報は、まとめる相手ではない
      var up = {}, root = function (n) { while (up[n]) n = up[n]; return n; }, linked = {};
      L.forEach(function (a, i) { L.slice(i + 1).forEach(function (b) {
        if (a.key === b.key || a.cat !== b.cat || (a.con && b.con && conKey(a.con) !== conKey(b.con)) || not[pairKey(a.name, b.name)] || !nearKey(a.key, b.key, a.cat)) return;
        linked[a.name] = linked[b.name] = 1; var p = root(a.name), q = root(b.name); if (p !== q) up[q] = p;
      }); });
      var G = {}; Object.keys(linked).forEach(function (n) { (G[root(n)] = G[root(n)] || []).push(E[n]); }); Object.keys(G).forEach(function (k) { if (G[k].length <= 6) add(out.near, G[k]); });
    }
    var rec = function (a, b) { return a.last < b.last ? 1 : -1; }; out.same.sort(rec); out.near.sort(rec);
    return out;
  }

  function groupOf(r, rs) {
    var cat = String(r.cat || ''), con = String(r.con || '').trim().replace(/^（委託なし）$/, ''), site = rs ? rs.site(r.site) : String(r.site || '').trim();
    if (!con && cat === '公共' && rs) con = rs.con(r.site) || (rs.con(site));
    if (!site && !con) return { key: 'x:', name: '現場名なし', type: 'other' };
    if (cat === 'その他' || /^(会社|事務所|社内)/.test(site)) return { key: 'o:' + norm(site), name: site, type: 'other' };
    if (con) return { key: 'c:' + conKey(con), name: con, type: 'con' };
    return { key: 's:' + siteNo(site), name: site, type: 'site' };
  }

  /* 名前はあるのに本人の日報がない人の分（親方など）：その日その現場の人工のまんなかの値。
     1日の合計は1人工まで。同じ日に何か所も名前があるときは、その日の残りを割合で分ける（どこか1か所に寄せない） */
  function addMissing(recs) {
    var tot = {}, days = {}, want = {}, out = [];
    recs.forEach(function (r) {
      if (!r.date) return;
      var k = r.date + '|' + person(r.author); tot[k] = (tot[k] || 0) + (+r.ninku || 0);
      var d = r.date + '|' + (r.con || '') + '|' + (r.site || ''); (days[d] = days[d] || []).push(r);
    });
    Object.keys(days).sort().forEach(function (k) {
      var rs = days[k], wrote = {}, m = {};
      rs.forEach(function (r) { wrote[person(r.author)] = 1; });
      rs.forEach(function (r) { people(r.members).concat(people(r.joiners), people(r.helpers)).forEach(function (n) { if (!wrote[n]) m[n] = 1; }); });
      var ns = rs.map(function (r) { return +r.ninku || 0; }).sort(function (a, b) { return a - b; }), h = ns.length >> 1, med = ns.length % 2 ? ns[h] : (ns[h - 1] + ns[h]) / 2;
      if (med > 0) Object.keys(m).forEach(function (n) { var t = rs[0].date + '|' + n; (want[t] = want[t] || []).push({ n: n, rs: rs, v: med }); });
    });
    Object.keys(want).sort().forEach(function (t) {
      var ws = want[t], room = Math.max(0, 1 - (tot[t] || 0)), all = ws.reduce(function (s, w) { return s + w.v; }, 0), q = all > room ? room / all : 1;
      ws.forEach(function (w) { var v = r2(w.v * q); if (v) out.push({ rid: '', est: true, date: w.rs[0].date, author: w.n, cat: w.rs[0].cat, con: w.rs[0].con, site: w.rs[0].site, ninku: v, work: '', like: w.rs }); });
    });
    return out;
  }

  /* 1件ずつ 定期・単発の割合（t＝定期の割合 0〜1）を決める。how：手＝手で直した／言葉／現場＝現場の多い方／同じ日 */
  function classify(recs, opt) {
    opt = opt || {}; var kinds = opt.kinds || {}, byG = {}, rs = opt.rs || resolver(recs, opt.aliases), list = recs.map(function (r) { var g = groupOf(r, rs); return { r: r, g: g }; });
    list.forEach(function (x) { (byG[x.g.key] = byG[x.g.key] || { g: x.g, xs: [] }).xs.push(x); });
    Object.keys(byG).forEach(function (gk) {
      var G = byG[gk], xs = G.xs;
      xs.forEach(function (x) { x.w = x.r.est ? '' : wordKind(x.r.work); });
      if (G.g.type === 'other') { xs.forEach(function (x) { x.t = null; x.how = '現場以外'; }); return; }
      // 年間の管理がある現場（マンション・公共の委託）は1件ずつ。ほかは、かたまりの多い方にそろえる（作庭の中の片付け・除草なども工事に入れる）
      var yearly = /マンション/.test(xs[0].r.cat || '') || (opt.yearly && opt.yearly[gk]);
      if (G.g.type === 'con' && /委託/.test(G.g.name)) xs.forEach(function (x) { x.t = 1; x.how = '委託'; });   // 委託の中の作業は、伐採も指示の1つなので全部その委託に入れる
      else if (yearly) {
        var dd = {}; xs.forEach(function (x) { if (x.w === 'teiki' || x.w === 'tanpatsu') { var q = dd[x.r.date] = dd[x.r.date] || [0, 0]; q[x.w === 'teiki' ? 0 : 1] += +x.r.ninku || 0; } });
        xs.forEach(function (x) {   // 両方の言葉がある日報は、同じ日のほかの人の割合に合わせる。手がかりがなければ半分ずつ
          if (x.w === 'both') { var q = dd[x.r.date], n = q ? q[0] + q[1] : 0; x.t = n ? q[0] / n : .5; x.how = n ? '言葉' : '半々'; }
          else if (x.w) { x.t = x.w === 'teiki' ? 1 : 0; x.how = '言葉'; }
        });
      }
      else blocks(xs.map(function (x) { return { date: x.r.date, x: x }; })).forEach(function (b) {
        var a = 0, c = 0; b.forEach(function (y) { var n = +y.x.r.ninku || 0; if (y.x.w === 'teiki') a += n; else if (y.x.w === 'tanpatsu') c += n; else if (y.x.w === 'both') { a += n / 2; c += n / 2; } });
        b.forEach(function (y) { y.x.t = c > a ? 0 : 1; y.x.how = a || c ? '現場' : ''; });
      });
      // 手で直した分 → 同じ日の人から写す → それもなければ、近い日の分け方
      xs.forEach(function (x) { var k = x.r.rid ? kinds[x.r.rid] : null; if (k) { x.t = k.kind === '単発' ? 0 : 1; x.how = '手'; x.job = k.job || ''; } });
      var day = {}; xs.forEach(function (x) { if (x.t != null && x.how) (day[x.r.date] = day[x.r.date] || []).push(x); });
      xs.forEach(function (x) {
        if (x.t != null && x.how) return;
        var ys = day[x.r.date];
        if (!ys) { var best = 1e9; Object.keys(day).forEach(function (d) { var q = Math.abs(dayNo(d) - dayNo(x.r.date)); if (q < best && q <= 7) { best = q; ys = day[d]; } }); }
        if (ys) { var s = 0, n = 0; ys.forEach(function (y) { var v = +y.r.ninku || .01; s += y.t * v; n += v; }); x.t = s / n; x.how = '同じ日'; var js = ys.map(function (y) { return y.job || ''; }); if (js[0] && js.every(function (j) { return j === js[0]; })) x.job = js[0]; }
        else { x.t = 1; x.how = '不明'; }
      });
    });
    return list;
  }

  /* 日付のかたまりに分ける（間が GAP 日より長くあいたら別の回） */
  function blocks(items) {
    var a = items.slice().sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; }), out = [], cur = null, last = 0;
    a.forEach(function (x) { var n = dayNo(x.date); if (!cur || n - last > GAP) { cur = []; out.push(cur); } cur.push(x); last = n; });
    return out;
  }
  /* 公園の委託のように間があかずに続くときは、45日より長い回を季節の変わり目で分ける */
  function splitLong(bs, kind) {
    if (kind !== '定期') return bs; var out = [];
    bs.forEach(function (b) { if (dayNo(b[b.length - 1].date) - dayNo(b[0].date) <= 45) { out.push(b); return; } var cur = null, sk = ''; b.forEach(function (x) { var k = fyOf(x.date) + seasonOf(x.date); if (k !== sk) { cur = []; out.push(cur); sk = k; } cur.push(x); }); });
    return out;
  }
  /* かたまりの季節：人工のまんなかの日で決める（9/29〜10/2 のように季節をまたいでも1つの回） */
  function midDay(b, nk) { var tot = 0, c = 0; b.forEach(function (x) { tot += nk(x); }); for (var i = 0; i < b.length; i++) { c += nk(b[i]); if (c >= tot / 2) return b[i].date; } return b[0].date; }

  /* 作業の言葉をまとめる（多い順に3つまで） */
  var WORDS = [['除草', /除草|草取/], ['草刈', /草刈|刈り?払|刈り?っぱ/], ['刈込', /刈り?込|生垣/], ['剪定', /剪定|せん定|透かし/], ['薬剤散布', /薬剤|散布|消毒|防除/], ['施肥', /施肥/], ['ツル取り', /つる|ツル|蔓/], ['落ち葉', /落ち?葉/], ['ジャスミン', /ジャスミン/], ['藤棚', /藤棚/],
    ['伐採', /伐採/], ['抜根', /抜根|伐根/], ['植替え・植栽', /植え?替|補植|植栽(?!帯|管理)|移植|新植/], ['舗装・ブロック', /インターロ|舗装|ブロック|縁石/], ['土壌改良', /土壌|樹勢回復/], ['石積み', /石積|石組|崩れ積/], ['作庭', /作庭/], ['デッキ', /デッキ/], ['手すり', /手すり/], ['支柱', /支柱/], ['蜂の巣', /蜂|[ハバ]チ/], ['補修', /補修/], ['丸太', /丸太/]];
  function topWords(xs, max) {
    var c = {}; xs.forEach(function (x) { var w = nfkc(x.r.work); if (w) WORDS.forEach(function (d) { if (d[1].test(w)) c[d[0]] = (c[d[0]] || 0) + (+x.r.ninku || 0); }); });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, max || 3);
  }

  /* 全部をまとめる → [{key,name,type,cat,total,est,teiki,tanpatsu,season:{春:..},sites,rounds:[...]}] */
  function summarize(recs, opt) {
    opt = Object.assign({}, opt); opt.rs = resolver(recs, opt.aliases); var ms = opt.missing === false ? [] : addMissing(recs), xs = classify(recs.concat(ms), opt), byG = {}, inP = opt.inPeriod || function () { return true; };
    xs.forEach(function (x) { if (!inP(x.r.date) || (opt.inSite && !opt.inSite(x))) return; (byG[x.g.key] = byG[x.g.key] || []).push(x); });
    return Object.keys(byG).map(function (k) {
      var a = byG[k], o = { key: k, type: a[0].g.type, cat: '', names: {}, total: 0, est: 0, teiki: 0, tanpatsu: 0, season: {}, sites: {}, days: {}, items: a, rounds: [] };
      a.forEach(function (x) {
        var n = +x.r.ninku || 0; o.total += n; if (x.r.est) o.est += n; o.names[x.g.name] = (o.names[x.g.name] || 0) + n; o.days[x.r.date] = 1; if (!o.cat) o.cat = x.r.cat || '';
        if (x.t != null) { o.teiki += n * x.t; o.tanpatsu += n * (1 - x.t); }
        var sn = x.g.type === 'con' ? (opt.rs ? opt.rs.site(x.r.site) : x.r.site || '') : x.g.name, s = o.sites[sn] = o.sites[sn] || { total: 0, teiki: 0, tanpatsu: 0 }; s.total += n; if (x.t != null) { s.teiki += n * x.t; s.tanpatsu += n * (1 - x.t); }
      });
      o.name = Object.keys(o.names).sort(function (p, q) { return o.names[q] - o.names[p]; })[0];
      [['定期', function (x) { return x.t; }], ['単発', function (x) { return 1 - x.t; }]].forEach(function (d) {
        if (o.type === 'other') return;
        var part = a.filter(function (x) { return x.t != null && d[1](x) > .001; }).map(function (x) { return { date: x.r.date, x: x, n: (+x.r.ninku || 0) * d[1](x) }; });
        var lots = {}; part.forEach(function (p) { var j = d[0] === '単発' ? p.x.job || '' : ''; (lots[j] = lots[j] || []).push(p); });   // 見積を結びつけた分は、見積ごとに1つ
        Object.keys(lots).forEach(function (j) { (j ? [blocks(lots[j]).reduce(function (p, q) { return p.concat(q); }, [])] : splitLong(blocks(lots[j]), d[0])).forEach(function (b) {
          var n = 0, e = 0, ds = {}, who = {}, rids = {}, half = 0; b.forEach(function (p) { n += p.n; if (p.x.r.est) e += p.n; ds[p.date] = (ds[p.date] || 0) + p.n; who[person(p.x.r.author)] = 1; if (p.x.r.rid) rids[p.x.r.rid] = 1; if (p.x.how === '半々') half += p.n; });
          var md = midDay(b, function (p) { return p.n; }), se = seasonOf(md);
          if (n < .05) return;
          if (d[0] === '定期') o.season[se] = (o.season[se] || 0) + n;
          o.rounds.push({ kind: d[0], job: j, season: se, mid: md, from: b[0].date, to: b[b.length - 1].date, days: Object.keys(ds).length, byDay: ds, ninku: r2(n), est: r2(e), half: r2(half), people: Object.keys(who), words: topWords(b.map(function (p) { return p.x; })), rids: Object.keys(rids), hand: b.some(function (p) { return p.x.how === '手'; }) });
        }); });
      });
      o.rounds.sort(function (p, q) { return p.from < q.from ? 1 : -1; });
      ['total', 'est', 'teiki', 'tanpatsu'].forEach(function (f) { o[f] = r2(o[f]); }); Object.keys(o.season).forEach(function (s) { o.season[s] = r2(o.season[s]); });
      o.dayCount = Object.keys(o.days).length;
      return o;
    }).sort(function (p, q) { return q.total - p.total; });
  }


  /* ================= 原価（金額は親方・事務担当の画面にだけ届く） =================
     jobs：BOARDの案件か、手で入れた案件 {id,name,cust,cat,kind:'年間'|'個別',amount,from,to,due,status,g,site,other}
     disposal：残材処分の記録 {date,con,site,amount}。unit：1人工の原価 */
  var WON = /受注済|受注確定|手入力/;
  function siteCore(s) { return siteNo(nfkc(s).replace(/(邸|様|団地|管理組合.*|住宅)$/g, '')); }
  /* 案件の名前・お客さんの名前から、どの現場かを当てる（手で決めた g があればそれ） */
  function matchJob(job, targets) {
    if (job.g) { var hitG = job.g; if (/^s:/.test(job.g)) targets.forEach(function (t) { if (t.old && t.old.indexOf(job.g.slice(2)) >= 0) hitG = t.g; }); return job.g === '-' ? null : { g: hitG, site: job.site || '' }; }   // まとめる前の現場につけた案件は、残した現場へ
    var short = siteNo(job.short), cust = siteNo(job.cust), text = siteNo([job.name, job.cust, job.short, job.branch].join('|')), best = null, sc = 0;
    targets.forEach(function (t) {
      t.keys.forEach(function (k) {
        if (!k) return; var v = 0;
        if (k.length >= 3 && text.indexOf(k) >= 0) v = 10 + k.length;
        else if (short.length >= 4 && k.indexOf(short) >= 0) v = 8 + short.length;
        else if (t.home && k.length <= 3 && (cust.indexOf(k) === 0 || short.indexOf(k) === 0 || siteNo(job.name).indexOf(k + '邸') >= 0)) v = 5 + k.length;
        if (v > sc) { sc = v; best = { g: t.g, site: t.site || '' }; }
      });
    });
    return best;
  }
  /* 当てる相手の一覧：現場（別名つき）と、委託の中の公園・学校 */
  function targetsOf(groups, aliases) {
    var out = [], al = aliases || {};
    groups.forEach(function (o) {
      if (o.type === 'other') return;
      if (o.type === 'site') { out.push({ g: o.key, home: /個人|寺院|法人/.test(o.cat), keys: Object.keys(o.names).concat((al[o.name] || {}).list || []).map(siteCore), old: ((al[o.name] || {}).list || []).map(siteNo) }); return; }
      out.push({ g: o.key, keys: [conKey(o.name)] });
      Object.keys(o.sites).forEach(function (s) { if (s) out.push({ g: o.key, site: s, keys: [siteCore(s)] }); });
    });
    return out;
  }
  function wordsOf(t) { var w = nfkc(t).replace(/支障木|枯損木/g, '伐採').replace(/歩道補修|園路/g, '舗装補修').replace(/造園工事/g, '作庭'); return WORDS.filter(function (d) { return d[1].test(w); }).map(function (d) { return d[0]; }); }
  function addDays(d, n) { return new Date((dayNo(d) + n) * 864e5).toISOString().slice(0, 10); }
  function jobEnd(j) { return j.to || j.due || ''; }

  function accounts(p) {
    var fy = p.fy, F = fy + '-04-01', T = (fy + 1) + '-03-31', unit = +p.unit || 0, groups = p.groups, res = { accounts: [], noAmount: [], noWork: [], noSite: [], lostDisposal: 0, freeSlips: 0 }, byKey = {};
    groups.forEach(function (o) { byKey[o.key] = o; });
    // 案件 → 現場
    var tg = targetsOf(groups, p.aliases), jobsBy = {};
    p.jobs.forEach(function (j) {
      if (!WON.test(j.status || '') || j.hide) return;
      var e = jobEnd(j); if (!e || e < addDays(F, -120) || (j.from || j.due || '') > T) return; if (/コンサル|診断|点検|調査/.test(j.name) && !/作業|手入|剪定|管理作業/.test(j.name)) { if (e >= F) res.noWork.push(Object.assign({ gname: '' }, j)); return; }
      var m = matchJob(j, tg); if (!m || !byKey[m.g]) { if (j.g !== '-') res.noSite.push(j); return; }
      (jobsBy[m.g] = jobsBy[m.g] || []).push(Object.assign({}, j, { site: m.site, auto: !j.g }));
    });
    // 処分費 → 現場
    var siteDone = {}, siteG = {}, rsv = resolver([], p.aliases); groups.forEach(function (o) { Object.keys(o.sites).forEach(function (s) { var k = siteNo(s); if (k && (!siteG[k] || o.sites[s].total > siteG[k].n)) siteG[k] = { g: o.key, n: o.sites[s].total }; }); });
    var dispBy = {};
    (p.disposal || []).forEach(function (d) {
      var g = d.con ? 'c:' + conKey(d.con) : (siteG[siteNo(rsv.site(d.site))] || {}).g; if (!byKey[g]) g = (siteG[siteNo(rsv.site(d.site))] || {}).g;
      if (!g || !byKey[g] || byKey[g].type === 'other') { if (d.date >= F && d.date <= T) res.lostDisposal += +d.amount || 0; return; }
      (dispBy[g] = dispBy[g] || []).push(d);
    });
    groups.forEach(function (o) {
      if (o.type === 'other') return;
      var js = jobsBy[o.key] || [], rounds = o.rounds.map(function (r) { return Object.assign({ disp: 0, slips: 0, free: 0 }, r); });
      // 処分費は、日付のいちばん近い回へ（同じ近さなら人工の割合で分ける）
      (dispBy[o.key] || []).forEach(function (d) {
        var best = 1e9, hit = []; rounds.forEach(function (r) { var x = dayNo(d.date), q = x < dayNo(r.from) ? dayNo(r.from) - x : x > dayNo(r.to) ? x - dayNo(r.to) : 0; if (q < best) { best = q; hit = [r]; } else if (q === best) hit.push(r); });
        if (best > 31) { if (d.date >= F && d.date <= T) res.lostDisposal += +d.amount || 0; return; }
        var n = hit.reduce(function (s, r) { return s + r.ninku; }, 0); hit.forEach(function (r) { r.disp += (+d.amount || 0) * (n ? r.ninku / n : 1 / hit.length); r.slips++; if (!(+d.amount)) r.free++; });
      });
      var used = {}, mk = function (kind, jobs, rs, from, to, extra) {
        rs.forEach(function (r) { used[o.rounds.length ? r.kind + r.from + r.job : ''] = 1; });
        var A = { g: o.key, site: o.name, kind: kind, jobs: jobs, rounds: rs, from: from, to: to, amount: 0, other: 0, ninku: 0, est: 0, disposal: 0, free: 0 };
        jobs.forEach(function (j) { A.amount += +j.amount || 0; A.other += +j.other || 0; });
        rs.forEach(function (r) { A.ninku += r.ninku; A.est += r.est; A.disposal += r.disp; A.free += r.free; });
        A.ninku = r2(A.ninku); A.est = r2(A.est); A.disposal = Math.round(A.disposal); A.labor = Math.round(A.ninku * unit); A.rest = A.amount - A.labor - A.disposal - A.other; A.rate = A.amount ? A.rest / A.amount : null; A.per = A.ninku ? Math.round((A.amount - A.disposal - A.other) / A.ninku) : null;
        return Object.assign(A, extra || {});
      };
      var isUsed = function (r) { return used[r.kind + r.from + r.job]; };
      // 委託の中の1つの学校・公園だけの案件は、その場所の人工と比べる。同じ場所に案件がいくつもあれば、作業の言葉と時期の近い方へ
      if (o.type === 'con') {
        var bySite = {}; js.forEach(function (j) { if (j.site) (bySite[j.site] = bySite[j.site] || []).push(j); });
        Object.keys(bySite).forEach(function (sn) {
          var hit = {}; siteRounds(o, sn, F, T).forEach(function (r) { var j = pick(r, bySite[sn], bySite[sn].length === 1); if (j) (hit[j.id] = hit[j.id] || []).push(r); });
          bySite[sn].forEach(function (j) { var rs = hit[j.id]; if (rs) { siteDone[o.key + '|' + sn] = 1; res.accounts.push(mk(j.kind === '年間' ? '定期' : '単発', [j], rs, rs[rs.length - 1].from, rs[0].to, { subSite: sn, autoLink: bySite[sn].length > 1 })); } else if (jobEnd(j) >= F) res.noWork.push(Object.assign({ gname: sn }, j)); });
        });
        js = js.filter(function (j) { return !j.site; });
      }
      // 年間の契約：期間が同じものは合わせ、次の契約が始まったら前の契約はそこで終わりとみなす
      var yr = js.filter(function (j) { return j.kind === '年間'; }).map(function (j) { var f = j.from, t = j.to; if (!f || !t) { var y = fyOf(j.due || F); f = y + '-04-01'; t = (y + 1) + '-03-31'; } return { f: f, t: t, j: j }; });
      var terms = {}; yr.forEach(function (y) { var k = y.f + '|' + y.t; (terms[k] = terms[k] || { f: y.f, t: y.t, js: [] }).js.push(y.j); });
      terms = Object.keys(terms).map(function (k) { return terms[k]; }).sort(function (a, b) { return a.f < b.f ? -1 : 1; });
      terms.forEach(function (t, i) { var nx = terms[i + 1]; t.end = nx && nx.f <= t.t ? addDays(nx.f, -1) : t.t; });
      terms = terms.filter(function (t) { return t.end >= F; });
      terms.forEach(function (t) {
        // 契約の変わり目をまたぐ回は、日付で分けて、それぞれの契約に入れる
        var rs = []; rounds.forEach(function (r) {
          if (r.kind !== '定期' || r.to < t.f || r.from > t.end) return; var a = 0, n = 0; Object.keys(r.byDay).forEach(function (d) { n += r.byDay[d]; if (d >= t.f && d <= t.end) a += r.byDay[d]; });
          var q = n ? a / n : 0; if (q > .001) rs.push(q > .999 ? r : Object.assign({}, r, { ninku: r.ninku * q, est: r.est * q, disp: r.disp * q }));
        });
        res.accounts.push(mk('定期', t.js, rs, t.f, t.end, { term: true }));
      });
      // 途中の契約：残りの期間に去年と同じだけかかったら、いくら残るか
      if (p.today) res.accounts.forEach(function (A) {
        if (A.g !== o.key || !A.term || A.to < p.today || A.from > p.today) return;
        var a = addDays(p.today, -364), b = addDays(A.to, -365), n = 0, d = 0, any = false;
        rounds.forEach(function (r) { if (r.kind !== '定期') return; if (r.mid < a) any = true; if (r.mid >= a && r.mid <= b) { n += r.ninku; d += r.disp; } });
        if (p.prevReady && any) { A.fcNinku = r2(n); A.fcRest = Math.round(A.rest - n * unit - d); A.fcRate = A.amount ? A.fcRest / A.amount : null; }
      });
      var one = js.filter(function (j) { return j.kind !== '年間'; });
      var inFy = rounds.filter(function (r) { return r.mid >= F && r.mid <= T; });
      if (!terms.length && one.length && inFy.some(function (r) { return r.kind === '定期'; })) {   // 年間契約のない、季節のお手入れ：今年度をまとめて見る。最後の請求より後の分は「請求前」
        var care = one.filter(function (j) { return jobEnd(j) >= F && /手入|剪定|除草|刈り?込|草刈|管理|消毒|防除|散布/.test(j.name); });
        if (care.length) {
          var last = care.map(jobEnd).sort().pop(), rs = inFy.filter(function (r) { return r.kind === '定期'; }), done = rs.filter(function (r) { return r.from <= addDays(last, 14); }), later = rs.filter(function (r) { return done.indexOf(r) < 0; });
          if (done.length) { res.accounts.push(mk('定期', care, done, F, T, { care: true, unbilled: r2(later.reduce(function (s, r) { return s + r.ninku; }, 0)) })); later.forEach(function (r) { used[r.kind + r.from + r.job] = 1; }); one = one.filter(function (j) { return care.indexOf(j) < 0; }); }
        }
      }
      // 単発：手で結びつけた分 → 1つしかなければそれ → 作業の言葉と時期の近さ
      var tan = inFy.filter(function (r) { return r.kind === '単発'; }), got = {};
      tan.forEach(function (r) {
        var j = one.filter(function (x) { return x.id === r.job; })[0], auto = false;
        if (!j && !r.job) { auto = true; j = pick(r, one.filter(function (x) { return !tan.some(function (q) { return q.job === x.id; }); }), one.length === 1 && !terms.length); }
        if (j) { (got[j.id] = got[j.id] || { j: j, rs: [], auto: false }).rs.push(r); if (auto) got[j.id].auto = true; }
      });
      Object.keys(got).forEach(function (id) { var x = got[id]; res.accounts.push(mk('単発', [x.j], x.rs, x.rs[x.rs.length - 1].from, x.rs[0].to, { autoLink: x.auto })); });
      one.forEach(function (j) { if (!got[j.id] && jobEnd(j) >= F) res.noWork.push(Object.assign({ gname: o.name }, j)); });
      // 金額が結びついていない分
      ['定期', '単発'].forEach(function (k) {
        if (o.type === 'con' && Object.keys(siteDone).some(function (q) { return q.indexOf(o.key + '|') === 0; })) {
          if (k === '単発') return; var left = {}, ln = 0; o.items.forEach(function (x) { var sn = p.siteName ? p.siteName(x.r.site) : x.r.site || ''; if (siteDone[o.key + '|' + sn] || x.r.date < F || x.r.date > T) return; left[sn] = 1; ln += +x.r.ninku || 0; }); left = Object.keys(left).filter(Boolean);
          if (ln >= .5) res.noAmount.push({ g: o.key, name: o.name + '（' + left.slice(0, 2).join('・') + (left.length > 2 ? 'ほか' : '') + '）', kind: '', ninku: r2(ln), disposal: 0, rounds: [] }); return;
        }
        var rs = inFy.filter(function (r) { return r.kind === k && !isUsed(r); }); if (!rs.length) return;
        res.noAmount.push({ g: o.key, name: o.name, kind: k, ninku: r2(rs.reduce(function (s, r) { return s + r.ninku; }, 0)), disposal: Math.round(rs.reduce(function (s, r) { return s + r.disp; }, 0)), rounds: rs });
      });
    });
    res.accounts.sort(function (a, b) { return a.rest - b.rest; }); res.noAmount.sort(function (a, b) { return b.ninku - a.ninku; }); res.lostDisposal = Math.round(res.lostDisposal);
    return res;
    function pick(r, list, only) {   // 作業の言葉が重なり、納期がいちばん近い案件。only＝ほかに候補がないとき
      if (only && list.length === 1) return list[0]; var bs = -1e9, j = null;
      list.forEach(function (x) { var w = wordsOf(x.name), hit = r.words.filter(function (q) { return w.indexOf(q) >= 0; }).length; if (!hit) return; var gap = dayNo(jobEnd(x)) - dayNo(r.to); if (gap < -45) return; var v = hit * 100 - Math.abs(gap) / 2; if (v > bs) { bs = v; j = x; } });
      return j;
    }
    function siteRounds(o, site, f, t) {   // 委託の中の1か所だけの回（定期・単発は分けない）
      return blocks(o.items.filter(function (x) { return x.r.site === site && x.r.date >= f && x.r.date <= t; }).map(function (x) { return { date: x.r.date, x: x }; })).map(function (b) {
        var R = { kind: '', job: '', from: b[0].date, to: b[b.length - 1].date, season: '', ninku: r2(b.reduce(function (s, y) { return s + (+y.x.r.ninku || 0); }, 0)), est: r2(b.reduce(function (s, y) { return s + (y.x.r.est ? +y.x.r.ninku : 0); }, 0)), words: topWords(b.map(function (y) { return y.x; })), rids: b.map(function (y) { return y.x.r.rid; }).filter(Boolean), days: Object.keys(b.reduce(function (s, y) { s[y.date] = 1; return s; }, {})).length, disp: 0, slips: 0, free: 0 };
        (dispBy[o.key] || []).forEach(function (d) { if (d.site === site && dayNo(d.date) >= dayNo(R.from) - 5 && dayNo(d.date) <= dayNo(R.to) + 20) { R.disp += +d.amount || 0; R.slips++; if (!(+d.amount)) R.free++; } });
        return R;
      }).reverse();
    }
  }

  /* ================= 請求の明細（BOARD用） =================
     xs：summarize の items（日報のない人の分も入っている）。日ごと（委託は場所ごとにも分ける）に、1人1日＝1人工までで数える。
     半日だけの人は 0.5 のように日報のとおり。over＝true なら、1.25人工のような延びた分も数える */
  function billDays(xs, opt) {
    opt = opt || {}; var by = {}, name = opt.siteName || function (x) { return x.g.type === 'con' ? x.r.site || '' : ''; };
    xs.forEach(function (x) {
      var d = x.r.date; if (!d || (opt.from && d < opt.from) || (opt.to && d > opt.to)) return;
      var st = name(x), k = d + '|' + st, o = by[k] || (by[k] = { k: k, date: d, site: st, who: {}, works: [], t: 0, w: 0 }), n = person(x.r.author), v = +x.r.ninku || 0, p = o.who[n] || (o.who[n] = { n: n, v: 0, est: true });
      p.v += v; if (!x.r.est) { p.est = false; if (String(x.r.work || '').trim()) o.works.push({ who: n, work: String(x.r.work).trim() }); }
      if (x.t != null) { o.t += v * x.t; o.w += v; }
    });
    var q4 = function (v) { return Math.round(v * 4) / 4; };
    return Object.keys(by).sort().map(function (k) {
      var o = by[k], ps = Object.keys(o.who).map(function (n) { return o.who[n]; }).filter(function (p) { return p.v > 0; }), sum = function (f) { return q4(ps.reduce(function (s, p) { return s + f(p); }, 0)); };
      return { k: k, date: o.date, site: o.site, people: ps, q: sum(function (p) { return Math.min(1, p.v); }), qo: sum(function (p) { return p.v; }), works: o.works, one: o.w > 0 && o.t / o.w < .5, name: billName(o.works) };
    }).filter(function (o) { return o.people.length; });
  }
  /* AIが使えないときの品名：日報の言葉を、くり返しと、お客さんに関係のない言葉を除いてつなぐ */
  function billName(works) {
    var seen = {}, out = [];
    works.forEach(function (w) {
      String(w.work).replace(/刈り込み/g, '刈込み').split(/[\n\r、,，・／/。\s]+/).forEach(function (t) {
        t = t.replace(/[（(][^）)]*[）)]?/g, '').replace(/[0-9０-９]+本$/, '').replace(/など$/, '').trim(); var k = norm(t);
        if (!t || t.length > 18 || seen[k] || /^(お?手入れ|片付け|片づけ|作業|その他|朝一|午前|午後|残り)$|邸|ゴミ|会社|処分場|捨て/.test(t)) return;
        seen[k] = 1; out.push(t);
      });
    });
    return out.slice(0, 7).join('・');
  }
  function billVisits(ds) { var n = 0, last = null; ds.slice().sort().forEach(function (d) { if (last == null || dayNo(d) - last > GAP) n++; last = dayNo(d); }); return n; }   // 何回に分けて入ったか（残材の台数のはじめの値）
  /* B：{days:[{on,date,site,name,q}], labor, waste:{on,q,p}, extra:[{n,q,u,p}], rate} → BOARDに貼る行と合計。消費税と合計はBOARDが計算するので、行には入れない */
  function billRows(B) {
    var rows = [], sub = 0, nk = 0, add = function (n, q, u, p) { rows.push(['##通常##', String(n).replace(/[\t\r\n]+/g, ' ').trim(), q, u, p]); sub += Math.round(q * p); };
    B.days.forEach(function (d) { if (!d.on || !(d.q > 0)) return; nk += d.q; add((+d.date.slice(5, 7)) + '/' + (+d.date.slice(8, 10)) + '　' + (d.site ? d.site + '　' : '') + d.name, d.q, '人工', B.labor); });
    if (B.waste && B.waste.on && B.waste.q > 0) add('残材処分費', B.waste.q, '台', B.waste.p);
    (B.extra || []).forEach(function (e) { if (e.n && e.q > 0) add(e.n, e.q, e.u || '式', e.p || 0); });
    var fee = Math.round(sub * (B.rate || 0) / 100);
    if (rows.length) { rows.push(['##小計行##', '小計', '', '', '']); if (fee) rows.push(['##通常##', '諸経費', 1, '式', fee]); }
    var tax = Math.floor((sub + fee) * .1); return { rows: rows, ninku: r2(nk), sub: sub, fee: fee, total: sub + fee, tax: tax, all: sub + fee + tax };
  }

  root.NinkuCore = { SEASONS: SEASONS, GAP: GAP, norm: norm, conKey: conKey, person: person, people: people, fyOf: fyOf, seasonOf: seasonOf, dayNo: dayNo, wordKind: wordKind, groupOf: groupOf, addMissing: addMissing, classify: classify, blocks: blocks, summarize: summarize, accounts: accounts, resolver: resolver, siteNo: siteNo, siteKey: siteKey, sameSites: sameSites, billDays: billDays, billName: billName, billVisits: billVisits, billRows: billRows, matchJob: matchJob, targetsOf: targetsOf, addDays: addDays, r2: r2 };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.NinkuCore;
