import { describe, expect, it } from "vitest"
import { armed, commitDistance, intent, pullProgress, shouldCommit, startsAwayFromEdge, velocity } from "../gesture"
import {
    endAt,
    frameAt,
    grow,
    moveStartAt,
    PACE,
    pathOf,
    pointAt,
    pullPath,
    pullPeak,
    strandAt,
    strandOrder,
    strandsLit,
    TIMING,
    unwound,
    unwindFront,
    wavePoints,
    type Geometry,
} from "../wave"
import { claimGesture, gestureTakenBy, releaseGesture } from "../../shared/gestureOwner"
import { liquidTime } from "../liquid"

describe("gesture rules", () => {
    it("claims only a clearly horizontal leftward move after 10px", () => {
        expect(intent(-6, 0)).toBe("pending")
        expect(intent(-12, 2)).toBe("claim")
        expect(intent(-12, 9)).toBe("release") // 12 < 1.5 × 9
        expect(intent(15, 0)).toBe("release") // rightward = not ours (previous page in the reader)
        expect(intent(0, 14)).toBe("release") // vertical scroll
        expect(intent(0, 0)).toBe("pending") // empty input
    })

    it("commits at min(22vw, 120px) or a deliberate flick", () => {
        expect(commitDistance(390)).toBeCloseTo(85.8)
        expect(commitDistance(1440)).toBe(120)
        expect(shouldCommit(-86, 0, 390)).toBe(true)
        expect(shouldCommit(-80, -0.2, 390)).toBe(false)
        expect(shouldCommit(-45, -0.8, 1440)).toBe(true) // fast flick after 40px
        expect(shouldCommit(-30, -2, 1440)).toBe(false) // too short even if fast
        expect(shouldCommit(-119, 0, 1440)).toBe(false)
        expect(shouldCommit(0, 0, 1440)).toBe(false)
        expect(shouldCommit(50, 1, 1440)).toBe(false)
    })

    it("pull progress is clamped and zero for rightward moves", () => {
        expect(pullProgress(10, 1440)).toBe(0)
        expect(pullProgress(-60, 1440)).toBe(0.5)
        expect(pullProgress(-1000, 1440)).toBe(1.25)
    })

    it("keeps the browser's edge strips", () => {
        expect(startsAwayFromEdge(27, 390)).toBe(false)
        expect(startsAwayFromEdge(29, 390)).toBe(true)
        expect(startsAwayFromEdge(390 - 20, 390)).toBe(false)
    })

    it("full text: arms only at the end, with the next link on screen", () => {
        const base = { lastChapter: true, pageMode: false, next: { top: 600, bottom: 690 }, endBottom: 840, viewportH: 844 }
        expect(armed(base)).toBe(true)
        expect(armed({ ...base, endBottom: 844 + 24 })).toBe(true)
        expect(armed({ ...base, endBottom: 844 + 25 })).toBe(false)
        expect(armed({ ...base, lastChapter: false })).toBe(false)
        expect(armed({ ...base, next: null })).toBe(false) // newest article: list link only
        expect(armed({ ...base, next: { top: -4, bottom: 80 } })).toBe(false)
    })

    it("page by page: arms anywhere on the last page, the next link far below", () => {
        const top = { lastChapter: true, pageMode: true, next: { top: 3000, bottom: 3090 }, endBottom: 3300, viewportH: 844 }
        expect(armed(top)).toBe(true)
        expect(armed({ ...top, lastChapter: false })).toBe(false)
        expect(armed({ ...top, next: null })).toBe(false)
    })

    it("measures velocity over the last ~80ms", () => {
        expect(velocity([])).toBe(0)
        expect(velocity([[0, 100]])).toBe(0)
        expect(velocity([[0, 100], [50, 50], [100, 0]])).toBeCloseTo(-1)
    })

    it("lets one plugin own a gesture at a time", () => {
        expect(claimGesture("wave")).toBe(true)
        expect(claimGesture("reader")).toBe(false)
        expect(gestureTakenBy("reader")).toBe(true)
        expect(gestureTakenBy("wave")).toBe(false)
        releaseGesture("reader") // not the holder: no effect
        expect(gestureTakenBy("reader")).toBe(true)
        releaseGesture("wave")
        expect(gestureTakenBy("reader")).toBe(false)
    })
})

