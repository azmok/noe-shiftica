# Journal / Liquid Refraction

> **C案 · 4.5秒の改訂版**　[全24コマ・動画・タイムライン](immersive/README.md) ／ [実装手順](immersive/gpt-implementation.md)。速度、画面の進行、検証位置は改訂版を優先。以下は初版の記録。

2026-12-21 · 026 → 027 · Light concept · GPT

「次の記事」の罫線に生まれた青い一滴が、本文を拡大するレンズになる。青いインクが巻き上がると、奥に次の記事番号が見える。ガラスが左へ抜けるにつれて、新しい見出しが右から読めるようになる。

**[Claude Code / Codex CLI 実装指示](gpt-codex.md)** · [8秒のコマ送り動画](gpt-liquid-frames.mp4) · [コマ送りビューア](gpt-liquid-frames.html) · [全10枚のPNG](frames/)

![026から027へ移る10コマの絵コンテ](gpt-liquid-storyboard.jpg)

## 素材の使い方

- [絵コンテ](gpt-liquid-storyboard.jpg) は左から右、上から下へ。各段を一組として見比べる。
- 動画は静止画を各0.8秒ずつ見せる確認用。実装時の速度や補間の見本には使わない。
- フォルダごと取得し、HTMLをブラウザで開く。左右スワイプ、矢印、スライダー、2・4・8秒再生に対応。GitHubのファイル画面ではHTMLは実行されない。
- HTMLは隣のPNGを参照する。単体で持ち出す場合はこのディレクトリで `node gpt-standalone.mjs` を実行。元の画像埋め込み版とバイト単位で一致するHTMLをOSの一時フォルダに出力する。
- 生成画像は演出の参考。記事の文言、画像、番号、組版、細かな字形は公開データと現行の画面に従う。ダーク版は実装時に検証する。

| コマ | 見るところ |
|---|---|
| [01](frames/gpt-01.png) → [02](frames/gpt-02.png) | 記事末の罫線に青い核ができる |
| [03](frames/gpt-03.png) → [04](frames/gpt-04.png) | ガラスの境界で本文が伸びる |
| [05](frames/gpt-05.png) → [06](frames/gpt-06.png) | 青い渦の奥に番号が読める |
| [07](frames/gpt-07.png) → [08](frames/gpt-08.png) | 数字と新しい見出しが同居し、見出しの屈折が解ける |
| [09](frames/gpt-09.png) → [10](frames/gpt-10.png) | 一滴だけ残り、実際のページに戻る |
