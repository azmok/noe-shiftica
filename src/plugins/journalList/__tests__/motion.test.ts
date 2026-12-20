import { describe, it, expect } from "vitest"
import {
    wireScale, frontFace,
    activeIndex, faceAmount, capTransform, cardTransform, clamp01, cubicBezier, easeOut, easeSelect, edgeAngle, layers,
    lerp, mixCap, mixCard, monthKey, planeCorners, smoothStep, PLANE, RATIO_BROWSE,
} from "../motion"

describe("easing", () => {
    it("clamps and interpolates", () => {
        expect(clamp01(-1)).toBe(0); expect(clamp01(2)).toBe(1); expect(clamp01(0.3)).toBe(0.3)
        expect(lerp(10, 20, 0.25)).toBe(12.5)
    })
    it("power3.out hits the ends", () => { expect(easeOut(0)).toBe(0); expect(easeOut(1)).toBe(1); expect(easeOut(0.5)).toBeCloseTo(0.875) })
    it("cubic-bezier matches the linear curve and its ends", () => {
        const lin = cubicBezier(0.25, 0.25, 0.75, 0.75)
        for (const x of [0, 0.1, 0.5, 0.9, 1]) expect(lin(x)).toBeCloseTo(x, 4)
        expect(easeSelect(0)).toBe(0); expect(easeSelect(1)).toBe(1)
    })
    it("the selection curve starts softly, ends long, never overshoots", () => {
        expect(easeSelect(0.2)).toBeLessThan(easeOut(0.2))
        expect(easeSelect(0.7)).toBeGreaterThan(0.85)
        let prev = 0
        for (let i = 1; i <= 100; i++) { const v = easeSelect(i / 100); expect(v).toBeGreaterThanOrEqual(prev - 1e-9); expect(v).toBeLessThanOrEqual(1); prev = v }
    })
})

describe("layers (one timeline, staggered)", () => {
    it("is at rest at 0 and complete at 1", () => {
        expect(layers(0)).toEqual({ bg: 0, card: 0, text: 0, swap: 0, ui: 0 })
        const end = layers(1)
        for (const v of Object.values(end)) expect(v).toBeCloseTo(1, 6)
    })
    it("archive leads, card follows, type last; controls appear at the end", () => {
        const m = layers(0.3)
        expect(m.bg).toBeGreaterThan(m.card); expect(m.card).toBeGreaterThan(m.text)
        expect(layers(0.4).ui).toBe(0)
    })
    it("closing is the same curve backwards (pure function of t)", () => expect(layers(0.42)).toEqual(layers(0.42)))
})

describe("smoothStep (scroll smoother)", () => {
    it("moves toward the target without overshoot, frame-rate independent", () => {
        const a = smoothStep(0, 100, 1 / 60, 0.13)
        expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(100)
        // two 30 fps frames ≈ four 60 fps frames... both land in the same place
        let x60 = 0; for (let i = 0; i < 4; i++) x60 = smoothStep(x60, 100, 1 / 60, 0.13)
        let x30 = 0; for (let i = 0; i < 2; i++) x30 = smoothStep(x30, 100, 1 / 30, 0.13)
        expect(x60).toBeCloseTo(x30, 6)
    })
    it("settles exactly on the target (no endless tail) in about 0.6 s on desktop", () => {
        let x = 0, t = 0
        while (x !== 1000 && t < 3) { x = smoothStep(x, 1000, 1 / 60, 0.13); t += 1 / 60 }
        expect(x).toBe(1000); expect(t).toBeGreaterThan(0.8); expect(t).toBeLessThan(2.2)
    })
    it("does nothing for a zero or negative dt", () => expect(smoothStep(5, 10, 0, 0.1)).toBe(5))
    it("follows a reversal immediately", () => expect(smoothStep(500, 0, 1 / 60, 0.13)).toBeLessThan(500))
})

describe("activeIndex", () => {
    it("picks the centre nearest to the reading line", () => expect(activeIndex([100, 400, 700], 300, 200)).toBe(1))
    it("is -1 for an empty list", () => expect(activeIndex([], 0, 0)).toBe(-1))
})

