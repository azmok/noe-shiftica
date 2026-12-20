# design-shots

スイス型リニューアル（ブランチ `design/swiss-blog-renewal`）の見た目を、iPhone 13・iPad Pro 11・PC 1280 × ライト・ダークで撮る道具（クラやん 2026-12-20）。デザインを直したら撮り直して見比べる。

```
node scripts/design-shots/shoot.mjs /tmp/design-shots          # 全部
node scripts/design-shots/shoot.mjs /tmp/design-shots pc-dark  # 一部だけ
```

- 要るもの：`pnpm install` 済みの node_modules と Playwright（Chromium）。Next のサーバーや DB は要らない。
- 一覧（`list-*.png`）：公開 API（`/api/posts`・`/api/tech-posts`）の記事で `journalList` を HTML にして撮る。
- 記事（`article-*.png`）：本番の記事ページを開き、本番の JS を止めて、このブランチの CSS と ChapterReader を差し込んで撮る。
- 本物のビルドの画面ではない。和文は撮る環境の書体になる。最後は実機で確かめる。
- 撮った絵はリポジトリに入れない（出力先は既定で `/tmp/design-shots`）。
