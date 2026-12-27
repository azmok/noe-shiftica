// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import type { ListHost } from "../reading"

type Mod = typeof import("../reading")
let m: Mod
let cleanups: (() => void)[] = []
let router: ReturnType<typeof vi.fn<(href: string) => void>>
let vts: { finish: () => void; skipped: boolean }[] = []
const HTML = document.documentElement
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))

function transitions(on: boolean) {
    vts = []
    const d = document as unknown as Record<string, unknown>
    if (!on) { delete d.startViewTransition; return }
    d.startViewTransition = (update: () => unknown) => {
        let finish = () => {}
        const finished = new Promise<void>((r) => { finish = r })
        const vt = { finish, skipped: false }
        vts.push(vt)
        const updateCallbackDone = Promise.resolve().then(update).then(() => undefined)
        return { finished, ready: updateCallbackDone, updateCallbackDone, skipTransition() { vt.skipped = true; finish() } }
    }
}

function setup() {
    document.body.innerHTML = `<div id="box"><div class="lj"><div class="card"><i id="pic"></i></div><b id="title"></b></div></div>`
    const box = document.getElementById("box")!
    const pic = document.getElementById("pic")!
    const host: ListHost = {
        path: "/blog",
        push: vi.fn(),
        parts: () => ({ pic, title: document.getElementById("title") }),
        close: vi.fn(), home: vi.fn(), drop: vi.fn(), reveal: vi.fn(), fallback: vi.fn(),
        root: () => box,
    }
    m.listBox(box)
    cleanups.push(m.registerList(host))
    return { host, box }
}
/** What the router does on a push: the address, then the article in the slot. */
function arrive(path: string) {
    const el = document.createElement("div")
    el.innerHTML = `<main id="article-page"><h1 class="cr-title">t</h1><div class="cr" data-cr-at="0"></div></main>`
    document.body.append(el)
    const bye = m.articleMounted(path, el)
    return { el, leave: () => { el.remove(); bye() } }
}
const pop = (path: string, more: object = {}) => {
    history.replaceState({ n: 1 }, "", path)
    window.dispatchEvent(Object.assign(new PopStateEvent("popstate", { state: { n: 1 } }), more))
}

beforeEach(async () => {
    vi.resetModules()
    m = await import("../reading")
    history.replaceState(null, "", "/blog")
    router = vi.fn<(href: string) => void>()
    transitions(true)
})
afterEach(() => {
    cleanups.forEach((f) => f())
    cleanups = []
    sessionStorage.clear()
    window.scrollTo(0, 0)
})

async function read() {
    const s = setup()
    await tick()
    window.scrollTo(0, 670)
    expect(m.openArticle("/blog/a", router)).toBe(true)
    expect(m.articleComing()).toBe(true)
    await tick(130)
    history.replaceState(null, "", "/blog/a")
    const a = arrive("/blog/a")
    await tick(40)
    vts[0]?.finish()
    await tick()
    return { ...s, a }
}

it("opens over the mounted list with one push, however often the card is tapped", async () => {
    const { box, a } = await read()
    m.openArticle("/blog/a", router)
    expect(router).toHaveBeenCalledTimes(1)
    expect(m.readingPhase()).toBe("reading")
    expect(box.isConnected && box.inert).toBe(true)
    expect(box.getAttribute(m.LIST_ATTR)).toBe("under")
    expect(a.el.hasAttribute(m.STAGED_ATTR)).toBe(false)
    expect(m.listUnder()).toBe("/blog")
})

it("goes back to the same place: the router is told once, inside the transition", async () => {
    const { host, box, a } = await read()
    const next = vi.fn(() => a.leave())
    window.addEventListener("popstate", next)
    pop("/blog")
    expect(next).not.toHaveBeenCalled()
    await tick(20)
    expect(next).toHaveBeenCalledTimes(1)
    expect(vts).toHaveLength(2)
    expect(host.close).not.toHaveBeenCalled() // the card lies down once the picture is back in it
    vts[1].finish()
    await tick()
    expect(host.close).toHaveBeenCalledTimes(1)
    expect(window.scrollY).toBe(670)
    expect(box.inert).toBe(false)
    expect(HTML.hasAttribute(m.READING)).toBe(false)
    window.removeEventListener("popstate", next)
})

