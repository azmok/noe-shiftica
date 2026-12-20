// Layered Journal motion maths (pure functions, unit-tested).
// Browse: one smoothed scroll coordinate drives the whole stack.
// Selection: one timeline t ∈ [0, 1] (linear in time), eased per layer; closing plays the same curves backwards.

/**
 * Axonometric pose of every card in the stack, fitted to the approved browse reference
 * (gpt-journal-browse.jpg): rotateX(69°) after rotateZ(27°), seen through a weak perspective.
 */
export const PLANE = { rx: 69, rz: 27, persp: 3000 }
/** Card box ratio (height / width) in the stack, and when it faces the viewer (16:9, like the reference). */
export const RATIO_BROWSE = 0.78
export const RATIO_FRONT = 0.5625

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** power3.out */
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3)

/** CSS-style cubic-bezier(x1, y1, x2, y2) easing (Newton + bisection on x). */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
    const bx = (u: number) => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3
    const by = (u: number) => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3
    const dx = (u: number) => 3 * x1 * (1 - u) ** 2 + 6 * (x2 - x1) * u * (1 - u) + 3 * (1 - x2) * u * u
    return (x: number) => {
        x = clamp01(x)
        if (x === 0 || x === 1) return x
        let u = x
        for (let i = 0; i < 6; i++) { const d = dx(u); if (Math.abs(d) < 1e-6) break; u = clamp01(u - (bx(u) - x) / d) }
        let lo = 0, hi = 1
        for (let i = 0; i < 20 && Math.abs(bx(u) - x) > 1e-5; i++) { if (bx(u) < x) lo = u; else hi = u; u = (lo + hi) / 2 }
        return by(u)
    }
}
/**
 * The selection curve: a soft start (the card lifts out of its slot during the first ~20 %), then a long
 * power3-like deceleration into the final pose, no overshoot. GPT's handoff suggested power3.out; pure
 * power3.out is already half-way at 20 % of the time, so this keeps its tail and softens the start.
 */
export const easeSelect = cubicBezier(0.45, 0.05, 0.2, 1)

/**
 * Per-layer eased progress with a small stagger (archive → card → type).
 * `swap` crossfades the upright stack caption into the front-facing type (early, while both still overlap).
 */
export function layers(t: number) {
    const bg = easeSelect(t / 0.9)
    const card = easeSelect((t - 0.03) / 0.92)
    const text = easeSelect((t - 0.07) / 0.93)
    const swap = clamp01((text - 0.08) / 0.32)
    const ui = clamp01((text - 0.62) / 0.38)
    return { bg, card, text, swap, ui }
}

/**
 * Frame-rate independent smoothing toward the scroll target.
 * tau ≈ catch-up / 4.6: 0.13 s → ~0.6 s to settle (desktop), 0.08 s → ~0.37 s (touch).
 */
export function smoothStep(display: number, target: number, dtSec: number, tau: number) {
    if (dtSec <= 0) return display
    const k = 1 - Math.exp(-dtSec / tau)
    const next = display + (target - display) * k
    return Math.abs(target - next) < 0.05 ? target : next
}

/** Index of the item whose centre is nearest to the reading line (viewport y = line); -1 when empty. */
export function activeIndex(centers: number[], display: number, line: number) {
    let best = -1
    let bestD = Infinity
    for (let i = 0; i < centers.length; i++) {
        const d = Math.abs(centers[i] - display - line)
        if (d < bestD) { bestD = d; best = i }
    }
    return best
}

/**
 * Screen-space corners of a W × H card box at the browse pose (orthographic approximation,
 * relative to the box centre), named by where they appear on screen.
 */
/**
 * How far a caption has turned to face the viewer (0 = along its card's edge, 1 = facing), from its
 * card's distance to the reading line. It follows the scroll position, so a card that stops a little
 * off the line leaves its caption part way round (Azuma 2026-12-21). `reach` is the distance at which
 * it has turned back fully (one card's pitch); an S-curve in between.
 */
export function faceAmount(distance: number, reach: number) {
    if (!(reach > 0)) return 0
    const k = clamp01(1 - Math.abs(distance) / reach)
    return k * k * (3 - 2 * k)
}

export function planeCorners(W: number, H: number, rx = PLANE.rx, rz = PLANE.rz) {
    const c = Math.cos((rz * Math.PI) / 180)
    const s = Math.sin((rz * Math.PI) / 180)
    const k = Math.cos((rx * Math.PI) / 180)
    const p = (x: number, y: number) => ({ x: x * c - y * s, y: k * (x * s + y * c) })
    return { top: p(-W / 2, -H / 2), right: p(W / 2, -H / 2), bottom: p(W / 2, H / 2), left: p(-W / 2, H / 2) }
}

