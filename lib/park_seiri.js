/* 公園報告：整理した画面（準備・入力・仕上げ）
   ・計算、保存、Excel、工種の中身には触らない。今までのボタンや関数を、並べ替えた画面から呼ぶだけ
   ・今までの画面（旧画面・新しい画面）はそのまま残る。いつでも戻せる
   ・画面の部品は、窓を開いたときに借りてきて、閉じたら元の場所へ返す（take / giveBack） */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const ON=()=>document.body.classList.contains('ui-seiri');
const PH=()=>matchMedia('(max-width:560px),(max-width:820px) and (min-height:520px)').matches;   // スマホ・iPadの縦は、列を下に置く（スマホの横向きは左に置く）
const UI_KEY='park_ui', PREV_KEY='park_ui_prev', FOLD_KEY='park_sr_folds', RECENT_KEY='park_recent_kinds';

/* ---------- 見た目 ---------- */
const css=document.createElement('style');
css.textContent=`
#sr,#srBg,#srTs{display:none}
body.ui-seiri{--bg:#F6F5F0;--panel:#fff;--panel2:#FBFAF6;--line:#D5D1C6;--ink:#22231F;--mut:#5B5750;--acc:#214A37;--warn:#8A4F14;--bad:#9A3A3A;--blue:#2F5F8F;
 --paper:#F6F5F0;--leaf:#214A37;--soft:#E5EDE7;--tape:#C77C30;--bark:#5B5750;
 color-scheme:light;background:#F6F5F0;color:var(--ink);height:100dvh;overflow:hidden}
body.ui-seiri>.app{display:none!important}
body.ui-seiri #sr{display:grid;grid-template-rows:auto minmax(0,1fr);height:100dvh;font-family:"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif;font-size:16px;line-height:1.55}
#sr *,#srSh *{box-sizing:border-box;min-width:0}
#sr [hidden],#srBg[hidden],#srTs[hidden]{display:none!important}
#sr button,#srSh button,#srTs button{font-family:inherit;cursor:pointer;touch-action:manipulation}
#sr :focus-visible,#srSh :focus-visible{outline:3px solid var(--tape);outline-offset:2px}
.srB{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:10px;padding:8px 14px;min-height:44px;font-weight:700;font-size:16px;line-height:1.35}
.srB.p{background:var(--leaf);border-color:var(--leaf);color:#fff}.srB.d{color:var(--bad);border-color:#D9B5B5}.srB.w{width:100%}.srB:disabled{opacity:.4}.srB.on{background:var(--leaf);border-color:var(--leaf);color:#fff}
.srS{font-size:13px;color:var(--bark)}.srN{font-variant-numeric:tabular-nums}
#srTop{background:var(--leaf);color:#fff;display:flex;align-items:center;gap:10px;padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top,0px))}
#srHome{flex:none;width:40px;min-height:44px;display:grid;place-items:center;color:#fff;text-decoration:none;font-size:26px;line-height:1;border-radius:10px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3)}
#srWho{flex:1 1 200px;background:none;border:0;text-align:left;padding:2px 6px;border-radius:8px;min-height:44px;line-height:1.3;color:#fff}
#srWho b{display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#srWho span{font-size:13px;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
#srWho.ng span{opacity:1;color:#FFD9A0;font-weight:700}
#srTabs{display:flex;background:rgba(0,0,0,.25);border-radius:12px;padding:3px}
#srTabs button{border:0;background:none;color:#fff;font-weight:700;font-size:16px;min-height:44px;padding:4px 22px;border-radius:10px;white-space:nowrap}
#srTabs button.on{background:#fff;color:var(--leaf)}
.srH{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:10px;min-height:44px;padding:4px 14px;font-weight:700;font-size:16px;white-space:nowrap}.srH:disabled{opacity:.35}.srH .i{display:none}
#srMain{display:grid;grid-template-columns:var(--sw,300px) minmax(0,1fr);min-height:0;position:relative}
#srSide{background:var(--paper);border-right:1px solid var(--line);overflow-y:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:8px}
#srMap{position:relative;overflow:hidden;background:#DEDCD2;touch-action:none}
#srMap .stage{position:absolute;inset:0;height:auto!important;width:auto!important;order:0;overflow:hidden}
body.ui-seiri canvas#cv{background:#DEDCD2;touch-action:none}
#srZoom{position:absolute;right:8px;top:10px;display:grid;gap:6px;z-index:8}#srZoom button{width:54px;min-height:46px;padding:0;background:rgba(255,255,255,.95);font-size:14px}#srZoom button.big{font-size:22px}
#srSum{position:absolute;left:10px;top:10px;z-index:8;background:rgba(255,255,255,.95);max-width:calc(100% - 90px);text-align:left;padding:6px 12px}
#srSum em{display:block;font-style:normal;font-size:13px;color:#8A4F14}
#srTip{position:absolute;left:50%;transform:translateX(-50%);bottom:12px;z-index:7;background:rgba(34,35,31,.9);color:#fff;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;max-width:calc(100% - 20px);width:max-content;text-align:center;pointer-events:none}
#srBar{position:absolute;left:calc(var(--sw,300px)/2 + 50%);transform:translateX(-50%);bottom:12px;z-index:9;width:max-content;max-width:calc(100% - 540px);background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.2);padding:10px 12px}
#srBar .r{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#srBar .t{font-weight:700;display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}#srBar .t i{width:16px;height:16px;border-radius:4px;flex:none}#srBar .t i.o{border-radius:50%}#srBar .t .srB{margin-left:auto}#srBar .t{flex-wrap:nowrap}#srBar .t>span{white-space:nowrap}
#srBar select{width:auto;font-size:16px;min-height:44px;padding:6px 8px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);font-weight:700}
#srBar input{font-size:18px;min-height:44px;width:92px;text-align:right;border:1px solid var(--line);border-radius:8px;background:#FBFAF6;color:var(--ink);padding:6px 8px;font-weight:700}
.srK{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:2px 10px;align-items:center;text-align:left;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:12px;padding:8px 12px;min-height:54px;line-height:1.3;width:100%}
.srK i{width:18px;height:18px;border-radius:4px}.srK i.o{border-radius:50%}.srK b{font-size:15.5px;overflow-wrap:anywhere}.srK small{display:block;font-size:13px;color:var(--bark)}.srK em{font-style:normal;font-weight:700;font-size:15px}
.srK.on{border:2px solid var(--leaf);background:var(--soft);padding:7px 11px}
.srK.fix{border-color:var(--leaf)}.srK.fix.on{background:var(--leaf);color:#fff}.srK.fix.on small{color:#fff}
.srO{background:var(--soft);border-radius:12px;padding:10px;margin-top:-2px}
.srG{display:flex;background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}.srG button{flex:1;white-space:nowrap;border:0;background:none;color:var(--ink);min-height:44px;font-weight:700;padding:4px 6px;font-size:14.5px}.srG button.on{background:var(--leaf);color:#fff}
.srR{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.srR button{border:2px solid var(--line);background:#fff;color:var(--ink);border-radius:10px;min-height:48px;padding:2px;font-weight:700;line-height:1.15;font-size:16px}.srR small{display:block;font-size:11.5px;font-weight:400;white-space:nowrap;letter-spacing:-.03em}.srR button.on{border-color:var(--leaf);background:var(--leaf);color:#fff}
.srD{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.srD.one{grid-template-columns:1fr}.srD label{font-size:13px;color:var(--bark)}
.srD input,.srD select{font-size:16px;min-height:44px;width:100%;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);padding:6px 8px}
.srP{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:4px 10px;align-items:center;text-align:left;width:100%;min-height:64px;line-height:1.4;font-size:16px}
.srP i{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:14px;background:var(--leaf);color:#fff}.srP.no i{background:#fff;border:2px solid var(--tape);color:#8A4F14}.srP small{display:block;font-size:13.5px;color:var(--bark)}.srP.no small{color:#8A4F14;font-weight:700}.srP u{text-decoration:none;color:var(--leaf);font-weight:700;font-size:14px}
.srF{border-top:1px solid var(--line);padding-top:4px}.srF>summary{cursor:pointer;font-weight:700;color:var(--bark);min-height:44px;display:flex;align-items:center;gap:8px;list-style:none}.srF>summary::-webkit-details-marker{display:none}.srF>summary::before{content:"▸"}.srF[open]>summary::before{content:"▾"}
.srL{display:grid;gap:8px;padding-bottom:8px}
.srL>button{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;text-align:left;line-height:1.4}.srL small{display:block;font-weight:400;font-size:13.5px;color:var(--bark)}.srL button.cur{border:2px solid var(--leaf);background:var(--soft)}
.srNote{background:#FFF3D6;color:#7A5B12;border-radius:10px;padding:10px 12px;font-size:14.5px;margin:0 0 10px}
.srSw{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:48px;border-bottom:1px solid var(--line);font-weight:700;font-size:16px}.srSw input{width:26px;height:26px;min-height:0;accent-color:var(--leaf);flex:none}
@media (max-width:560px),(max-width:820px) and (min-height:520px){
 #srTop{flex-wrap:wrap;gap:6px 8px;padding:6px 10px;padding-top:calc(6px + env(safe-area-inset-top,0px))}#srWho{flex:1 1 90px;padding:2px}#srTabs{order:9;flex:1 1 100%}#srTabs button{flex:1;min-height:40px;padding:4px}.srH{padding:4px 11px}#srMo{font-size:14px;padding:4px 9px}#srHome{width:34px}
 #srMain{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
 #srMap{grid-row:1}#srSide{border-right:0;border-top:1px solid var(--line)}
 #sr:not([data-v=input]) #srMain{grid-template-rows:minmax(0,1fr)}#sr:not([data-v=input]) #srMap,#sr:not([data-v=input]) #srBar{display:none!important}
 #sr[data-v=input] #srMain{grid-template-rows:minmax(0,1fr) calc(164px + env(safe-area-inset-bottom,0px))}
 #sr[data-v=input] #srSide{padding:8px 0 calc(8px + env(safe-area-inset-bottom,0px));overflow:hidden;gap:6px;justify-content:space-between}
 /* 描いている間・選んだときの札は、工種の列と入れかえて出す（図面を隠さないため） */
 #srBar{position:static;transform:none;grid-row:2;width:auto;max-width:none;border:0;border-top:1px solid var(--line);border-radius:0;box-shadow:none;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));overflow-y:auto}
 #srBar .t{margin-bottom:6px}#srBar .r{gap:6px}#srBar #pickBar{gap:6px;justify-content:flex-start}#srBar #pickBar .pbBtns{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;max-width:100%}#srBar #pickBar .pbBtns button{flex:none}#srBar #pickBar .pbBtns .go{order:-1}#srBar .srB{padding:6px 11px;font-size:15px}#sr[data-v=input].busy #srSide{display:none}
 #sr[data-v=input] .srO{margin:0 10px;order:-1;padding:7px 8px}
 .srO.ar{display:flex;gap:8px;align-items:center;overflow-x:auto;scrollbar-width:none}.srO.ar .srG{flex:1 0 auto}.srO.ar .srG button{font-size:14px;padding:4px 7px}.srO.ar .srD{display:flex;gap:8px;margin:0;flex:none}.srO.ar .srD label{display:flex;align-items:center;gap:4px;white-space:nowrap}.srO.ar .srD label i{display:none}.srO.ar .srD input{width:54px;-moz-appearance:textfield;padding:4px 6px;text-align:right}.srO.ar .srD select{width:auto}
 .srO.pt{display:flex;gap:8px;align-items:center}.srO.pt>.srB{width:auto;flex:none;margin:0!important;font-size:14px;padding:4px 9px}.srO.pt .srR{flex:1;scrollbar-width:none;display:flex;overflow-x:auto}.srO.pt .srR button{flex:0 0 64px}
 #sr[data-v=input] #srKinds{display:flex;flex-direction:row;gap:8px;overflow-x:auto;padding:0 10px 0 0;scrollbar-width:none}
 #sr[data-v=input] .srK{flex:0 0 auto;width:auto;max-width:186px;grid-template-columns:16px minmax(0,1fr);padding:6px 10px;min-height:62px}.srK em{grid-column:2;font-size:13.5px}#sr[data-v=input] .srK.on{padding:5px 9px}
 #sr[data-v=input] .srK small.g{display:none}#sr[data-v=input] .srK.fix{position:sticky;left:0;z-index:1;border-left:0;border-radius:0 12px 12px 0;padding-left:12px;box-shadow:6px 0 8px -4px rgba(0,0,0,.18)}#srSide [data-c=xl]{position:sticky;bottom:0;box-shadow:0 0 0 8px var(--paper)}
 #srSideHint{display:none}#srZoom{display:flex}#srZoom button{width:auto;padding:0 14px}#srZoom .big{display:none}.srH .l{display:none}.srH .i{display:inline;font-size:20px;line-height:1}#srSum{max-width:calc(100% - 160px);font-size:15px}
 #srTip{bottom:46px;font-size:13.5px}
}
#srKinds{display:flex;flex-direction:column;gap:8px}
@media (min-width:561px) and (max-height:519px){body.ui-seiri{--sw:240px}#srTop{padding:4px 10px;gap:8px}#srTabs button{padding:2px 13px;min-height:38px}.srH{padding:2px 11px;min-height:40px}.srH .l{display:none}.srH .i{display:inline;font-size:20px;line-height:1}#srHome{min-height:40px}#srWho{min-height:40px}#srZoom{display:flex}#srZoom button{width:auto;padding:0 12px;min-height:42px}#srZoom .big{display:none}#srBar{max-width:calc(100% - 260px);padding:8px 10px}#srSide{padding:8px}}
/* 窓 */
body.ui-seiri #srBg{position:fixed;inset:0;background:rgba(34,35,31,.5);z-index:40;display:flex;align-items:center;justify-content:center;padding:16px}
#srSh{background:var(--paper);color:var(--ink);border-radius:16px;width:min(580px,100%);max-height:88%;overflow-y:auto;overscroll-behavior:contain;padding:0 18px 18px;font-family:"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif;font-size:16px;line-height:1.55}
#srSh>header{position:sticky;top:0;background:var(--paper);display:flex;align-items:center;gap:10px;padding:14px 0 10px;z-index:3;border:0;height:auto;min-height:0}#srSh>header h2{margin:0;font-size:19px;flex:1;line-height:1.35}
#srSh>h3,#srSh .hh{font-size:15px;margin:16px 0 8px;color:var(--bark);font-weight:700}#srSh p{margin:0 0 10px}
.srKs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:6px}.srKs .srK{min-height:50px}
#srSh .cc{font-size:13px;color:var(--bark);margin:10px 0 5px;font-weight:700}
body.ui-seiri #srTs{position:fixed;left:calc(var(--sw,300px)/2 + 50%);transform:translateX(-50%);bottom:18px;background:var(--ink);color:#fff;border-radius:12px;padding:8px 10px 8px 16px;display:flex;gap:14px;align-items:center;z-index:45;width:max-content;max-width:calc(100% - 340px);font-size:15px;pointer-events:none}
body.ui-seiri .busy~#srTs{bottom:132px}
#srTs button{pointer-events:auto;flex:none;background:#fff;color:var(--ink);border:0;border-radius:8px;min-height:40px;padding:4px 14px;font-weight:700;font-size:15px}
@media (max-width:560px),(max-width:820px) and (min-height:520px){body.ui-seiri #srTs,body.ui-seiri .busy~#srTs{left:50%;max-width:calc(100% - 24px);bottom:calc(210px + env(safe-area-inset-bottom,0px))}body.ui-seiri #sr:not([data-v=input])~#srTs{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
@media(max-width:640px){body.ui-seiri #srBg{align-items:flex-end;padding:0}#srSh{border-radius:16px 16px 0 0;max-height:88%;width:100%;padding-bottom:calc(18px + env(safe-area-inset-bottom,0px))}}
/* 借りてきた部品の見た目 */
body.ui-seiri #mapctl,body.ui-seiri #selActions,body.ui-seiri #hint,body.ui-seiri #scaleBadge,body.ui-seiri #calPop,body.ui-seiri #shootFab,body.ui-seiri #tutOffer,body.ui-seiri #srTry{display:none!important}
#srSh .sec{margin:0 0 6px;padding:0;border:0}#srSh .sec h3{font-size:15px;letter-spacing:0;text-transform:none;margin:12px 0 6px;color:var(--bark)}#srSh .nh .sec>h3{display:none}
#srSh .btn{font-size:16px;font-weight:700;padding:9px 14px;border-radius:10px;min-height:44px;background:#fff;margin-bottom:8px}#srSh .btn small{font-size:13.5px;font-weight:400;line-height:1.4}
#srSh .legend{font-size:13.5px;color:var(--bark);line-height:1.55}
#srSh label.fld{font-size:13.5px;margin:10px 0 3px}
#srSh input:not([type=checkbox]):not([type=range]),#srSh select,#srSh textarea{font-size:16px!important;min-height:44px;border:1px solid var(--line);border-radius:8px;background:#FBFAF6;color:var(--ink);padding:8px 10px}
#srSh input[type=date]{-webkit-appearance:none;appearance:none}
#srSh input[type=checkbox]{width:22px;height:22px;accent-color:var(--leaf);flex:none;vertical-align:middle}
#srSh table{width:100%;border-collapse:collapse;font-size:15px}#srSh td,#srSh th{padding:7px 4px;border-bottom:1px solid var(--line);color:var(--ink)}#srSh th{font-size:13px;color:var(--bark);text-transform:none;letter-spacing:0}#srSh #stripAll{width:112px!important;flex:none}#srSh #copyWorksBtn{background:var(--leaf);border-color:var(--leaf);color:#fff;text-align:center}
#srSh #parkName{display:block;width:100%!important;max-width:none;flex:none;font-weight:700}
#srSh #teWork{display:none}
#srSh .tot{color:var(--leaf);font-size:24px;font-weight:700}
#srSh #copyWorksBox{display:block!important;border:0!important;padding:0!important;margin:0!important;background:none!important}#srSh #copyWorksBox label{display:flex!important;align-items:center;gap:8px;font-size:15.5px!important;min-height:40px}#srSh #copyWorksBox>div{font-size:13.5px!important}
#srSh [style*="font-size:11px"],#srSh [style*="font-size:10px"],#srSh [style*="font-size:12px"]{font-size:13px!important}
/* くわしく：求積の表は「求積の根拠」のときだけ出す */
#srSh[data-p=set] .poly #sansha>img,#srSh[data-p=set] .poly #sansha>img+div,#srSh[data-p=set] .poly #sansha>table:first-of-type,#srSh[data-p=set] .poly #dlSansha,#srSh[data-p=set] .poly #sansha>.legend:first-child{display:none!important}
#srSh[data-p=heron] #sansha>table:not(:first-of-type),#srSh[data-p=heron] #sansha>div:not(.legend):not(img+div),#srSh[data-p=heron] #addHole,#srSh[data-p=heron] #clrHole{display:none!important}
#srSh [style*='#7fb3e0']{color:#2F5F8F!important}#srSh [style*='#ffb066'],#srSh [style*='#ff8c00;'],#srSh [style*='#ff8c00"']{color:#8A4F14!important}
#srSh:not([data-p='']) #showAll,#srSh:not([data-p='']) #xlsxBtn{display:none!important}
#srSh .holebtn{color:#8A4F14;border-color:#D9A46A}#srSh .holerow span{color:#8A4F14!important}
/* 描いている間の帯 */
#srBar .draftbar{position:static;transform:none;padding:0;border:0;background:none;box-shadow:none;justify-content:flex-start;max-width:none;backdrop-filter:none}
#srBar .draftbar button{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:10px;min-height:44px;font-size:16px;font-weight:700;padding:6px 13px}
#srBar .draftbar button.ok{background:var(--leaf);border-color:var(--leaf);color:#fff;order:-2}#srBar .draftbar #dbUndo{order:-1}
#srBar .dbLenBox{background:#FBFAF6;border:1px solid var(--line);border-radius:10px;color:var(--ink);padding:0 8px 0 0}#srBar .dbLenBox input{border:0;background:none;width:78px;min-height:42px;font-size:16px;color:var(--ink)}#srBar .dbLenBox b{color:var(--bark)}
#srBar #pickBar{position:static;transform:none;max-width:none;width:auto;background:none;border:0;box-shadow:none;padding:0;color:var(--ink)}
#srBar #pickBar button{background:#fff;color:var(--ink);border:1px solid var(--line);border-radius:10px;min-height:42px;font-size:15px;font-weight:700}#srBar #pickBar button.on,#srBar #pickBar button.go{background:var(--leaf);border-color:var(--leaf);color:#fff}#srBar #pickBar .pbInfo{color:var(--ink)}#srBar #pickBar small{color:var(--bark)}#srBar #pickBar small.un{color:#8A4F14}#srBar #pickBar .pbInfo b{color:var(--leaf)}
#srRot{display:none;gap:8px;align-items:center;flex-wrap:wrap}#srRot.on{display:flex}
#srRot button{background:#fff!important;color:var(--ink)!important;border:1px solid var(--line)!important;border-radius:10px!important;min-height:44px;min-width:52px;justify-content:center;box-shadow:none!important;font-size:18px!important}#srRot #symSel{font-size:16px!important}
/* 今までの窓を、明るい色に合わせる */
body.ui-seiri .btn.on{color:#fff}body.ui-seiri .btn.on small{color:#DCE8E0}
body.ui-seiri .modal .toolbar button:not(.alt){color:#fff}body.ui-seiri #ruleModal td:last-child{color:#8A4F14}body.ui-seiri [style*='#ffb547'],body.ui-seiri [style*='#ffb454'],body.ui-seiri [style*='#e3b341'],body.ui-seiri [style*='#7fd1a3']{color:#8A4F14!important}
body.ui-seiri .sdBtn.on{border-color:var(--leaf);background:var(--soft)}body.ui-seiri .sdBtn.ok{background:var(--leaf);border-color:var(--leaf);color:#fff}
body.ui-seiri .pkMatch.ok{background:var(--soft);color:var(--leaf);border-color:#A9C4B3}body.ui-seiri .pkMatch.ng{background:#FFF3D6;color:#7A5B12;border-color:#E3C68A}
body.ui-seiri .draftBar{top:auto;bottom:18px;left:calc(var(--sw,300px)/2 + 50%);width:max-content;max-width:calc(100% - 340px);background:#fff;border-color:var(--leaf);color:var(--ink);z-index:39;box-shadow:0 8px 24px rgba(0,0,0,.25)}body.ui-seiri .draftBar small{color:var(--bark)}body.ui-seiri .draftBar button{min-height:42px;font-size:15px}body.ui-seiri .draftBar .go{background:var(--leaf);color:#fff}body.ui-seiri .draftBar .x{color:var(--bark)}body.ui-seiri .draftBar.measBar{bottom:96px;background:#fff}
body.ui-seiri #saveToast{bottom:auto;top:76px;right:80px}
@media (max-width:560px),(max-width:820px) and (min-height:520px){body.ui-seiri .draftBar{left:50%;max-width:calc(100% - 24px)}body.ui-seiri #saveToast{top:auto;bottom:12px;right:12px}}
body.ui-seiri #roBar,body.ui-seiri #histBar{top:66px;left:10px;right:auto;transform:none;max-width:calc(100% - 20px)}
@media (max-width:560px),(max-width:820px) and (min-height:520px){body.ui-seiri #roBar,body.ui-seiri #histBar{right:10px}}
body.ui-seiri .kpCard{background:var(--paper);color:var(--ink)}body.ui-seiri .kpHead,body.ui-seiri .kpHead button,body.ui-seiri .kpRef{color:var(--bark)}body.ui-seiri .kpVal{background:#fff;border:1px solid var(--line)}body.ui-seiri .kpVal .lb,body.ui-seiri .kpVal small{color:var(--bark)}
body.ui-seiri .kpKeys button,body.ui-seiri .kpStems button{background:#fff;color:var(--ink);border:1px solid var(--line)}body.ui-seiri .kpKeys .fn,body.ui-seiri .kpKeys .kb,body.ui-seiri .kpKeys .add{background:#ECEAE2;color:var(--ink)}body.ui-seiri .kpKeys .kb.on{background:#FFE2AD}body.ui-seiri .kpKeys .ok{background:var(--leaf);color:#fff}body.ui-seiri .kpRef b.ok{color:var(--leaf)}body.ui-seiri .kpRef b.ng,body.ui-seiri .kpSum{color:#8A4F14}
@media print{#sr,#srBg,#srTs{display:none!important}body.ui-seiri{height:auto;overflow:visible}}
@media (prefers-reduced-motion:reduce){#sr *,#srSh *{transition:none!important;animation:none!important}}
/* 辺の長さを直す窓：文字を打つ所が出ても図が見えるよう、上に寄せる */
#edgeLenModal{align-items:flex-start!important;padding-top:max(10px,env(safe-area-inset-top,0px))}#edgeLenModal .sdCard{width:min(460px,100%)!important;padding:12px 14px}#edgeLenModal h3{margin:0 0 6px}
#elFig{background:#FCFBF7;border:1px solid #D5D1C6;border-radius:12px;margin:0 0 8px;overflow:hidden}#elFig[hidden],#elNext[hidden]{display:none}#elFig svg{display:block;width:100%;height:auto;font-family:"BIZ UDPGothic","Hiragino Kaku Gothic ProN","Yu Gothic",Meiryo,sans-serif}#elFig [data-e]{cursor:pointer}#elFig p{margin:0;padding:5px 10px 7px;font-size:13px;color:#5B5750;line-height:1.45}
#elNext{margin:8px 0 0}
/* 入口（今までの画面に置くボタン） */
#srTry{position:absolute;left:10px;bottom:10px;z-index:6;background:#214A37;color:#fff;border:1px solid #6FA287;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;box-shadow:0 3px 12px #0006}
body.practice #srTry,#draftbar.on~#srTry,#selActions[style*='display: flex']~#srTry,.stage:has(>.pickBar:not([style*='none']))>#srTry{display:none}
@media(max-width:600px){#srTry{padding:7px 11px;font-size:12px}}
`;
document.head.appendChild(css);

