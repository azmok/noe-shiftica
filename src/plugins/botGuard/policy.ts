// Which crawlers may read the site. No Next.js, no Payload: unit-tested in Node.
//
// Azuma's decision (2026-12-18): let search engines (and AI search) in, turn every other bot away,
// to stop wasted traffic. Two layers use this list:
//   1. robots.txt (src/app/robots.ts): the allowed bots get the normal rules, everyone else "Disallow: /".
//   2. the proxy (src/proxy.ts): a bot-like user agent that is not allowed gets 403 before any page is rendered,
//      which also stops bots that ignore robots.txt.
// Browsers that pretend to be browsers cannot be told apart here and are let through.
// HeadlessChrome is let through on purpose: it is mostly our own Playwright checks of production.

/** Allowed crawlers. Each is a robots.txt user-agent token and also matched in the User-Agent header. */
export const ALLOWED_BOTS = {
    /** Search engines. */
    search: [
        'Googlebot', // also Googlebot-Image / -News / -Video
        'Google-InspectionTool',
        'Storebot-Google',
        'AdsBot-Google',
        'Mediapartners-Google',
        'FeedFetcher-Google',
        'bingbot',
        'BingPreview',
        'msnbot',
        'adidxbot',
        'Slurp', // Yahoo!
        'DuckDuckBot',
        'Applebot', // Siri / Spotlight (Applebot-Extended, its AI-training token, is not allowed)
        'YandexBot',
        'Baiduspider',
        'Yeti', // Naver
        'SeznamBot',
        'MojeekBot',
        '360Spider',
        'Sogou web spider',
    ],
    /** AI search and the fetchers that run when a person asks an AI about a page. */
    aiSearch: [
        'OAI-SearchBot',
        'ChatGPT-User',
        'PerplexityBot',
        'Perplexity-User',
        'Claude-SearchBot',
        'Claude-User',
        'DuckAssistBot',
        'meta-webindexer', // Meta AI search
    ],
    /** Link previews when someone shares a URL (not crawlers; they fetch one page on demand). */
    linkPreview: [
        'Twitterbot',
        'facebookexternalhit',
        'Facebot',
        'Slackbot',
        'Discordbot',
        'LinkedInBot',
        'TelegramBot',
        'Embedly',
    ],
} as const

export const ALLOWED_BOT_TOKENS: readonly string[] = Object.values(ALLOWED_BOTS).flat()

/** Bots whose names do not say "bot" (or "crawl", "spider"…), named here so they are caught too. */
const UNMARKED_BOTS = [
    'GoogleOther', // Google's non-search crawler
    'Google-CloudVertexBot',
    'meta-externalagent',
    'meta-externalfetcher',
    'Bytespider',
    'anthropic-ai',
    'cohere-ai',
    'Diffbot',
    'omgili',
    'ImagesiftBot',
    'Scrapy',
    'python-requests',
    'python-httpx',
    'aiohttp',
    'Go-http-client',
    'okhttp',
    'libwww-perl',
    'Wget',
]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ALLOWED_RE = new RegExp(`(?:^|[^a-z0-9])(?:${ALLOWED_BOT_TOKENS.map(escape).join('|')})`, 'i')
const BOT_LIKE_RE = new RegExp(`bot|crawl|spider|slurp|scrap|archiv|${UNMARKED_BOTS.map(escape).join('|')}`, 'i')

/** True when the User-Agent belongs to a crawler that is not allowed. An empty header is let through. */
export function isBlockedBot(userAgent: string | null | undefined): boolean {
    const ua = (userAgent ?? '').trim()
    if (!ua) return false
    if (ALLOWED_RE.test(ua)) return false
    return BOT_LIKE_RE.test(ua)
}

/** Paths the proxy leaves alone (APIs called by our own jobs, the admin, Next.js files, robots.txt itself). */
export function isGuardedPath(pathname: string): boolean {
    return !/^\/(api|admin|_payload|next-api|_next)(\/|$)/.test(pathname) && pathname !== '/robots.txt'
}