it("adds no motion of its own to the browser's swipe back", async () => {
    const { host, a } = await read()
    const next = vi.fn(() => a.leave())
    window.addEventListener("popstate", next)
    pop("/blog", { hasUAVisualTransition: true })
    await tick()
    expect(next).toHaveBeenCalledTimes(1)
    expect(vts).toHaveLength(1)
    expect(host.close).toHaveBeenCalledTimes(1)
    window.removeEventListener("popstate", next)
})

it("swaps at once in a browser without View Transitions", async () => {
    transitions(false)
    const { host, a } = await read()
    expect(m.readingPhase()).toBe("reading")
    const next = vi.fn(() => a.leave())
    window.addEventListener("popstate", next)
    pop("/blog")
    await tick()
    expect(next).toHaveBeenCalledTimes(1)
    expect(host.close).toHaveBeenCalledTimes(1)
    expect(window.scrollY).toBe(670)
    window.removeEventListener("popstate", next)
})

it("Back while the article is still on its way in leaves the list as it was", async () => {
    const { host, box } = setup()
    await tick()
    m.openArticle("/blog/a", router)
    await tick(130)
    history.replaceState(null, "", "/blog/a")
    const a = arrive("/blog/a")
    expect(a.el.hasAttribute(m.STAGED_ATTR)).toBe(true)
    pop("/blog")
    a.leave()
    await tick(40)
    expect(vts).toHaveLength(0)
    expect(m.readingPhase()).toBe("list")
    expect(box.getAttribute(m.LIST_ATTR)).toBe("")
    expect(host.close).toHaveBeenCalledTimes(1)
})

it("keeps the list put away when the next article takes the place of this one", async () => {
    const { host, a } = await read()
    a.leave()
    arrive("/blog/b")
    await tick()
    expect(m.readingPhase()).toBe("reading")
    expect(m.listUnder()).toBe("/blog")
    expect(host.close).not.toHaveBeenCalled()
})

it("takes a tap on a link to the list as going back to it, not as another list", async () => {
    const { a, host } = await read()
    const back = vi.spyOn(history, "back").mockImplementation(() => {})
    const link = document.createElement("a")
    link.href = "/blog"
    a.el.append(link)
    link.click()
    expect(back.mock.calls.length + vi.mocked(host.push).mock.calls.length).toBe(1)
    expect(router).toHaveBeenCalledTimes(1)
    back.mockRestore()
})

it("leaves nothing on the page when the list goes", async () => {
    const { box } = await read()
    cleanups.splice(0).forEach((f) => f())
    expect(HTML.hasAttribute(m.READING)).toBe(false)
    expect(HTML.hasAttribute(m.VT_ATTR)).toBe(false)
    expect(box.inert).toBe(false)
})

it("says at once that the article is coming, and asks the router after that is on screen", async () => {
    setup()
    await tick()
    const told = vi.fn(() => m.articleComing())
    cleanups.push(m.subscribeReading(told))
    m.openArticle("/blog/a", router)
    expect(told).toHaveReturnedWith(true)
    expect(router).not.toHaveBeenCalled()
    await tick(130)
    expect(router).toHaveBeenCalledTimes(1)
})

it("holds back work that can wait until the article is in place", async () => {
    setup()
    await tick()
    m.openArticle("/blog/a", router)
    const later = vi.fn()
    void m.articleSettled().then(later)
    await tick(130)
    history.replaceState(null, "", "/blog/a")
    arrive("/blog/a")
    await tick(40)
    expect(m.readingPhase()).toBe("entering")
    expect(later).not.toHaveBeenCalled()
    vts[0].finish()
    await tick()
    expect(later).toHaveBeenCalledTimes(1)
})
