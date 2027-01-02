# AI API Plugin

AI（外部AI連携の API キー）から記事を投稿・公開・削除するための API と、その呼び出しログをまとめたプラグイン。

## 登録するもの
- **`POST /api/ai/posts`**（`endpoints/posts.ts`）: 記事フォルダの `.md` と画像（base64）から記事を作成・更新する。`{ slug, collection, status: "published" }` だけ送ると最新の下書きをそのまま公開する。`heroImage`（ファイル名 or media ID）で Hero 画像も設定できる（posts / tech-posts 共通）。`renderMode: "markdown"` を付けると、本文を Lexical ではなく Markdown 原文のまま表示するモードで保存する（`markdownPostManager` プラグイン。原文は `markdownSource`、本文画像は ai-box の中や `<img>` も含めて `markdownMedia` に入る。`content` も従来どおり生成）。クライアントは `scripts/publish-article.mjs draft <md> --render markdown [--status published]`。
- frontmatter の扱いは管理画面の Markdown インポートと同じ（`markdownImport/frontmatter.ts` を共有）。title / slug / description 以外のキー（`og_title` / `seo_title` など）は `customMetaData` に**マージ**する。書いていないキーは残り、`キー: null` で削除できる。`updated:` は記事の「更新日」（`revisedAt`、revisedDate プラグイン）に入る。`date` は公開日を変えないよう API では使わない。
- **`POST /api/ai/whats-new`**（`endpoints/whatsNew.ts`）: noe-posts の `whats-new/<slug>/<slug>.md` を What's New に入れる。`description` → `excerpt`、`date` → `publishedAt`、`heroImage` → `featuredImage`、`seo_title`・`seo_description` → `seo`。ほかの frontmatter は保存しない。`whats-new` には下書きの版が無いので、**公開済みのものは変えない**（下書きは飛ばす・公開は 409）。公開にはヒーロー画像が要る。画像名は `<slug>-hero.webp`・`<slug>-01.webp`（作り直しは `-v2`）だけで、同じ名前が media にあれば必ず使い回す（`reusedImages` に出す）。ページが表示できないコードの囲みと HTML のかたまりは 400。権限は What's New の「作成」（新規）・「編集」（下書きの更新と、下書きからの公開）と Media の「作成」。What's New に「公開」の権限は無い。
- **`DELETE /api/ai/posts?id=` / `?slug=`**: 記事を削除する。
- **`api-logs` コレクション**（`collection.ts`）: 上記の呼び出し結果を記録する。一覧の上部に API ガイド（`components/ApiEndpointGuide.tsx`）を出す。

## 仕組み
- Payload のルートエンドポイント（`config.endpoints`, path `/ai/posts`）として動く。Next.js の独自ルートではないので、Markdown → Lexical 変換（`markdownImport` の `parseMarkdownToLexical`）を直接呼べる。
- 認証は `x-api-key` / `Authorization: Bearer` / `Authorization: api-clients API-Key` のどれでも可。権限は `api-clients` プラグインの権限マトリクス（`canAccess`）に従い、保存は呼び出し元として `overrideAccess: false` で行う。
- 前処理（`<link>` / `<h1>` / HTML コメント / X の `widgets.js` の除去）、画像のプレースホルダー差し替え、リンクの新しいタブ化は `markdown.ts`。認証・ログ・画像の取り込みは `endpoints/shared.ts` を両方の受け口で使う。

## 登録順
`api-logs` も `apiClientsPlugin()` の権限ラップの対象にするため、`payload.config.ts` の `plugins` では `apiClientsPlugin()` より前に置く。

## クライアント
`scripts/publish-article.mjs`（記事フォルダを送る薄いクライアント）。
