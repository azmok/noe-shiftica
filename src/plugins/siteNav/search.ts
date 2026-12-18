// Pure search helpers for the site nav. No DOM, no Payload: unit-tested in Node.

export type SearchKind = 'blog' | 'dev'

export type SearchDoc = {
    kind: SearchKind
    title: string
    slug: string
    description: string
    tags: string[]
    publishedAt: string | null
}

/**
 * Full-width → half-width, lower case, hiragana → katakana
 * (so "ＡＩ" finds "ai" and "たいぷれす" finds "タイプレス").
 */
export const normalize = (text: string): string =>
    text
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))

/** The same text without spaces (so "claudecode" finds "Claude Code"). */
const compact = (text: string): string => text.replace(/\s+/g, '')

export const docHref = (doc: SearchDoc): string => `/${doc.kind}/${doc.slug}`

/** Tags live in the post's customMetaData JSON as { tags: string[] }. */
export function tagsOf(meta: unknown): string[] {
    if (!meta || typeof meta !== 'object') return []
    const tags = (meta as { tags?: unknown }).tags
    return Array.isArray(tags) ? tags.filter((t): t is string => typeof t === 'string' && t.trim() !== '') : []
}

/**
 * Rank docs for a query. Every word must match somewhere (title, tags or description).
 * Title hits weigh most, then tags, then description; ties keep the index order (newest first).
 * An empty query returns the newest docs.
 */
export function searchDocs(docs: SearchDoc[], query: string, limit = 8): SearchDoc[] {
    const terms = normalize(query).split(/\s+/).filter(Boolean)
    if (terms.length === 0) return docs.slice(0, limit)
    const scored: { doc: SearchDoc; score: number; order: number }[] = []
    docs.forEach((doc, order) => {
        // Terms never hold spaces, so matching against the spaceless text also covers the spaced one.
        const title = compact(normalize(doc.title))
        const tags = compact(normalize(doc.tags.join('|'))) // '|' keeps tags apart
        const desc = compact(normalize(doc.description))
        let score = 0
        for (const term of terms) {
            let s = 0
            if (title.includes(term)) s += title.startsWith(term) ? 6 : 4
            if (tags.includes(term)) s += 3
            if (desc.includes(term)) s += 1
            if (s === 0) return
            score += s
        }
        scored.push({ doc, score, order })
    })
    scored.sort((a, b) => b.score - a.score || a.order - b.order)
    return scored.slice(0, limit).map((s) => s.doc)
}

/** Which tab is "current" for a path (null = none). */
export function activeTab(pathname: string): 'home' | 'services' | 'blog' | 'about' | null {
    if (pathname === '/') return 'home'
    if (/^\/services(\/|$)/.test(pathname)) return 'services'
    if (/^\/(blog|dev|whats-new|changelog)(\/|$)/.test(pathname)) return 'blog'
    if (/^\/about(\/|$)/.test(pathname)) return 'about'
    return null
}

/** Which Blog sub-section is current: General (/blog) or Dev (/dev). */
export function blogSection(pathname: string): 'general' | 'dev' | null {
    if (/^\/blog(\/|$)/.test(pathname)) return 'general'
    if (/^\/dev(\/|$)/.test(pathname)) return 'dev'
    return null
}

/** The phone rail closes on any scroll of 6px or more (up or down). Smaller moves are ignored. */
export function nextHidden(prevY: number, y: number): boolean {
    return Math.abs(y - prevY) >= 6
}

/**
 * A sideways swipe: 1 = to the right, -1 = to the left, 0 = not a swipe.
 * Needs 40px, mostly sideways (1.5x the vertical move) and under 800ms.
 */
export function swipeX(dx: number, dy: number, ms: number): -1 | 0 | 1 {
    if (ms > 800 || Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0
    return dx > 0 ? 1 : -1
}

/** Draft previews (and anything under them) get no site nav. */
export const hideNavOn = (pathname: string): boolean => /\/preview(\/|$)/.test(pathname)
