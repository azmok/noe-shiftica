// Double tap / double click on an empty part of the page shows or hides the site nav
// (Azuma 2026-12-20). "Empty" = not a control, not a picture and not on a letter: the blank
// beside a short line of text counts as empty, the letters themselves do not.

export type Tap = { t: number; x: number; y: number }

/** Two taps make a double tap when they come within `ms` and `px` of each other. */
export function isDoubleTap(prev: Tap | null, cur: Tap, ms = 320, px = 30): boolean {
    if (!prev) return false
    const dt = cur.t - prev.t
    return dt > 0 && dt <= ms && Math.hypot(cur.x - prev.x, cur.y - prev.y) <= px
}

/** Things a tap means something on. A double tap there never toggles the nav. */
export const NOT_BLANK = [
    "a", "button", "input", "textarea", "select", "label", "summary", "option",
    "video", "audio", "iframe", "canvas", "img", "picture", "svg",
    "[role=button]", "[role=link]", "[role=menuitem]", "[role=slider]", "[contenteditable]",
    "[data-no-dbltap]", "[data-lj-mode]", ".sn-root", ".sn-orb",
].join(",")

/** True when (x, y) on `target` is an empty part of the page. */
export function isBlankPoint(target: Element | null, x: number, y: number, doc: Document = document): boolean {
    if (!target) return false
    if (target.closest("[data-dbltap-blank]")) return true // the first-visit guide: anywhere counts
    if (target.closest(NOT_BLANK)) return false
    return !onLetter(doc, x, y)
}

/** Is there a character right under the point? (The caret lands on the nearest letter even in a
 *  blank margin, so the letter's own box is checked.) */
function onLetter(doc: Document, x: number, y: number): boolean {
    type CaretDoc = Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
        caretRangeFromPoint?: (x: number, y: number) => Range | null
    }
    const d = doc as CaretDoc
    let node: Node | null = null
    let offset = 0
    if (d.caretPositionFromPoint) {
        const p = d.caretPositionFromPoint(x, y)
        if (p) { node = p.offsetNode; offset = p.offset }
    } else if (d.caretRangeFromPoint) {
        const r = d.caretRangeFromPoint(x, y)
        if (r) { node = r.startContainer; offset = r.startOffset }
    }
    if (!node || node.nodeType !== 3) return false
    const text = node.textContent ?? ""
    const range = doc.createRange()
    for (const i of [offset - 1, offset]) {
        if (i < 0 || i >= text.length || /\s/.test(text[i])) continue
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        for (const r of Array.from(range.getClientRects())) {
            if (x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2) return true
        }
    }
    return false
}
