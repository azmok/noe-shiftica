# siteTheme（ライト／ダークの切り替え）

ブログ・Dev の記事一覧と記事ページに、ライト／ダークの切り替えボタンを出すプラグイン。

- 最初の表示は端末の設定（`prefers-color-scheme`）に合わせる。ボタンで選んだら `localStorage` の `noe-theme` に覚える。
- `<html data-theme="light|dark">` を、描画の前に `ThemeScript`（`layout.tsx` の `<head>`）が決める。ちらつき防止。
- ライトになるのは `.nt-scope` を付けたページだけ（今は /blog・/dev の一覧と記事）。ほかのページは今のダークのまま。
- 一覧のボタンは `.nt-list-bar`（右上）、記事は章めくりのバー（`ChapterReader` の `.cr-theme`）。
- アイコンは独自の SVG（`ThemeIcons.tsx`）。ダークのときは太陽（押すとライト）、ライトのときは月（押すとダーク）。

## ファイル

| ファイル | 役目 |
|---|---|
| `theme.ts` | 保存キー・初期値の決め方・頭のスクリプト（純粋な関数。テストあり） |
| `ThemeScript.tsx` | `<head>` に入れる初期化スクリプト |
| `ThemeToggle.tsx` | 切り替えボタン（client） |
| `ThemeIcons.tsx` | 太陽・月の SVG |
| `theme.css` | ボタンの見た目と、一覧ページのライト用の上書き（Tailwind のクラスを `.nt-scope` の中だけ差し替え） |

## 一覧ページの上書きの印

- `.nt-scope`：ライトにするページの外枠。
- `.nt-keep`：写真の上の文字など、ライトでも白のままにするところ。
- `.nt-glow`：ダーク用の光の飾り。ライトでは隠す。

記事ページの色は `chapterReader/reader.css` の `--ans-*` をライト用に差し替えている。
