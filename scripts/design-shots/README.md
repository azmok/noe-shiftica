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

## Layered Journal の動くデモ（journal-demo.mjs）

```
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo                 # デモ HTML ＋ PC・iPad・iPhone × ライト・ダークのコマ
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo --video --only none  # デモ HTML ＋ PC の実時間の動画（webm）
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo --no-shots      # デモ HTML だけ
```

- `layered-journal-demo-claude.html`：1つで動く HTML（本物の `journalList` を公開 API の記事で動かす。写真は本番の CDN から読む）。右下で Blog / Dev を切り替え。記事のリンクは本番の記事へ。
- 写真の無い記事は Poster Kit で絵を作る（design-catalog を `--poster-kit <パス>` で指定。既定は隣の `../design-catalog`）。
- コマ：`1-browse-top`・`2-scroll-easing`・`3-scroll-settled`・`4〜7-select-000/020/070/100`・`8-close-050`・`9-closed`。時計を止めて（Playwright の clock）時間軸のその位置を撮る。開いたあとのフォーカス・閉じたあとの重複・横のはみ出しを自動で確かめる。

## Journal wave の動くデモ（wave-demo.mjs・#005）

```
node scripts/design-shots/wave-demo.mjs /tmp/wave-demo            # 390・820・1180・1440 × ライト・ダークのコマと自動チェック
node scripts/design-shots/wave-demo.mjs /tmp/wave-demo --video --only none  # 実時間の動画（webm）だけ
```

- 本番の 026（failed-sage-never-gave-up）を開き、本番の JS を止めて、このブランチの ChapterReader と JournalWave を差し込む。ページの切り替えは `wave-entry.tsx` がまねる（履歴に1回 push → 本番の 027 の HTML を取って差し替え）。
- 一覧の中で読むとき（窓の中）は `reader-wave-demo.mjs`：一覧の代わりのページにこのブランチの inPageReader を置き、窓の本番 026 にこのブランチの JournalWave を差し込む。全文の終わりで左スワイプ→窓の中で 027・アドレスも 027・履歴は1つ・戻る→026 の終わり・進む→027・戻る2回→一覧、ページ送りの最後のページでの左スワイプ、リンクを押したとき、記事の一覧リンクで一覧まで戻る、を見る（`node scripts/design-shots/reader-wave-demo.mjs /tmp/rwd`）。
- チェック：短い引っぱりは戻る・縦の動きと端からは始まらない・1回だけ push・新しい記事は一番上・H1 にフォーカス・進み具合は 100% でない・最新の記事は一覧のリンクのまま・戻ると元の位置。Enter と遅い回線（1本の線で待つ）は 1440 で。
