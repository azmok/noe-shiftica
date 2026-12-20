/**
 * The hand-over between the Layered Journal (list) and the article page (noe-shiftica #003).
 * Both pages are real documents: the browser's cross-document View Transitions morph the open
 * card into the article's hero and back. This file holds what both sides agree on.
 */

/** sessionStorage key: which card was opened, from which list, to which article. */
export const KEY = "lj-vt-v1"
/** The names the two pages give the shared parts. */
export const NAME_PIC = "lj-pic"
/** sessionStorage key: a small copy of the picture the card was showing (the article shows it until its own loads). */
export const PIC_KEY = "lj-vt-pic-v1"
export const NAME_TITLE = "lj-title"

export interface Hand {
    /** The list's path, e.g. "/blog" or "/blog/tag/ai". */
    list: string
    /** The article's path, e.g. "/blog/<slug>". */
    to: string
    slug: string
    /** When the card was opened (ms). */
    at: number
    /** Set by the article when the reader goes back to the list (ms). */
    back?: number
    /** Whether the article's hero / title were on screen when leaving. */
    pic?: boolean
    title?: boolean
}

/** A card opened more than this long ago no longer morphs (the reader went elsewhere). */
export const OPEN_TTL = 2 * 60 * 60 * 1000
/** "Back" is read by the list straight after the article wrote it. */
export const BACK_TTL = 15 * 1000

export function parseHand(raw: string | null | undefined): Hand | null {
    if (!raw) return null
    try {
        const h = JSON.parse(raw) as Partial<Hand>
        if (typeof h.list !== "string" || typeof h.to !== "string" || typeof h.slug !== "string" || typeof h.at !== "number") return null
        return h as Hand
    } catch {
        return null
    }
}

export function pathOf(url: string | null | undefined, base = "https://x.invalid"): string | null {
    if (!url) return null
    try {
        return new URL(url, base).pathname.replace(/\/+$/, "") || "/"
    } catch {
        return null
    }
}

/** The article was reached from the open card of this hand-over. */
export function arrivedFromCard(h: Hand | null, here: string, from: string | null, now: number): boolean {
    if (!h || now - h.at > OPEN_TTL || now < h.at - 1000) return false
    return pathOf(here) === pathOf(h.to) && (from == null || pathOf(from) === pathOf(h.list))
}

/** The list was reached by going back from the article of this hand-over. */
export function returnedFromArticle(h: Hand | null, here: string, now: number): boolean {
    if (!h || h.back == null || now - h.back > BACK_TTL || now < h.back - 1000) return false
    return pathOf(here) === pathOf(h.list)
}

export interface HandPic {
    slug: string
    /** A small JPEG data URL, or the picture's own URL when it could not be copied. */
    src: string
    /** The duotone is already in the pixels (no filter on the article side). */
    baked: boolean
}

export function parsePic(raw: string | null | undefined): HandPic | null {
    if (!raw) return null
    try {
        const p = JSON.parse(raw) as Partial<HandPic>
        return typeof p.slug === "string" && typeof p.src === "string" && p.src ? { slug: p.slug, src: p.src, baked: !!p.baked } : null
    } catch {
        return null
    }
}
