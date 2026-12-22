/* タイムカードのページ用（scope: ./timecard）。中身は app_sw.js と同じ仕組みを使う。
   打刻（GASへの送信）には手を出さない（送れなかった打刻は、ページの中の控えから送り直す）。
   app_sw.js を直したら、下の ?v= の数字を1つ増やす（増やさないと、端末が新しい仕組みに気づかないことがある） */
self.PRELOAD = 'timecard';
importScripts('app_sw.js?v=1');
