// Experimental looks for the Layered Journal (Azuma 2026-12-20, "試験的"): the cards as fluid,
// waving sheets whose waves calm down when the card faces the viewer, and a noisy, moving ruler.
// Pure string builders (deterministic: the same output on the server and in the browser).

/** Small seeded PRNG (mulberry32). */
export function rng(seed: number) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/** Points per card edge: every outline below has 4 × SEG points. */
export const SEG = 24

/**
 * The card's outline as a CSS polygon, walking round the box (top → right → bottom → left).
 * `wave(edge, u)` gives how far (in % of the box) the edge is pulled in at position u ∈ [0, 1).
 */
export function outline(wave: (edge: number, u: number) => number, seg = SEG) {
    const pts: string[] = []
    const f = (v: number) => `${v.toFixed(2)}%`
    for (let e = 0; e < 4; e++) {
        for (let k = 0; k < seg; k++) {
            const u = k / seg
            const d = wave(e, u)
            const along = u * 100
            if (e === 0) pts.push(`${f(along)} ${f(d)}`)
            else if (e === 1) pts.push(`${f(100 - d)} ${f(along)}`)
            else if (e === 2) pts.push(`${f(100 - along)} ${f(100 - d)}`)
            else pts.push(`${f(d)} ${f(100 - along)}`)
        }
    }
    return `polygon(${pts.join(", ")})`
}

/** How strongly the cards wave (% of the box): a card in the stack, and the one that faces the viewer. */
export const AMP = 5.5
export const AMP_FOCUS = 1.3

/** Each card's own waves: per edge, two travelling sine waves with their own phases and speeds. */
export type Fluid = { p: number[][]; c: number[] }
export function fluidSeed(seed: number): Fluid {
    const r = rng(seed)
    return {
        p: Array.from({ length: 4 }, () => [r() * Math.PI * 2, r() * Math.PI * 2, 0.8 + r() * 0.7, 0.35 + r() * 0.3, 0.25 + r() * 0.25]),
        c: Array.from({ length: 4 }, () => 0.7 + r() * 0.6),
    }
}

/**
 * The card's fluid outline at time `t` (seconds of its own clock) and amplitude `amp` (%):
 * soft travelling waves along each edge, and rounder corners that breathe with them. Always inside
 * the box (0–100 %), and 0 amplitude gives the straight card.
 */
export function fluidOutline(fl: Fluid, t: number, amp: number, seg = SEG) {
    if (amp <= 0.01) return outline(() => 0, seg)
    return outline((e, u) => {
        const [p1, p2, k, w1, w2] = fl.p[e]
        const wave = 0.5 + 0.3 * Math.sin(Math.PI * 2 * u * k + p1 + t * w1 * Math.PI * 2) + 0.2 * Math.sin(Math.PI * 2 * u * 2.2 - p2 - t * w2 * Math.PI * 2)
        // Corners: pulled in more, so the sheet reads as a soft, liquid shape rather than a cut box.
        const a = Math.max(0, 1 - u / 0.14), b = Math.max(0, 1 - (1 - u) / 0.14)
        const corner = fl.c[e] * (a * a + b * b) * (0.8 + 0.2 * Math.sin(t * 0.9 + p1))
        return Math.min(48, Math.max(0, amp * (wave + corner)))
    }, seg)
}

/**
 * A strip of uneven ruler ticks (SVG data URL): `n` ticks over `h` px, random length, weight and
 * strength. Two strips of different heights drift past each other, so the ruler never repeats.
 */
export function noiseStrip(seed: number, h: number, n: number, color: string) {
    const r = rng(seed)
    let rects = ""
    for (let i = 0; i < n; i++) {
        const y = (r() * h).toFixed(1)
        const w = (2 + r() * r() * 18).toFixed(1)
        const t = r() < 0.15 ? 1.5 : 1
        const o = (0.25 + r() * 0.75).toFixed(2)
        rects += `<rect x="0" y="${y}" width="${w}" height="${t}" fill="${color}" opacity="${o}"/>`
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="${h}">${rects}</svg>`
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