/* ---------- 骨組み ---------- */
const root=document.createElement('div'); root.id='sr'; root.dataset.v='input';
root.innerHTML=`<div id="srTop"><a id="srHome" href="index.html" aria-label="アプリの一覧にもどる">‹</a>
 <button id="srWho" type="button" data-c="job"><b></b><span></span></button>
 <div id="srTabs"><button type="button" data-v="prep">準備</button><button type="button" data-v="input">入力</button><button type="button" data-v="finish">仕上げ</button></div>
 <button id="srUn" class="srH" type="button" aria-label="取り消し"><span class="i" aria-hidden="true">↶</span><span class="l">取り消し</span></button><button id="srRe" class="srH" type="button" aria-label="やり直し"><span class="i" aria-hidden="true">↷</span><span class="l">やり直し</span></button><button id="srMo" class="srH" type="button" data-c="other">ほかの機能</button></div>
<div id="srMain"><div id="srSide"></div><div id="srMap"><button id="srSum" class="srB" type="button" data-c="sum"></button>
 <div id="srZoom"><button class="srB big" type="button" data-z="1.35" aria-label="拡大">＋</button><button class="srB big" type="button" data-z=".74" aria-label="縮小">−</button><button class="srB" type="button" data-z="0">全体</button><button class="srB" type="button" data-c="disp">表示</button></div>
 <div id="srTip"></div></div>
 <div id="srBar" hidden><div id="srBarIn"></div><div id="srRot"></div></div></div>`;
