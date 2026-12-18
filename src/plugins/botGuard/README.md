# botGuard

検索エンジン（と AI の検索・リンクのプレビュー）以外のボットを入れない。あずまの決定（2026-12-18）：「サーチエンジン系の bot 以外は弾きたい。通信のむだやから」。

## 何をするか

| 場所 | すること |
|---|---|
| `src/app/robots.ts` | 許可したボットには今までのルール。それ以外（`*`）には `Disallow: /` |
| `src/proxy.ts` | ページへのアクセスで、ボットらしい名前（bot・crawl・spider など）で許可に無いものに 403 を返す。robots.txt を守らないボットも止まる |

判定は `policy.ts` だけにある（`isBlockedBot`・`isGuardedPath`・`ALLOWED_BOTS`）。

## 通すもの

- 検索エンジン：Googlebot・bingbot・Yahoo! Slurp・DuckDuckBot・Applebot・YandexBot・Baiduspider・Yeti（Naver）・360Spider など
- AI の検索：OAI-SearchBot・ChatGPT-User・PerplexityBot・Claude-SearchBot・Claude-User・meta-webindexer など
- リンクのプレビュー：Twitterbot・facebookexternalhit・Slackbot・Discordbot・LinkedInBot など
- 人のブラウザ・名前の無いもの・curl・HeadlessChrome（ほとんどがクラやんの本番確認）

## 弾くもの

AI の学習用（GPTBot・ClaudeBot・CCBot・Google-Extended・Applebot-Extended など）、SEO 会社のボット（MJ12bot・AhrefsBot・SemrushBot・DotBot など）、Amazonbot、GoogleOther、Bytespider、meta-externalagent、python-requests などのライブラリ。

## 弾かないところ

`/api`・`/admin`・`/_payload`・`/next-api`・`/_next`・`/robots.txt`。自分たちの仕組み（noe-posts の Actions など）が呼ぶため。

## 足すとき

許可するボットは `ALLOWED_BOTS` に足す（robots.txt と proxy の両方に効く）。名前に bot などが無いボットを弾くなら `UNMARKED_BOTS` に足す。`__tests__/policy.test.ts` に実際の User-Agent を足して確かめる。

## 限界

ブラウザのふりをしているもの（2026-12 のタグのページで 2,265回）は見分けられない。CDN に作り置きがあるページは、入り口に届く前に CDN が返す（DB は読まない）。
