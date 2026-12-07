# Noe Shiftica ロゴ

> クラやん（Claude・claude.ai チャット）2026-12-07。ロゴの正本はこのフォルダ（`docs/brand/logo/`）。サイトで使うロゴを決めたら、使う分だけ `public/` に置く。人間が見る用は `index.html`、AI が読む用は `logo.json`。

- 状態：**09A Original Violet に決定**（あずま 2026-12-07）。サイトでの使い方は `src/plugins/brandGraphics/`。小さいサイズ（32px 前後まで）は 7×7 の簡略版 `09a-small.svg` を使う。
- 経緯：あずまのお気に入りは **09 Halftone N**。タイポだけの案より、図形のシンボルがある案がいい（あずま 2026-12-07）。
- キャンバス（比較用）：https://claude.ai/artifact/3iEXbubJX8VnGCD4uj3rDq
- SVG の文字はアウトライン化済み。フォントを入れなくても同じ見た目になる。

## フォルダ

- `explorations/`：最初の10案（`NN-名前-lockup.svg`＝ロゴ全体、`-symbol.svg`＝シンボルだけ）
- `09-halftone-n-colors/`：09 の色違い10パターン（a〜j）
- `08-swiss-stack-variations/`：08 Swiss Stack の派生10パターン（a〜j）。shiftica の2つめの i の点を赤い四角に
- `source/`：作り直す用の Python（`gen.py`＝10案、`gen2.py`＝09 の色違い、`gen3.py`＝08 の派生）。フォントは `npm i @fontsource/inter @fontsource/cormorant-garamond @fontsource/shippori-mincho-b1` を入れて `FONTSOURCE_DIR` で場所を渡す

## 10案

| # | 名前 | 考え方 |
| --- | --- | --- |
| 01 | Latent N | ノイズの点群の中で整列した点だけが N を結ぶ |
| 02 | Shift Slice | N を水平に切り、下半分（赤）を右へずらす |
| 03 | Noesis Aperture | 割った円の下半分をずらす。金の点＝Noesis |
| 04 | Converge | 粒子が中心へ収束。金×ティール（1粒）＋和文コピー |
| 05 | Reeded N | 縦リブのガラス越しの N。紫→ティール |
| 06 | Shift Tile | 黒いブロックの上で赤いスラブが一段ずれる 3D タイル |
| 07 | Shift Key | Shift キー（⇧）のアイコン |
| 08 | Swiss Stack | 小文字の積み組み＋赤いスクエア。アイコンは赤地に n |
| 09 | Halftone N | 網点の大小だけで N を描くデュオトーン |
| 10 | Serif Shift | Cormorant の「Shift」だけ下半分をずらすワードマーク |

## 09 Halftone N の色違い

| # | 名前 | グラデ | 色 |
| --- | --- | --- | --- |
| 09A | Original Violet | solid | `#5B3DF5 / #F2F0EB` |
| 09B | Violet → Teal | linear | `#6B4BFF → #2BB3A3` |
| 09C | Dusk | linear | `#5B3DF5 → #B0309A → #E3241B` |
| 09D | Night Gold | linear-dots | `#0E0E12 / #EBD39A → #A57F3A` |
| 09E | Paper Gradient | linear-dots | `#F2F0EB / #6B4BFF → #2BB3A3` |
| 09F | Aurora | linear-dots | `#0E0E12 / #B9A7FF → #2BB3A3 → #C9A45C` |
| 09G | Swiss Red | solid | `#E3241B / #F2F0EB` |
| 09H | Ink Mono | solid | `#111111 / #F2F0EB` |
| 09I | Frost | linear | `#DCD3FF → #C8EEE8 / #3A23B8` |
| 09J | Radial Core | radial | `#8A6BFF → #3A23B8 → #140C33` |

## 08 Swiss Stack の派生

shiftica の2つめの i の点を、赤い四角にした（四角は縦棒の幅の 1.25 倍。あずまの依頼 2026-12-07）。シンボルは点の無い ı と四角だけ。

| # | 名前 | 中身 |
| --- | --- | --- |
| 08A | Stack Ink | オフホワイト地・黒文字・赤い点（基本形） |
| 08B | Stack Night | 黒地・白文字・赤い点 |
| 08C | Stack Red | 赤地・白文字・黒い点 |
| 08D | One Line Ink | 1行・黒文字・赤い点 |
| 08E | One Line Violet Dot | 1行・点だけ 09A の紫 |
| 08F | Swiss Grid | 左にタグライン、縦の罫線で区切るグリッド組み |
| 08G | Mono | 黒1色（単色印刷・刻印用） |
| 08H | Gradient Dot | 点だけ紫→ティールのグラデ |
| 08I | Night Lime | 夜色地・白文字・サイトのライム #CCDD00 の点 |
| 08J | Violet Lime | 09A の紫地・白文字・ライムの点 |
