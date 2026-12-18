import { describe, expect, it } from 'vitest'
import { ALLOWED_BOT_TOKENS, isBlockedBot, isGuardedPath } from '../policy'

// Real User-Agent strings from the site's request logs (December 2026) and the crawlers' own docs.
const allowed = {
    Googlebot: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.107 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Googlebot-Image': 'Googlebot-Image/1.0',
    bingbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    Applebot: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)',
    Baiduspider: 'Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)',
    'Yahoo Slurp': 'Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)',
    DuckDuckBot: 'DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)',
    'OAI-SearchBot': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot',
    'ChatGPT-User': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
    PerplexityBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Claude-SearchBot': 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)',
    Twitterbot: 'Twitterbot/1.0',
    facebookexternalhit: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    Slackbot: 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
    'meta-webindexer': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))',
}

const blocked = {
    MJ12bot: 'Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)',
    ClaudeBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    GPTBot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    RiverBot: 'RiverBot/1.0 (+https://river.ai/bot)',
    DotBot: 'Mozilla/5.0 (compatible; DotBot/1.2; +https://opensiteexplorer.org/dotbot; help@moz.com)',
    Amazonbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot) Chrome/119.0.6045.214 Safari/537.36',
    ccrawl: 'ccrawl/1.0 (company cache; respects robots.txt)',
    AhrefsBot: 'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    SemrushBot: 'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
    CCBot: 'CCBot/2.0 (https://commoncrawl.org/faq/)',
    Bytespider: 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
    'meta-externalagent': 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    GoogleOther: 'Mozilla/5.0 (compatible; GoogleOther)',
    'python-requests': 'python-requests/2.32.3',
}

const people = {
    'Chrome on Windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36',
    'Safari on iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1',
    'Chrome on Android': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'LINE in-app browser': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0',
    curl: 'curl/8.5.0',
    // Our own Playwright checks of production.
    HeadlessChrome: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.8127.36 Safari/537.36',
}

describe('isBlockedBot', () => {
    it.each(Object.entries(allowed))('lets %s in', (_, ua) => expect(isBlockedBot(ua)).toBe(false))
    it.each(Object.entries(blocked))('turns %s away', (_, ua) => expect(isBlockedBot(ua)).toBe(true))
    it.each(Object.entries(people))('lets %s in', (_, ua) => expect(isBlockedBot(ua)).toBe(false))
    it('lets an empty or missing header in', () => {
        expect(isBlockedBot('')).toBe(false)
        expect(isBlockedBot('   ')).toBe(false)
        expect(isBlockedBot(null)).toBe(false)
        expect(isBlockedBot(undefined)).toBe(false)
    })
    it('does not mistake a longer name for an allowed one', () => {
        expect(isBlockedBot('NotGooglebot-Fake/1.0 crawler')).toBe(true)
        expect(isBlockedBot('XClaude-SearchBot/1.0')).toBe(true)
    })
})

describe('isGuardedPath', () => {
    it('guards pages', () => {
        for (const p of ['/', '/blog', '/blog/tag/AI', '/dev/some-post', '/about', '/sitemap.xml', '/works/a.png']) {
            expect(isGuardedPath(p)).toBe(true)
        }
    })
    it('leaves APIs, the admin, Next.js files and robots.txt alone', () => {
        for (const p of ['/api/search-index', '/api', '/admin', '/admin/collections/posts', '/_payload/x', '/next-api/x', '/_next/static/a.js', '/robots.txt']) {
            expect(isGuardedPath(p)).toBe(false)
        }
    })
})

describe('ALLOWED_BOT_TOKENS', () => {
    it('lists each token once', () => {
        expect(new Set(ALLOWED_BOT_TOKENS.map((t) => t.toLowerCase())).size).toBe(ALLOWED_BOT_TOKENS.length)
    })
    it('keeps AI training crawlers out', () => {
        for (const t of ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended']) {
            expect(ALLOWED_BOT_TOKENS).not.toContain(t)
        }
    })
})
