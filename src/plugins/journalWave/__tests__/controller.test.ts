// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest"
import { abort, arrive, beginPull, busy, linkWay, placeOf, type Journey } from "../controller"
import { liquid } from "../liquid"

vi.mock("../liquid", async (original) => ({
    ...(await original<typeof import("../liquid")>()),
    liquid: vi.fn(),
}))

afterEach(() => {
    abort()
    document.body.replaceChildren()
    sessionStorage.clear()
    vi.restoreAllMocks()
})

function start() {
    document.body.innerHTML = '<article id="article-page"><a href="/blog/027">Next</a></article>'
    const link = document.querySelector("a")!
    const navigate = vi.fn()
    beginPull(linkWay(link, "Next"))!.commit(navigate)
    expect(navigate).toHaveBeenCalledOnce()
    expect(beginPull(linkWay(link, "Next"))).toBeNull()
    return link.parentElement!
}

it.each(["unavailable", "lost", "exception"])("lands at top when WebGL is %s", (mode) => {
    const canvas = document.createElement("canvas")
    const dispose = vi.fn()
    vi.mocked(liquid).mockReturnValueOnce(
        mode === "unavailable"
            ? null
            : {
                  canvas,
                  still: document.createElement("canvas"),
                  caption: document.createElement("div"),
                  dispose,
                  reduce: vi.fn(),
                  destination: vi.fn(),
                  draw() {
                      if (mode === "exception") throw new Error("draw failed")
                  },
              },
    )
    const scroll = vi.spyOn(window, "scrollTo")
    const root = start()
    if (mode === "lost") canvas.dispatchEvent(new Event("webglcontextlost"))
    expect(document.querySelector(".jw-overlay")).toBeNull()
    arrive("/blog/027", root)
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }))
    expect(placeOf("/blog/027")?.y).toBe(0)
    expect(busy()).toBe(false)
    if (mode !== "unavailable") expect(dispose).toHaveBeenCalledOnce()
})

it("keeps the lens moving while the route is slow, resumes without a jump and lands once", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout"] })
    const draws: [number, number][] = []
    const dispose = vi.fn(),
        destination = vi.fn()
    vi.mocked(liquid).mockReturnValueOnce({
        canvas: document.createElement("canvas"),
        still: document.createElement("canvas"),
        caption: document.createElement("div"),
        dispose,
        reduce: vi.fn(),
        destination,
        draw: (ms, fluid = ms) => void draws.push([ms, fluid]),
    })
    const root = start()
    vi.advanceTimersByTime(6000)
    const held = draws.filter(([ms]) => ms === 2780)
    expect(held.length).toBeGreaterThan(100)
    expect(held.at(-1)![1] - held[0][1]).toBeGreaterThan(3000)
    arrive("/blog/027", root)
    vi.advanceTimersByTime(17)
    // Out of sight behind Safari's toolbars too, until the lens lets the page through.
    expect(root.hasAttribute("data-jw-under")).toBe(true)
    vi.advanceTimersByTime(300)
    expect(root.hasAttribute("data-jw-under")).toBe(false)
    vi.advanceTimersByTime(2683)
    draws.slice(1).forEach(([ms, fluid], i) => {
        expect(ms - draws[i][0]).toBeGreaterThanOrEqual(0)
        expect(ms - draws[i][0]).toBeLessThan(40)
        expect(fluid - draws[i][1]).toBeLessThan(40)
    })
    expect(destination).toHaveBeenCalledOnce()
    expect(dispose).toHaveBeenCalledOnce()
    expect(busy()).toBe(false)
    expect(document.querySelector(".jw-overlay")).toBeNull()
    const touch = new Event("touchmove", { cancelable: true })
    window.dispatchEvent(touch)
    expect(touch.defaultPrevented).toBe(false)
    vi.useRealTimers()
})

it("does not take over navigation after Back", () => {
    vi.mocked(liquid).mockReturnValueOnce(null)
    const scroll = vi.spyOn(window, "scrollTo")
    const root = start()
    window.dispatchEvent(new Event("popstate"))
    arrive("/blog/027", root)
    expect(scroll).not.toHaveBeenCalled()
    expect(busy()).toBe(false)
})

