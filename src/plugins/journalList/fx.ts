// Experimental looks for the Layered Journal (Azuma 2026-12-20, "試験的"): the cards as unsteady,
// slightly wavy sheets that settle into a clean card when focused, and a noisy, moving ruler.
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

/** Points per card edge: every polygon below has 4 × SEG points, so they interpolate smoothly. */
export const SEG = 8

/**
 * The card's outline as a CSS polygon, walking round the box (top → right → bottom → left).
 * `wave(edge, u)` gives how far (in % of the box) the edge is pulled in at position u ∈ [0, 1).
 */
export function outline(wave: (edge: number, u: number) => number) {
    const pts: string[] = []
    const f = (v: number) => `${v.toFixed(2)}%`
    for (let e = 0; e < 4; e++) {
        for (let k = 0; k < SEG; k++) {
            const u = k / SEG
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

/** The straight card (focus): the same points pushed well outside the box, so nothing is cut (its
 *  shadow included) once the wave has opened out. */
export const RECT = outline(() => -30)

/** One wavy pose: two soft sine waves per edge with random phases, pulled in by up to `amp` %. */
export function wavyPose(seed: number, amp = 3.2) {
    const r = rng(seed)
    const ph = Array.from({ length: 4 }, () => [r() * Math.PI * 2, r() * Math.PI * 2, 0.6 + r() * 0.8])
    return outline((e, u) => {
        const [p1, p2, k] = ph[e]
        const w = 0.5 + 0.32 * Math.sin(Math.PI * 2 * u * k + p1) + 0.18 * Math.sin(Math.PI * 2 * u * 2.3 + p2)
        return Math.max(0, amp * w)
    })
}

/** Keyframes for a few wobble variants (the cards pick one each, with their own delay). */
export const WOBBLES = 3
export function wobbleCss() {
    let css = ""
    for (let v = 0; v < WOBBLES; v++) {
        const poses = [0, 1, 2, 3].map((k) => wavyPose(1000 * (v + 1) + k * 17))
        css += `@keyframes lj-wob-${v}{0%,100%{clip-path:${poses[0]}}25%{clip-path:${poses[1]}}50%{clip-path:${poses[2]}}75%{clip-path:${poses[3]}}}`
    }
    css += `.lj{--lj-rect:${RECT}}`
    return css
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
