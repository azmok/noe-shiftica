import { describe, expect, it } from "vitest"
import { NOE_DUO, duoTable } from "../duotone"

const luma = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

describe("hero duotone", () => {
    it("keeps dark tones dark and light tones light in both themes (no inversion)", () => {
        for (const d of [NOE_DUO.light, NOE_DUO.dark]) {
            expect(luma(d.shadow)).toBeLessThan(luma(d.mid))
            expect(luma(d.mid)).toBeLessThan(luma(d.light))
        }
    })
    it("uses the lighter of paper and ink as the light end", () => {
        expect(duoTable("#37308E", "#000000", "#E3E3E3").light.map((v) => Math.round(v * 255))).toEqual([227, 227, 227])
        expect(duoTable("#37308E", "#FFFFFF", "#000000").light).toEqual([1, 1, 1])
    })
    it("matches poster-kit: shadow is the primary mixed 55% toward black", () => {
        expect(NOE_DUO.light.shadow.map((v) => +(v * 255).toFixed(2))).toEqual([24.75, 21.6, 63.9])
    })
})