it("shows the next article again when the journey is cut short", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout"] })
    vi.mocked(liquid).mockReturnValueOnce({
        canvas: document.createElement("canvas"),
        still: document.createElement("canvas"),
        caption: document.createElement("div"),
        dispose: vi.fn(),
        reduce: vi.fn(),
        destination: vi.fn(),
        draw: vi.fn(),
    })
    const root = start()
    arrive("/blog/027", root)
    vi.advanceTimersByTime(100)
    expect(root.hasAttribute("data-jw-under")).toBe(true)
    window.dispatchEvent(new Event("popstate"))
    expect(root.hasAttribute("data-jw-under")).toBe(false)
    vi.useRealTimers()
})

const lens = () => ({
    canvas: document.createElement("canvas"),
    still: document.createElement("canvas"),
    caption: document.createElement("div"),
    dispose: vi.fn(),
    reduce: vi.fn(),
    destination: vi.fn(),
    draw: vi.fn(),
})
const fake = () => vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout"] })
const go = (way: Partial<Journey>) => {
    document.body.innerHTML = '<article id="article-page"><div class="cr"></div></article>'
    const source = document.querySelector<HTMLElement>("#article-page")!
    const navigate = vi.fn()
    beginPull({ kind: "next", href: "/blog/026", label: "026", at: () => ({ x: 0, y: 0 }), source, ...way })!.commit(navigate)
    return { navigate, root: source.querySelector<HTMLElement>(".cr")! }
}

it("goes back to where the article was left, with its own Back not stopping it", () => {
    fake()
    vi.mocked(liquid).mockReturnValueOnce(lens())
    sessionStorage.setItem("jw-places-v1", JSON.stringify({ "/blog/026": { y: 1234 } }))
    const kept = sessionStorage.getItem("jw-places-v1")
    history.replaceState(null, "", "/blog/027")
    const { navigate, root } = go({ kind: "back" })
    window.dispatchEvent(new Event("popstate")) // a #heading of the same article
    expect(navigate).toHaveBeenCalledTimes(2)
    history.replaceState(null, "", "/blog/026")
    const scroll = vi.spyOn(window, "scrollTo")
    arrive("/blog/026", root) // the router draws it inside the same popstate, before we hear of it
    window.dispatchEvent(new Event("popstate"))
    expect(busy()).toBe(true)
    expect(scroll).toHaveBeenLastCalledWith(expect.objectContaining({ top: 1234 }))
    vi.advanceTimersByTime(9000)
    expect(busy()).toBe(false)
    expect(sessionStorage.getItem("jw-places-v1")).toBe(kept)
    vi.useRealTimers()
})

it("ends on the list it was opened from: its own Back does not stop it, and the entry is not an end", () => {
    fake()
    const made = lens()
    vi.mocked(liquid).mockReturnValueOnce(made)
    go({ kind: "list", href: "/blog", returns: true })
    history.replaceState(null, "", "/blog")
    window.dispatchEvent(new Event("popstate"))
    expect(busy()).toBe(true)
    const list = document.createElement("div")
    document.body.append(list)
    arrive("/blog", list)
    expect(history.state?.jwEnd).toBeUndefined()
    vi.advanceTimersByTime(9000)
    expect(made.destination).toHaveBeenCalledWith(list)
    expect(list.hasAttribute("data-jw-under")).toBe(false)
    expect(busy()).toBe(false)
    vi.useRealTimers()
})

it("ends on a list it went on to, and marks that entry", () => {
    fake()
    vi.mocked(liquid).mockReturnValueOnce(lens())
    go({ kind: "list", href: "/blog" })
    const list = document.createElement("div")
    document.body.append(list)
    arrive("/blog", list)
    expect(history.state?.jwEnd).toBe(true)
    history.replaceState(null, "", "/blog")
    vi.advanceTimersByTime(9000)
    expect(busy()).toBe(false)
    vi.useRealTimers()
})
