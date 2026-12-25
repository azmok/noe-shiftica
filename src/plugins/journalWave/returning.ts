// Back / Forward is on its way to an article: when that article is drawn, the reader goes back to the
// place it was left at. By path and not by a short time limit: on a slow line the article can take
// seconds to come, and it then opened at its top (Azuma 2026-12-25).

/** Only a guard against a Back that never arrived. */
const TTL = 30_000

let to: { path: string; at: number } | null = null

/** Back / Forward went to `path`. */
export function setReturning(path: string, now = Date.now()) {
    to = { path, at: now }
}

/** Something else happened first: a tap on a link, or another article was drawn. */
export function clearReturning() {
    to = null
}

/** Is the article drawn now the one Back / Forward went to? Any other article ends the wait. */
export function isReturning(path: string, now = Date.now()): boolean {
    if (to?.path !== path || now - to.at > TTL) to = null
    return to !== null
}
