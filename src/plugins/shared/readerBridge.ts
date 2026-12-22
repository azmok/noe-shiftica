/**
 * The in-page reader (cardTransition #122) shows an article in a frame over the list. The journal
 * wave (#005) inside that frame moves to the next article in place, and the list's page keeps the
 * address bar and the history in step. This is the small protocol between the two (same origin).
 *
 * frame → list  { jw: "follow", href }        the frame is about to show `href` (one history push, at the list)
 * list  → frame { jw: "goto", href, back }    Back / Forward at the list: show `href` in the frame
 */

/** Set on the reader's frame element: the list keeps the history when the frame moves on. */
export const FOLLOW_ATTR = "data-jw-follow"

/** The reader's frame element. */
export const READER_CLASS = "lj-reader"

/**
 * history.state of an article read in the list. Next copies its own screen (the list) into every
 * entry a page adds; when the tab had been reloaded meanwhile (phones do that by themselves), Back
 * then showed the list under the article's address. It ignores entries with a falsy state, so ours
 * carry 0: the reader shows them, and without a reader the page loads what the address says.
 */
export const READER_STATE = 0

export type ToReader = { jw: "follow"; href: string }
export type ToFrame = { jw: "goto"; href: string; back: boolean }

export function isToReader(d: unknown): d is ToReader {
    return !!d && typeof d === "object" && (d as ToReader).jw === "follow" && typeof (d as ToReader).href === "string"
}

export function isToFrame(d: unknown): d is ToFrame {
    return !!d && typeof d === "object" && (d as ToFrame).jw === "goto" && typeof (d as ToFrame).href === "string" && typeof (d as ToFrame).back === "boolean"
}

/**
 * Where this page is shown:
 * "top" (a page of its own), "reader" (the list's in-page reader, which follows) or "frame" (any other frame).
 */
export function whereShown(): "top" | "reader" | "frame" {
    if (typeof window === "undefined") return "top"
    try {
        if (window.self === window.top) return "top"
        return window.frameElement?.hasAttribute(FOLLOW_ATTR) ? "reader" : "frame"
    } catch {
        return "frame"
    }
}
