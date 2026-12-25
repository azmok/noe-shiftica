# Noe Shiftica

> Design the Shift. — 本質を設計する。世界観を転換する。

公式ウェブサイトとコンテンツ管理基盤。[公開サイト](https://noe-shiftica.com) · [Blog](https://noe-shiftica.com/blog) · [Dev Journal](https://noe-shiftica.com/dev)

## 進捗を見る

- **[Project Map — 全案件の工程](../ai-brains/project-map.html)** · [MD](../ai-brains/project-map.md)
- **[Layered Atlas — 階層・共同作業](../ai-brains/layered-atlas.html)** · [MD](../ai-brains/layered-atlas.md)

## プロジェクトを移動

| プロジェクト | 役割 |
| --- | --- |
| [AI Brains](../ai-brains/README.md) | AIの共通ルール・記憶・引き継ぎ |
| [Design Catalog](../design-catalog/README.md) | 情報・視覚デザインの研究と制作ツール |
| **Noe Shiftica（現在地）** | 公式サイト・CMS・実装 |
| [Noe Posts](../noe-posts/README.md) | 記事の執筆・プレビュー・公開 |

Textastic：Working Copy の最上位（Repositories）を外部フォルダとして開く。HTML はローカルのプレビュー／ブラウザで見る。

## サイトを設計する

- **[Renewal — リデザイン資料](docs/renewal/README.md)**
- [Journal の設計思想](docs/renewal/journal/gpt-art-direction-20261225.md)
- [Liquid Refraction — 記事遷移](docs/renewal/journal/liquid-refraction/README.md)
- [デザイン実験](../design-catalog/projects/noe-shiftica-redesign/specs/README.md) · [書体の比較条件](../design-catalog/projects/noe-shiftica-redesign/specs/README.md#typography)
- [行送りとグリッドの復習](docs/renewal/typography/gpt-type-lab.html)

## 記事を管理する

- [Noe Posts の執筆・公開手順](../noe-posts/README.md)
- [Markdown表示仕様](docs/markdown-render-mode.md) · [記事スタイル管理](docs/markdown-post-manager-and-style-editor.md)

## 開発

Next.js / TypeScript / Payload CMS / PostgreSQL / Tailwind CSS / Three.js

Node.js 20以上、pnpm 9.12.3（package.json に準拠）。開発用の PostgreSQL を用意し、`DATABASE_URL` と `PAYLOAD_SECRET` を環境変数に設定する。本番DBの接続情報は使わない。

```bash
git clone https://github.com/azmok/noe-shiftica.git
cd noe-shiftica
pnpm install
pnpm dev
```

[サイト（localhost:3000）](http://localhost:3000) · [CMS 管理画面](http://localhost:3000/admin)

| ディレクトリ | 役割 |
| --- | --- |
| [src/app](src/app/) | ページ・管理画面 |
| [src/plugins](src/plugins/) | 機能モジュール |
| [src/components](src/components/) | 共通UI |
| [src/collections](src/collections/) | データ定義（保護対象） |

[AGENTS.md](AGENTS.md) · [実装指示・共同作業](../ai-brains/projects/noe-shiftica/handoff/)（非公開）

All rights reserved.

## GitHub から開く

[AI Brains](https://github.com/azmok/ai-brains/blob/main/README.md) · [Design Catalog](https://github.com/azmok/design-catalog/blob/main/README.md) · [Noe Shiftica](https://github.com/azmok/noe-shiftica/blob/main/README.md) · [Noe Posts](https://github.com/azmok/noe-posts/blob/main/README.md)

[Project Map](https://github.com/azmok/ai-brains/blob/main/project-map.md) · [Layered Atlas](https://github.com/azmok/ai-brains/blob/main/layered-atlas.md)

AI Brains と Noe Posts は非公開（アクセス権が必要）。GitHub ではリポジトリ間の相対リンクは使えない。
