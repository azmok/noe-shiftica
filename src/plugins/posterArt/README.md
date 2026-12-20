# posterArt

ヒーロー画像の無い記事に、Poster Kit の抽象的な絵を出す（あずま 2026-12-20「ヒーロー画像が設定されない場合はポスターキットをランダムで配置」）。

- 絵の型は `POSTER_TYPES`（文字・写真・canvas 無しで、明るい紙にも暗い紙にも合う5種）。記事の slug から選ぶので、同じ記事はいつも同じ絵、記事が違えば別の絵になる（ISR でも、一覧のカード→記事の変形でも同じ絵）。
- 配色は indigo-yellow-duo（Color Studio のプリセット）。
- サーバーで SVG を作り、data URL で渡す。記事（`PostArticle` の `fallbackArt`）と一覧（`JournalList` の `fallbackArt`）が使う。
- Poster Kit の正本は design-catalog（`plugins/poster-kit/poster.js`・`plugins/texture-kit/texture.js`）。`vendor/` は写しなので、ここでは直さない。更新は `node scripts/sync-poster-kit.mjs ../design-catalog`。
