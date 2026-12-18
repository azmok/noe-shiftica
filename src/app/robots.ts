import { MetadataRoute } from 'next'
import { ALLOWED_BOT_TOKENS } from '@/plugins/botGuard/policy'

export default function robots(): MetadataRoute.Robots {
  return {
    // Only search engines, AI search and link previews may crawl (src/plugins/botGuard/policy.ts).
    // Every other bot falls under "*" and is told to stay out; the proxy also turns them away with 403.
    rules: [{
      userAgent: [...ALLOWED_BOT_TOKENS],
      allow: '/',
      disallow: [
        '/admin',
        '/_payload',
        '/api',
        '/next-api',
        // /_next/ は塞がない。Googlebot がページ描画に使う JS/CSS の取得まで止めてしまう。
        // ログイン画面。検索結果に出る意味がなく、各ページの noindex も無いため塞ぐ。
        '/2fa-login',
        // 下書きプレビュー。各ページで noindex 済みだが多層防御として明示的に拒否。
        '/blog/*/preview',
        '/dev/*/preview',
        // フォーム送信後のサンクスページ。noindex 済みだが念のため拒否。
        '/contact/success',
        // hosted-pages の独立HTML配信。サイトの canonical を持たない非公開配布用。
        '/p/',
      ],
    }, {
      userAgent: '*',
      disallow: '/',
    }],
    sitemap: 'https://noe-shiftica.com/sitemap.xml',
  }
}
