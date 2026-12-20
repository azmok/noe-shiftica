import { describe, expect, it } from "vitest"
import { fitBox, snapGap } from "../editorialLayout"

// Editorial Studio at 1280px: wrap 1177.6 wide from x 51.2, 12 columns, gap 28, prose from column 4, text 35em of 16.75px.
const gl = 51.2
const gw = 1177.6
const step = (gw - 11 * 28) / 12 + 28
const proseLeft = gl + 3 * step
const base = { tw: 586.25, proseLeft, gridLeft: gl, gridWidth: gw, cols: 12, gap: 28 }

describe("fitBox (the Article Editor's media width)", () => {
    it("PC: 62% of the screen, right edge snapped to the nearest column edge (as measured in the studio: 775px)", () => {
        const { w, x } = fitBox({ ...base, target: 1280 * 0.62, L: proseLeft, R: gl + gw })
        expect(Math.floor(w)).toBe(775)
        expect(x).toBe(0)
    })
    it("never narrower than the text", () => {
        expect(fitBox({ ...base, target: 300, L: proseLeft, R: gl + gw })).toEqual({ w: 586.25, x: 0 })
    })
    it("phone: a box wider than the column moves left to stay inside the range", () => {
        // 390px: one column 350 wide from x 20, text fills it; target 62% (241) < text → the text width.
        const phone = { tw: 350, proseLeft: 20, gridLeft: 20, gridWidth: 350, cols: 4, gap: 16 }
        expect(fitBox({ ...phone, target: 350, L: 20, R: 370 })).toEqual({ w: 350, x: 0 })
        // a range wider than the text on the left side: the box shifts left, not past L
        const r = fitBox({ ...phone, proseLeft: 100, target: 500, L: 0, R: 390 })
        expect(r.w).toBe(390)
        expect(r.x).toBe(-100)
    })
})

describe("snapGap (headings on the half-line grid)", () => {
    it("moves a top down onto the next multiple of the pitch", () => {
        expect(snapGap(20, 15)).toBe(10)
        expect(snapGap(31, 15)).toBe(14)
    })
    it("leaves tops already on the grid (within half a pixel)", () => {
        expect(snapGap(30, 15)).toBe(0)
        expect(snapGap(30.4, 15)).toBe(0)
        expect(snapGap(44.6, 15)).toBe(0)
    })
    it("ignores a missing pitch", () => {
        expect(snapGap(20, 0)).toBe(0)
        expect(snapGap(20, Number.NaN)).toBe(0)
    })
})
