/**
 * The articles read one after another with the journal wave, in history order (sessionStorage: it
 * outlives a reload, and the list and the article pages share it).
 *
 * Why: the browser's own Back button skips entries a page added without a tap, together with the
 * page that added them (Safari, and Chrome in part). A swipe is not a tap there, so Back from the
 * next article went past the previous one, to the list. history.go() skips nothing: when Back has
 * gone too far, the page it lands on goes forward again to the article that was one step back.
 */
const KEY = "jw-trail-v1"
/** Going on by itself is only for a Back made just now. */
const LEFT_TTL = 15000
const MAX_TRIES = 5

export type Trail = {
    /** The page before the first article (the list), when known. */
    base: string | null
    paths: string[]
    at: number
    /** When the article page was left (ms). */
    left?: number
    tries?: number
    /** When this went forward by itself last (ms): the pages it passes leave the trail alone. */
    went?: number
}

/**
 * On the history entry of a list the wave went on to, after the newest article. The list may also be
 * the page before the first article: same address, so only the entry itself can tell the two apart.
 */
const END = "jwEnd"
export const markEnd = () => history.replaceState({ ...history.state, [END]: true }, "")
export const atEnd = () => !!(history.state as Record<string, unknown> | null)?.[END]

const clean = (path: string) => path.replace(/\/+$/, "") || "/"

export function readTrail(): Trail | null {
    try {
        const t = JSON.parse(sessionStorage.getItem(KEY) || "null") as Trail | null
        return t && Array.isArray(t.paths) && typeof t.at === "number" && typeof t.paths[t.at] === "string" ? t : null
    } catch {
        return null
    }
}

export function writeTrail(t: Trail | null) {
    try {
        if (t) sessionStorage.setItem(KEY, JSON.stringify(t))
        else sessionStorage.removeItem(KEY)
    } catch {
        /* storage blocked: Back stays the browser's own */
    }
}

/** How many steps forward bring a Back that landed on `path` to the article one step back (0: it is right). */
export function overshoot(t: Trail, path: string): number {
    const here = clean(path)
    const i = here === t.base && !atEnd() ? -1 : t.paths.indexOf(here)
    if (i < 0 && here !== t.base) return 0
    return Math.max(0, t.at - 1 - i)
}

/** The reader goes on from one article to the next (one history entry). */
export function stepTrail(from: string, to: string, base: string | null) {
    const a = clean(from)
    const old = readTrail()
    const t = old && old.paths[old.at] === a ? old : { base: base && clean(base) !== a ? clean(base) : null, paths: [a], at: 0 }
    writeTrail({ base: t.base, paths: [...t.paths.slice(0, t.at + 1), clean(to)], at: t.at + 1 })
}

/**
 * This page (article or list) is shown now. `traversed`: by Back / Forward or a reload, not by a link.
 * Goes forward again when Back went too far, and says so.
 */
export function landed(path: string, traversed: boolean): boolean {
    const t = readTrail()
    if (!t) return false
    const here = clean(path)
    if (t.paths[t.at] === here && (t.at === 0 || here !== t.base || atEnd())) {
        writeTrail({ ...t, left: undefined, tries: 0 })
        return false
    }
    const i = t.paths.indexOf(here)
    const n = traversed ? overshoot(t, here) : 0
    if (n > 0 && (t.tries ?? 0) < MAX_TRIES) {
        writeTrail({ ...t, left: undefined, tries: (t.tries ?? 0) + 1, went: Date.now() })
        history.go(n)
        return true
    }
    writeTrail(traversed && i >= 0 ? { ...t, at: i, left: undefined, tries: 0 } : null)
    return false
}

/** An article page is being left (pagehide): a list that loads straight after can tell a Back. */
export function leaveTrail(now = Date.now()) {
    const t = readTrail()
    if (t) writeTrail({ ...t, left: now })
}

/** The list has loaded (or came back from the back/forward cache). `list` is its path. */
export function landedOnList(list: string, traversed: boolean, now = Date.now()): boolean {
    const t = readTrail()
    if (!t) return false
    const fresh = t.left != null && now - t.left >= 0 && now - t.left < LEFT_TTL
    // The list drawn in passing, on the way forward again: not a visit to it.
    if (!(traversed && fresh) && t.went != null && now - t.went < 5000) return true
    return landed(list, traversed && fresh)
}

/** The article one step back, when this one was reached from it (null: opened by itself). */
export function previous(path: string): string | null {
    const t = readTrail()
    return t && t.at > 0 && t.paths[t.at] === clean(path) ? t.paths[t.at - 1] : null
}

/** How this document was opened: by Back / Forward or a reload (true), or by a link (false). */
export function documentTraversed(): boolean {
    const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined
    return nav?.type === "back_forward" || nav?.type === "reload"
}