const bg=document.createElement('div'); bg.id='srBg'; bg.hidden=true; bg.innerHTML='<div id="srSh" role="dialog" aria-modal="true" aria-labelledby="srShT"></div>';
const ts=document.createElement('div'); ts.id='srTs'; ts.hidden=true; ts.setAttribute('role','status');
document.body.append(root,bg,ts);

/* 部品を借りる・返す。元の場所に目印を残し、返すときはそこへ戻す */
function mover(){ const L=[]; return {
  take(el,to){ if(!el||!to) return; const mk=document.createComment('sr'); el.parentNode.insertBefore(mk,el); L.push([el,mk]); to.appendChild(el); },
  giveBack(){ for(let i=L.length-1;i>=0;i--){ const [el,mk]=L[i]; if(mk.parentNode){ mk.parentNode.insertBefore(el,mk); mk.remove(); } } L.length=0; } }; }
const screenKeep=mover(), sheetKeep=mover();
const secOf=id=>{ const e=$(id); return e&&e.closest('.sec'); };

/* ---------- いまの状態 ---------- */
let tsLen=-1, vw='input', kinds=[], folds={}, rot=false, lastImg=null, needFit=true, lastId=null, wasDone=null, SW=1.5, sheetOn='', sheetSel=null, undoTimer=0;
try{ folds=JSON.parse(ls.get(FOLD_KEY)||'{}')||{}; }catch(e){}
const cat=()=>$('catSel').value, kind=()=>$('kindSel').value;
const has=(c,k)=>!!(MASTER[c]&&MASTER[c].kinds&&MASTER[c].kinds[k]);
const same=(c,k)=>c===k||c.slice(-k.length-2)==='（'+k+'）';
const nm=(c,k)=>same(c,k)?c:k;                  // 「基本剪定（落葉木）／落葉木」は大分類の方が分かる
const sub=(c,k)=>same(c,k)?'':c;
const isTree=c=>(MASTER[c]||{}).mode==='tree';
const unitOf=c=>(MASTER[c]||{}).unit||'本';
const colOf=(c,k)=>isTree(c)?treeColor({cat:c,kind:k}):colorFor(c+k);
const holding=()=>['area','rect','strip','tree'].indexOf(tool)>=0;
const picked=()=>multiSel.length?multiSel:(selected?[selected]:[]);
const kindRanked=f=>f.type==='tree'&&kindRanks(f.cat,f.kind);
const trees=()=>state.features.filter(f=>f.type==='tree'&&f.cat!=='巣撤去');
const m2=()=>state.features.reduce((s,f)=>s+(f.type==='tree'?0:(f.area||0)),0);
const noRank=()=>trees().filter(f=>kindRanked(f)&&!f.rank);
const chk=()=>trees().filter(f=>f.chk);
const qtyOf=(c,k)=>{ let n=0,a=0; state.features.forEach(f=>{ if(f.cat===c&&f.kind===k){ if(f.type==='tree')n++; else a+=f.area||0; } }); return isTree(c)?(n?n+unitOf(c):''):(a?a.toFixed(1)+'㎡':(state.features.some(f=>f.cat===c&&f.kind===k)?'—':'')); };
const plain=t=>String(t||'').replace(/^[^ぁ-んァ-ヶ一-龠a-zA-Z0-9①-⑳：]+/,'').trim();
const saveText=()=>{ const b=$('autoSt'); return b&&b.style.display!=='none'?plain(b.textContent):''; };
const jobOk=()=>!!($('parkName').value.trim()&&$('orderNo').value.trim());

function say(t,back){ const fn=typeof back==='function'?back:null; ts.innerHTML='<span>'+esc(t)+'</span>'+(back?'<button type="button">元に戻す</button>':''); ts.hidden=false; tsLen=back&&!fn?undoStack.length:-1; clearTimeout(undoTimer); undoTimer=setTimeout(()=>{ ts.hidden=true; tip(); },back?6000:3200); tip();
  const b=ts.querySelector('button'); if(b)b.onclick=()=>{ ts.hidden=true; tsLen=-1; fn?fn():undo(); tip(); sync(true); }; }

/* ---------- 工種の並び（押しても順番は変えない） ---------- */
function recent(){ try{ return JSON.parse(ls.get(RECENT_KEY)||'[]')||[]; }catch(e){ return []; } }
function pushRecent(c,k){ const key=c+'\u0000'+k, r=recent().filter(x=>x!==key); r.unshift(key); ls.set(RECENT_KEY,JSON.stringify(r.slice(0,10))); }
const FIRST=[['基本剪定（落葉木）','落葉木'],['中低木刈込工','低木刈込'],['除草工','機械除草Ⅰ（肩掛式）'],['中低木刈込工','中木刈込'],['樹木撤去','支障木'],['つる性植物除去','地表・寄植']];
function syncKinds(){
  const add=(c,k,top)=>{ if(has(c,k)&&!kinds.some(x=>x[0]===c&&x[1]===k)) top?kinds.unshift([c,k]):kinds.push([c,k]); };
  kinds=kinds.filter(x=>has(x[0],x[1]));
  state.features.forEach(f=>add(f.cat,f.kind));
  if(!kinds.length||kinds.fresh){ recent().slice(0,6).forEach(s=>{ const p=s.split('\u0000'); add(p[0],p[1]); }); FIRST.forEach(p=>{ if(kinds.length<6)add(p[0],p[1]); }); kinds.fresh=false; }
  add(cat(),kind(),true);
}
function pick(c,k){
  if(!has(c,k)) return;
  if(holeMode) endHole();
  if(tool==='cal'||tool==='shoot'||alignScan) stopSpecial();
  multiOff(); clearSel(); rot=false;
  $('catSel').value=c; fillKinds(); $('kindSel').value=k; $('kindSel').onchange();
  if(!(draft&&holding())) setTool(MASTER[c].mode);
  pushRecent(c,k); if(vw!=='input') setView('input'); sync(true);
}
function setMode(m){ if(m==='strip'){ if(tool!=='strip')ls.set('park_sr_len',$('lenInput').value); $('lenInput').value=SW; } else if(tool==='strip'){ SW=parseFloat($('lenInput').value)||SW; const v=parseFloat(ls.get('park_sr_len')); if(v>0)$('lenInput').value=v; }
  setTool(m); sync(true); }
function clearSel(){ if(selected||multiSel.length||selScan){ multiSel=[]; selected=null; hlHole=null; selScan=null; renderSansha(); draw(); } }
function multiOff(){ if(multiMode) $('multiToggle').click(); }
function stopSpecial(){ if(alignScan){ alignScan=null; renderScanInfo(); } if(tool==='cal'){ cancelDraft(); } }
function edit(){ if(holeMode)endHole(); if(draft)cancelDraft(); stopSpecial(); setTool('select'); sync(true); }

/* ---------- 左の列（スマホは下） ---------- */
const fold=(id,t,b)=>`<details class="srF" data-f="${id}"${folds[id]?' open':''}><summary>${t}</summary><div class="srL">${b}</div></details>`;
const lst=a=>a.filter(Boolean).map(x=>`<button type="button" class="srB${x[3]?' '+x[3]:''}" data-c="${x[2]}"><span>${esc(x[0])}${x[1]?`<small>${esc(x[1])}</small>`:''}</span><span aria-hidden="true">›</span></button>`).join('');
const step=(ok,i,t,s,c,u)=>`<button type="button" class="srP${ok?'':' no'}" data-c="${c}"><i>${ok?'✓':i}</i><span><b>${t}</b><small>${esc(s)}</small></span><u>${u}</u></button>`;
const chip=(c,k,on)=>`<button type="button" class="srK${on?' on':''}" data-kc="${esc(c)}" data-kk="${esc(k)}"><i class="${isTree(c)?'o':''}" style="background:${colOf(c,k)}"></i><span><b>${esc(nm(c,k))}</b>${sub(c,k)?`<small class="g">${esc(sub(c,k))}</small>`:''}</span><em class="srN">${qtyOf(c,k)}</em></button>`;
const band=(b,i)=>{ const std=BANDS.indexOf(b)>=0; return std?`${i+1}<small>${b.replace(/cm/g,'').replace('未満','まで')}</small>`:esc(b); };
const num=(id,t,src)=>`<label>${t}<i style="font-style:normal">（m）</i><input type="number" inputmode="decimal" step="0.1" min="0" data-n="${id}" value="${esc(src)}"></label>`;
function optHtml(){
  const c=cat();
  if(tool==='select') return PH()?'<div class="srO srS">直したいものを図面で押します。なぞると図面が動き、2本指で拡大します。</div>':'';
  if(isTree(c)){
    if(!curKindRanks()) return '<div class="srO srS">図面を押すと、1つずつ入ります。</div>';
    const B=curBands(), ms=treeMeasure(), r=$('rankSel').value;
    return `<div class="srO pt"><div class="srR">${B.map((b,i)=>`<button type="button" data-r="${esc(b)}" class="${!ms&&r===b?'on':''}" title="${esc(b)}">${band(b,i)}</button>`).join('')}</div><button type="button" class="srB w${ms?' on':''}" data-c="measure" style="margin-top:8px">${PH()?'幹周を打つ':'幹周を打って規格を決める'}</button>${ms&&!PH()?'<div class="srS" style="margin-top:6px">木を置くたびに、幹周を打つ画面が出ます。</div>':''}</div>`;
  }
  const g=curGeom(), H=curNeedsHeight()?num('htInput','高さ',$('htInput').value):'';
  if(g==='line') return `<div class="srO ar"><div class="srD one" style="margin-top:0">${H}</div></div>`;
  if(g==='box'){ const rd=!!curKindDef().round;
    return `<div class="srO ar"><div class="srD" style="margin-top:0">${rd?num('diaInput','径',$('diaInput').value)+`<label>測り方<select data-n="diaMode"><option value="d"${$('diaMode').value==='d'?' selected':''}>直径</option><option value="r"${$('diaMode').value==='r'?' selected':''}>半径</option></select></label>`:num('lenInput','長さ',$('lenInput').value)+num('depInput','奥行',$('depInput').value)}${H}</div></div>`; }
  const md=tool==='rect'?'rect':tool==='strip'?'strip':'area';
  const dims=(md==='rect'?num('lenInput','長さ',$('lenInput').value)+num('depInput','奥行',$('depInput').value):md==='strip'?num('lenInput','刈り幅',$('lenInput').value):'')+(md==='strip'?'':H);
  return `<div class="srO ar"><div class="srG">${[['area','囲む'],['rect','四角'],['strip','幅刈り']].map(m=>`<button type="button" data-md="${m[0]}" class="${md===m[0]?'on':''}">${m[1]}</button>`).join('')}</div>${dims?`<div class="srD">${dims}</div>`:''}</div>`;
}
const CFG=['rpFy','rpNo','rpSubmit','rpKeiyaku','rpAddr','rpAtena','rpUkeoi','agentName','supervisorName'];
const CFG_NM={rpFy:'年度',rpNo:'第何回',rpSubmit:'提出日',rpKeiyaku:'契約番号',rpAddr:'公園の住所',rpAtena:'あて先',rpUkeoi:'請負者',agentName:'現場代理人',supervisorName:'監督員'};
const cfgLeft=()=>CFG.filter(id=>$(id)&&!String($(id).value||'').trim());
function checks(){
  const T=trees().length, sc=(state.scan||[]).length, nr=noRank().length, ck=chk().length, ar=state.features.some(f=>f.type!=='tree');
  const bad=(!state.features.length&&!state.manual.length)?'まだ何も入っていません':(ar&&!state.scale)?'縮尺がまだなので、面積が出ていません':sc?`工種が決まっていない木が${sc}本あります`:nr?`規格がまだの木が${nr}本あります`:ck?`幹周の確認がいる木が${ck}本あります`:'';
  const gz=$('rpGenzaiOn')&&!$('rpGenzaiOn').checked, gq=parseFloat(String($('rpGenzaiQty')?$('rpGenzaiQty').value:'').replace(/[^\d.]/g,''))||0;
  const d=$('workDate').value, left=cfgLeft(), sh=pickFeats().filter(f=>f.shoot).length, tk=SHOTS?pickFeats().filter(f=>(SHOTS.shots[featFid(f)]||[]).length).length:0;
  return [
    [jobOk(),'指示・委託',jobOk()?`第${$('orderNo').value.trim()}回　${$('parkName').value.trim()}`:$('parkName').value.trim()?'指示番号がまだです':'まだ決まっていません','job','指示・委託'],
    [!!d,'実施日',d?d.replace(/^\d+-0?(\d+)-0?(\d+)$/,'$1/$2'):'まだ入っていません','date','実施日'],
    [!bad,'数量の確認',bad||`${T}本・${m2().toFixed(1)}㎡`,'sum',bad],
    [gz||gq>0,'発生材（運搬・処分）',gz?'報告書に入れません':gq>0?`${gq}t`:'まだ入っていません','gomi','発生材'],
    [!!state.mapImg,'履行場所の図',state.mapImg?'選びました':'まだ選んでいません','fig','履行場所の図'],
    [true,'写真',`撮る木 ${sh}本${tk?`・撮った ${tk}本`:''}`,'photo',''],
    [!left.length,'報告書の項目',left.length?`空の項目が${left.length}つあります`:'そろっています','cfg','報告書の項目（'+left.map(i=>CFG_NM[i]).join('・')+'）']];
}
function sideHtml(){
  if(vw==='input'){
    const c=cat(), k=kind(), op=optHtml(), hold=holding();
    return `<div id="srKinds"><button type="button" class="srK fix${tool==='select'?' on':''}" data-c="edit"><i style="background:none"><svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M4 1l11 9-5 .6L7.5 16z" fill="currentColor"/></svg></i><span><b>${PH()?'直す':'直す・動かす'}</b><small class="g">置いたものを押して直す</small></span></button>`
      +kinds.map(x=>{ const on=hold&&x[0]===c&&x[1]===k; return chip(x[0],x[1],on)+(on&&!PH()?op:''); }).join('')
      +`<button type="button" class="srK" data-c="kinds" style="border-style:dashed"><i></i><span><b>ほかの工種</b><small class="g">全部の工種・追加・借りる</small></span></button></div>`
      +(PH()?op:'')+`<p id="srSideHint" class="srS" style="margin:6px 4px 0">図面は、いつでも指でなぞれば動きます。2本指で拡大します。</p>`;
  }
  if(vw==='prep'){ const im=!!state.img, sc=!!state.scale;
    return step(jobOk(),1,'指示を選ぶ',jobOk()?`第${$('orderNo').value.trim()}回　${$('parkName').value.trim()}`:$('parkName').value.trim()?$('parkName').value.trim()+'（指示番号がまだ）':'公園名・委託名・回がまとめて入ります','job',jobOk()?'見る':'選ぶ')
      +step(im,2,'図面を入れる',im?'入っています':'もらった平面図・地図','zu',im?'入れ替える':'入れる')
      +step(sc,3,'縮尺を合わせる',sc?(im?`図面の横幅が約${Math.round(state.img.width*state.scale)}mになっています`:'合っています'):im?'長さの分かる2点を押します':'図面を入れてから合わせます','cal',sc?'測り直す':'合わせる')
      +`<button type="button" class="srB p w" data-c="toinput" style="min-height:52px"${im?'':' disabled'}>入力をはじめる</button>`
      +fold('open','前に保存した公園を開く',lst([['クラウドから開く','みんなが保存した公園の一覧','cloud'],['前の版に戻す（履歴）','30分おき・10個まで','hist'],['この端末のファイルを開く','圏外のときの控え','json']]))
      +fold('scan','3Dスキャンの木を入れる',lst([['スキャンの結果を取り込む','取り込みと、図面への合わせ','scan']])); }
  const C=checks(), left=C.filter(c=>!c[0]).length;
  return C.map((c,i)=>step(c[0],i+1,c[1],c[2],c[3],c[0]?'見る':c[3]==='sum'||c[3]==='cfg'?'確かめる':'入れる')).join('')
    +`<button type="button" class="srB p w" data-c="xl" style="min-height:56px;font-size:17px">報告書のExcelを書き出す${left?`<span style="display:block;font-size:13.5px;font-weight:400">まだの項目が${left}つあります</span>`:''}</button>`
    +fold('out','ほかの出し方',lst([['印刷・PDF','地図と集計を1枚に','print'],['注記図を画像で出す','','png'],['求積表のExcel','面積の計算だけを1つのファイルに','sxl'],['この公園をファイルで保存','圏外のときの控え','save'],['位置図用にGoogleマップを開く','履行場所の図と同じ画面です','omap']]));
}
let sideKey='';
function side(force){
  const o=$('srSide'), h=sideHtml(); if(!force&&h===sideKey) return;
  const ae=document.activeElement; if(!force&&ae&&o.contains(ae)&&/^(INPUT|SELECT)$/.test(ae.tagName)) return;   // 打っている間は書き換えない
  const was=sideKey; sideKey=h; const top=o.scrollTop, row=$('srKinds')?$('srKinds').scrollLeft:0, rk=o.querySelector('.srR'), rkx=rk?rk.scrollLeft:null;
  o.innerHTML=h; o.scrollTop=top;
  if($('srKinds')&&PH()){ $('srKinds').scrollLeft=row; const a=$('srKinds').querySelector('.srK.on:not(.fix)'), now=cat()+kind()+tool; if(a&&side.k!==now){ const p=$('srKinds'); const l=a.offsetLeft-p.offsetLeft; if(l<p.scrollLeft+90||l+a.offsetWidth>p.scrollLeft+p.clientWidth) p.scrollLeft=l-(p.clientWidth-a.offsetWidth)/2; } side.k=now;
    const r2=o.querySelector('.srR'); if(r2){ const b=r2.querySelector('.on'); if(rkx!=null)r2.scrollLeft=rkx; if(b&&(rkx==null||b.offsetLeft-r2.offsetLeft<r2.scrollLeft||b.offsetLeft-r2.offsetLeft+b.offsetWidth>r2.scrollLeft+r2.clientWidth)) r2.scrollLeft=b.offsetLeft-r2.offsetLeft-70; } }
}
$('srSide').addEventListener('toggle',e=>{ if(e.target.dataset&&e.target.dataset.f){ folds[e.target.dataset.f]=e.target.open; ls.set(FOLD_KEY,JSON.stringify(folds)); sideKey=''; } },true);
$('srSide').addEventListener('input',e=>{ const n=e.target.dataset.n; if(n&&$(n)){ $(n).value=e.target.value; if(n==='lenInput'&&tool==='strip')SW=parseFloat(e.target.value)||SW; } });
$('srSide').addEventListener('change',e=>{ const n=e.target.dataset.n; if(n&&$(n)){ $(n).value=e.target.value; sideKey=''; } });
$('srSide').addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.tagName==='INPUT') e.target.blur(); });

