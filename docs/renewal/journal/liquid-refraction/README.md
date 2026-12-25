# Journal / Liquid Refraction

> **画像・動画の置き場所（2026-12-25・クラやん）**　クローンを軽くするため、PNG・JPG・MP4 の32点は main から外し、同じ構成で Google Drive に保存した（場所は非公開の ai-brains の引き継ぎに記載）。下のリンクは、外す前のコミットの同じファイルを開く。`gpt-liquid-frames.html`・`gpt-standalone.mjs`・`immersive/gpt-timeline.json` は手元の画像を使うので、先にリポジトリのルートで `git fetch origin 85cd3fd36dc25e7fea32b214fc0c58786937ef90` と `git restore --source=85cd3fd36dc25e7fea32b214fc0c58786937ef90 -- 'docs/renewal/journal/liquid-refraction/*.png' 'docs/renewal/journal/liquid-refraction/*.jpg' 'docs/renewal/journal/liquid-refraction/*.mp4'` を順に実行して戻す（コミットには含めない）。

> **C案 · 4.5秒の改訂版**　[全24コマ・動画・タイムライン](immersive/README.md) ／ [実装手順](immersive/gpt-implementation.md)。速度、画面の進行、検証位置は改訂版を優先。以下は初版の記録。

2026-12-21 · 026 → 027 · Light concept · GPT

「次の記事」の罫線に生まれた青い一滴が、本文を拡大するレンズになる。青いインクが巻き上がると、奥に次の記事番号が見える。ガラスが左へ抜けるにつれて、新しい見出しが右から読めるようになる。

**[Claude Code / Codex CLI 実装指示](gpt-codex.md)** · [8秒のコマ送り動画](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/gpt-liquid-frames.mp4) · [コマ送りビューア](gpt-liquid-frames.html) · [全10枚のPNG](https://github.com/azmok/noe-shiftica/tree/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames)

![026から027へ移る10コマの絵コンテ](https://raw.githubusercontent.com/azmok/noe-shiftica/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/gpt-liquid-storyboard.jpg)

## 素材の使い方

- [絵コンテ](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/gpt-liquid-storyboard.jpg) は左から右、上から下へ。各段を一組として見比べる。
- 動画は静止画を各0.8秒ずつ見せる確認用。実装時の速度や補間の見本には使わない。
- 上の手順で画像を戻し、フォルダごとHTMLをブラウザで開く。左右スワイプ、矢印、スライダー、2・4・8秒再生に対応。GitHubのファイル画面ではHTMLは実行されない。
- HTMLは隣のPNGを参照する。単体で持ち出す場合はこのディレクトリで `node gpt-standalone.mjs` を実行。元の画像埋め込み版とバイト単位で一致するHTMLをOSの一時フォルダに出力する。
- 生成画像は演出の参考。記事の文言、画像、番号、組版、細かな字形は公開データと現行の画面に従う。ダーク版は実装時に検証する。

| コマ | 見るところ |
|---|---|
| [01](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-01.png) → [02](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-02.png) | 記事末の罫線に青い核ができる |
| [03](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-03.png) → [04](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-04.png) | ガラスの境界で本文が伸びる |
| [05](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-05.png) → [06](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-06.png) | 青い渦の奥に番号が読める |
| [07](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-07.png) → [08](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-08.png) | 数字と新しい見出しが同居し、見出しの屈折が解ける |
| [09](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-09.png) → [10](https://github.com/azmok/noe-shiftica/blob/85cd3fd36dc25e7fea32b214fc0c58786937ef90/docs/renewal/journal/liquid-refraction/frames/gpt-10.png) | 一滴だけ残り、実際のページに戻る |
