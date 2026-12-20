import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const store = new Map<string, string>()
beforeEach(() => {
    store.clear()
    vi.resetModules()
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
    vi.stubGlobal("window", new EventTarget())
})
afterEach(() => vi.unstubAllGlobals())

describe("smooth scroll switch", () => {
    it("is on by default, and keeps the choice", async () => {
        const m = await import("../smoothScroll")
        expect(m.smoothScrollOn()).toBe(true)
        m.setSmoothScroll(false)
        expect(m.smoothScrollOn()).toBe(false)
        expect(store.get(m.SMOOTH_SCROLL_KEY)).toBe("off")
        m.setSmoothScroll(true)
        expect(m.smoothScrollOn()).toBe(true)
        expect(store.has(m.SMOOTH_SCROLL_KEY)).toBe(false)
    })
    it("is offered only while the list is mounted, and tells subscribers", async () => {
        const m = await import("../smoothScroll")
        const cb = vi.fn()
        const off = m.subscribeSmoothScroll(cb)
        expect(m.smoothScrollOffered()).toBe(false)
        const withdraw = m.offerSmoothScroll()
        expect(m.smoothScrollOffered()).toBe(true)
        withdraw()
        withdraw() // twice is harmless
        expect(m.smoothScrollOffered()).toBe(false)
        m.setSmoothScroll(false)
        expect(cb).toHaveBeenCalledTimes(3)
        off()
        m.setSmoothScroll(true)
        expect(cb).toHaveBeenCalledTimes(3)
    })
    it("stays on when storage is blocked", async () => {
        vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked") }, setItem: () => { throw new Error("blocked") }, removeItem: () => { throw new Error("blocked") } })
        const m = await import("../smoothScroll")
        expect(m.smoothScrollOn()).toBe(true)
        expect(() => m.setSmoothScroll(false)).not.toThrow()
    })
})
