/**
 * The in-page reader (cardTransition #122) shows an article in a frame over the list. The journal
 * wave (#005) inside that frame moves to the next article in place, and the list's page keeps the
 * address bar and the history in step. This is the small protocol between the two (same origin).
 *
 * frame → list  { jw: "follow", href }        the frame is about to show `href` (one history push, at the list)
 * list  → frame { jw: "goto", href, back }    Back / Forward at the list: show `href` in the frame
 *
 * After the newest article the wave ends on the list itself, which is right under the frame:
 * frame → list  { jw: "list" }                go back to the list, under the frame
 * list  → frame { jw: "listed" }              it is there (still hidden: READING), let it through
 * frame → list  { jw: "done" }                the wave is over, take the frame away
 */

/** Set on the reader's frame element: the list keeps the history when the frame moves on. */
export const FOLLOW_ATTR = "data-jw-follow"

/** Also there: the path of the list under the frame (a tag's list has its own). */
export const LIST_ATTR = "data-jw-list-path"

/** On links the journal wave takes by itself while it is up (besides the next link): they go to the list. */
export const TO_LIST_ATTR = "data-jw-to-list"

/** The reader's frame element. */
export const READER_CLASS = "lj-reader"

/** On the list's <html> while an article is read over it: the list is out of sight (transition.css). */
export const READING = "data-lj-reading"

/**
 * history.state of an article read in the list. Next copies its own screen (the list) into every
 * entry a page adds; when the tab had been reloaded meanwhile (phones do that by themselves), Back
 * then showed the list under the article's address. It ignores entries with a falsy state, so ours
 * carry 0: the reader shows them, and without a reader the page loads what the address says.
 */
export const READER_STATE = 0

/** On <html> while the journal wave itself goes back to the article before. */
export const BACK_ATTR = "data-jw-back"

export type ToReader = { jw: "follow"; href: string }
export type Handover = { jw: "list" | "listed" | "done" }
export type ToFrame = { jw: "goto"; href: string; back: boolean }

export function isToReader(d: unknown): d is ToReader {
    return !!d && typeof d === "object" && (d as ToReader).jw === "follow" && typeof (d as ToReader).href === "string"
}

export function isHandover(d: unknown, jw: Handover["jw"]): boolean {
    return !!d && typeof d === "object" && (d as Handover).jw === jw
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
