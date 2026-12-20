// Pure geometry and timing for the Journal wave (noe-shiftica #005). No DOM: the controller asks
// these functions for points every frame and writes them into SVG paths. All the numbers that
// shape the motion live in TIMING / LOOK so they are easy to tune.
//
// Composition references (never displayed): ai-brains projects/noe-shiftica/handoff/prompts/
//   gpt-005-elastic.png (03, the pull) and gpt-005-wave.png (04, the release).

/** Milliseconds from the commit (release of the pull / end of the auto pull). */
/**
 * The whole journey plays at this fraction of the design speed below: TIMING is the timeline as
 * designed, and the overlay's clock runs PACE times slower (Azuma 2026-12-21: 速すぎて分からん、
 * 0.5 倍速ぐらいで楽しめるように). The headline's rise in wave.css is scaled the same way by hand.
 * The cancel snap-back and the slow-route timeout stay real time.
 */
export const PACE = 2

export const TIMING = {
    /** Page dims into the paper colour, endpoints run out to the screen sides. */
    dimEnd: 190,
    /** Wave: 7 strands grow into 30, amplitude peaks near `peak`. */
    growStart: 150,
    peak: 420,
    growEnd: 540,
    /** The pulse runs left → right along the leading strand. */
    pulseEnd: 620,
    /** Unwinding from the left behind the pulse. */
    unwindStart: 470,
    unwindEnd: 740,
    /** Earliest start of the move of the single rule to the destination headline. */
    moveStart: 500,
    moveDur: 180,
    /** Reveal starts this long after the move starts (500 + 70 = 570). */
    revealAfterMove: 70,
    /** Headline rise, then deck/meta and hero after these delays. */
    reveal: 360,
    deckDelay: 60,
    heroDelay: 120,
    /** The paper layer fades away over this, from the reveal start. */
    paperOut: 240,
    /** The temporary rule fades over this, after the move. */
    ruleFade: 160,
    /** Cancel / short release settles back. */
    settle: 180,
    /** A plain click / Enter on the next link plays this short automatic pull first. */
    autoPull: 240,
    /** Give up waiting for the next page and load it natively. */
    timeout: 10000,
    /** Breathing period of the hold pulse while the route is slow. */
    holdPulse: 1400,
} as const

export const LOOK = {
    strandsStart: 7,
    strandsPeak: 30,
    pullStrands: 6,
    samples: 72,
    /** Baseline of the wave as a fraction of the viewport height. */
    base: 0.56,
    /** Max drift of the dimming page (px). */
    drift: 10,
} as const

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}
/** Ease in-out (cubic), 0…1. */
export const easeInOut = (t: number) => {
    const x = clamp(t)
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3)
const gauss = (u: number, c: number, w: number) => Math.exp(-(((u - c) / w) ** 2))

/** Wave amplitude in px for a viewport (smaller on phones). */
export const amplitude = (w: number, h: number) => clamp(Math.min(w, h) * 0.3, 60, 220)

// ---------------------------------------------------------------- the 04 wave (filament ribbon)
// One asymmetric twist: broad left crest, narrow crossing, right crest. Heights are in amplitude
// units, positive = up. Strand s runs from -1 to 1 across the ribbon.

/** Centre line of the ribbon. */
export const centre = (u: number) => 0.95 * gauss(u, 0.3, 0.16) - 0.5 * gauss(u, 0.53, 0.075) + 0.9 * gauss(u, 0.72, 0.1)
/** Half width of the ribbon. */
export const ribbon = (u: number) => 0.5 * gauss(u, 0.31, 0.17) + 0.4 * gauss(u, 0.72, 0.11)
/** Twist: the ribbon turns over once, between the crests (width → 0 = the narrow crossing). */
export const twist = (u: number) => Math.PI * smooth(0.44, 0.6, u)
/** Flat at both screen sides. */
export const taper = (u: number) => smooth(0.03, 0.17, u) * (1 - smooth(0.85, 0.97, u))

/** Height (amplitude units) and x shift (fraction of the width) of strand s at u. */
export function strandAt(u: number, s: number): { h: number; dx: number } {
    const t = taper(u)
    const r = ribbon(u)
    const a = twist(u)
    return { h: t * (centre(u) + s * r * Math.cos(a)), dx: t * s * r * Math.sin(a) * 0.05 }
}

