# Chapter Reader Plugin

記事ページを「表紙 → はじめに → H2 ごとの章」に分けて、電子書籍のようにめくって読ませるフロント側のプラグイン。見た目は ai-brains の answer-style（報告 HTML と同じ文字サイズ・行間・余白）。General / Dev の記事ページ（`PostArticle.tsx`）で使う。Payload の設定には登録しない。

## 構成
- `pages.ts`：DOM を使わない純粋なロジック。ページ一覧（`buildPages`）、タブの短い名前（`chapterLabel`）、URL の hash → 表示（`parseHash`）、スワイプの判定（`swipeDirection`）
- `ChapterReader.tsx`：上に貼り付く帯（目次・タブ・進み具合）、ページャ、入力（クリック・キー・スワイプ）、本文の章分け
- `ReaderCoach.tsx`：初めて開いたときの操作の案内（ニューモーフィズムのパネル。見た目は `shared/GuidePanel.tsx` でメニューの案内と共通、絵と動きは `coach.css`。記事の CSS が混ざらないように `body` の直下に出す）。端末（スマホ・タブレット・PC）を自動で見分けて（`detectDevice()`）、その端末のアニメを1つだけ出す。手動の切り替えや文字の一覧は無い。「動きを減らす」設定でも案内のアニメは動かす（あずま 2026-12-06）。一度閉じると `localStorage` の `cr-coach-seen-v1` で出さない。帯の「?」でまた開ける
- `reader.css`：見た目すべて（`#article-page .cr` の下だけに効く）

## 仕組み
- 本文の直下の子要素に `data-cr-g`（章の番号。0 = はじめに）を付け、今の章だけ `data-cr-on` を付けて表示する。React が描いたノードは動かさない（属性を付けるだけ）。本文が入れ替わったら MutationObserver で付け直す
- H2 が無い・H2 の親がばらばらの本文は、全体を1ページ（「本文」）にする
- Lexical（`.payload-richtext`）と Markdown（`.md-render`）のどちらの本文でも動く

## URL の hash
| hash | 表示 |
|---|---|
| なし | 表紙 |
| `#all` | すべて（スクロールで通して読む） |
| `#intro` | はじめに |
| H2 の id | その章 |
| それ以外の id（H3 など） | その要素を含む章を開いて、そこへスクロール |

## 操作
| 端末 | 操作 | 動き |
|---|---|---|
| PC | 右クリック | 次のページ |
| PC | 左クリック | 前のページ（リンク・ボタン・コード・文字の選択中・ダブルクリックは除く） |
| PC | Ctrl＋右クリック | ブラウザのいつものメニュー |
| PC | ← → キー | めくる |
| タッチ | 左へスワイプ | 次のページ |
| タッチ | 右へスワイプ | 前のページ |

目次の一覧は、帯と画面の下端の間に収まり、一覧の中だけでスクロールする。一覧の外を**タップ**したら閉じる（指を置いてスクロールしたときは閉じない。2026-12-20 あずま「スクロールすると目次が閉じて下が見れない」）。

最後のページ（と「すべて」）の「Continue Reading」の下に、記事一覧（`/blog` か `/dev`）へのボタンを出す（2026-12-20 あずま）。

最後のページの左スワイプ（全文の表示では、一番下で「次の記事」が見えているとき）は、journalWave プラグインが次の記事へ運ぶ（1つの手ぶりの持ち主は1つ：`shared/gestureOwner.ts`。2026-12-21 #005）。

スワイプは記事の本文だけでなく、画面のどこから始めても効く。ただし、表など横にスクロールする所の中、画面の左右の端 20px（ブラウザの「戻る」の操作）、全画面のメニューの上、「すべて」の表示中は除く。

## 使い方
```tsx
const readerHeadings = headings.filter((h) => h.level === 2 || h.level === 3)
<div id={scopeId} className="cr" data-cr-mode="all">
  <header className="cr-cover">…表紙…<a href="#intro" data-cr-go="next">読みはじめる</a></header>
  <ChapterReader headings={readerHeadings} hasIntro={hasIntroGuess} />
  <div className="cr-main cr-col">
    <div data-cr-body>…本文…</div>
    <div className="cr-after">…タグ・前後の記事…</div>
    <div data-cr-pager-slot />
  </div>
</div>
```

## テスト
`pnpm vitest run src/plugins/chapterReader`

