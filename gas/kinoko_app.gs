// 樹木キノコ判別アプリ 専用GAS本体（gas/kinoko_app.gs）
// ※共通の genba_app.gs や timecard_app.gs とは独立して動きます。

var KINOKO_TZ = 'Asia/Tokyo';
var KINOKO_DEFAULT_LIMIT = 50;
var KINOKO_DEFAULT_MODEL = 'gemini-3.8-flash';   // 現場アプリGASと同じ。「設定」シートの「AIモデル名」で変えられる
var KINOKO_BACKUP_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];   // 上のモデルが使えないときに順に試す
// ログインの確認先（現場アプリGAS）。変わったときはスクリプトプロパティ MAIN_GAS_URL に新しいURLを入れる
var KINOKO_MAIN_GAS_URL = 'https://script.google.com/macros/s/AKfycbzCkxdDCT3hnSEbtpcbQcvOcsehvX5pLUzZ8xFBIxQ40qvRmwmnixJ3q_vEr7X0v-vm7A/exec';

function doGet(e) {
  try {
    var p = (e && e.parameter) ? e.parameter : {};
    var action = p.action || 'ping';
    if (action === 'ping') {
      return jsonOut_({ ok: true, app: 'kinoko' });
    }
    if (action === 'status') {
      var st = getUsageStatus_();
      return jsonOut_({
        ok: true,
        used: st.used,
        limit: st.limit,
        remaining: Math.max(0, st.limit - st.used),
        hasKey: !!geminiKey_()
      });
    }
    if (action === 'refPhotos') {
      return jsonOut_({ ok: true, photos: listRefPhotos_() });
    }
    return jsonOut_({ ok: false, error: '不明な依頼です（' + action + '）' });
  } catch (err) {
    return jsonOut_({ ok: false, error: '読み込み中にエラーが起きました：' + err.message });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    var action = body.action || body.mode || '';
    if (action === 'identify') {
      return jsonOut_(handleIdentify_(body));
    }
    if (action === 'ping') {
      return jsonOut_({ ok: true, app: 'kinoko' });
    }
    if (action === 'refPhotoSet') {
      return jsonOut_(refPhotoSet_(body));
    }
    if (action === 'refPhotoState') {
      return jsonOut_(refPhotoState_(body));
    }
    return jsonOut_({ ok: false, error: '対応していない操作です（' + action + '）' });
  } catch (err) {
    return jsonOut_({ ok: false, error: '処理中にエラーが起きました：' + err.message });
  }
}

// 初回に1回だけ実行する初期設定
function setup() {
  var props = PropertiesService.getScriptProperties();
  var sheetId = props.getProperty('SHEET_ID');
  var ss;

  if (sheetId) {
    try {
      ss = SpreadsheetApp.openById(sheetId);
    } catch (e) {
      ss = null;
    }
  }

  if (!ss) {
    ss = SpreadsheetApp.create('樹木キノコ判別_AI管理');
    ss.setSpreadsheetTimeZone(KINOKO_TZ);
    props.setProperty('SHEET_ID', ss.getId());
  } else {
    ss.setSpreadsheetTimeZone(KINOKO_TZ);
  }

  var cfg = ss.getSheetByName('設定');
  if (!cfg) {
    cfg = ss.getSheets()[0];
    cfg.setName('設定');
    cfg.getRange(1, 1, 3, 3).setValues([
      ['項目', '値', '説明'],
      ['1日のAI上限', KINOKO_DEFAULT_LIMIT, '1日にAI判別できる最大回数（無料枠の使いすぎ防止）'],
      ['AIモデル名', KINOKO_DEFAULT_MODEL, '使用するGeminiのモデル名']
    ]);
    cfg.setFrozenRows(1);
    cfg.autoResizeColumns(1, 3);
  }

  var log = ss.getSheetByName('AIの利用記録');
  if (!log) {
    log = ss.insertSheet('AIの利用記録');
    log.getRange(1, 1, 1, 7).setValues([[
      '日時', '使った人', '現場名', '候補1位', '結果', '残り回数', 'メモ・エラー'
    ]]);
    log.setFrozenRows(1);
    log.autoResizeColumns(1, 7);
  }

  // 「社内アプリ」フォルダは、すでにあるもの（持田園社員共有用フォルダの中など）を探して使う。無いときだけマイドライブに作る
  var found = DriveApp.getFoldersByName('社内アプリ');
  var rootFolder = found.hasNext() ? found.next() : DriveApp.createFolder('社内アプリ');
  var appFolder = findOrCreateFolder_(rootFolder, '樹木キノコ判別');

  try {
    var file = DriveApp.getFileById(ss.getId());
    file.moveTo(appFolder);
  } catch (e) {}

  Logger.log('初期設定が完了しました。スプレッドシート：' + ss.getUrl() + ' ／ 置き場所：社内アプリ ＞ 樹木キノコ判別');
  Logger.log('次は ⚙プロジェクトの設定 ＞ スクリプト プロパティに GEMINI_API_KEY を登録して、ウェブアプリとしてデプロイしてください。');
}