/* ---------- 札：描いている間・選んだとき ---------- */
function barHtml(){
  if(alignScan){ const s=alignScan.step; return ['align',`<div class="t">${['① 目印にする仮置きの木を1本押す','② その木が図面のどこにあるか押す','③ 離れた所の仮置きの木をもう1本押す','④ その木が図面のどこにあるか押す'][s]||''}</div><div class="r"><button class="srB" type="button" data-c="noalign">合わせるのをやめる</button></div>`]; }
  if(tool==='cal'){ const n=draft&&draft.pts?draft.pts.length:0;
    return n<2?['cal'+n,`<div class="t">${n?'もう1点を押す':'長さの分かる2点を、順に押す'}</div><div class="r"><button class="srB" type="button" data-c="nocal">やめる</button>${n?'<button class="srB" type="button" data-c="recal">点を取り直す</button>':''}</div>`]
      :['cal2',`<div class="t">この2点の実際の長さ</div><div class="r"><input id="srCal" type="number" inputmode="decimal" step="0.1" min="0" value="${esc($('calDist').value||'10')}" aria-label="実際の長さ"> m<button class="srB p" type="button" data-c="okcal">合わせる</button><button class="srB" type="button" data-c="recal">点を取り直す</button><button class="srB" type="button" data-c="nocal">やめる</button></div><div class="srS" style="margin-top:4px">点は、なぞって動かせます。${state.scale?'測り直すと、面積は全部計算し直します。':''}</div>`]; }
  if(draft||holeMode) return ['draft'+(holeMode?'h'+(draft?1:0):''),holeMode?`<div class="t">刈らない所の角を、順に押す</div>${draft?'':'<div class="r"><button class="srB p" type="button" data-c="endhole">中抜きを終える</button></div>'}`:''];
  if(tool==='shoot') return ['shoot',`<div class="t">写真を撮る木をえらぶ<button class="srB" type="button" data-c="endshoot" style="margin-left:auto">終わる</button></div>`];
  if(selScan&&(state.scan||[]).indexOf(selScan)>=0){ const w=curTreeWork();
    return ['scan'+(w?w.cat+w.kind:'')+(selScan.C||''),`<div class="t">仮置きの木（工種がまだ）　${selScan.C?'幹周'+esc(selScan.C)+'cm':''}<button class="srB" type="button" data-c="off">閉じる</button></div><div class="r">${w?`<button class="srB p" type="button" data-c="scanok">「${esc(nm(w.cat,w.kind))}」にする</button>`:''}<button class="srB" type="button" data-c="more">くわしく</button><button class="srB d" type="button" data-c="scandel">消す</button></div>`]; }
  const L=picked(); if(!L.length) return multiMode?['multi0','<div class="t">まとめて選ぶ：選ぶものを順に押す<button class="srB" type="button" data-c="off">やめる</button></div>']:['',''];
  const f=L[0], one=L.length===1, tr=f.type==='tree';
  if(rot) return ['rot',`<div class="t">${esc(nm(f.cat,f.kind))}　回す・表し方<button class="srB p" type="button" data-c="endrot">できた</button></div>`];
  const ti=one?`<i class="${tr?'o':''}" style="background:${featColor(f)}"></i><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${tr?'':maru(figNo(f))+' '}${esc(nm(f.cat,f.kind))}</b><span class="srN">${tr?(f.C?'幹周'+esc(f.C)+'cm':kindRanked(f)&&!f.rank?'規格がまだ':''):(f.area!=null&&state.scale?f.area.toFixed(1)+'㎡':'縮尺がまだ')}</span>`:`${L.length}個を選んでいます`;
  const sameCat=L.every(x=>kindRanked(x)&&x.cat===f.cat&&!x.C), B=sameCat?worksBands(f.cat):[];
  const sel=sameCat?`<select id="srRank" aria-label="規格"><option value="">規格を選ぶ</option>${B.map((b,i)=>`<option value="${esc(b)}"${L.every(x=>x.rank===b)?' selected':''}>${BANDS.indexOf(b)>=0?(i+1)+'：':''}${esc(b)}</option>`).join('')}</select>`:'';
  return ['sel'+L.map(x=>state.features.indexOf(x)).join()+'|'+ti+sel+multiMode,`<div class="t">${ti}<button class="srB" type="button" data-c="off">閉じる</button></div><div class="r">${sel}<button class="srB" type="button" data-c="more">くわしく</button><button class="srB" type="button" data-c="dup">複製</button><button class="srB${multiMode?' on':''}" type="button" data-c="multi">まとめて選ぶ</button><button class="srB d" type="button" data-c="del">消す</button></div>`];
}
let barKey=null;
function bar(){
  const [k,h]=barHtml(); const o=$('srBar'), busy=!!k;
  root.classList.toggle('busy',busy);
  if(k===barKey) return; barKey=k; o.hidden=!busy;
  $('srBarIn').innerHTML=h;
  $('draftbar').hidden=!/^draft/.test(k); $('srRot').classList.toggle('on',k==='rot');
  const pb=$('pickBar'); if(pb&&pb.parentNode!==o) o.appendChild(pb);
  const ci=$('srCal'); if(ci){ ci.oninput=()=>{ $('calDist').value=ci.value; draw(); }; ci.onkeydown=e=>{ if(e.key==='Enter')ACT.okcal(); }; }
  const rk=$('srRank'); if(rk)rk.onchange=()=>{ const v=rk.value; if(!v)return; const L=picked(); pushHistory(); L.forEach(f=>{ f.rank=v; }); $('rankSel').value=v; recalcAll(); renderAgg(); renderSansha(); draw(); say('規格を '+v+' にしました',true); };
}
function tip(){
  let t='';
  if(!ts.hidden||document.querySelector('.draftBar')) t='';               // お知らせと重ねない
  else if(!state.img&&!state.features.length) t='準備の ② で図面を入れます';
  else if(vw==='input'&&!root.classList.contains('busy')){
    if(tool==='select') t=PH()?'':'直したいものを押す';
    else if(tool==='tree') t='木のある所を押すと、1本ずつ入ります';
    else if(tool==='rect'||curGeom()==='box') t='置く所を押す';
    else if(tool==='strip') t='道や法面に沿って、順に押す';
    else if(curGeom()==='line') t='柵に沿って、順に押す';
    else if(tool==='area') t='範囲の角を、順に押す';
  }
  const o=$('srTip'); if(o.textContent!==t)o.textContent=t; o.hidden=!t;
}