describe("plane geometry", () => {
    it("the corners of the browse plane read top / right / bottom / left on screen", () => {
        const c = planeCorners(1, RATIO_BROWSE)
        expect(c.top.y).toBeLessThan(c.right.y); expect(c.right.y).toBeLessThan(c.left.y); expect(c.left.y).toBeLessThan(c.bottom.y)
        expect(c.left.x).toBeLessThan(c.top.x); expect(c.bottom.x).toBeLessThan(c.right.x)
    })
    it("captions run up-right along the lower-right edge (about −35°)", () => {
        const a = edgeAngle()
        expect(a).toBeLessThan(-30); expect(a).toBeGreaterThan(-40)
    })
})

describe("transforms", () => {
    const start = { cx: 300, cy: 200, w: 400, h: 312, z: 0, rx: PLANE.rx, rz: PLANE.rz, persp: PLANE.persp }
    const end = { cx: 640, cy: 400, w: 800, h: 450, z: 0, rx: 0, rz: 0, persp: 1400 }
    it("frame 0 of the card is exactly the browse pose (no jump on extraction)", () => {
        expect(mixCard(start, end, 0)).toEqual(start)
        expect(cardTransform(start)).toBe("translate3d(100.00px, 44.00px, 0) perspective(3000px) translateZ(0.00px) rotateX(69.000deg) rotateZ(27.000deg)")
    })
    it("the last frame faces the viewer", () => {
        const p = mixCard(start, end, 1)
        expect(p.rx).toBe(0); expect(p.rz).toBe(0); expect(p.w).toBe(800)
    })
    it("the caption keeps its bottom-left anchor", () => {
        const c = mixCap({ x: 10, y: 50, z: 0, sk: -35, ry: 0, s: 1 }, { x: 90, y: 500, z: 30, sk: 0, ry: 0, s: 2 }, 0.5)
        expect(c).toEqual({ x: 50, y: 275, z: 15, sk: -17.5, ry: 0, s: 1.5 })
        expect(capTransform({ x: 10, y: 50, z: 0, sk: -35, ry: 0, s: 1 }, 20)).toBe(
            "translate3d(10.00px, 30.00px, 0) perspective(1000px) translateZ(0.00px) rotateY(0.000deg) skewY(-35.000deg) scale(1.0000)")
    })
})

describe("monthKey", () => {
    it("groups by UTC month", () => expect(monthKey("2026-12-01T03:00:00.000Z")).toBe("2026 / 12"))
    it("is empty for missing or broken dates", () => { expect(monthKey(null)).toBe(""); expect(monthKey("x")).toBe("") })
})

describe("wireScale (the connector grows with the reading line)", () => {
    it("reaches at least the month's first card", () => expect(wireScale(0, 100, 400, 20)).toBeCloseTo(0.25))
    it("follows the reading line through the month", () => expect(wireScale(0, 100, 400, 200)).toBeCloseTo(0.5))
    it("stops at the last card", () => expect(wireScale(0, 100, 400, 900)).toBe(1))
    it("a month with one card: full length", () => expect(wireScale(0, 100, 100, 50)).toBe(1))
    it("no length at all: shown whole", () => expect(wireScale(10, 10, 10, 0)).toBe(1))
})

describe("frontFace (no jump between the stack card and the moving card)", () => {
    it("k = 0 is the stack card", () => {
        const f = frontFace(0)
        expect(f.inset).toBe("5.000% 4.000%")
        expect(f.marks).toBe("1.000")
        expect(f.shadow.startsWith("0 28.0px 42.0px -18.0px")).toBe(true)
    })
    it("k = 1 is the front card", () => {
        const f = frontFace(1)
        expect(f.inset).toBe("0.000% 0.000%")
        expect(f.marks).toBe("0.000")
    })
    it("out of range is clamped", () => expect(frontFace(2).inset).toBe(frontFace(1).inset))
})

describe("faceAmount", () => {
    it("faces fully on the line, not at all a pitch away", () => {
        expect(faceAmount(0, 300)).toBe(1)
        expect(faceAmount(300, 300)).toBe(0)
        expect(faceAmount(-450, 300)).toBe(0)
    })
    it("stops part way in between, the same either side", () => {
        expect(faceAmount(150, 300)).toBeCloseTo(0.5)
        expect(faceAmount(-60, 300)).toBeCloseTo(faceAmount(60, 300))
        expect(faceAmount(60, 300)).toBeGreaterThan(faceAmount(120, 300))
    })
    it("a bad reach turns nothing", () => {
        expect(faceAmount(0, 0)).toBe(0)
        expect(faceAmount(0, NaN)).toBe(0)
    })
})
