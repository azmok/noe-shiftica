# journalWave — Liquid Refraction (#006)

General の記事末で左へスワイプ、または次の記事のリンクをクリック・タップ・Enter すると、罫線の一滴からガラスが広がります。操作判定と一覧内リーダーの履歴は #005 と共通です。

- `JournalWave.tsx` が入力と先読みを管理します。直接開いた記事は push、一覧内の iframe は親に follow を伝えて replace します。/dev とプレビューは対象外です。
- `numbers.ts` は General と同じ公開順・上限で両方の slug を検索します。取得できないときはリンク先のタイトルを使います。
- `controller.ts` は確定時だけ WebGL2 を起動します。`liquid.ts` は可視テキストの実測位置と番号の別レイヤーから屈折を描画します。画像は読み込みません。約1秒で番号に到達し、到着待ちなら描画を停止します。残り1秒で右から実DOMを見せます。旧SVGは再生しません。
- 仕様と制作資料は [renewal](../../../docs/renewal/journal/liquid-refraction/README.md) を参照してください。

## 始まる条件（`gesture.ts`）
- 最後の章（か「全文」）で、Continue Reading の下端が画面の下から 24px 以内、次の記事のリンクが画面に見えているとき。
- 動かない：画面の左右 28px から始めたタッチ（ブラウザの戻る）、2本指、文字を選んでいる最中、次のリンク以外のリンク・ボタン、横にスクロールする表など、全画面のメニューの上。
- 10px 動いて、横が縦の 1.5 倍を超えたら自分のもの（`shared/gestureOwner.ts` で1つの手ぶりの持ち主は1つ。章のスワイプは持ち主がいると動かない）。縦のスクロールとピンチはブラウザのまま。
- 決まる：min(22vw, 120px) 引く、か 40px 以上で 0.65px/ms より速いはじき。
- 次の記事（公開順で1つ新しいもの）が無い最新の記事では動かない（一覧へのリンクのまま、端で一周しない）。

## 検証

`node scripts/design-shots/liquid-demo.mjs from.html to.html /tmp/liquid` で026と027の保存済み記事HTMLを指定し、進行固定で両テーマの10コマを撮影します。CHROME に実行ファイル、VIDEO=1 で録画も指定できます。実際の経路は wave-demo.mjs と reader-wave-demo.mjs で公開記事のHTMLと模擬ルーターを使って別に確認します。