/* ---------- まとめて合わせる ---------- */
let laterT=0;
function later(){ if(!laterT) laterT=setTimeout(()=>{ laterT=0; sync(); },70); }
function txt(el,t){ if(el.textContent!==t) el.textContent=t; }
function sync(force){
  if(!ON()) return;
  if(window.ShijiPick&&!ShijiPick.sr){ const o=ShijiPick.snack; ShijiPick.sr=1; ShijiPick.snack=function(m,u){ return ON()?say(m,u||false):o.apply(this,arguments); }; }   // お知らせを1つの場所にまとめる
  if(tool==='pan') setTool('select');                      // 図面はいつでもなぞって動くので「移動」は使わない
  if(state.img!==lastImg){ lastImg=state.img; needFit=true; if(vw==='prep'&&state.img&&state.scale&&state.cloudId&&state.cloudId!==lastId&&!sheetOn) setView('input'); }   // 保存した公園を開いたら、そのまま入力へ
  lastId=state.cloudId;
  if(needFit&&state.img&&$('srMap').clientWidth>1){ needFit=false; requestAnimationFrame(()=>{ if(ON())fit(); }); }
  const done=!!(state.img&&state.scale); if(wasDone===false&&done&&vw==='prep'&&!sheetOn) setView('input'); wasDone=done;
  if(sheetOn==='more'&&(holeMode||tool==='shoot'||(selected!==sheetSel&&!selScan))) shut();
  if(alignScan&&(sheetOn||vw!=='input')){ shut(); setView('input'); }      // 目印で合わせるときは、図面を出す
  if(tsLen>=0&&undoStack.length!==tsLen){ tsLen=-1; ts.hidden=true; }      // 次の作業に進んだら「元に戻す」は消す（別のものが戻らないように）
  syncKinds();
  const pn=$('parkName').value.trim(), no=$('orderNo').value.trim(), sv=saveText(), w=$('srWho');
  txt(w.firstChild,pn||'公園がまだ決まっていません'); txt(w.lastChild,[no?'第'+no+'回':pn?'指示番号がまだ':'押すと、指示を選べます',sv].filter(Boolean).join('・'));
  w.classList.toggle('ng',!!(AUTO.stopped||AUTO.err));
  $('srUn').disabled=!undoStack.length; $('srRe').disabled=!redoStack.length;
  document.querySelectorAll('#srTabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===vw));
  side(force); bar(); tip();
  const sc=(state.scan||[]).length, nr=noRank().length, ck=chk().length, warn=(state.img&&!state.scale)?'縮尺がまだです':sc?`工種がまだの木 ${sc}本`:nr?`規格がまだの木 ${nr}本`:ck?`確認がいる木 ${ck}本`:'';
  const sh=`集計　<span class="srN">${trees().length}本・${m2().toFixed(1)}㎡</span>${warn?`<em>${warn}</em>`:''}`; if($('srSum').dataset.h!==sh){ $('srSum').dataset.h=sh; $('srSum').innerHTML=sh; }
}
function setView(v){
  if(['prep','input','finish'].indexOf(v)<0)v='input';
  if(v!==vw){ ts.hidden=true; if(vw==='input'&&draft&&tool!=='cal'&&v!=='input'&&PH()) say('描きかけの範囲は、入力に戻ると続けられます'); vw=v; root.dataset.v=v; sideKey=''; $('srSide').scrollTop=0; if(v!=='input'&&!draft&&!holeMode){ multiOff(); rot=false; clearSel(); } }
  root.dataset.v=vw; barKey=null; requestAnimationFrame(()=>{ resize(); sync(true); });
}

/* ---------- 窓 ---------- */
function sheet(id,title,html,o){
  o=o||{}; const sh=$('srSh'); const same=sheetOn===id, top=sh.scrollTop; sheetKeep.giveBack();
  sheetOn=id; sheetSel=selected; ts.hidden=true;
  sh.dataset.p=o.part||''; sh.innerHTML=`<header><h2 id="srShT">${esc(title)}</h2><button type="button" class="srB" data-x>閉じる</button></header>${html}`;
  bg.hidden=false; (o.take||[]).forEach(([el,to])=>{ const e=typeof el==='string'?$(el):el; if(e) sheetKeep.take(e,sh.querySelector(to)); });
  sh.scrollTop=same?top:0; sh.querySelectorAll('details').forEach(d=>{ d.ontoggle=()=>{ folds[d.dataset.f]=d.open; ls.set(FOLD_KEY,JSON.stringify(folds)); }; });
  if(o.after)o.after(sh);
}
function shut(){ if(!sheetOn) return; const ae=document.activeElement; if(ae&&$('srSh').contains(ae)) ae.blur(); sheetKeep.giveBack(); sheetOn=''; sheetSel=null; bg.hidden=true; $('srSh').innerHTML=''; renderSansha(); draw(); sync(true); }
const go=(id)=>{ shut(); $(id).click(); };                  // 今までのボタンをそのまま押す
const withLabel=id=>{ const e=$(id), l=e&&e.previousElementSibling; return l&&l.classList.contains('fld')?[l,e]:[e]; };
const area1=()=>selected&&selected.type==='area'&&!selected.strip&&!selected.noFig;

const ACT={
 toinput(){ setView('input'); }, edit,
 measure(){ lsSet('park_tree_measure',treeMeasure()?'':'1'); fillRanks(); sync(true); },
 /* 準備 */
 job(){ const st=saveText(), why=typeof autoWhy==='function'?autoWhy():'', ng=AUTO.stopped||AUTO.err||why==='name'||RO.on;
  sheet('job','公園と指示',(ng?`<div class="srNote">${esc(st)}<br><button type="button" class="srB" data-c="auto" style="margin-top:8px">くわしく</button></div>`:'')
   +`<button type="button" class="srB p w" data-c="pickjob" style="min-height:52px">指示を選ぶ</button><p class="srS" style="margin:6px 2px 4px">公園名・委託名・指示番号が、まとめて入ります。</p><div class="hh">指示書がまだのとき・手で直すとき</div><label class="fld" style="margin-top:0">公園名</label><div data-t="p"></div><div data-t="m" style="margin-top:6px"></div><div data-t="c"></div><div data-t="o"></div>`,
   {take:[['parkName','[data-t=p]'],['pkMatch','[data-t=m]'],...withLabel('contractName').map(e=>[e,'[data-t=c]']),[$('orderNo').parentNode.previousElementSibling,'[data-t=o]'],['orderNo','[data-t=o]']]}); },
 pickjob(){ go('shijiBtn'); }, auto(){ go('autoSt'); },
 zu(){ sheet('zu','図面を入れる',`<div class="srL">${lst([['図面の画像・写真を選ぶ','もらった平面図など','z1'],['国土地理院の地図','縮尺は自動で合います','z2'],['航空写真','縮尺は自動で合います','z3'],['Googleマップのスクショ','あとで縮尺を合わせます','z4']])}</div>`); },
 z1(){ go('loadImg'); }, z2(){ go('gsiStdBtn'); }, z3(){ go('gsiPhotoBtn'); }, z4(){ go('gmapShotBtn'); },
 cal(){ shut(); if(!state.img) return say('先に図面を入れてください'); if(holeMode)endHole(); multiOff(); clearSel(); setTool('cal'); setView('input'); },
 recal(){ draft=null; calDragIdx=null; refreshDraftBar(); draw(); sync(); },
 nocal(){ cancelDraft(); setTool((MASTER[cat()]||{}).mode||'area'); sync(true); },
 okcal(){ const i=$('srCal'), v=parseFloat(i&&i.value); if(!(v>0)) return say('長さを入れてください'); if(!draft||draft.pts.length<2||dist(draft.pts[0],draft.pts[1])<1) return ACT.recal(); if(i)i.blur(); $('calDist').value=v; const first=!state.scale; finishCal(); setTool((MASTER[cat()]||{}).mode||'area'); wasDone=true; sync(true); say(first?'縮尺を合わせました。工種を選んで始めます':'縮尺を合わせました',true); },
 cloud(){ go('cloudOpen'); }, hist(){ go('histBtn'); }, json(){ go('openJson'); },
 scan(){ sheet('scan','3Dスキャンの木を入れる','<div class="nh" data-t="s"></div>',{take:[['scanSec','[data-t=s]']]}); },
 noalign(){ alignScan=null; renderScanInfo(); updateHint(); draw(); sync(true); },
 scanok(){ const t=selScan, m=assignScan([t]); if(m&&m.length) setSingle(m[0]); renderSansha(); draw(); },
 scandel(){ const t=selScan; pushHistory(); state.scan=state.scan.filter(x=>x!==t); selScan=null; renderScanInfo(); renderSansha(); draw(); say('仮置きの木を消しました',true); },
 /* 入力 */
 kinds(){ const H={a:'',t:''}, src={}, top=[]; Object.keys(MASTER).forEach(c=>{ const m=MASTER[c], K=Object.keys(m.kinds), g=K.map(k=>chip(c,k,c===cat()&&k===kind()&&holding())).join(''); if(!m._src&&isTree(c)&&K.length===1&&same(c,K[0])) return top.push(g);
   const h=`<div class="cc">${esc(c)}</div><div class="srKs">${g}</div>`; if(m._src)(src[m._src]=src[m._src]||[]).push(h); else H[isTree(c)?'t':'a']+=h; }); H.t=(top.length?`<div class="srKs">${top.join('')}</div>`:'')+H.t;
  sheet('kinds','工種を選ぶ',`<h3>面積（㎡）</h3>${H.a}<h3>本数（本・個）</h3>${H.t}`+Object.keys(src).map(s=>`<h3>他の委託：${esc(((typeof specSources!=='undefined'&&specSources[s])||{}).short||'別の委託')}</h3>${src[s].join('')}`).join('')
   +`<h3>工種の用意</h3><div class="srL">${lst([['工種を追加','色と規格を決めて1つ足す','k1'],['他の委託から借りる','仕様書・設計書を読んで工種と単価を入れる','k2'],['追加した工種を消す','自分で足した・借りた工種','k3']])}</div>`); },
 k1(){ go('addWorkBtn'); }, k2(){ shut(); openOtherWorks(); }, k3(){ shut(); openWorksManager(); },
 disp(){ const sg=(a,v,n)=>`<div class="srG">${a.map(x=>`<button type="button" data-${n}="${x[0]}" class="${String(v)===String(x[0])?'on':''}">${x[1]}</button>`).join('')}</div>`, sw=(c,t,v)=>`<label class="srSw">${t}<input type="checkbox" data-sw="${c}"${v?' checked':''}></label>`;
  sheet('disp','図面の表示',`<h3>範囲につける数字</h3>${sg([['num','番号だけ'],['full','工種と数量'],['none','出さない']],disp.mode,'dl')}<h3>点の間かくのきざみ</h3>${sg([[0,'自由'],[.1,'10cm'],[.5,'50cm'],[1,'1m']],SNAP_M,'ds')}<h3>出すもの</h3>${sw('shotMarkToggle','写真を撮った印',shotMarks)}${sw('legendToggle','凡例を図面に出す',legend.show)}${sw('grpToggle','近い木をまとめて「×本数」で出す',groupLabels)}${sw('dispOnlySel','選んでいるものの数字だけ出す',disp.onlySel)}`
   +fold('d1','工種ごとに出す・隠す','<div data-t="l"></div>')+fold('d2','動かした数字・凡例を元の位置に戻す',lst([['数字の位置を自動に戻す','指で動かした数字','lr'],['凡例の位置を戻す','','gr']])),{take:[['dispList','[data-t=l]']]}); },
 lr(){ $('labelReset').click(); say('数字の位置を戻しました'); }, gr(){ $('legendReset').click(); say('凡例の位置を戻しました'); },
 /* 札 */
 off(){ multiOff(); rot=false; selScan=null; $('clearSelBtn').click(); sync(); },
 dup(){ const n=picked().length; $('dupSelBtn').click(); if(tool!=='select')setTool('select'); sync(true); say(n+'個を複製しました。なぞって動かせます',true); },
 multi(){ if(!multiMode&&tool!=='select')setTool('select'); $('multiToggle').click(); barKey=null; sync(true); },
 del(){ const n=picked().length; removeSelected(); sync(true); say(n+'個を消しました',true); },
 endrot(){ rot=false; sync(); }, endhole(){ endHole(); setTool('select'); sync(true); }, endshoot(){ setTool('select'); sync(true); },
 more(){ const L=picked(), f=L[0]; if(!f&&!selScan) return;
  if(selScan){ return sheet('more','仮置きの木','<div class="nh" data-t="s"></div>',{take:[[secOf('sansha'),'[data-t=s]']],part:'set'}); }
  const one=L.length===1, tr=L.every(x=>x.type==='tree'), poly=one&&area1(), can=L.some(x=>x.type==='box'||(x.type==='area'&&x.pts&&x.pts.length>=3));
  const list=[poly&&['辺の長さを打って直す','図で辺を選んで打ちます','edge'], can&&['ほかの工種でも同じ範囲を数える','つる除去・低木内清掃など','copy'], poly&&['求積の根拠','三斜求積・ヘロンの公式','heron'], tr&&[L.every(x=>x.shoot)?'撮る木から外す':'撮る木にする','工事写真へ送る木に入れます','ph'], one&&!tr&&['ここの写真を撮る','','shoot1'], !L.some(x=>x.cat==='巣撤去')&&L.every(x=>isTree(x.cat)===isTree(f.cat))&&['別の工種に変える','','chg'], one&&((f.type==='box')||(f.pts&&f.pts.length>=2))&&[f.type==='box'?'回す・実寸と記号の切り替え':'回す','','rot']];
  sheet('more',(one?(tr?'':maru(figNo(f))+' ')+nm(f.cat,f.kind):L.length+'個を選んでいます'),`<div class="nh${poly?' poly':''}" data-t="s"></div><div class="srL" style="margin-top:8px">${lst(list)}</div>`,{take:one||tr?[[secOf('sansha'),'[data-t=s]']]:[],part:'set'}); },
 edge(){ const f=selected; if(!f)return; if(!state.scale) return say('先に縮尺を合わせてください'); shut(); openEdgeLen(f,0); },
 copy(){ sheet('more','ほかの工種でも同じ範囲を数える','<div data-t="c"></div><button type="button" class="srB w" data-c="more" style="margin-top:8px">もどる</button>',{take:[['copyWorksBox','[data-t=c]']]}); },
 heron(){ sheet('more','求積の根拠','<div class="nh" data-t="s"></div><button type="button" class="srB w" data-c="more" style="margin-top:8px">もどる</button>',{take:[[secOf('sansha'),'[data-t=s]']],part:'heron'}); },
 ph(){ const L=picked(), v=!L.every(x=>x.shoot); L.forEach(f=>f.shoot=v); draftLater(); shut(); draw(); say(v?L.length+'本を撮る木にしました。仕上げの「写真」から送れます':'撮る木から外しました'); },
 shoot1(){ const f=selected; shut(); if(f)shootTree(f); },
 chg(){ const f=picked()[0], g=x=>x.type==='tree'?'tree':x.type==='box'?'box':x.type==='line'?'line':'poly', want=g(f), top=[], one=(c,k)=>`<button type="button" class="srK${f.cat===c&&f.kind===k?' on':''}" data-tc="${esc(c)}" data-tk="${esc(k)}"><i class="${want==='tree'?'o':''}" style="background:${colOf(c,k)}"></i><span><b>${esc(nm(c,k))}</b></span></button>`, H=Object.keys(MASTER).filter(c=>isTree(c)===(want==='tree')&&c!=='巣撤去').map(c=>{ const K=Object.keys(MASTER[c].kinds).filter(k=>want==='tree'||(MASTER[c].kinds[k].geom||'poly')===want); if(K.length===1&&same(c,K[0])){ top.push(one(c,K[0])); return ''; } return K.length?`<div class="cc">${esc(c)}</div><div class="srKs">${K.map(k=>one(c,k)).join('')}</div>`:''; }).join('');
  sheet('more','別の工種に変える',(top.length?`<div class="srKs">${top.join('')}</div>`:'')+H+'<button type="button" class="srB w" data-c="more" style="margin-top:8px">もどる</button>'); },
 rot(){ shut(); rot=true; sync(true); },
 /* 集計・仕上げ */
 sum(){ const nr=noRank().length, sc=(state.scan||[]).length, ck=chk().length;
  sheet('sum','この公園の集計',(state.img&&!state.scale?'<div class="srNote">縮尺がまだなので、面積が出ません。<br><button type="button" class="srB" data-c="cal" style="margin-top:8px">縮尺を合わせる</button></div>':'')
   +(nr||ck?`<div class="srNote">${nr?`規格がまだの木が${nr}本あります。`:''}${ck?`幹周の確認がいる木が${ck}本あります。`:''}<br><button type="button" class="srB" data-c="fixr" style="margin-top:8px">図面で見る</button></div>`:'')
   +(sc?`<div class="srNote">工種が決まっていない仮置きの木が${sc}本あります。集計と報告書に入りません。<br><button type="button" class="srB" data-c="scan" style="margin-top:8px">まとめて決める</button></div>`:'')
   +'<h3>面積</h3><div class="nh" data-t="a"></div><h3>本数</h3><div class="nh" data-t="t"></div>'
   +fold('s1','図面に置かないものを足す','<div class="nh" data-t="m"></div>')+fold('s2','概算金額（登録単価）','<div class="nh" data-t="c"></div>')+fold('s3','求積の根拠',lst([['全部の範囲の算出根拠','三斜求積・ヘロンの公式','allh'],['求積表のExcel','','sxl']]))+fold('s4','いくつかの公園をまとめて集計','<div class="nh" data-t="u"></div>'),
   {take:[[secOf('aggArea'),'[data-t=a]'],[secOf('aggTree'),'[data-t=t]'],[secOf('manualRows'),'[data-t=m]'],[secOf('costTotal'),'[data-t=c]'],[secOf('aggMulti'),'[data-t=u]']]}); },
 allh(){ go('showAll'); }, sxl(){ go('xlsxBtn'); },
 fixr(){ const L=noRank().length?noRank():chk(); shut(); setView('input'); setTool('select'); if(L.length>1){ if(!multiMode)$('multiToggle').click(); multiSel=L.slice(); selected=L[L.length-1]; } else if(L.length) setSingle(L[0]); renderSansha(); draw(); sync(true); },
 date(){ sheet('date','実施日','<div data-t="d"></div><button type="button" class="srB p w" data-x style="margin-top:14px">決める</button>',{take:['workDate','startDate','finishDate'].flatMap(i=>withLabel(i).map(e=>[e,'[data-t=d]']))}); },
 gomi(){ const on=$('rpGenzaiOn').closest('label'), q=$('rpGenzaiQty').closest('.row');
  sheet('gomi','発生材（運搬・処分）','<div data-t="f"></div><div data-t="q"></div>'+fold('g1','処分伝票をまとめる','<div data-t="p"></div>'),{take:[['genzaiFetch','[data-t=f]'],['genzaiStat','[data-t=f]'],['genzaiList','[data-t=f]'],[q,'[data-t=q]'],[on,'[data-t=q]'],['genzaiSlipPdf','[data-t=p]']]}); },
 fig(){ go('rpMapBtn'); },
 photo(){ const n=pickFeats().filter(f=>f.shoot).length; sheet('photo','写真',`<p>撮る木を図面で選び、工事写真アプリへ送ります。いま${n}本選んでいます。</p><div class="srL">${lst([['図面で撮る木を選ぶ','押した木に印がつきます','p1'],['決まりで選ぶ','何本に1本・最低何本','p2'],['工事写真へ送る',n?n+'本':'先に撮る木を選びます','p3'],['その場で撮る','図面の木を押すと、カメラが開きます','p4'],['撮影の状況を見る','撮る数・そろった数・残り','p5']])}</div>`+fold('p9','撮り方の設定',lst([['撮る本数の決まり','','p6'],['撮るカメラ','この端末・iPhone','p7']]))); },
 p1(){ toShoot('pick'); }, p2(){ toShoot('pick'); pickByRule(); }, p3(){ toShoot('pick'); sendPicked(); }, p4(){ toShoot('now'); }, p5(){ shut(); openShotList(); }, p6(){ shut(); openRuleEdit(); }, p7(){ shut(); openShootDev(); },
 cfg(){ const g=(t,a)=>[t,a]; sheet('cfg','報告書の項目','<div class="hh" style="margin-top:0">報告書の様式</div><div data-t="r"></div><div class="hh">人</div><div data-t="h"></div><button type="button" class="srB p w" data-x style="margin-top:14px">決める</button>',
  {take:[[$('rpFy').closest('.row'),'[data-t=r]'],...['rpSubmit','rpKeiyaku','rpAddr','rpAtena','rpUkeoi'].flatMap(i=>withLabel(i).map(e=>[e,'[data-t=r]'])),...['agentName','supervisorName'].flatMap(i=>withLabel(i).map(e=>[e,'[data-t=h]']))]}); },
 xl(){ const left=checks().filter(c=>!c[0]).map(c=>c[4]).filter(Boolean); if(!left.length) return go('rpXlsx');
  sheet('xl','報告書のExcel',`<div class="srNote">まだの項目があります。<ul style="margin:6px 0 0;padding-left:1.3em">${left.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div><p>このままでも書き出せます。空の所は、空のまま出ます。</p><button type="button" class="srB p w" data-c="xlgo">このまま書き出す</button>`); },
 xlgo(){ shut(); $('rpXlsx').click(); }, print(){ go('printPdf'); }, png(){ go('exportPng'); }, save(){ go('saveJson'); }, omap(){ go('openMap'); }, ccfg(){ go('cloudCfg'); },
 /* ほかの機能 */
 other(){ const st=saveText(); sheet('other','ほかの機能',`<h3 style="margin-top:0">保存</h3><div class="srL">${lst([['今すぐ保存する',st||'ふだんは自動で保存されます','csave'],['前の版に戻す（履歴）','30分おき・10個まで','hist'],['クラウドから開く','みんなが保存した公園の一覧','cloud'],['クラウドにつながるか確かめる','前のクラウドから移すのもここ','ccfg']])}</div><h3>使い方</h3><div class="srL">${lst([['この画面の使い方','','how'],['練習用の図面で覚える','はじめて・慣れてきた人・上級','tut'],['説明書を開く','','man']])}</div><h3>画面</h3><div class="srL">${lst([['アプリの一覧へ','','home'],['今までの画面に戻す','いつでも、またこの画面にできます','leave']])}</div>`+fold('o1','全部消す',lst([['図面に置いたものを全部消す','図面と縮尺は残ります','wipe','d']]))); },
 csave(){ go('cloudSave'); }, home(){ location.href='index.html'; }, man(){ shut(); window.open('park_manual.html','_blank','noopener'); },
 wipe(){ if(!state.features.length&&!state.manual.length&&!(state.scan||[]).length) return say('図面に置いたものはありません'); shut(); const n=undoStack.length; $('clearAll').click(); if(undoStack.length>n) say('全部消しました',true); },
 leave(){ shut(); leave(); },
 how(){ sheet('how','この画面の使い方',`<h3 style="margin-top:0">1. 準備</h3><p>指示を選び、図面を入れて、縮尺を合わせます。終わると入力に進みます。</p><h3>2. 入力</h3><p>工種を押してから、図面を押します。木は1本ずつ、面積は角を順に押して「確定」です。</p><p>図面は、いつでも指でなぞれば動きます。2本指で拡大します。</p><h3>3. 直す</h3><p>「直す」を押してから、置いたものを押します。なぞると動き、角の丸をなぞると形が変わります。規格・複製・消すは、出てくる札にあります。</p><h3>4. 仕上げ</h3><p>上から順に確かめて、報告書のExcelを書き出します。</p><button type="button" class="srB w" data-c="other">もどる</button>`); },
 tut(){ sheet('tut','練習用の図面で覚える','<p>練習は、今までの「新しい画面」で動きます。終わると、この画面に戻ります。いまの記録はそのまま残ります。</p><button type="button" class="srB p w" data-c="tutgo">練習をはじめる</button>'); },
 tutgo(){ shut(); leave('new'); tutMenu(); const t=setInterval(()=>{ const m=$('tutModal'), b=$('tutBox'); if((m&&m.classList.contains('on'))||(b&&b.style.display!=='none')||PRACTICE) return; clearInterval(t); if(!ON()){ ls.set(UI_KEY,'seiri'); enter(); } },700); }
};
function toShoot(m){ shut(); lsSet('park_shoot_mode',m); setView('input'); if(holeMode)endHole(); multiOff(); clearSel(); setTool('shoot'); sync(true); }

/* 押したときの受け口（ここ1か所） */
function onClick(e){
  const t=e.target.closest('button,[data-x]'); if(!t) return;
  const d=t.dataset;
  if('x' in d) return shut();
  if(d.v) return setView(d.v);
  if(d.z){ const r=$('srMap').getBoundingClientRect(); return +d.z?zoomAt(r.width/2,r.height/2,+d.z):fit(); }
  if(d.kc){ const c=d.kc,k=d.kk; shut(); return pick(c,k); }
  if(d.tc) return change(d.tc,d.tk);
  if(d.r){ $('rankSel').value=d.r; lsSet('park_tree_measure',''); fillRanks(); return sync(true); }
  if(d.md) return setMode(d.md);
  if(d.dl){ $('dispMode').value=d.dl; $('dispMode').onchange(); return ACT.disp(); }
  if('ds' in d){ setSnapStep(+d.ds); return ACT.disp(); }
  if(d.c&&ACT[d.c]) ACT[d.c]();
}
root.addEventListener('click',onClick); $('srSh').addEventListener('click',onClick);
$('srSh').addEventListener('change',e=>{ const s=e.target.dataset&&e.target.dataset.sw; if(s) $(s).click(); });
bg.addEventListener('pointerdown',e=>{ bg.down=e.target===bg; }); bg.addEventListener('click',e=>{ if(e.target===bg&&bg.down) shut(); });
$('srUn').onclick=()=>{ lastTap.t=0; if(draft&&draft.pts&&tool!=='cal') return undoDraftPoint(); undo(); }; $('srRe').onclick=()=>redo();
function change(c,k){ const L=picked(); if(!L.length) return shut(); pushHistory();
  L.forEach(f=>{ if(f.type==='tree') setTreeWork(f,c,k); else { const def=MASTER[c].kinds[k]||{}; f.cat=c; f.kind=k; if(f.type==='area'&&!f.strip){ f.calc=def.calc||'flat'; f.height=def.height?(f.height||curHeightVal()||1):0; } if(f.type==='line'&&!f.height)f.height=curHeightVal()||1; if(f.type==='box'){ f.sides=def.sides!==false; } if(f.type!=='box')recalcAreaFeature(f); } });
  recalcAll(); renderAgg(); shut(); say('「'+nm(c,k)+'」に変えました',true); }

/* ---------- 図面：押す＝置く・選ぶ、なぞる＝図面を動かす、2本指＝拡大 ---------- */
let G=null, lastTap={t:0,x:0,y:0};
const stage=document.querySelector('.stage');
const pos=e=>{ const r=cv.getBoundingClientRect(), t=(e.touches&&e.touches[0])||(e.changedTouches&&e.changedTouches[0])||e; return {x:t.clientX-r.left,y:t.clientY-r.top}; };
const bodyHit=ip=>{ const S=picked(); return S.length&&hitAll(ip).some(f=>S.indexOf(f)>=0); };
// 押し始めた所が「動かせるもの」か（なぞったら、図面でなくそれが動く）
function movable(ip){
  if(draft||holeMode||alignScan||tool==='cal'||tool==='shoot'||(vw!=='input'&&tool!=='select')) return false;
  if(selected&&!multiSel.length&&rotHandleHit(selected,ip)) return true;
  if(tool==='select') return !!(labelHitBox(ip)||(selected&&!multiSel.length&&hitHandle(ip))||bodyHit(ip));
  if(tool==='tree') return !!(selected&&selected.type==='tree'&&nearestTree(ip)===selected);
  const h=selected&&!multiSel.length&&hitHandle(ip); return !!(h&&h.kind==='vertex');
}
function begin(p,touch){
  const ip=toImg(p.x,p.y); const ae=document.activeElement; if(ae&&/^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) ae.blur();
  if(legendHit(p)) return {m:'pass'};
  if(tool==='cal'&&draft&&draft.pts){ let b=-1,bd=30/view.zoom; draft.pts.forEach((q,i)=>{ const d=dist(q,ip); if(d<bd){bd=d;b=i;} }); if(b>=0) return {m:'calpt',i:b,p0:p,dx:draft.pts[b].x-ip.x,dy:draft.pts[b].y-ip.y,touch}; }
  return {m:'pend',p0:p,ex:movable(ip),ox:view.ox,oy:view.oy,touch};
}
function move(p){   // true=ここで受けた、false=今までの処理に渡す
  if(G.m==='pend'){ if(Math.hypot(p.x-G.p0.x,p.y-G.p0.y)<(G.touch?9:4)) return true;
    if(G.ex){ const ip=toImg(G.p0.x,G.p0.y); lastPick=null; lastVtxTap=null; selMod=false; if(tool==='select'&&bodyHit(ip))_labelHit=[];   // 選んだものの上の数字をなぞったら、数字でなく本体が動く
      const r=downCommon(G.p0,ip); if(r&&r!=='pan'){ G.m='exist'; return false; } panning=false; }
    G.m='pan'; }
  if(G.m==='pan'){ view.ox=G.ox+p.x-G.p0.x; view.oy=G.oy+p.y-G.p0.y; draw(); return true; }
  if(G.m==='calpt'){ if(draft&&draft.pts[G.i]){ const ip=toImg(p.x,p.y); draft.pts[G.i]={x:ip.x+G.dx,y:ip.y+G.dy}; draw(); } return true; }
  return G.m!=='pass'&&G.m!=='exist';
}
const finishOld=()=>window.dispatchEvent(new MouseEvent('mouseup'));   // 今までの「指を離したとき」の片づけを使う
function tap(p){
  const ip=toImg(p.x,p.y), dbl=Date.now()-lastTap.t<300&&Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<8; lastTap={t:Date.now(),x:p.x,y:p.y};
  if(!state.img&&!state.features.length){ setView('prep'); return say('先に図面を入れます'); }
  if(alignScan){ alignTap(ip); if(!alignScan)say('図面に合わせました',true); return sync(); }
  if(tool==='cal'){ if(draft&&draft.pts.length>=2) return; if(dbl) return; if(!draft)draft={pts:[ip],cal:true}; else draft.pts.push(ip); hover=null; calDragIdx=null; draw(); return sync(); }
  if(holeMode){ if(!dbl)addAreaPoint(ip); return; }
  if(vw!=='input'&&draft){ setView('input'); return say('描きかけの範囲を続けます'); }
  if(tool==='select'||tool==='shoot'||tool==='pan'||vw!=='input'){
    if(tool==='pan')setTool('select'); const keep=tool; if(vw!=='input')tool='select';     // 準備・仕上げでは、押しても置かない
    selMod=multiMode; const r=downCommon(p,ip); finishOld(); tool=keep;
    if(r==='pan'&&!multiMode&&tool!=='shoot'){ if(selScan||selected||multiSel.length){ clearSel(); rot=false; } }
    draw(); return sync(); }
  if(!draft){
    const h=selected&&tool!=='tree'&&_edgeHit.find(z=>z.f===selected&&Math.abs(ip.x-z.x)<=z.w&&Math.abs(ip.y-z.y)<=z.h); if(h) return openEdgeLen(h.f,h.i);
    if(tool==='tree'&&!nearestScan(ip)){ const t=nearestTree(ip); if(t&&dist(t.pt,ip)<14/view.zoom){ setSingle(t); renderSansha(); draw(); return sync(); } }   // 同じ木を二重に置かない
    if(selected||multiSel.length||selScan){ multiSel=[]; selected=null; hlHole=null; selScan=null; renderSansha(); }
  } else if(dbl) return;
  if(!state.scale&&(tool==='rect'||tool==='strip')) return say('先に縮尺を合わせると、寸法で置けます');
  if(tool==='tree') placeTree(ip); else if(tool==='rect') placeRect(ip); else addAreaPoint(ip);
  sync();
}
const mine=e=>ON()&&e.target===cv;
const eat=e=>{ e.stopPropagation(); if(e.cancelable) e.preventDefault(); };
stage.addEventListener('touchstart',e=>{ if(!mine(e)&&!(G&&ON())) return;
  if(e.touches.length>1){ if(G&&G.m==='exist') finishOld(); if(G&&G.m==='pass'){ draggingLegend=false; } const c=touchMid(e); G={m:'pinch',d:touchDist(e),c}; return eat(e); }
  if(!mine(e)) return; G=begin(pos(e),true); if(G.m!=='pass') eat(e);
},{capture:true,passive:false});
stage.addEventListener('touchmove',e=>{ if(!ON()||!G) return;
  if(G.m==='pinch'){ eat(e); if(e.touches.length<2) return; const d=touchDist(e), c=touchMid(e), k=Math.max(.03,Math.min(30,view.zoom*d/G.d))/view.zoom, q=toImg(G.c.x,G.c.y); view.zoom*=k; view.ox=c.x-q.x*view.zoom; view.oy=c.y-q.y*view.zoom; G.d=d; G.c=c; return draw(); }
  if(move(pos(e))) eat(e);
},{capture:true,passive:false});
['touchend','touchcancel'].forEach(tp=>stage.addEventListener(tp,e=>{ if(!ON()||!G) return; const g=G;
  if(g.m==='pinch'){ eat(e); if(!e.touches.length) G=null; return; }
  G=null; if(g.m==='pass') return; if(g.m==='exist'){ later(); return; }
  eat(e); if(tp==='touchend'&&(g.m==='pend')) tap(g.p0);
},{capture:true,passive:false}));
stage.addEventListener('mousedown',e=>{ if(!mine(e)||e.button!==0||spaceDown) return; G=begin(pos(e),false); if(G.m!=='pass') e.stopPropagation(); },true);
window.addEventListener('mousemove',e=>{ if(!ON()||!G||G.touch||G.m==='pinch') return; if(move(pos(e))) e.stopPropagation(); },true);
window.addEventListener('mouseup',e=>{ if(!ON()||!G||G.touch||!e.isTrusted) return; const g=G; G=null; if(g.m==='pend'){ e.stopPropagation(); tap(g.p0); } else later(); },true);

/* ---------- 描いたあと：iPadは札を出す。スマホは続けて描けるよう、お知らせだけ ---------- */
function placed(f){ if(!f||f.type==='tree') return; if(PH()){ multiSel=[]; selected=null; renderSansha(); draw(); say(`${maru(figNo(f))} ${nm(f.cat,f.kind)}　${f.area!=null&&state.scale?f.area.toFixed(1)+'㎡':'縮尺がまだ'}`,true); } else { multiSel=[]; selected=f; renderSansha(); draw(); } barKey=null; sync(true); }
const wrap=o=>function(){ const n=state.features.length, r=o.apply(this,arguments); if(ON()&&state.features.length===n+1) placed(state.features[n]); return r; };
finishArea=wrap(finishArea); placeRect=wrap(placeRect); placeBox=wrap(placeBox);
startHole=(o=>function(){ const r=o.apply(this,arguments); if(ON()){ if(sheetOn)shut(); if(vw!=='input')setView('input'); barKey=null; sync(true); } return r; })(startHole);

// 今までの画面の「②③」という言い方を、この画面の言い方に直して出す
renderScanInfo=(o=>function(){ const r=o.apply(this,arguments); const l=ON()&&$('scanInfo').querySelector('.legend'); if(l&&l.innerHTML.indexOf('②')>=0) l.innerHTML=l.innerHTML.replace(/②で工種を選び、③を「樹木」にして地図の<b>点線の丸<\/b>をタップすると/,'入力で木の工種を選び、図面の<b>点線の丸</b>を押すと'); return r; })(renderScanInfo);

/* ---------- 図面の見え方（画面だけ。画像・Excel・印刷に出る図は今までのまま） ---------- */
let scr=false;
const within=(o)=>function(){ const s=scr; scr=ON()&&!exporting; try{ return o.apply(this,arguments); } finally{ scr=s; } };
treeRadius=(o=>function(f){ const r=o(f); return scr?Math.max(11,r*.6+8):r; })(treeRadius);
nearestTree=within(nearestTree); hitAll=within(hitAll);
legendMini=(o=>function(){ if(!ON()) return o(); let v=null; try{ v=localStorage.getItem('park_legend_mini'); }catch(e){} return v==null?true:v==='1'; })(legendMini);
rotHandlePos=(o=>function(f){ if(!ON()) return o(f); if(f.type==='tree'||f.type==='box') return null; const p=o(f); return p&&Object.assign(p,{y:p.y-32/view.zoom}); })(rotHandlePos);      // 辺の長さの札と重ねない
drawEdgeLengths=(o=>function(f){ if(!scr) return o.apply(this,arguments); _edgeHit=[]; if(!f||!f.pts||f.pts.length<2) return;
  const z=view.zoom, closed=f.type==='area', n=f.pts.length, c=centroid(f.pts); ctx.save(); ctx.font=`700 ${13/z}px sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
  for(let i=0;i<(closed?n:n-1);i++){ const a=f.pts[i], b=f.pts[(i+1)%n], dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, m={x:(a.x+b.x)/2,y:(a.y+b.y)/2}; let nx=-dy/L, ny=dx/L; if((m.x-c.x)*nx+(m.y-c.y)*ny<0){ nx=-nx; ny=-ny; }
    const t=state.scale?(L*state.scale).toFixed(2)+'m':'', on=edgeEdit&&edgeEdit.f===f&&edgeEdit.i===i; if(on){ ctx.strokeStyle='#C77C30'; ctx.lineWidth=6/z; ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
    if(!t||L*z<30) continue; const w=ctx.measureText(t).width+12/z, h=22/z, off=(12/z)+Math.abs(nx)*w/2+Math.abs(ny)*h/2, x=m.x+nx*off, y=m.y+ny*off;
    edgeBox.push([x-w/2,y-h/2,x+w/2,y+h/2]); if(!f.strip) _edgeHit.push({f,i,x,y,w:w/2+3/z,h:h/2+3/z});
    roundRect(ctx,x-w/2,y-h/2,w,h,5/z); ctx.fillStyle=on?'#C77C30':'#22231F'; ctx.fill(); ctx.fillStyle='#fff'; ctx.fillText(t,x,y+.5/z); }
  ctx.restore(); })(drawEdgeLengths);
// 全体表示：上のボタンと下の案内にかくれない大きさにする
fit=(o=>function(){ if(!ON()||exporting||!state.img) return o.apply(this,arguments); const b=$('srMap').getBoundingClientRect(); if(b.width<2||b.height<2){ needFit=true; return; }
  cv.width=Math.round(b.width); cv.height=Math.round(b.height); const side_=getComputedStyle($('srZoom')).display==='grid', L=10, R=side_?72:10, T=side_?16:62, B=side_?56:46, W=b.width-L-R, H=b.height-T-B, z=Math.min(W/state.img.width,H/state.img.height);
  view.zoom=z; view.ox=L+(W-state.img.width*z)/2; view.oy=T+(H-state.img.height*z)/2; draw(); })(fit);
draw=(o=>function(){ if(!ON()||exporting) return o.apply(this,arguments); scr=true; edgeBox=[]; try{ o.apply(this,arguments); } finally{ scr=false; } later(); })(draw);
let layKey='', lay=null, edgeBox=[];
flushLabels=(o=>function(list){
  if(!scr||list) return o.apply(this,arguments);
  const z=view.zoom;
  // 木の丸の中に、規格の番号
  ctx.save(); ctx.font=`700 ${12.5/z}px sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.lineJoin='round';
  const T=[]; state.features.forEach(f=>{ if(f.type!=='tree') return; const r=treeRadius(f)/z; T.push([f.pt.x-r,f.pt.y-r,f.pt.x+r,f.pt.y+r]); const t=f.cat==='巣撤去'?'巣':kindRanked(f)?(f.rank?String(worksBands(f.cat).indexOf(f.rank)+1):'？'):''; if(!t) return; ctx.lineWidth=3/z; ctx.strokeStyle='rgba(20,28,24,.75)'; ctx.strokeText(t,f.pt.x,f.pt.y+.5/z); ctx.fillStyle='#fff'; ctx.fillText(t,f.pt.x,f.pt.y+.5/z); });
  ctx.restore(); (state.scan||[]).forEach(t=>{ const r=(scanRad(t)+3)/z; T.push([t.x-r,t.y-r,t.x+r+34/z,t.y+r]); }); T.push(...edgeBox);
  const arr=(_labels||[]).filter(L=>!(L.f&&L.f.type==='tree'&&L.f.cat==='巣撤去')); if(!arr.length){ _labelHit=[]; return; }
  const key=z.toFixed(4)+T.map(b=>(b[0]+b[1]*3)|0).join()+arr.map(L=>L.txt+(L.x|0)+','+(L.y|0)+(L.f&&(L.grp?L.f.glbl:L.f.lbl)?JSON.stringify(L.grp?L.f.glbl:L.f.lbl):'')+(L.f&&isSel(L.f)?'s':'')+(L.f&&L.f.pts?L.f.pts.reduce((s,p)=>s+p.x+p.y*3,0)|0:'')).join('|');
  if(key!==layKey||!lay){ layKey=key; lay=place(arr,T,z); }
  _labelHit=lay.map(it=>({f:it.f,grp:it.grp,x:it.x,y:it.y,ox:it.ox,oy:it.oy,bw:it.bw,bh:it.bh})).filter(b=>b.f);
  ctx.save(); ctx.font=`700 ${12.5/z}px sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
  lay.forEach(it=>{ if(!it.lead) return; ctx.beginPath(); ctx.moveTo(it.lead.x,it.lead.y); ctx.lineTo(it.x,it.y); ctx.lineWidth=1.2/z; ctx.strokeStyle='rgba(34,35,31,.7)'; ctx.stroke(); });
  const lh=16/z; lay.forEach(it=>{ roundRect(ctx,it.x-it.bw/2,it.y-it.bh/2,it.bw,it.bh,5/z); ctx.fillStyle='rgba(255,255,255,.94)'; ctx.fill(); ctx.lineWidth=1.5/z; ctx.strokeStyle=it.col; ctx.stroke(); ctx.fillStyle='#22231F'; const y0=it.y-(it.lines.length-1)*lh/2; it.lines.forEach((l,i)=>ctx.fillText(l,it.x,y0+i*lh+.5/z)); });
  ctx.restore();
})(flushLabels);
// 数字の置き場所：範囲の中 → すぐ外（線でつなぐ） → 番号だけに縮める。木の丸・ほかの数字と重ねない
function place(arr,T,z){
  const ob=T.slice(), out=[], lh=16/z, hit=b=>ob.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]);
  ctx.save(); ctx.font=`700 ${12.5/z}px sans-serif`;
  const size=t=>{ const lines=String(t).split('\n'); return {lines,bw:Math.max(...lines.map(l=>ctx.measureText(l).width))+12/z,bh:lines.length*lh+5/z}; };
  const box=(x,y,s)=>[x-s.bw/2,y-s.bh/2,x+s.bw/2,y+s.bh/2];
  const put=(L,s,x,y,lead)=>{ ob.push(box(x,y,s)); out.push({f:L.f,grp:!!L.grp,x,y,ox:L.x,oy:L.y,col:L.col,lines:s.lines,bw:s.bw,bh:s.bh,lead}); };
  const man=L=>L.f&&(L.grp?L.f.glbl:L.f.lbl);
  arr.filter(man).forEach(L=>{ const s=size(L.txt), m=man(L); put(L,s,L.x+m.dx,L.y+m.dy,{x:L.x,y:L.y}); });
  arr.filter(L=>!man(L)).forEach(L=>{
    const f=L.f, no=f&&f.type==='area'&&!/^▶|^除外/.test(L.txt)?maru(figNo(f)):null, full=size(L.txt), hole=f&&/^▶|^除外/.test(L.txt)?String(L.txt).split('\n')[0]:'', tries=no&&L.txt!==no?[full,size(no)]:hole?(isSel(f)&&multiSel.length<2?[full,size(hole)]:[size(hole)]):[full];
    for(let ti=0;ti<tries.length;ti++){ const s=tries[ti], last=ti===tries.length-1; let c=null, lead=null;
      if(f&&f.type==='area'&&f.pts.length>2&&no){ const P=f.pts, xs=P.map(p=>p.x), ys=P.map(p=>p.y), x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys), g=centroid(P), C=[g];
        for(let i=1;i<10;i++)for(let j=1;j<10;j++)C.push({x:x0+(x1-x0)*i/10,y:y0+(y1-y0)*j/10});
        const d0=q=>(q.x-g.x)*(q.x-g.x)+(q.y-g.y)*(q.y-g.y); C.sort((a,b)=>d0(a)-d0(b));
        const HB=(f.holes||[]).map(h=>[Math.min(...h.map(p=>p.x)),Math.min(...h.map(p=>p.y)),Math.max(...h.map(p=>p.x)),Math.max(...h.map(p=>p.y))]), onHole=b=>HB.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]);
        c=C.find(q=>{ const b=box(q.x,q.y,s); return !hit(b)&&!onHole(b)&&[[b[0],b[1]],[b[2],b[1]],[b[0],b[3]],[b[2],b[3]]].every(v=>pointInPoly({x:v[0],y:v[1]},P)); });
        if(!c) for(let r=8;r<=(last?110:30)&&!c;r+=7) for(const a of [[g.x,y0-s.bh/2-r/z,g.x,y0],[g.x,y1+s.bh/2+r/z,g.x,y1],[x1+s.bw/2+r/z,g.y,x1,g.y],[x0-s.bw/2-r/z,g.y,x0,g.y],[x1,y0-s.bh/2-r/z,x1,y0],[x0,y0-s.bh/2-r/z,x0,y0],[x1,y1+s.bh/2+r/z,x1,y1],[x0,y1+s.bh/2+r/z,x0,y1]]) if(!hit(box(a[0],a[1],s))){ c={x:a[0],y:a[1]}; lead={x:a[2],y:a[3]}; break; }
        if(!c&&last) c=g;
      } else if(hole&&!hit(box(L.x,L.y,s))) c={x:L.x,y:L.y};
      else { const y=(f&&f.type==='box'&&!f.round&&!f.sym&&!f.rot&&state.scale?f.pt.y+f.D/state.scale/2:L.y)+s.bh/2+9/z;
        for(let r=0;r<=(last?160:40)&&!c;r+=8) for(const a of [[L.x,y+r/z],[L.x+s.bw/2+14/z+r/z,L.y],[L.x-s.bw/2-14/z-r/z,L.y],[L.x,L.y-s.bh/2-26/z-r/z]]) if(!hit(box(a[0],a[1],s))){ c={x:a[0],y:a[1]}; if(r>8)lead={x:L.x,y:L.y}; break; }
        if(!c&&last) c={x:L.x,y}; }
      if(c){ put(L,s,c.x,c.y,lead); break; } }
  });
  ctx.restore(); return out;
}

/* ---------- 辺の長さを直す窓：いちばん上に形の図を出し、直す辺をオレンジで示す（どの画面から開いても同じ） ---------- */
function edgeFig(f,sel){
  const P=f.pts, n=P.length, W=420, H=Math.min(250,Math.max(150,innerHeight*.27)), m=46, mx=66, xs=P.map(p=>p.x), ys=P.map(p=>p.y), x0=Math.min(...xs), y0=Math.min(...ys), w=Math.max(...xs)-x0||1, h=Math.max(...ys)-y0||1, k=Math.min((W-mx*2)/w,(H-m*1.5)/h), ox=(W-w*k)/2, oy=(H-h*k)/2;
  const Q=P.map(p=>({x:ox+(p.x-x0)*k,y:oy+(p.y-y0)*k})), c=centroid(Q), area=Q.reduce((s,a,i)=>{ const b=Q[(i+1)%n]; return s+a.x*b.y-b.x*a.y; },0)>0?1:-1, to=(sel+1)%n, used=[], N=v=>v.toFixed(1);
  const E=Q.map((a,i)=>{ const b=Q[(i+1)%n], L=Math.hypot(b.x-a.x,b.y-a.y)||1; return {a,b,i,L,nx:(b.y-a.y)/L*area,ny:-(b.x-a.x)/L*area,t:(dist(P[i],P[(i+1)%n])*state.scale).toFixed(2)+'m'}; });
  const near=i=>Math.min(E[i].L,E[(i-1+n)%n].L)<24, on=i=>i===sel||i===to;
  Q.forEach((q,i)=>used.push([q.x-10,q.y-10,q.x+10,q.y+10]));
  const lab=E.slice().sort((a,b)=>(b.i===sel)-(a.i===sel)).map(e=>{ const big=e.i===sel, tw=e.t.length*(big?10.5:8.2)+12, th=big?26:20, off=9+Math.abs(e.nx)*tw/2+Math.abs(e.ny)*th/2; let x=(e.a.x+e.b.x)/2+e.nx*off, y=(e.a.y+e.b.y)/2+e.ny*off; x=Math.max(tw/2+2,Math.min(W-tw/2-2,x)); y=Math.max(th/2+2,Math.min(H-th/2-2,y));
    const b=[x-tw/2,y-th/2,x+tw/2,y+th/2]; if(!big&&(e.L<26||used.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]))) return ''; used.push(b);
    return `<g data-e="${e.i}"><rect x="${N(b[0])}" y="${N(b[1])}" width="${N(tw)}" height="${th}" rx="6" fill="${big?'#C2660F':'#fff'}" stroke="${big?'#C2660F':'#B9B4A6'}"/><text x="${N(x)}" y="${N(y+(big?6:4.8))}" text-anchor="middle" font-size="${big?17:13.5}" font-weight="700" fill="${big?'#fff':'#22231F'}">${e.t}</text></g>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${N(H)}" role="img" aria-label="角${sel+1}から角${to+1}の辺を直しています"><polygon points="${Q.map(q=>N(q.x)+','+N(q.y)).join(' ')}" fill="${colorFor(f.cat+f.kind)}" fill-opacity=".25" stroke="#5B5750" stroke-width="2.5" stroke-linejoin="round"/>`
    +(f.holes||[]).map(o=>`<polygon points="${o.map(q=>N(ox+(q.x-x0)*k)+','+N(oy+(q.y-y0)*k)).join(' ')}" fill="#fff" stroke="#C77C30" stroke-width="1.5" stroke-dasharray="5 4"/>`).join('')
    +`<path d="M${N(E[sel].a.x)} ${N(E[sel].a.y)}L${N(E[sel].b.x)} ${N(E[sel].b.y)}" stroke="#E0791B" stroke-width="8" stroke-linecap="round"/>`
    +E.map(e=>`<path data-e="${e.i}" d="M${N(e.a.x)} ${N(e.a.y)}L${N(e.b.x)} ${N(e.b.y)}" stroke="#000" stroke-opacity="0" stroke-width="30"/>`).join('')
    +Q.map((q,i)=>on(i)||!near(i)?`<circle cx="${N(q.x)}" cy="${N(q.y)}" r="10" fill="${i===to?'#E0791B':'#22231F'}" stroke="#fff" stroke-width="1.5"/><text x="${N(q.x)}" y="${N(q.y+4.4)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#fff">${i+1}</text>`:`<circle cx="${N(q.x)}" cy="${N(q.y)}" r="4" fill="#5B5750"/>`).join('')+lab+'</svg>';
}
{ const M=$('edgeLenModal'), card=M.querySelector('.sdCard'), h3=card.querySelector('h3'), fig=document.createElement('div'); fig.id='elFig'; h3.after(fig);
  const next=document.createElement('button'); next.type='button'; next.id='elNext'; next.className='sdBtn sm'; next.textContent='直して、次の辺へ'; $('elOk').parentNode.after(next);
  const old=openEdgeLen;
  openEdgeLen=function(f,i){ if(!f||!f.pts) return; old.apply(this,arguments); if(!M.classList.contains('on')||f.type==='line'){ fig.innerHTML=''; fig.hidden=true; next.hidden=true; return; } fig.hidden=next.hidden=false; fig.innerHTML=edgeFig(f,i)+'<p>オレンジの辺を直しています。ほかの辺を押すと、その辺に替わります。</p>'; card.scrollTop=0; };
  fig.addEventListener('click',e=>{ const t=e.target.closest('[data-e]'); if(t&&edgeEdit) openEdgeLen(edgeEdit.f,+t.dataset.e); });
  next.onclick=()=>{ if(!edgeEdit) return; const f=edgeEdit.f, i=edgeEdit.i; if(!(parseFloat($('elIn').value)>0)) return $('elOk').click(); applyEdgeLen(); if(!M.classList.contains('on')) openEdgeLen(f,(i+1)%f.pts.length); };
}

/* ---------- 戻る操作（iPhoneの戻るスワイプなど）：窓 → 札 → 画面 の順に1つずつ戻る ---------- */
const WIN=[['kpWrap','[data-k=x]'],['edgeLenModal','#elCancel'],['shotListModal','#slClose'],['ruleModal','#ruleClose'],['shootDevModal','#sdClose'],['histModal','#histClose'],['tutModal','#tutMenuX'],['modal','#modalClose'],['gsiModal','#gsiClose'],['workModal','#nwCancel'],['cloudBox','#cloudClose'],['cfgBox','#cfgClose']];
const shown=e=>e&&getComputedStyle(e).display!=='none';
// さわるたびに、戻る用の足あとを3つまで置く。戻るが来たら1つ閉じて、アプリの中に残る。閉じるものがなければ、そのまま前のページへ
let top_=(history.state&&history.state.sr)||0;
function guard(){ if(!ON()||top_>=3||(history.state&&history.state.gm)) return; try{ history.pushState({sr:top_+1},''); top_++; }catch(e){} }
['pointerup','mousedown','keydown'].forEach(t=>window.addEventListener(t,guard,true));
function backOne(){
  if($('shpBg')){ ShijiPick.close(); return true; }
  if(shown($('owModal'))){ owClose(); return true; }
  for(const [id,x] of WIN){ const w=$(id); if(shown(w)){ const b=w.querySelector(x); if(b){ b.click(); return true; } } }
  if(sheetOn){ shut(); return true; }
  if(tool==='cal'){ ACT.nocal(); return true; }
  if(draft&&draft.pts){ lastTap.t=0; undoDraftPoint(); return true; }
  if(holeMode){ ACT.endhole(); return true; }
  if(tool==='shoot'){ ACT.endshoot(); return true; }
  if(picked().length||selScan||multiMode){ ACT.off(); return true; }
  if(vw!=='input'&&state.img){ setView('input'); return true; }
  return false;
}
window.addEventListener('popstate',e=>{
  const n=(e.state&&e.state.sr)||0; if((e.state&&e.state.gm)||n>=top_) { top_=Math.max(top_,n); return; }
  top_=n; if(ON()&&backOne()) return;
  history.go(-(n+1));
});
document.addEventListener('keydown',e=>{ if(ON()&&e.key==='Escape'&&sheetOn&&!shown($('kpWrap'))&&!shown($('edgeLenModal'))){ e.stopPropagation(); shut(); } },true);

/* ---------- 入る・出る ---------- */
let timer=0;
function enter(){
  if(ON()) return;
  const isNew=document.body.classList.contains('ui-new'); ls.set(PREV_KEY,isNew?'new':'old'); if(isNew&&window.parkUI) parkUI.leave();
  ls.set(UI_KEY,'seiri');
  screenKeep.take(stage,$('srMap')); $('srMap').insertBefore(stage,$('srSum'));
  screenKeep.take($('draftbar'),$('srBar')); ['rotL','rotR','symSel'].forEach(i=>screenKeep.take($(i),$('srRot')));
  if($('pickBar')) $('srBar').appendChild($('pickBar'));
  document.body.classList.add('ui-seiri'); document.body.classList.remove('nu-open');
  renderScanInfo(); kinds=[]; kinds.fresh=true; barKey=null; sideKey=''; needFit=true; lastImg=state.img; wasDone=!!(state.img&&state.scale);
  if(holeMode)endHole(); if(tool==='pan'||tool==='shoot'||tool==='cal') setTool(RO.on?'select':(MASTER[cat()]||{}).mode||'area');
  vw=state.img||state.features.length?'input':'prep'; root.dataset.v=vw;
  clearInterval(timer); timer=setInterval(()=>sync(),800);
  requestAnimationFrame(()=>{ resize(); if(state.img)fit(); sync(true); });
}
function leave(to){
  if(!ON()) return; shut(); clearInterval(timer); multiOff(); rot=false; ts.hidden=true;
  if(holeMode)endHole(); if(tool==='cal')ACT.nocal();
  document.body.classList.remove('ui-seiri'); $('draftbar').hidden=false; root.classList.remove('busy');
  const pb=$('pickBar'); if(pb) stage.appendChild(pb);
  screenKeep.giveBack();
  renderScanInfo(); const p=to||ls.get(PREV_KEY)||'old'; ls.set(UI_KEY,p); if(p==='new'&&window.parkUI) parkUI.enter();
  requestAnimationFrame(()=>{ resize(); if(state.img)fit(); });
}
window.parkSeiri={enter,leave,setView,pick,get on(){return ON();},get view(){return vw;}};

/* 入口：今までの画面の、図面の左下に置く（上の帯は詰まっているので触らない） */
const tr=document.createElement('button'); tr.id='srTry'; tr.type='button'; tr.title='押す場所を1か所にまとめた画面です（データはそのまま・いつでも戻せます）'; tr.textContent='整理した画面を試す'; tr.onclick=enter; stage.appendChild(tr);
if(/[?&]ui=seiri\b/.test(location.search)||(ls.get(UI_KEY)==='seiri'&&!/[?&]ui=(new|old)\b/.test(location.search))) enter();
})();
