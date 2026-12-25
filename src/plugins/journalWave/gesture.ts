// Pure gesture rules for the Journal wave (noe-shiftica #005). No DOM here, so it is unit-tested.
// Direction: a LEFT swipe (negative delta X) pulls the next article in, the same way a left swipe
// turns to the next page in the chapter reader (Azuma 2026-12-21, popup: 左へスワイプ).
// A RIGHT swipe at the top goes back to the article before (Azuma 2026-12-23): the caller mirrors
// its delta X, so everything here keeps speaking of a leftward pull.

export const GESTURE = {
    /** Starts this close to a screen edge belong to the browser (back / forward). */
    edge: 28,
    /** Movement before the gesture is decided. */
    claimAfter: 10,
    /** Horizontal must beat vertical by this much to claim. */
    ratio: 1.5,
    /** Commit distance: min(22vw, 120px). */
    commitVw: 0.22,
    commitMax: 120,
    /** A deliberate fast flick also commits: faster than this (px/ms) after at least `flickMin` px. */
    flickSpeed: 0.65,
    flickMin: 40,
    /** "Actual bottom" tolerance (CSS px). */
    bottomSlack: 24,
} as const

export type Intent = 'pending' | 'claim' | 'release'

/** The page before is pulled in only from the top of an article (CSS px). */
export const TOP_SLACK = 24

/** Decide what a moving pointer is doing: still undecided, ours (leftward pull), or someone else's. */
export function intent(dx: number, dy: number): Intent {
    if (Math.hypot(dx, dy) < GESTURE.claimAfter) return 'pending'
    if (dx < 0 && Math.abs(dx) > GESTURE.ratio * Math.abs(dy)) return 'claim'
    return 'release'
}

/** Distance to commit for a viewport width. */
export const commitDistance = (vw: number): number => Math.min(vw * GESTURE.commitVw, GESTURE.commitMax)

/** On release: go to the next article, or settle back. `dx` is negative for a leftward pull. */
export function shouldCommit(dx: number, velocityX: number, vw: number): boolean {
    const pulled = -dx
    if (pulled >= commitDistance(vw)) return true
    return pulled >= GESTURE.flickMin && -velocityX > GESTURE.flickSpeed
}

/** Pull progress 0…1 (a little over 1 lets the strands stretch past the commit point). */
export const pullProgress = (dx: number, vw: number): number => Math.max(0, Math.min(1.25, -dx / commitDistance(vw)))

/** May a touch that starts at clientX begin a pull? (not on the browser's edge strips) */
export const startsAwayFromEdge = (x: number, vw: number): boolean => x > GESTURE.edge && x < vw - GESTURE.edge

export type ArmInput = {
    /** The reader shows its last chapter (or everything). */
    lastChapter: boolean
    /** Page by page (one chapter at a time), not the full text. */
    pageMode: boolean
    /** The real next-article link, if there is one. */
    next: { top: number; bottom: number } | null
    /** Bottom of the Continue Reading block. */
    endBottom: number
    viewportH: number
}

/**
 * Page by page: anywhere on the last page, from its very top (Azuma 2026-12-25). A left swipe turns the
 * page on every page before it, so it does here too. Full text: only at the actual end, next link on screen.
 */
export function armed(a: ArmInput): boolean {
    if (!a.lastChapter || !a.next) return false
    if (a.pageMode) return true
    const visible = a.next.top >= 0 && a.next.bottom <= a.viewportH + 1
    return visible && a.endBottom <= a.viewportH + GESTURE.bottomSlack
}

/** Velocity (px/ms) from the last samples [time, x], newest last; uses roughly the last 80ms. */
export function velocity(samples: readonly (readonly [number, number])[]): number {
    if (samples.length < 2) return 0
    const last = samples[samples.length - 1]
    let i = samples.length - 2
    while (i > 0 && last[0] - samples[i][0] < 80) i--
    const first = samples[i]
    const dt = last[0] - first[0]
    return dt > 0 ? (last[1] - first[1]) / dt : 0
}
