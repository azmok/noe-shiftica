# Site Nav Plugin

サイト全体のナビ。画面の下に出る、すりガラスのバー（案「D. Split + Search」）。2026-12-04 に、上の Header とスマホの三本線メニューをこれに置き換えた。フロント側だけのプラグインで、Payload の設定には登録しない。

## 構成
- `SiteNav.tsx`：バー本体（`src/app/(frontend)/layout.tsx` で1回だけ描く）
- `siteNav.css`：見た目（クラスはすべて `.sn-`）。バーがある間は `body` に下の余白と `--sn-h`（バーの高さ）を付ける
- `search.ts`：検索の順位付け・タブの判定など、DOM も Payload も使わない処理（テストあり）
- `searchIndex.ts`：検索用の記事一覧を作る（公開済みの記事だけ・公開済みの項目だけ）
- 受け口：`src/app/api/search-index/route.ts`（`GET /api/search-index`。CDN に5分キャッシュ）

## 見た目と動き
| 端末 | 並び |
|---|---|
| スマホ（767px まで） | タブ（Home・Services・Blog・About）のカプセル ＋ 検索の丸 ＋ ライムの「無料相談」の丸 |
| PC（768px から） | まん中に1本：Noe Shiftica・Services・Pricing・About・Blog・Dev ＋ 検索 ＋ 無料相談 |

- 検索を押すか、`/` か Ctrl/⌘＋K で、バーが入力欄に変わる。結果はバーの上に出る（何も打たなければ新しい記事）。↑↓ で選んで Enter で開く。Esc か背景を押すと閉じる。
- 検索は Blog と Dev の公開済みの記事の、題・タグ・説明が対象。言葉をすべて含む記事だけを、題 → タグ → 説明の順に重く見て並べる。全角・半角、大文字・小文字は区別しない。
- 「無料相談」は `/#contact` へ。
- 下書きのプレビュー（`…/preview`）では出さない。記事の章めくりの案内が出ている間も隠す。

## テスト
`pnpm vitest run src/plugins/siteNav`
