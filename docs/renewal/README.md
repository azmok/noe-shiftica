# Noe Shiftica · Renewal

リニューアルのデザイン資料と実装指示を機能別に保存します。公開可能な制作資料のみを扱い、実行時に読み込む素材はアプリ側で管理します。

## Noe Shiftica 関連リンク

| リポジトリ | ディレクトリ | 役割 |
| --- | --- | --- |
| [design-catalog ↗](https://github.com/azmok/design-catalog) | [`projects/noe-shiftica-redesign/`](https://github.com/azmok/design-catalog/tree/main/projects/noe-shiftica-redesign) | デザイン設計・実験 |
| [ai-brains ↗](https://github.com/azmok/ai-brains) | [`projects/noe-shiftica/handoff/`](https://github.com/azmok/ai-brains/tree/main/projects/noe-shiftica/handoff) | 実装指示・共同作業（要アクセス権） |
| [noe-shiftica ↗](https://github.com/azmok/noe-shiftica) | [`docs/renewal/`](https://github.com/azmok/noe-shiftica/tree/main/docs/renewal) | リニューアル資料 |
| [noe-shiftica ↗](https://github.com/azmok/noe-shiftica) | [`src/plugins/`](https://github.com/azmok/noe-shiftica/tree/main/src/plugins) | 実装コード |

[行送りとグリッドの復習](https://github.com/azmok/noe-shiftica/blob/main/docs/renewal/typography/gpt-type-lab.html) · [書体の比較条件](https://github.com/azmok/design-catalog/blob/main/projects/noe-shiftica-redesign/specs/README.md#typography)

## 組版を試す

[行送りとグリッドの復習（HTML）](typography/gpt-type-lab.html) をブラウザで開くと、本文16px × 1.75 → 行送り28px → 4分割で1B 7px の関係を操作できます。教材の初期値は本番の指定値とは独立しています。

## 欧文書体

LP と Journal は [Helvetica 系とモノスペースの使い分け](journal/gpt-art-direction-20261225.md#欧文タイポグラフィ) を参照。比較段階で、本番のフォント指定は変更しない。

## Journal

[Journal の設計思想](journal/gpt-art-direction-20261225.md#journal-の設計思想) — 一覧から記事へ同じ面を追う設計と、文字・陰影・動き・補助線の役割。

| 対象 | 資料 | 実装 |
|---|---|---|
| Journal 全体 | [設計思想・5場面・素材25案・構成6案・A〜G](journal/gpt-art-direction-20261225.md) | 検討中 |
| 記事末 → 次の記事 | [Liquid Refraction](journal/liquid-refraction/README.md) | [Claude Code / Codex CLI 指示書](journal/liquid-refraction/gpt-codex.md) |

既存の [デザインカタログ](../design-catalog/README.md) と [ロゴ資料](../brand/logo/README.md) も参照できます。