## スイス型の見た目（2026-12-20・Article Editor 型）
- `editorial.css`（`reader.css` の後に読む）：配色は Color Studio の indigo-yellow-duo。藍の帯にタイトル・リード・公開日などとヒーロー画像、その下は 12 段のグリッド（左に目次のレール、右に本文）。
- 読み方は2つ：**全文**（左のレールの目次から飛ぶ）と**ページ送り**（上のタブと下の「i / n」）。バーの本／巻物のボタンで切り替え、最後に選んだ方を覚える（`cr-view-v1`）。
- ヒーロー画像は「アップロード画像のみ」＝主色のデュオトーン（`HeroDuotone.tsx` の SVG フィルター、値は `duotone.ts`）。明るい端は「地と墨の明るい方」なので、ダークでも写真の明暗が逆にならない（design-catalog の poster-kit と同じ直し）。
- 一覧ページは別のプラグイン `journalList`。

## 2026-12-20 #003：Editorial Studio の記事の形（クラやん）

- 表紙は Article Editor の `.hero` と同じ並び：サイトの印 → 題（40〜84px・14px の行の目盛り）→ 説明 → 公開・著者・読了・分類 → ヒーロー画像（枠の幅いっぱい・画像の縦横比のまま・切らない。あずま「iPad で画像をちょうど綺麗に全体表示」）。
- 配色は indigo-yellow-duo（あずまの Color Studio のプリセット）。紙は白／黒の無地（粒は付けない。あずま 2026-12-20 22:18）。ヒーロー画像はメタの下に広め（3行分）の間を空ける。
- 画像の無い記事は posterArt プラグインの Poster Kit の絵（記事ごとに型が変わる）。
- 一覧から入ったときの既定は「縦に全部」（あずま 2026-12-20）。前に「ページごと」を選んだ人はそのまま。めくり方の説明は、ページごとにしたときに初めて出る。
- 章の見出しは本文と一緒に流れる（Article Editor と同じ。前の、上に貼り付く白い帯はやめた）。
- 本文の下の「関連記事」（記事の中の見出し）と前後の記事はそのまま。フッターはサイトの本物。Article Editor の「付録」「フッター」は持ってこない（あずま 2026-12-20）。

## 2026-12-21：本文の細かい要素を Editorial Studio の見本帳にそろえる（クラやん）

あずま「フォントサイズや余白、ラインハイト、レタースペーシング、表やフォント自体も全然違う」「見本帳を参考にして細かい要素すべて」。

- `prose.css`（`editorial.css` の後に読む）：Article Editor の本文と「要素の見本帳」の規則を、`#article-page .cr-body` の下に写したもの。見出し h2〜h6、段落、リンク（主色・下線なし・右上に「新しいタブ」の印。2026-12-24 あずま。前は副色の下線）、強調（Dev は傍点、/blog は傍点なしで中くらいの太さ）、mark・small・s/del/ins・u・abbr・q・code・kbd・samp・sub/sup・ruby、リスト（「–」の印）、引用、区切り線、表（横の細線・見出しの行は 2px）、整形済み（淡い地・左に 3px）、図とキャプション、フォーム。生の HTML のブロック（`.cr-embed`）には効かせない（記事ごとの CSS のまま）。
- `editorialLayout.ts`：Article Editor の `swiss-layout` と `snapSections` の移植。表・コード・画像の箱は画面の 62%（本文より狭くはしない）で、右端をいちばん近い段の端にそろえる（PC 1280px で 775px＝Studio と同じ）。h2・h3 の上端は半行（`--b`）の目盛りに乗せる。計算の部分は `fitBox`・`snapGap`（テストあり）。
- 和文は **Noto Sans JP**（あずまが選んだ「記事だけ」）。最初は端末の字で出し、表示のあとで Google Fonts の CSS を足して、この記事で使う字の分だけ読み終わってから `.cr-jp` で一度に切り替える（`fonts.client.ts`）。前にサイト全体でやめた理由（最初の配置が数秒止まる）を避けるため。ビルドのときに Google から取る `next/font/google` は使わない（本番のビルドを壊したことがある。`homeFonts.ts`）。
- 字間は Studio と同じく本文の大きさの .01em を px で受け継ぐ（表紙・表・コードも同じ値）。サイトの `header` の字間（.1em）が表紙に届かないようにした。
- 本文の箱は `PostArticle.tsx` の `main` の左右の余白と最大幅を外して、Studio と同じ枠（`min(1200px, 100% - 2 × max(20px, 4vw))`）にした。コードのブロックは Mac の窓の飾りをやめて `<pre class="cr-code">` にした。見出しの横のリンクの印は、行の折り返しに数えない。