// 写真と特徴からGeminiでキノコを判別する
function handleIdentify_(body) {
  // URL が公開の場所に載るので、社員（タイムカードでログインした人）だけが使えるようにする
  var me = verifyLogin_(body.token);
  if (!me.ok) return me;
  body.by = me.disp || body.by || '';
  return withLock_(function () {
    var props = PropertiesService.getScriptProperties();
    var apiKey = geminiKey_();
    if (!apiKey) {
      return {
        ok: false,
        error: 'AIの鍵（GEMINI_API_KEY）がまだ設定されていません。GASのスクリプトプロパティに入れてください。'
      };
    }

    var st = getUsageStatus_();
    if (st.used >= st.limit) {
      appendLog_(body.by || '未設定', body.site || '', '', '上限到達', 0, '本日の上限（' + st.limit + '回）に達しました');
      return {
        ok: false,
        code: 'limit',
        error: '本日のAI判別の上限（' + st.limit + '回）に達しました。「特徴だけで候補を絞る」をお使いください。',
        used: st.used,
        limit: st.limit
      };
    }

    var images = Array.isArray(body.images) ? body.images.slice(0, 2) : [];
    if (images.length === 0) {
      return { ok: false, error: '写真が届いていません。写真を1枚以上選んでからもう一度お試しください。' };
    }

    var clues = body.clues || {};
    var catalog = body.catalog || '';
    var promptText = buildPrompt_(clues, catalog);

    var parts = [{ text: promptText }];
    for (var i = 0; i < images.length; i++) {
      var b64 = String(images[i] || '').replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      if (b64) {
        parts.push({
          inline_data: {
            mime_type: 'image/jpeg',
            data: b64
          }
        });
      }
    }

    var payload = {
      contents: [{ role: 'user', parts: parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    };

    // 設定のモデル → 予備のモデルの順に試す（モデルの終了・混雑で止まらないように）
    var models = [st.model || KINOKO_DEFAULT_MODEL].concat(KINOKO_BACKUP_MODELS).filter(function (m, i, a) { return m && a.indexOf(m) === i; });
    var code = 0, text = '', usedModel = '', tried = [];
    for (var mi = 0; mi < models.length; mi++) {
      usedModel = models[mi];
      var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(usedModel) + ':generateContent', {
        method: 'post',
        contentType: 'application/json',
        headers: { 'x-goog-api-key': apiKey },   // 鍵はURLに載せない
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      code = res.getResponseCode();
      text = res.getContentText();
      if (code === 200) break;
      tried.push(usedModel + ':' + code);
      if (code === 401 || code === 403) break;   // 鍵の間違いは、ほかのモデルでも同じ
    }
    if (code !== 200) {
      var errMsg = (code === 401 || code === 403)
        ? 'AIの鍵（GEMINI_API_KEY）が正しくないようです。GASのスクリプトプロパティを確認してください。'
        : 'AIとの通信に失敗しました（状態コード ' + code + '）。少し時間をおくか、特徴絞り込みをお使いください。';
      appendLog_(body.by || '未設定', body.site || '', '', '失敗', Math.max(0, st.limit - st.used), tried.join(' / '));
      return { ok: false, error: errMsg };
    }

    var parsed = JSON.parse(text);
    var aiText = '';
    try {
      aiText = parsed.candidates[0].content.parts[0].text;
    } catch (e) {
      appendLog_(body.by || '未設定', body.site || '', '', '空応答', Math.max(0, st.limit - st.used), '応答の読み取り失敗');
      return { ok: false, error: 'AIから判別結果が返りませんでした。写真の角度を変えてお試しください。' };
    }

    var resultObj;
    try {
      var cleaned = aiText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      resultObj = JSON.parse(cleaned);
    } catch (e) {
      appendLog_(body.by || '未設定', body.site || '', '', '形式エラー', Math.max(0, st.limit - st.used), 'JSON解析失敗');
      return { ok: false, error: 'AIの返答をうまく読み取れませんでした。もう一度お試しください。' };
    }

    var candidates = Array.isArray(resultObj.candidates) ? resultObj.candidates.slice(0, 3) : [];
    var topName = candidates.length > 0 ? (candidates[0].name || '') : '';
    var newUsed = st.used + 1;
    var remaining = Math.max(0, st.limit - newUsed);
    appendLog_(body.by || '未設定', body.site || '', topName, '成功', remaining, usedModel === models[0] ? '' : '予備のモデルを使用：' + usedModel);

    return {
      ok: true,
      candidates: candidates,
      summary: resultObj.summary || '',
      caution: resultObj.caution || '※これは樹木の診断補助です。食用・毒の判断には使わないでください。',
      used: newUsed,
      limit: st.limit,
      remaining: remaining
    };
  });
}

function buildPrompt_(clues, catalog) {
  return [
    'あなたは日本の樹木医・都市緑地と森林病害の専門家です。',
    '都会の公園・街路樹・緑地で撮影されたキノコの写真と詳細な特徴から、候補を上位3つ挙げてください。',
    '【重要ルール】',
    '・すべて日本語で分かりやすく答えてください（現場スタッフが読める言葉にする）。',
    '・可能な限り、下の「社内図鑑リスト」にある和名とIDを優先して照合してください。リストに無い種が濃厚な場合は id を空文字にして和名を書いてください。',
    '・傘の裏（ヒダの色・並び・つき方／管孔の形・色・変色性）や柄のツバ・ツボなど、現場で追加確認すべき点を具体的に書いてください。',
    '・食用・毒の判定は絶対に行わず、樹木の腐朽リスクや公園管理上の安全確認に焦点を当ててください。',
    '',
    '【現場で入力された特徴】',
    '・生えている場所：' + (clues.place || '未入力'),
    '・硬さ・肉質：' + (clues.hardness || '未入力'),
    '・全体の形・傘の裏のつくり：' + (clues.shape || '未入力'),
    '・傘の色：' + (clues.color || '未入力'),
    '・傘の裏（ヒダ・管孔）の色：' + (clues.underColor || '未入力'),
    '・ヒダ・管孔の細かい特徴：' + (clues.gillDetail || '未入力'),
    '・表面の質感・模様：' + (clues.surface || '未入力'),
    '・柄・ツバ・ツボの特徴：' + (clues.stipe || '未入力'),
    '・発生時期：' + (clues.season || '未入力'),
    '・樹種：' + (clues.tree || '未入力'),
    '・現場メモ：' + (clues.note || 'なし'),
    '',
    '【社内図鑑リスト（ID:和名/区分/腐朽型/主な部位）】',
    catalog || '（リスト省略）',
    '',
    '【出力するJSONの形（このキー名で厳守）】',
    '{',
    '  "summary": "写真全体から見える特徴の短いまとめ（60文字以内）",',
    '  "caution": "現場での注意点や追加で見るべき箇所（60文字以内）",',
    '  "candidates": [',
    '    {',
    '      "id": "図鑑ID（なければ空文字）",',
    '      "name": "キノコの和名",',
    '      "confidence": "高い / 中くらい / 低い のいずれか",',
    '      "reason": "この候補を選んだ根拠（写真と特徴の一致点）",',
    '      "checkPoint": "似ている種と見分けるための確認ポイント（ヒダ・管孔・柄など）"',
    '    }',
    '  ]',
    '}'
  ].join('\n');
}

function getUsageStatus_() {
  var ss = getSpreadsheet_();
  var limit = KINOKO_DEFAULT_LIMIT;
  var model = KINOKO_DEFAULT_MODEL;
  var used = 0;

  if (!ss) {
    return { used: 0, limit: limit, model: model };
  }

  var cfg = ss.getSheetByName('設定');
  if (cfg && cfg.getLastRow() >= 2) {
    var rows = cfg.getRange(2, 1, cfg.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i][0] === '1日のAI上限' && Number(rows[i][1]) > 0) {
        limit = Number(rows[i][1]);
      }
      if (rows[i][0] === 'AIモデル名' && String(rows[i][1]).trim()) {
        model = String(rows[i][1]).trim();
      }
    }
  }

  var log = ss.getSheetByName('AIの利用記録');
  if (log && log.getLastRow() >= 2) {
    var today = Utilities.formatDate(new Date(), KINOKO_TZ, 'yyyy-MM-dd');
    var n = Math.min(log.getLastRow() - 1, Math.max(300, limit * 4));   // 今日の分が入る範囲だけ読む
    var logRows = log.getRange(log.getLastRow() - n + 1, 1, n, 5).getValues();
    for (var j = 0; j < logRows.length; j++) {
      var dtVal = logRows[j][0];
      var dtStr = (dtVal instanceof Date)
        ? Utilities.formatDate(dtVal, KINOKO_TZ, 'yyyy-MM-dd')
        : String(dtVal || '').slice(0, 10);
      if (dtStr === today && logRows[j][4] === '成功') {
        used++;
      }
    }
  }
  return { used: used, limit: limit, model: model };
}

function appendLog_(by, site, topName, status, remaining, note) {
  try {
    var ss = getSpreadsheet_();
    if (!ss) return;
    var log = ss.getSheetByName('AIの利用記録');
    if (!log) return;
    var nowStr = Utilities.formatDate(new Date(), KINOKO_TZ, 'yyyy-MM-dd HH:mm:ss');
    log.appendRow([nowStr, by, site, topName, status, remaining, note]);
  } catch (e) {}
}

function getSpreadsheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) return null;
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    return null;
  }
}

function findOrCreateFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

// タイムカードのログイン（合言葉）を現場アプリGASに問い合わせて確かめる。確かめた結果は6時間覚えておく
function verifyLogin_(token) {
  token = String(token || '');
  if (!token) return { ok: false, code: 'auth', error: 'AIで判別するには、タイムカードでログインしてください。' };
  var key = 'me2_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8));
  var cache = CacheService.getScriptCache();
  var hit = cache.get(key);
  if (hit) { try { var hj = JSON.parse(hit); return { ok: true, disp: hj.disp, role: hj.role }; } catch (e0) {} }
  var url = PropertiesService.getScriptProperties().getProperty('MAIN_GAS_URL') || KINOKO_MAIN_GAS_URL;
  try {
    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'text/plain;charset=utf-8',
      payload: JSON.stringify({ app: 'timecard', action: 'me', token: token }),
      muteHttpExceptions: true
    });
    var d = JSON.parse(res.getContentText());
    if (d && d.ok && d.me) {
      var disp = String(d.me.disp || d.me.name || '社員');
      var role = d.me.role === 'boss' ? 'boss' : (d.me.role === 'office' ? 'office' : (d.me.admin ? 'office' : 'staff'));
      cache.put(key, JSON.stringify({ disp: disp, role: role }), 6 * 60 * 60);
      return { ok: true, disp: disp, role: role };
    }
    if (d && d.code === 'auth') return { ok: false, code: 'auth', error: 'ログインの期限が切れました。タイムカードでログインし直してください。' };
    return { ok: false, error: 'ログインを確かめられませんでした：' + ((d && d.error) || '不明') };
  } catch (e) {
    return { ok: false, error: 'ログインを確かめられませんでした（通信エラー）。少し時間をおいてお試しください。' };
  }
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// AIの鍵。「ここに鍵を貼る」などの仮の文字のままなら、まだ無いものとして扱う
function geminiKey_() {
  var k = String(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '').trim();
  return k.length >= 30 && !/[^\x21-\x7e]/.test(k) ? k : '';
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


// ==================== 図鑑の写真を自社の写真に差し替える ====================
// 写真はドライブ「社内アプリ ＞ 樹木キノコ判別 ＞ 図鑑の写真」に置き、どの種のどの枠に使うかを「図鑑の写真」シートに残す。
// 差し替えても前の写真は消さない。いちばん新しい「使用中」の写真が図鑑に出る。
// 「外す」と、その写真は「外した」になり、1つ前の写真（なければネットの写真）に戻る。外したものは「元に戻す」で使用中に戻せる。
var REF_HEAD = ['記録番号', '種の番号', '和名', '学名', '枠', 'ファイルID', '撮った日', '撮った場所', '入れた人', '入れた日時', '状態'];

function refSheet_() {
  var ss = getSpreadsheet_();
  if (!ss) throw new Error('管理用のスプレッドシートが見つかりません。GASで setup を実行してください。');
  var sh = ss.getSheetByName('図鑑の写真');
  if (!sh) {
    sh = ss.insertSheet('図鑑の写真');
    sh.getRange(1, 1, 1, REF_HEAD.length).setValues([REF_HEAD]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function refFolder_() {
  var found = DriveApp.getFoldersByName('社内アプリ');
  var root = found.hasNext() ? found.next() : DriveApp.createFolder('社内アプリ');
  return findOrCreateFolder_(findOrCreateFolder_(root, '樹木キノコ判別'), '図鑑の写真');
}

// 種ごと・枠ごとに、使用中の写真を新しい順に並べて返す（最初の1枚が図鑑に出る）
function listRefPhotos_() {
  var ss = getSpreadsheet_();
  if (!ss || !ss.getSheetByName('図鑑の写真')) return {};
  var sh = ss.getSheetByName('図鑑の写真');
  var n = sh.getLastRow() - 1;
  if (n < 1) return {};
  var rows = sh.getRange(2, 1, n, REF_HEAD.length).getValues();
  var out = {};
  rows.forEach(function (r) {
    if (!r[0] || !r[1]) return;
    var id = String(r[1]), slot = Number(r[4]) === 1 ? 1 : 0;
    if (!out[id]) out[id] = [[], []];
    out[id][slot].push({
      key: String(r[0]), fileId: String(r[5]),
      date: r[6] instanceof Date ? Utilities.formatDate(r[6], KINOKO_TZ, 'yyyy-MM-dd') : String(r[6] || ''),
      place: String(r[7] || ''), by: String(r[8] || ''),
      at: r[9] instanceof Date ? r[9].getTime() : 0, state: String(r[10] || '使用中')
    });
  });
  Object.keys(out).forEach(function (id) {
    out[id] = out[id].map(function (list) {
      return list.sort(function (a, b) { return b.at - a.at; });
    });
  });
  return out;
}

function refAdmin_(token) {
  var me = verifyLogin_(token);
  if (!me.ok) return me;
  if (me.role !== 'boss' && me.role !== 'office') return { ok: false, error: '図鑑の写真を差し替えられるのは、親方と事務担当だけです。' };
  return me;
}

function refPhotoSet_(body) {
  var me = refAdmin_(body.token);
  if (!me.ok) return me;
  var id = String(body.id || ''), img = String(body.image || '');
  if (!id || !img) return { ok: false, error: '種または写真がありません。' };
  var m = img.match(/^data:(image\/[a-z]+);base64,(.+)$/);
  if (!m) return { ok: false, error: '写真の形式を読み取れませんでした。' };
  return withLock_(function () {
    var key = 'R' + Utilities.formatDate(new Date(), KINOKO_TZ, 'yyyyMMddHHmmss') + Math.floor(Math.random() * 1000);
    var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], id + '_' + (body.name || '') + '_' + key + '.jpg');
    var f = refFolder_().createFile(blob);
    f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    refSheet_().appendRow([key, id, String(body.name || ''), String(body.sci || ''), Number(body.slot) === 1 ? 1 : 0, f.getId(),
      String(body.date || ''), String(body.place || ''), me.disp, new Date(), '使用中']);
    return { ok: true, key: key, photos: listRefPhotos_() };
  });
}

// 状態を「使用中」「外した」に切り替える（外す・元に戻す）
function refPhotoState_(body) {
  var me = refAdmin_(body.token);
  if (!me.ok) return me;
  var key = String(body.key || ''), st = body.state === '外した' ? '外した' : '使用中';
  return withLock_(function () {
    var sh = refSheet_();
    var n = sh.getLastRow() - 1;
    if (n < 1) return { ok: false, error: '写真の記録が見つかりません。' };
    var keys = sh.getRange(2, 1, n, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) {
        sh.getRange(i + 2, 11).setValue(st);
        return { ok: true, photos: listRefPhotos_() };
      }
    }
    return { ok: false, error: '写真の記録が見つかりません。' };
  });
}
