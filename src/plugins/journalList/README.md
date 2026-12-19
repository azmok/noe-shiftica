# journalList

/blog・/dev の記事一覧と、そのタグのページ（/blog/tag/<tag>・/dev/tag/<tag>）を、記事ページと同じスイス型で出す部品（2026-12-20）。

- 配色：Color Studio のプリセット indigo-yellow-duo（主色 #37308E・副色 #F7D700・中立は純粋な白黒）。記事ページ（`chapterReader/editorial.css`）と同じ値。
- 文字：Editorial Studio の段（本文の大きさ `--fs` と行送り `--B`／`--b`）。ラベルと数字は Inter Tight（`chapterReader/fonts.ts`）。
- 形：上に藍の帯（大きな題・黄色の線・件数）→ タグ（横1行で流れる）→ 最新の記事を大きく（一覧だけ）→ Index（PC 3列・iPad 2列・スマホは右に小さな写真の1行）。
- ライト／ダーク：siteTheme の `html[data-theme]`。帯の切り替えボタンも siteTheme のもの。一覧の写真は元の色のまま（デュオトーンは記事のヒーローだけ）。
- サーバーコンポーネント。ブラウザで動くのは切り替えボタンだけ。

```tsx
import { JournalList, fromPayloadDoc, tagsOf } from "@/plugins/journalList"
<JournalList kicker="Blog" kickerHref="/blog" title="General" lead="読みもの・お知らせ" basePath="/blog" posts={posts} tags={tags}>
  <Footer variant="blog" />
</JournalList>
```

| ファイル | 役目 |
|---|---|
| `JournalList.tsx` | 画面 |
| `journal-list.css` | 配色・文字・12段のグリッド |
| `format.ts` | 日付・写真の選び方・Payload の記事からの写し・タグの集め方（テストは `__tests__/format.test.ts`） |
