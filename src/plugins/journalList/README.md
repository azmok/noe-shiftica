# journalList — Layered Journal

/blog・/dev の記事一覧と、そのタグのページ（/blog/tag/<tag>・/dev/tag/<tag>）。記事を斜めから見た板の積み重ねとして見せる（noe-shiftica #002、2026-12-20。正本の画像は ai-brains `projects/noe-shiftica/handoff/reports/2026-12-20-gpt-layered-journal/` の browse と selected の2枚）。

- **ふだん（browse）**：新しい記事が上。板は全部同じ傾き（rotateX 69° → rotateZ 27°。参考画像の角から割り出した）。題と概要は板の右下の辺に沿って立つ（skewY ≈ −35°）。左に年月の目盛り、今の月に黄色の四角と、板への黄色い線。
- **スクロール**：ページはふつうの長さのまま（キーボード・スクロールバーも効く）。画面は固定で、1つのなめらかな座標が板・題・目盛り・線を一緒に動かす（PC は約0.6秒、指は約0.4秒で追いつく。`smoothStep`）。止まると目標にぴったり止まる。吸い付きや出現アニメはない。
- **選ぶ（クリック／タップ／Enter）**：850ms の1本の時間軸。後ろの全部が奥へ下がって暗くなり、板が正面を向いて 16:9 に、題が板の左下にはみ出す正面の文字（約30px手前・影つき）になる。曲線は `easeSelect`（出だしは柔らかく、最後は長く減速。跳ね返りなし）。
- **閉じる（×・Escape・背景）**：今の位置から同じ時間軸を逆に再生。スクロール位置とフォーカスを戻す。開いている間は後ろはスクロールしない（`inert`）。
- **INDEX +**：タグ（件数つき。年月のタグは別の段）と全記事の一覧。文字で絞り込める。
- JS が無いときは、ふつうの縦長のページとして読める（固定にするのは `data-lj-ready` が付いてから）。OS の「動きを減らす」でも動きは止めない（あずまの決まり）。
- 配色：indigo-yellow-duo（#37308E × #F7D700）。写真は主色のデュオトーン＋網点（ダークでも反転しない）。書体：JetBrains Mono（OFL、`fonts/`）。
- 写真の無い記事：`fallbackArt`（slug → 画像の URL）を渡すとそれを使う。デモは Poster Kit で作る。本番でどう作るかは未定（あずまに確認中）。

```tsx
import { JournalList, fromPayloadDoc, tagCountsOf } from "@/plugins/journalList"
<JournalList section="General" switchTo={{ label: "Developer", href: "/dev" }} title="Journal" basePath="/blog" posts={docs.map(fromPayloadDoc)} tags={tagCountsOf(docs)}>
  <Footer variant="blog" />
</JournalList>
```

| ファイル | 役目 |
|---|---|
| `JournalList.tsx` | サーバー側の入口（書体と CSS を読み込む） |
| `LayeredJournal.tsx` | 画面と動き（ブラウザ） |
| `motion.ts` | 動きの計算（傾き・曲線・なめらかスクロール・姿勢の補間。テストは `__tests__/motion.test.ts`） |
| `layered-journal.css` | 配色・寸法（板の幅は列の 47%、間隔は板の 0.56 倍）・スマホの並び |
| `format.ts` | 日付・写真の選び方・Payload の記事からの写し・タグと件数（テストは `__tests__/format.test.ts`） |
| `fonts.ts`・`fonts/` | JetBrains Mono |

動くデモ（本物のデータ・本物の部品）とコマ撮りは `scripts/design-shots/journal-demo.mjs`。
