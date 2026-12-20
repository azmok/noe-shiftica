// Hero image as "アップロード画像のみ" (Editorial Studio / poster-kit plain-photo):
// the photo becomes grey, then three steps "deep primary → primary → light" replace its tones.
// The light end is always the lighter of paper and ink, so the photo never flips in dark mode
// (design-catalog plugins/poster-kit/poster.js duoFilter, fixed 2026-12-20).

export type Duo = { shadow: [number, number, number]; mid: [number, number, number]; light: [number, number, number] }

const rgb = (hex: string): [number, number, number] => {
    const v = hex.replace("#", "")
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255) as [number, number, number]
}
const luma = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

/** Table values for feComponentTransfer, per channel: [shadow, mid, light]. */
export function duoTable(primary: string, paper: string, ink: string): Duo {
    const p = rgb(primary)
    const a = rgb(paper)
    const b = rgb(ink)
    return {
        shadow: p.map((v) => v * 0.45) as [number, number, number], // mix(primary, black, .55)
        mid: p,
        light: luma(a) >= luma(b) ? a : b,
    }
}

/** indigo-yellow-duo (Color Studio preset, Azuma 2026-12-20). */
export const NOE_DUO = {
    light: duoTable("#37308E", "#FFFFFF", "#000000"),
    dark: duoTable("#37308E", "#000000", "#E3E3E3"),
}

export const tableValues = (d: Duo, ch: 0 | 1 | 2) => [d.shadow[ch], d.mid[ch], d.light[ch]].map((v) => v.toFixed(3)).join(" ")
