// 樹木キノコ判別アプリ 専用GAS本体（gas/kinoko_app.gs）
// ※共通の genba_app.gs や timecard_app.gs とは独立して動きます。

var KINOKO_TZ = 'Asia/Tokyo';
var KINOKO_DEFAULT_LIMIT = 50;
var KINOKO_DEFAULT_MODEL = 'gemini-2.5-flash';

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
        hasKey: !!PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY')
      });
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

  var rootFolder = findOrCreateFolder_(DriveApp.getRootFolder(), '社内アプリ');
  var appFolder = findOrCreateFolder_(rootFolder, '樹木キノコ判別');
  var fyName = getFiscalYearLabel_(new Date());
  var fyFolder = findOrCreateFolder_(appFolder, fyName);
  props.setProperty('FOLDER_ID', fyFolder.getId());

  try {
    var file = DriveApp.getFileById(ss.getId());
    file.moveTo(appFolder);
  } catch (e) {}

  Logger.log('初期設定が完了しました。シートID: ' + ss.getId() + ' / 年度フォルダ: ' + fyName);
}

// 写真と特徴からGeminiでキノコを判別する
function handleIdentify_(body) {
  return withLock_(function () {
    var props = PropertiesService.getScriptProperties();
    var apiKey = props.getProperty('GEMINI_API_KEY');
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

    var model = st.model || KINOKO_DEFAULT_MODEL;
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);
    var payload = {
      contents: [{ role: 'user', parts: parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    };

    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    var code = res.getResponseCode();
    var text = res.getContentText();
    if (code !== 200) {
      var errMsg = 'AIとの通信に失敗しました（状態コード ' + code + '）。少し時間をおくか、特徴絞り込みをお使いください。';
      appendLog_(body.by || '未設定', body.site || '', '', '失敗', Math.max(0, st.limit - st.used), 'HTTP ' + code);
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
    appendLog_(body.by || '未設定', body.site || '', topName, '成功', remaining, '');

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
    '・可能な限り、下の「社内図鑑リスト（100種）」にある和名とIDを優先して照合してください。リストに無い種が濃厚な場合は id を空文字にして和名を書いてください。',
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
    var logRows = log.getRange(2, 1, log.getLastRow() - 1, 5).getValues();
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

function getFiscalYearLabel_(d) {
  var y = Number(Utilities.formatDate(d, KINOKO_TZ, 'yyyy'));
  var m = Number(Utilities.formatDate(d, KINOKO_TZ, 'MM'));
  var fy = (m >= 4) ? y : (y - 1);
  return fy + '年度';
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

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
