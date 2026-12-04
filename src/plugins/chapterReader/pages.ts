// Pure helpers for the chapter reader: page list, chapter labels, hash routing.
// No DOM access here so they can be unit-tested in Node.

export type ReaderHeading = {
    id: string
    text: string
    level: number
}

export type ReaderPage = {
    /** URL fragment for this page ('' = cover). */
    key: string
    /** Short label for the tab bar. */
    label: string
    /** Full title (TOC list, pager). */
    title: string
    /** Chapter number shown before the label (null for cover / intro). */
    num: number | null
    /** Index into the body's chapter groups (null for the cover). */
    group: number | null
    /** h3 headings inside this page (for the TOC list). */
    subs: ReaderHeading[]
}

export const COVER_KEY = ''
export const ALL_KEY = 'all'
export const INTRO_KEY = 'intro'

/** "6月から何が変わった？ ── 3ヶ月半の大移動" → "6月から何が変わった？" */
export function chapterLabel(text: string): string {
    const head = text.split(/\s*──\s*/)[0] ?? text
    const trimmed = head.replace(/\s*[（(][^（）()]*[）)]\s*$/, '').trim()
    return trimmed || text.trim()
}

/**
 * Build the page list: cover, then the intro (content before the first h2, if any),
 * then one page per h2. With no h2 at all the whole body becomes a single "本文" page.
 */
export function buildPages(headings: ReaderHeading[], hasIntro: boolean): ReaderPage[] {
    const pages: ReaderPage[] = [{ key: COVER_KEY, label: '表紙', title: '表紙', num: null, group: null, subs: [] }]
    const h2s = headings.filter((h) => h.level === 2)
    if (h2s.length === 0) {
        pages.push({ key: INTRO_KEY, label: '本文', title: '本文', num: null, group: 0, subs: headings.filter((h) => h.level === 3) })
        return pages
    }
    const introSubs: ReaderHeading[] = []
    const chapterSubs: ReaderHeading[][] = h2s.map(() => [])
    let current = -1
    for (const h of headings) {
        if (h.level === 2) current = h2s.indexOf(h)
        else if (h.level === 3) (current < 0 ? introSubs : chapterSubs[current]).push(h)
    }
    if (hasIntro) pages.push({ key: INTRO_KEY, label: 'はじめに', title: 'はじめに', num: null, group: 0, subs: introSubs })
    h2s.forEach((h, i) => {
        pages.push({ key: h.id, label: chapterLabel(h.text), title: h.text, num: i + 1, group: i + 1, subs: chapterSubs[i] })
    })
    return pages
}

/**
 * Group the body's top-level children into chapters: everything before the first h2 is
 * group 0 (intro), each h2 starts the next group.
 */
export function groupChildren(isH2: boolean[]): number[] {
    let group = 0
    return isH2.map((h2) => {
        if (h2) group += 1
        return group
    })
}

export type Route = { mode: 'all' } | { mode: 'page'; page: number; anchor: string | null }

const decode = (hash: string): string => {
    try {
        return decodeURIComponent(hash.replace(/^#/, ''))
    } catch {
        return ''
    }
}

/**
 * Hash → route. `#all` shows everything, `#intro` the intro, an h2 id its chapter.
 * Any other id is an anchor inside a chapter: `findGroup` maps it to a body group.
 */
export function parseHash(hash: string, pages: ReaderPage[], findGroup: (id: string) => number | null): Route {
    const id = decode(hash)
    if (!id) return { mode: 'page', page: 0, anchor: null }
    if (id === ALL_KEY) return { mode: 'all' }
    const direct = pages.findIndex((p) => p.key === id)
    if (direct >= 0) return { mode: 'page', page: direct, anchor: null }
    const group = findGroup(id)
    if (group == null) return { mode: 'page', page: 0, anchor: null }
    const page = pages.findIndex((p) => p.group === group)
    return page >= 0 ? { mode: 'page', page, anchor: id } : { mode: 'page', page: 0, anchor: null }
}

export const clampPage = (page: number, count: number): number => Math.max(0, Math.min(count - 1, page))

/** Horizontal swipe → +1 (next), -1 (previous) or 0 (not a swipe). */
export function swipeDirection(dx: number, dy: number, ms: number): -1 | 0 | 1 {
    if (ms > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return 0
    return dx < 0 ? 1 : -1
}
