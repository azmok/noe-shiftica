# design-shots

記事一覧（Layered Journal、`src/plugins/journalList`）の動くデモとコマ撮りの道具（クラやん 2026-12-20）。

```
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo                      # デモ HTML ＋ PC・iPad・iPhone × ライト・ダークのコマ
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo --video --only none  # デモ HTML ＋ PC の実時間の動画（webm）
node scripts/design-shots/journal-demo.mjs /tmp/lj-demo --no-shots           # デモ HTML だけ
```

- 要るもの：`pnpm install` 済みの node_modules と Playwright（Chromium）。Next のサーバーや DB は要らない（公開 API の記事を使う）。
- `layered-journal-demo-claude.html`：1つで動く HTML（本物の部品を本物の記事で動かす。写真は本番の CDN から読む）。右下で Blog / Dev を切り替え。
- 写真の無い記事は Poster Kit で絵を作る（design-catalog を `--poster-kit <パス>` で指定。既定は隣の `../design-catalog`）。本番には入っていない。
- コマ：`1-browse-top`・`2-scroll-easing`・`3-scroll-settled`・`4〜7-select-000/020/070/100`・`8-close-050`・`9-closed`。時計を止めて（Playwright の clock）時間軸のその位置を撮る。開いたあとのフォーカス・閉じたあとの重複・横のはみ出しを自動で確かめる。
- 撮った絵はリポジトリに入れない。和文は撮る環境の書体になる。最後は実機で確かめる。
- 記事ページのリニューアル用の撮影（`shoot.mjs`）はブランチ `design/swiss-blog-renewal`（#97）にある。
