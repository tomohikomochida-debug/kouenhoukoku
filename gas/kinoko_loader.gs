// 樹木キノコ判別アプリ 読み込み係（GASのエディタにそのまま貼るファイル）
// GitHub の本体（gas/kinoko_app.gs）を自動で読み込んで実行します。

var SRC_URL = 'https://raw.githubusercontent.com/tomohikomochida-debug/kouenhoukoku/main/gas/kinoko_app.gs';
var BACKUP_NAME = 'kinoko_app_backup.gs';
var CACHE_KEY = 'kinoko_src_cache_v1';
var CACHE_SEC = 300; // 5分ごとに最新版を確認

function fetchCode_() {
  var cache = CacheService.getScriptCache();
  var code = cache.get(CACHE_KEY);
  if (!code) {
    try {
      var res = UrlFetchApp.fetch(SRC_URL, { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) {
        code = res.getContentText();
        if (code && code.length < 95000) {
          cache.put(CACHE_KEY, code, CACHE_SEC);
        }
        saveBackup_(code);
      }
    } catch (e) {
      // 通信失敗時は控えから読む
    }
  }
  if (!code) {
    code = readBackup_();
  }
  if (!code) {
    throw new Error('本体ファイルを読み込めませんでした。GitHubに gas/kinoko_app.gs が上がっているか確認してください。');
  }
  return code;
}

function saveBackup_(code) {
  try {
    // 中身が変わったときだけ書き直す（5分ごとにドライブへ書かないように）
    var props = PropertiesService.getScriptProperties();
    var h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, code, Utilities.Charset.UTF_8));
    if (props.getProperty('BACKUP_HASH') === h) return;
    props.setProperty('BACKUP_HASH', h);
    var it = DriveApp.getFilesByName(BACKUP_NAME);
    if (it.hasNext()) {
      it.next().setContent(code);
    } else {
      DriveApp.createFile(BACKUP_NAME, code, MimeType.PLAIN_TEXT);
    }
  } catch (e) {}
}

function readBackup_() {
  try {
    var it = DriveApp.getFilesByName(BACKUP_NAME);
    if (it.hasNext()) return it.next().getBlob().getDataAsString('UTF-8');
  } catch (e) {}
  return '';
}

function runEntry_(fnName, arg) {
  var code = fetchCode_();
  var fn = new Function('arg', code + '\nreturn ' + fnName + '(arg);');
  return fn(arg);
}

function doGet(e) { return runEntry_('doGet', e); }
function doPost(e) { return runEntry_('doPost', e); }
function setup() { return runEntry_('setup'); }

/* 権限の確認用（呼ばれません）。本体が使う Google のサービスをここに書いておくと、最初の許可で一緒に許可されます */
function permissions_() {
  SpreadsheetApp.openById(''); SpreadsheetApp.create(''); DriveApp.getFoldersByName(''); DriveApp.getFileById('');
  UrlFetchApp.fetch(''); LockService.getScriptLock(); CacheService.getScriptCache();
}