describe("wave geometry", () => {
    it("is flat at both screen sides and twists once", () => {
        for (const s of [-1, 0, 1]) {
            expect(Math.abs(strandAt(0, s).h)).toBeLessThan(1e-6)
            expect(Math.abs(strandAt(1, s).h)).toBeLessThan(1e-6)
        }
        // Broad left crest above the line, right crest above, crossing between.
        expect(strandAt(0.3, 0).h).toBeGreaterThan(0.5)
        expect(strandAt(0.72, 0).h).toBeGreaterThan(0.5)
        // The ribbon turns over: strand +1 is above the centre on the left, below it on the right.
        expect(strandAt(0.3, 1).h).toBeGreaterThan(strandAt(0.3, -1).h)
        expect(strandAt(0.72, 1).h).toBeLessThan(strandAt(0.72, -1).h)
    })

    it("lights 7 strands first, spread across the ribbon, then 30", () => {
        const order = strandOrder()
        expect(order).toHaveLength(30)
        expect(new Set(order).size).toBe(30)
        expect(order.slice(0, 7)).toEqual([0, 5, 10, 15, 19, 24, 29])
        expect(strandsLit(0)).toBe(7)
        expect(strandsLit(TIMING.growEnd)).toBe(30)
    })

    it("peaks near 420ms and unwinds from the left behind the pulse", () => {
        expect(grow(TIMING.growStart)).toBe(0)
        expect(grow(TIMING.peak)).toBeCloseTo(1)
        expect(unwound(0.1, unwindFront(TIMING.unwindEnd))).toBe(0)
        expect(unwound(0.9, unwindFront(TIMING.unwindStart))).toBe(1)
        const mid = unwindFront(600)
        expect(unwound(Math.max(0, mid - 0.3), mid)).toBe(0)
        expect(unwound(Math.min(1, mid + 0.1), mid)).toBe(1)
    })

    it("draws a full-width strand and collapses it to one line when unwound", () => {
        const rule = { x0: 0, x1: 1000, y: 500 }
        const up = wavePoints(rule, 0, 100, -1)
        expect(up[0]).toEqual([0, 500])
        expect(up[up.length - 1][0]).toBeCloseTo(1000)
        expect(Math.min(...up.map((p) => p[1]))).toBeLessThan(420)
        const flat = wavePoints(rule, 0.7, 100, 2)
        expect(flat.every((p) => p[1] === 500)).toBe(true)
        expect(pathOf(flat).startsWith("M0 500L")).toBe(true)
        expect(pointAt(flat, 0.5)[0]).toBeCloseTo(500)
        expect(pathOf([])).toBe("")
    })

    it("bows the pull inside the column", () => {
        const rule = { x0: 700, x1: 1000, y: 700 }
        const rest = pullPeak(rule, 0, 900)
        expect(rest.y).toBe(700)
        const pulled = pullPeak(rule, 1, 900)
        expect(pulled.y).toBeLessThan(700)
        expect(pulled.x).toBeGreaterThan(700)
        expect(pulled.x).toBeLessThan(1000)
        expect(pullPath(rule, pulled, 1)).toMatch(/^M700 700C/)
    })
})

describe("timeline", () => {
    const g = (readyAt: number | null): Geometry => ({
        from: { x0: 700, x1: 1000, y: 700 },
        wave: { x0: 0, x1: 1440, y: 504 },
        to: readyAt == null ? null : { x0: 170, x1: 1270, y: 140 },
        readyAt,
    })

    it("dims the page by 190ms and moves at most 10px", () => {
        const f = frameAt(TIMING.dimEnd, g(100))
        expect(f.paper).toBeCloseTo(1)
        expect(f.drift).toBeCloseTo(10)
        expect(frameAt(0, g(100)).paper).toBe(0)
        expect(frameAt(0, g(100)).rule).toEqual({ x0: 700, x1: 1000, y: 700 })
    })

    it("moves the single rule to the headline and reveals from 570ms", () => {
        expect(moveStartAt(100)).toBe(TIMING.moveStart)
        const f = frameAt(TIMING.moveStart + TIMING.moveDur, g(100))
        expect(f.rule.y).toBeCloseTo(140)
        expect(f.rule.x0).toBeCloseTo(170)
        expect(frameAt(569, g(100)).reveal).toBeLessThan(0)
        expect(frameAt(570, g(100)).reveal).toBe(0)
        expect(frameAt(570 + TIMING.paperOut, g(100)).paper).toBeCloseTo(0)
        expect(endAt(100)).toBe(570 + TIMING.reveal + TIMING.heroDelay)
        expect(frameAt(endAt(100), g(100)).done).toBe(true)
        expect(frameAt(endAt(100) - 1, g(100)).done).toBe(false)
    })

    it("holds one line with a pulse on a slow route, never a second wave", () => {
        const f = frameAt(2000, g(null))
        expect(f.holding).toBe(true)
        expect(f.done).toBe(false)
        expect(f.strands).toBe(0)
        expect(f.paper).toBe(1)
        expect(f.rule.y).toBe(504)
        expect(f.pulseOpacity).toBeGreaterThan(0.3)
        // Ready late: the move starts then, not at 520.
        expect(moveStartAt(2000)).toBe(2000)
        expect(frameAt(2000 + TIMING.moveDur, g(2000)).rule.y).toBeCloseTo(140)
        expect(frameAt(2000, g(2000)).reveal).toBeLessThan(0)
    })
})

describe("pace (half speed, Azuma 2026-12-21)", () => {
    it("plays the whole journey slower than the design timeline", () => {
        expect(PACE).toBeGreaterThanOrEqual(1.8)
        expect(PACE).toBeLessThanOrEqual(2.2)
        // Straight route: from release to the settled headline, about two seconds.
        const g: Geometry = { from: { x0: 0, x1: 300, y: 600 }, wave: { x0: 0, x1: 390, y: 470 }, to: { x0: 20, x1: 370, y: 140 }, readyAt: 200 }
        const real = endAt(moveStartAt(g.readyAt)!) * PACE
        expect(real).toBeGreaterThan(1800)
        expect(real).toBeLessThan(2600)
    })
    it("holds the number and plays the full exit when the destination is late", () => {
        expect(liquidTime(480, null)).toBe(480)
        expect(liquidTime(5300, null)).toBe(2780)
        expect(liquidTime(5300, 5300)).toBe(2780)
        expect(liquidTime(5550, 5300)).toBe(3030)
        expect(liquidTime(6300, 5300)).toBe(3780)
        expect(liquidTime(1520, 340)).toBe(1520)
    })
})

it("uses the same curve for the shorter comparison and finishes after a hold",()=>{
    expect(liquidTime(3600,0,3600)).toBe(4500)
    expect(liquidTime(7020,5300)).toBe(4500)
    expect(liquidTime(4430,200)).toBe(4430)
})
