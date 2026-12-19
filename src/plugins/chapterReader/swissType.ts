// Editorial Studio's type scale (design-catalog apps/article-editor swiss-type.js, "balanced",
// measure 35em), ported as a pure function. Body size and line pitch are not fixed values: they
// follow the screen width (390 → 14.5/24, 820 → 16/28, 1280 → 16.75/30, 1440 → 18/32).
// The reader has one column and no side rail, so the text box is the page's inner width.

export interface SwissType {
    /** body font size (px) */
    fs: number
    /** letter spacing (em) */
    ls: number
    /** line pitch B (px); b = B / 2 is the unit for every vertical space */
    L: number
    q: number
    /** h2 / h3 line heights (multiples of b) */
    h2: number
    h3: number
}

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))

/** Inner width of the page frame: min(1200px, 100% − 2 × max(20px, 4vw)). */
export const innerWidth = (vw: number) => Math.min(1200, vw - 2 * Math.max(20, vw * 0.04))

export function swissType(vw: number, available = innerWidth(vw)): SwissType {
    const A = Math.min(560, Math.max(0, available))
    const t = clamp((A - 280) / 280)
    const desk = clamp((vw - 1200) / 240)
    const fs = Math.round(4 * (14 + 2 * t + 2 * desk)) / 4
    const ls = 0.01 * clamp((A - 350) / 210)
    const L = 2 * Math.round((22 + 6 * t + 4 * desk) / 2)
    const q = L / 2
    return {
        fs,
        ls,
        L,
        q,
        h2: Math.max(Math.ceil(36 / q), Math.round(42 / q)) * q,
        h3: Math.max(Math.ceil(24 / q), Math.round(28 / q)) * q,
    }
}

/** CSS custom properties for the reader root. */
export function swissTypeVars(v: SwissType): Record<string, string> {
    return {
        "--fs": `${v.fs}px`,
        "--B": `${v.L}px`,
        "--b": `${v.q}px`,
        "--ls": `${v.ls.toFixed(4)}em`,
        "--h2-line": `${v.h2}px`,
        "--h3-line": `${v.h3}px`,
    }
}