/** Grow of the wave (0…1) at time t: peaks near TIMING.peak, relaxes a touch after. */
export const grow = (t: number) => easeInOut((t - TIMING.growStart) / (TIMING.peak - TIMING.growStart)) * (1 - 0.08 * smooth(TIMING.peak, TIMING.growEnd, t))

/** Unwind front (fraction of the width): everything left of it is back on the line. */
export const unwindFront = (t: number) => lerp(-0.2, 1.2, easeInOut((t - TIMING.unwindStart) / (TIMING.unwindEnd - TIMING.unwindStart)))
/** How much of the wave survives at u while unwinding. */
export const unwound = (u: number, front: number) => smooth(front - 0.18, front + 0.02, u)

/** Pulse position along the leading strand (0…1), left to right. */
export const pulseAt = (t: number) => easeInOut((t - TIMING.growStart) / (TIMING.pulseEnd - TIMING.growStart))

/** How many strands are lit (7 → 30). */
export const strandsLit = (t: number) => lerp(LOOK.strandsStart, LOOK.strandsPeak, smooth(TIMING.growStart, TIMING.growEnd, t))

/** Order in which strands light up: the first 7 spread across the ribbon, the rest fill in. */
export function strandOrder(n: number = LOOK.strandsPeak, first: number = LOOK.strandsStart): number[] {
    const out: number[] = []
    for (let i = 0; i < first; i++) {
        const k = Math.round((i * (n - 1)) / (first - 1))
        if (!out.includes(k)) out.push(k)
    }
    for (let k = 0; k < n; k++) if (!out.includes(k)) out.push(k)
    return out
}

/** Ribbon position of strand k of n: -1 … 1. */
export const strandS = (k: number, n: number = LOOK.strandsPeak) => (n <= 1 ? 0 : -1 + (2 * k) / (n - 1))

export type Rule = { x0: number; x1: number; y: number }

/** Points of one strand of the release wave, in px. */
export function wavePoints(rule: Rule, s: number, amp: number, front: number, samples: number = LOOK.samples): [number, number][] {
    const pts: [number, number][] = []
    const w = rule.x1 - rule.x0
    for (let i = 0; i <= samples; i++) {
        const u = i / samples
        const k = unwound(u, front)
        const { h, dx } = strandAt(u, s)
        pts.push([rule.x0 + (u + dx * k) * w, rule.y - amp * k * h])
    }
    return pts
}

// ---------------------------------------------------------------- the 03 pull (elastic bow)

/** Peak of the pull: follows the finger, kept inside the column. `p` = pull progress 0…1.25. */
export function pullPeak(rule: Rule, p: number, vh: number): { x: number; y: number } {
    const w = rule.x1 - rule.x0
    const x = rule.x1 - w * (0.22 + 0.45 * clamp(p, 0, 1.25) / 1.25)
    const lift = Math.min(vh * 0.16, 110) * easeOut(clamp(p / 1.1))
    return { x, y: rule.y - lift }
}

/** Cubic path of one bowed strand through (or below) the peak. f = 1 for the main strand. */
export function pullPath(rule: Rule, peak: { x: number; y: number }, f: number): string {
    const { x0, x1, y } = rule
    const px = lerp(x1, peak.x, 0.6 + 0.4 * f)
    const py = lerp(y, peak.y, f)
    const a = (px - x0)
    const b = (x1 - px)
    return `M${r(x0)} ${r(y)}C${r(x0 + a * 0.55)} ${r(y)} ${r(px - a * 0.35)} ${r(py)} ${r(px)} ${r(py)}C${r(px + b * 0.35)} ${r(py)} ${r(x1 - b * 0.45)} ${r(y)} ${r(x1)} ${r(y)}`
}

/** Faint strand fractions for the pull (5–7 strands bow up, the main one highest). */
export const pullFractions = (n: number = LOOK.pullStrands) => Array.from({ length: n }, (_, i) => 1 - i * (0.8 / Math.max(1, n - 1)))

const r = (v: number) => Math.round(v * 10) / 10

/** SVG path data from points. */
export function pathOf(pts: readonly (readonly [number, number])[]): string {
    if (!pts.length) return ''
    let d = `M${r(pts[0][0])} ${r(pts[0][1])}`
    for (let i = 1; i < pts.length; i++) d += `L${r(pts[i][0])} ${r(pts[i][1])}`
    return d
}