/** Angle (deg) of the card's lower-right edge (bottom → right corner) on screen: the captions run along it. */
export function edgeAngle(rx = PLANE.rx, rz = PLANE.rz) {
    const { right, bottom } = planeCorners(1, RATIO_BROWSE, rx, rz)
    return (Math.atan2(right.y - bottom.y, right.x - bottom.x) * 180) / Math.PI
}

/** Card pose: centre on screen (cx, cy), box size (w, h), lift (z), rotation and perspective. */
export type CardPose = { cx: number; cy: number; w: number; h: number; z: number; rx: number; rz: number; persp: number }

export const mixCard = (a: CardPose, b: CardPose, t: number): CardPose => ({
    cx: lerp(a.cx, b.cx, t), cy: lerp(a.cy, b.cy, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t),
    z: lerp(a.z, b.z, t), rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t), persp: lerp(a.persp, b.persp, t),
})

/**
 * CSS for a card box laid out at (0, 0) with transform-origin at its centre.
 * Width / height go on the box itself; the transform moves the centre to (cx, cy) and turns the plane.
 */
export const cardTransform = (p: CardPose) =>
    `translate3d(${(p.cx - p.w / 2).toFixed(2)}px, ${(p.cy - p.h / 2).toFixed(2)}px, 0) perspective(${p.persp.toFixed(0)}px) translateZ(${p.z.toFixed(2)}px) rotateX(${p.rx.toFixed(3)}deg) rotateZ(${p.rz.toFixed(3)}deg)`

/**
 * Caption pose: bottom-left anchor on screen (x, y), the skew that lays the text along the card edge
 * (sk, deg; 0 = facing the viewer), a 3D swing (ry, deg), lift (z) and scale (s).
 */
export type CapPose = { x: number; y: number; z: number; sk: number; ry: number; s: number }

export const mixCap = (a: CapPose, b: CapPose, t: number): CapPose => ({
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
    sk: lerp(a.sk, b.sk, t), ry: lerp(a.ry, b.ry, t), s: lerp(a.s, b.s, t),
})

/**
 * CSS for a caption laid out at (0, 0) with transform-origin at its bottom-left. `h` = its layout height.
 * The caption carries its own perspective (around its anchor), so the card's plane and the type's plane
 * stay independent; at z = 0 and ry = 0 it is a pure 2D skew + scale (identical to the stack caption).
 */
export const capTransform = (c: CapPose, h: number) =>
    `translate3d(${c.x.toFixed(2)}px, ${(c.y - h).toFixed(2)}px, 0) perspective(1000px) translateZ(${c.z.toFixed(2)}px) rotateY(${c.ry.toFixed(3)}deg) skewY(${c.sk.toFixed(3)}deg) scale(${c.s.toFixed(4)})`

/** The browse card transform for the server HTML (the box keeps its layout position). */
export const cardBrowseCss = () => `perspective(${PLANE.persp}px) rotateX(${PLANE.rx}deg) rotateZ(${PLANE.rz}deg)`

/** Month key "2026 / 12" from an ISO date (UTC, like the old list). */
export function monthKey(iso: string | null | undefined) {
    if (!iso) return ""
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ""
    return `${d.getUTCFullYear()} / ${String(d.getUTCMonth() + 1).padStart(2, "0")}`
}

/** The connector's down part as a share of its full length (scaleY): it reaches at least the month's
 *  first card, follows the reading line `y` down through the month, and stops at the last card. */
export function wireScale(y0: number, yMin: number, yMax: number, y: number): number {
    const H = yMax - y0
    if (!(H > 0)) return 1
    const e = Math.min(yMax, Math.max(yMin, y))
    return clamp01((e - y0) / H)
}

/** How the moving card looks at k (0 = as in the stack, 1 = facing the viewer): the picture's
 *  margin (stack 5% / 4%), the corner marks and the shadow move between the two. */
export function frontFace(k: number) {
    const t = clamp01(k)
    return {
        inset: `${(5 * (1 - t)).toFixed(3)}% ${(4 * (1 - t)).toFixed(3)}%`,
        marks: (1 - t).toFixed(3),
        shadow: `0 ${(28 + 22 * t).toFixed(1)}px ${(42 + 48 * t).toFixed(1)}px ${(-18 - 12 * t).toFixed(1)}px var(--shadow), 0 2px 6px rgb(0 0 0 / ${(0.12 * t).toFixed(3)})`,
    }
}

