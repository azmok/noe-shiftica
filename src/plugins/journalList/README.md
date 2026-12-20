# journalList — Layered Journal

/blog・/dev の記事一覧と、そのタグのページ（/blog/tag/<tag>・/dev/tag/<tag>）。記事を斜めから見た板の積み重ねとして見せる（noe-shiftica #002、2026-12-20。正本の画像は ai-brains `projects/noe-shiftica/handoff/reports/2026-12-20-gpt-layered-journal/` の browse と selected の2枚）。

- **ふだん（browse）**：新しい記事が上。板は全部同じ傾き（rotateX 69° → rotateZ 27°。参考画像の角から割り出した）。題と概要は板の右下の辺に沿って立つ（skewY ≈ −35°）。左に年月の目盛り、今の月に黄色の四角と、板への黄色い線。
- **スクロール**：ふつうのページを Lenis（1.3.32）でなめらかにする（ホイール・指・キーボードとも。指は `syncTouch`）。黄色い線は2本の div：横は月が変わると左から引かれ、縦はスクロールに合わせて毎フレーム `scaleY` で伸び縮み（`wireScale`。GPU だけで動く）。月の四角は色と大きさがトランジションで黄色になる。目次・ナビ・案内の中は Lenis が触らない（`prevent`）。`lenis.css` は読み込まない（`overflow: clip` でスクロールバーがずれるため）。指で動かしている間も遅れて追う（Lenis の `syncTouch` は指に 1:1 で、iPhone でぬるぬるしなかった）。遅れの強さはホイール・指・キーボードとも `EASE` 0.068（入力が止まってから約1.5秒かけて止まる。あずま 2026-12-20）。OS の「動きを減らす」でもならしは止めない（`respectReducedMotion: false`）。
- **1枚ずつ（2026-12-20 夜、あずま）**：ホイール1回・指の1回のスワイプ（勢いの続きも含めて1回）・↓↑/PageDown/PageUp/Space は、大きさにかかわらず次（前）のカードへ。止まる所は「ページの先頭・各カードが読む線に来た位置・ページの末尾」。動きは今までの遅れ（`EASE` 0.068）のまま Lenis の `scrollTo`。拡大縮小のピンチ・横のスワイプ・パネルの中はそのまま。
- **フォーカス**：読む線のカードは、その場でこちらを向く（平らに、PC 0.84・スマホ 0.9 倍）。題も傾きが取れてまっすぐに（`data-focus`、0.9 秒、選ぶときと同じ曲線）。ほかのカードを押すと、まずそれが読む線に来てこちらを向く。こちらを向いたカードを押すと開く（開く動きは平らな姿から始まる）。
- **実験の見た目（2026-12-20 夜、あずま「試験的」）**：黄色い線に光が流れ、明るい火花が走り、光がちらつく。左の目盛りは不揃いな目盛りの帯2本がずれながら流れて揺れる。カードは波打つ不安定な面（`clip-path` のキーフレーム、`fx.ts`）で、読む線に来るとまっすぐなカードに戻ってこちらを向く。戻すときは `layered-journal.css` の末尾の「experimental looks」と `fx.ts`、`LayeredJournal.tsx` の `FX_CSS`・`NOISE_*`・`.lj-rail-fx` を外す。
- **選ぶ（クリック／タップ／Enter）**：850ms の1本の時間軸。後ろの全部が奥へ下がって暗くなり、板が正面を向いて 16:9 に、題が板の左下にはみ出す正面の文字（約30px手前・影つき）になる。曲線は `easeSelect`（出だしは柔らかく、最後は長く減速。跳ね返りなし）。写真の余白・角の印・影も同じ時間軸で補間する（`frontFace`。前は最後のコマで余白が 0→5% に飛んで「カクッ」となっていた）。
- **開いたカード**：写真と文字（題・概要・日付）はどこを押しても記事へ（READ ARTICLE は無くした）。写真は、積み重ねのカードがもう出している写真を下に敷いて最初のコマから見せ、大きい写真が読めて描けたら上に 0.5 秒で重ねる（`FrontArt`）。大きい写真は、カードが画面の近くに来た時に先に取っておく（`data-lj-hi`）。Storage の写真はどこでも CORS で取るので、同じ写真を二度取らない。それ以外の暗いところを押すと一覧に戻る。
- **記事へ（#003）**：開いたカードの写真と題が、記事ページのヒーローと題にそのまま変わる。記事から戻ると、記事がカードに縮んで積み重ねに寝る。中身は `src/plugins/cardTransition/`。
- **閉じる（×・Escape・暗いところ）**：今の位置から同じ時間軸を逆に再生。スクロール位置とフォーカスを戻す。開いている間は後ろはスクロールしない（`inert`・`lenis.stop()`）。
- **INDEX +**：タグ（件数つき。年月のタグは別の段）と全記事の一覧。文字で絞り込める。
- JS が無いときは、ふつうの縦長のページとして読める（開いたカードと幕を固定にするのは `data-lj-ready` が付いてから）。OS の「動きを減らす」でも動きは止めない（あずまの決まり）。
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

## 速さ（2026-12-20、あずま「iPhone でスクロールがもたつく・読み込みが遅い」）
- **写真**：Firebase Storage の 800px の PNG（1枚 0.4〜0.9MB、`max-age=0`）をそのまま使っている。固定した 3D の画面では、ブラウザの遅延読み込みが「全部画面内」と判断するため、自前で読む：最初の3枚と、読んでいる位置の前2枚・後ろ4枚だけ（`data-lj-defer`）。
- **デュオトーン**：カードの写真は、表示した画像を canvas で一度だけ色を焼き込み、720px 以下の WebP にして差し替える（`useBakedArt`・`duoBake.ts`）。CSS の `filter: url(#svg)` は WebKit では CPU で処理され、動く 3D のカードに重かった。焼けないときは CSS のフィルターのまま（見た目は同じ）。テーマを切り替えると、保存した明るさから焼き直す（再ダウンロードなし）。Storage は CORS `*`（`gcs-cors.json`）。
- **スクロール**：月の印は React の再描画なしで DOM に直接書く。`touchmove`・`wheel` の止める設定（passive でない listener）はカードを開いている間だけ付ける。Safari のツールバーで高さだけ変わったときは測り直さない。
- **ページはふつうのページ**（2026-12-20 夜から、全端末）：固定の画面と自前のならしはやめ、Lenis が本物のスクロール位置をなめらかに動かす。開いたカードと暗い幕だけ `position: fixed`。開くときは、世界の後ろへ下がる中心を画面の真ん中にする。
- **描くカードを絞る**：3D に傾けたカードは1枚ずつ GPU の層になる。読んでいる位置から「画面の高さ÷間隔＋2」枚より遠いカードと文字は描かない（`data-far` → `display: none`。リンクは残すのでキーボードで移れる）。測り直すときは全部描いてから測る。