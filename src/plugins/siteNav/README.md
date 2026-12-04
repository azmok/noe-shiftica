# Site Nav Plugin

サイト全体のナビ（すりガラス）。2026-12-04 に、上の Header とスマホの三本線メニューをこれに置き換えた。2026-12-05 に、スマホを左端の縦のレール（案「B. Left Rail」）に、Blog を General と Dev の子パネルつきに変えた（案「E」）。フロント側だけのプラグインで、Payload の設定には登録しない。

## 構成
- `SiteNav.tsx`：バー本体（`src/app/(frontend)/layout.tsx` で1回だけ描く）
- `siteNav.css`：見た目（クラスはすべて `.sn-`）。PC ではバーがある間 `body` に下の余白と `--sn-h`（バーの高さ）を付ける（スマホは 0）
- `search.ts`：検索の順位付け・タブの判定・Blog の子の判定（`blogSection`）・スクロールで隠すかの判定（`nextHidden`）など、DOM も Payload も使わない処理（テストあり）
- `searchIndex.ts`：検索用の記事一覧を作る（公開済みの記事だけ・公開済みの項目だけ）
- 受け口：`src/app/api/search-index/route.ts`（`GET /api/search-index`。CDN に5分キャッシュ）

## 見た目と動き
| 端末 | 並び |
|---|---|
| スマホ（767px まで） | 左下に縦のレール：Home・Services・Blog・About・Search・ライムの「無料相談」 |
| PC（768px から） | 下のまん中に1本：Noe Shiftica・Services・Pricing・About・Blog ＋ 検索 ＋ 無料相談 |

- **Blog の子パネル**（共通）：Blog を押すと General（`/blog`）と Dev（`/dev`）が出る。スマホはレールの右、PC はバーの上。外を押す・Esc・選ぶと閉じる。`/dev` を見ている間、スマホの Blog のタブは「Dev」と出る。子パネルはガラスの外に置く（ガラスの中にガラスを重ねると、後ろがぼけずに見えなくなるため）。
- **スマホのレールは、下にスクロールすると左へ引っ込む**。端に細い取っ手が残り、押すか上にスクロールすると戻る（6px 未満の動きは無視、上から 40px までは常に出す）。PC のバーは隠れない。

- 検索を押すか、`/` か Ctrl/⌘＋K で、バーが入力欄に変わる。結果はバーの上に出る（何も打たなければ新しい記事）。↑↓ で選んで Enter で開く。Esc か背景を押すと閉じる。
- 検索は Blog と Dev の公開済みの記事の、題・タグ・説明が対象。言葉をすべて含む記事だけを、題 → タグ → 説明の順に重く見て並べる。全角・半角、大文字・小文字は区別しない。
- 「無料相談」は `/#contact` へ。
- 下書きのプレビュー（`…/preview`）では出さない。記事の章めくりの案内が出ている間も隠す。

## テスト
`pnpm vitest run src/plugins/siteNav`
