# Noe Shiftica

> **Design the Shift.** 本質を設計する。世界観を転換する。

## Textastic 用リンク（ローカル）

Working Copy の最上位を Textastic に外部フォルダとして追加し、そこから開いて使う。GitHub 上では開けない。

- **ai-brains**：[トップ](../ai-brains/README.md) · [全案件の進捗ボード](../ai-brains/project-map.html)
- **design-catalog**：[トップ](../design-catalog/README.md) · [Project Map](../design-catalog/project-map.html) · [Noe Shiftica リデザイン仕様](../design-catalog/projects/noe-shiftica-redesign/specs/README.md)
- **noe-posts**：[トップ](../noe-posts/README.md)

## Noe Shiftica 関連リンク

| リポジトリ | ディレクトリ | 役割 |
| --- | --- | --- |
| [design-catalog ↗](https://github.com/azmok/design-catalog) | [`projects/noe-shiftica-redesign/`](https://github.com/azmok/design-catalog/tree/main/projects/noe-shiftica-redesign) | デザイン設計・実験 |
| [ai-brains ↗](https://github.com/azmok/ai-brains) | [`projects/noe-shiftica/handoff/`](https://github.com/azmok/ai-brains/tree/main/projects/noe-shiftica/handoff) | 実装指示・共同作業（要アクセス権） |
| [noe-shiftica ↗](https://github.com/azmok/noe-shiftica) | [`docs/renewal/`](https://github.com/azmok/noe-shiftica/tree/main/docs/renewal) | リニューアル資料 |
| [noe-shiftica ↗](https://github.com/azmok/noe-shiftica) | [`src/plugins/`](https://github.com/azmok/noe-shiftica/tree/main/src/plugins) | 実装コード |

[行送りとグリッドの復習](https://github.com/azmok/noe-shiftica/blob/main/docs/renewal/typography/gpt-type-lab.html) · [書体の比較条件](https://github.com/azmok/design-catalog/blob/main/projects/noe-shiftica-redesign/specs/README.md#typography)

AIとデザインの力でビジネスの新たな次元を切り拓く、Noe Shifticaの公式ウェブ及びプラットフォームです。
最新のフロントエンド技術（Next.js, Three.js）による没入感のあるユーザー体験と、堅牢なバックエンド（Payload CMS, PostgreSQL）によるシームレスなコンテンツ管理を統合しています。

## リニューアルとタイポグラフィ

- [リニューアルの設計資料と実装指示](docs/renewal/README.md) — Journal の比較案と記事遷移の資料
- [行送りとグリッドの復習（操作できるHTML）](docs/renewal/typography/gpt-type-lab.html) — ブラウザで開き、文字サイズ、行の倍率、字間、基準線のずれを比較できます。

## ✨ 特徴 (Features)
- **Immersive 3D Background**: Three.js と React Three Fiber を用いたダイナミックなパーティクル・アニメーション
- **Smooth Animations**: Framer Motion によるスクロールに応じたシームレスな要素のフェードイン体験
- **Modern Typography**: "PP Neue Montreal", "Space Grotesk", "Noto Serif JP" 等を用いた洗練されたタイポグラフィ
- **Advanced Theming**: Acid Lime (`#CCDD00`) をアクセントカラーとし、完全な黒基調と白テキストによるハイコントラストなデザイン
- **Headless CMS Integration**: Payload CMS (v3) によって、ブログ（Posts / Categories）等の高度なコンテンツ管理機能を内部統合

## 🛠 テクノロジースタック (Technology Stack)
- **Framework**: Next.js (App Router)
- **Headless CMS**: Payload CMS 3
- **Database**: PostgreSQL (Docker経由)
- **Styling**: Tailwind CSS v4, Vanilla CSS Variables
- **3D & Animation**: Three.js, React Three Fiber, Framer Motion
- **Language**: TypeScript

## 🚀 開発環境のセットアップ (Getting Started)

### 1. リポジトリのクローン
```bash
git clone https://github.com/azmok/Noe_Shiftica.git
cd NS_v3.1
```

### 2. 依存関係のインストール
```bash
npm install
```

### 3. 環境変数の設定
プロジェクトルートに `.env` ファイルを作成し、以下の設定を行ってください。
```env
DATABASE_URL=postgres://azuma:mysecretpassword@127.0.0.1:5432/myblogdb
PAYLOAD_SECRET=YOUR_SECRET_KEY
```

### 4. データベースの起動
Payload CMSはPostgreSQLと接続します。提供されている `docker-compose.yml` を使用してコンテナを起動してください。
```bash
docker-compose up -d
```
*(※既にホスト側の 5432 ポートが別のpostgresで使われている場合は適宜停止・再構築してください)*

### 5. 開発サーバーの起動
```bash
npm run dev
```
- **フロントエンド:** [http://localhost:3000](http://localhost:3000) にアクセスしてサイトを確認します。
- **管理画面 (CMS):** [http://localhost:3000/admin](http://localhost:3000/admin) にアクセスし、初回は初期ユーザー（Admin）を作成してから利用します（PostsやCategoriesの管理が可能です）。

## 📁 主要なディレクトリ構成 (Project Structure)
- `src/app/(frontend)`: ユーザー向けフロントエンドページ、レイアウト、スタイルの一元管理
- `src/app/(payload)`: Payload CMS の管理画面用エンドポイント
- `src/components`: ヘッダー、フッター、ボタン、Three.jsなどの再利用可能なUIコンポーネント
- `src/collections`: Payload CMSのデータベーススキーマ（Users, Media, Posts, Categories 等）

## 📜 ライセンス (License)
This project is specifically built for Noe Shiftica. All rights reserved.

