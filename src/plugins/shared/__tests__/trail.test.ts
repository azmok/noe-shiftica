// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { landed, landedOnList, leaveTrail, markEnd, overshoot, previous, readTrail, stepTrail, writeTrail } from "../trail"

let go: ReturnType<typeof vi.spyOn>
beforeEach(() => {
    sessionStorage.clear()
    go = vi.spyOn(history, "go").mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())
const abc = () => {
    stepTrail("/blog/a", "/blog/b", "/blog")
    stepTrail("/blog/b", "/blog/c/", "/blog")
}

it("counts how far a Back went too far", () => {
    const t = { base: "/blog", paths: ["/blog/a", "/blog/b", "/blog/c"], at: 2 }
    expect(overshoot(t, "/blog/b")).toBe(0)
    expect(overshoot(t, "/blog/a")).toBe(1)
    expect(overshoot(t, "/blog")).toBe(2)
    expect(overshoot(t, "/about")).toBe(0)
    expect(overshoot({ ...t, at: 0 }, "/blog")).toBe(0)
    expect(overshoot({ ...t, base: null }, "/blog")).toBe(0)
})

it("a right Back is left alone, one article at a time to the list", () => {
    abc()
    expect(landed("/blog/b", true)).toBe(false)
    expect(landed("/blog/a", true)).toBe(false)
    expect(landed("/blog", true)).toBe(false)
    expect(go).not.toHaveBeenCalled()
})

it("a Back that skipped to the list goes on to the previous article", () => {
    abc()
    leaveTrail()
    expect(landedOnList("/blog", true)).toBe(true)
    expect(go).toHaveBeenCalledWith(2)
    expect(landed("/blog/b", true)).toBe(false)
    expect(readTrail()?.at).toBe(1)
})

it("a link to the list, or a list opened much later, ends the trail", () => {
    abc()
    leaveTrail()
    expect(landedOnList("/blog", false)).toBe(false)
    expect(readTrail()).toBeNull()
    abc()
    leaveTrail(Date.now() - 60000)
    expect(landedOnList("/blog", true)).toBe(false)
    expect(go).not.toHaveBeenCalled()
})

it("another article by a link starts over, and going back never loops", () => {
    abc()
    landed("/blog/x", false)
    expect(readTrail()).toBeNull()
    abc()
    for (let i = 0; i < 9; i++) landed("/blog", true)
    expect(go).toHaveBeenCalledTimes(5)
    writeTrail(null)
    expect(landed("", true)).toBe(false)
    sessionStorage.setItem("jw-trail-v1", "{broken")
    expect(readTrail()).toBeNull()
})

it("a list drawn in passing keeps the trail; a second skip straight after still goes on", () => {
    abc()
    landed("/blog", true)
    landed("/blog/b", true)
    landedOnList("/blog", false)
    expect(readTrail()?.at).toBe(1)
    leaveTrail()
    landedOnList("/blog", true)
    expect(go).toHaveBeenLastCalledWith(1)
})

it("the list after the newest article is not the list before the first one", () => {
    abc()
    stepTrail("/blog/c", "/blog", "/blog")
    markEnd()
    expect(landedOnList("/blog", false)).toBe(false) // arrived
    expect(readTrail()?.at).toBe(3)
    history.replaceState(null, "")
    leaveTrail()
    expect(landedOnList("/blog", true)).toBe(true) // Back skipped to the first one
    expect(go).toHaveBeenLastCalledWith(3)
    expect(landed("/blog/c", true)).toBe(false)
    markEnd()
    expect(landed("/blog", true)).toBe(false) // Forward again
    expect(readTrail()?.at).toBe(3)
    history.replaceState(null, "")
})

it("knows the article before only when this one was reached from it", () => {
    expect(previous("/blog/b")).toBeNull()
    abc()
    expect(previous("/blog/c")).toBe("/blog/b")
    expect(previous("/blog/b")).toBeNull()
    landed("/blog/b", true)
    expect(previous("/blog/b/")).toBe("/blog/a")
    landed("/blog/a", true)
    expect(previous("/blog/a")).toBeNull()
})
