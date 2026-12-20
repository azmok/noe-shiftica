import { describe, expect, it } from "vitest"
import { duoTable } from "@/plugins/chapterReader/duotone"
import { bakeDuo, canReadPixels, duoFromLuma, lumaOf } from "../duoBake"

const DUO = duoTable("#37308E", "#FBFAFF", "#111111")
const to255 = (v: number) => Math.round(v * 255)

describe("bakeDuo", () => {
    it("maps black to the shadow, white to the light end, mid grey to the primary", () => {
        const px = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 128, 128, 128, 128, 7])
        bakeDuo(px, DUO)
        expect([px[0], px[1], px[2]]).toEqual(DUO.shadow.map(to255))
        expect([px[4], px[5], px[6]]).toEqual(DUO.light.map(to255))
        // 128/255 is a hair past the middle of the table: within 2 of the primary.
        DUO.mid.map(to255).forEach((v, i) => expect(Math.abs(px[8 + i] - v)).toBeLessThanOrEqual(2))
    })
    it("keeps alpha and greys colours by luminance (green is brighter than blue)", () => {
        const px = new Uint8ClampedArray([0, 255, 0, 200, 0, 0, 255, 50])
        bakeDuo(px, DUO)
        expect(px[3]).toBe(200)
        expect(px[7]).toBe(50)
        expect(px[4 + 0] + px[4 + 1] + px[4 + 2]).toBeLessThan(px[0] + px[1] + px[2])
    })
    it("leaves an empty buffer alone", () => {
        expect(bakeDuo(new Uint8ClampedArray(0), DUO).length).toBe(0)
    })
})

describe("lumaOf + duoFromLuma", () => {
    it("gives the same colours as bakeDuo (opaque pictures)", () => {
        const src = new Uint8ClampedArray([12, 200, 99, 255, 255, 0, 0, 255, 0, 0, 0, 255, 250, 250, 250, 255])
        const a = bakeDuo(new Uint8ClampedArray(src), DUO)
        const b = duoFromLuma(lumaOf(src), DUO)
        expect(Array.from(b)).toEqual(Array.from(a))
    })
    it("handles nothing", () => {
        expect(lumaOf(new Uint8ClampedArray(0)).length).toBe(0)
        expect(duoFromLuma(new Uint8Array(0), DUO).length).toBe(0)
    })
})

describe("canReadPixels", () => {
    const o = "https://noe-shiftica.com"
    it("allows the same origin and the storage hosts with open CORS", () => {
        expect(canReadPixels("/media/a.png", o)).toBe(true)
        expect(canReadPixels("https://firebasestorage.googleapis.com/v0/b/x/o/a.png?alt=media", o)).toBe(true)
        expect(canReadPixels("https://storage.googleapis.com/x/a.png", o)).toBe(true)
    })
    it("refuses other hosts and junk", () => {
        expect(canReadPixels("https://example.com/a.png", o)).toBe(false)
        expect(canReadPixels("http://[bad", o)).toBe(false)
    })
})