/** Point at fraction u along a sampled strand (by index). */
export function pointAt(pts: readonly (readonly [number, number])[], u: number): [number, number] {
    if (!pts.length) return [0, 0]
    const f = clamp(u) * (pts.length - 1)
    const i = Math.floor(f)
    const j = Math.min(pts.length - 1, i + 1)
    const t = f - i
    return [lerp(pts[i][0], pts[j][0], t), lerp(pts[i][1], pts[j][1], t)]
}

// ---------------------------------------------------------------- the whole timeline

export type Frame = {
    /** Paper layer opacity. */
    paper: number
    /** Drift of the old page (px, leftward). */
    drift: number
    /** The single ink rule (x range + y) and its opacity. */
    rule: Rule
    ruleOpacity: number
    /** Release-wave amplitude scale, unwind front, number of lit strands, strand layer opacity. */
    amp: number
    front: number
    lit: number
    strands: number
    /** Pull bow still visible (fades out early). */
    bow: number
    /** Pulse along the leading strand (fraction) and its opacity. */
    pulse: number
    pulseOpacity: number
    /** Holding for a slow route. */
    holding: boolean
    /** Reveal clock: ms since the reveal started (negative = not yet). */
    reveal: number
    done: boolean
}

export type Geometry = {
    /** Where the pull ended (the Next column's top border, or the stacked link). */
    from: Rule
    /** Full-width line the wave plays on. */
    wave: Rule
    /** Destination: the top of the headline block (null until measured). */
    to: Rule | null
    /** When the destination became measurable (ms on the same clock), null if not yet. */
    readyAt: number | null
}

/** Time the move to the destination starts (never before TIMING.moveStart; later on a slow route). */
export const moveStartAt = (readyAt: number | null): number | null => (readyAt == null ? null : Math.max(TIMING.moveStart, readyAt))

/** Total length once the destination is known. */
export const endAt = (readyAt: number) => {
    const m = moveStartAt(readyAt) as number
    return Math.max(m + TIMING.revealAfterMove + TIMING.reveal + TIMING.heroDelay, m + TIMING.moveDur + TIMING.ruleFade)
}

/** Everything the controller needs to draw at time t (ms since the commit). */
export function frameAt(t: number, g: Geometry): Frame {
    const out = smooth(0, 300, t)
    // From the pull line to the full-width wave line (endpoints run out, baseline moves to the middle).
    const ex = easeInOut(t / TIMING.dimEnd)
    const toWave: Rule = {
        x0: lerp(g.from.x0, g.wave.x0, ex),
        x1: lerp(g.from.x1, g.wave.x1, ex),
        y: lerp(g.from.y, g.wave.y, easeInOut(t / 300)),
    }
    const m = moveStartAt(g.readyAt)
    const holding = m == null && t >= TIMING.unwindEnd
    const move = m == null || !g.to ? 0 : easeInOut((t - m) / TIMING.moveDur)
    const rule: Rule = g.to && move > 0
        ? { x0: lerp(toWave.x0, g.to.x0, move), x1: lerp(toWave.x1, g.to.x1, move), y: lerp(toWave.y, g.to.y, move) }
        : toWave
    const reveal = m == null ? -1 : t - (m + TIMING.revealAfterMove)
    const ruleFadeT = m == null ? 0 : (t - (m + TIMING.moveDur)) / TIMING.ruleFade
    // Strands take over from the ink rule while the wave is up, then hand back to one rule.
    const strands = smooth(TIMING.growStart, TIMING.growStart + 120, t) * (1 - smooth(TIMING.unwindEnd - 120, TIMING.unwindEnd, t))
    const ruleOpacity = (1 - 0.85 * strands) * (1 - clamp(ruleFadeT))
    const pulseOpacity = holding ? 0.35 + 0.45 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (t - TIMING.unwindEnd)) / TIMING.holdPulse)) : 1 - smooth(TIMING.pulseEnd - 60, TIMING.pulseEnd + 60, t)
    const done = g.readyAt != null && t >= endAt(g.readyAt)
    return {
        paper: reveal < 0 ? easeOut(t / TIMING.dimEnd) : 1 - easeOut(reveal / TIMING.paperOut),
        drift: LOOK.drift * easeOut(t / TIMING.dimEnd),
        rule,
        ruleOpacity,
        // What is left of the wave flattens while the rule travels, so no crest crosses the headline.
        amp: grow(t) * (1 - move),
        front: unwindFront(t),
        lit: strandsLit(t),
        strands,
        bow: 1 - out,
        pulse: holding ? 0.5 : pulseAt(t),
        pulseOpacity,
        holding,
        reveal,
        done,
    }
}
