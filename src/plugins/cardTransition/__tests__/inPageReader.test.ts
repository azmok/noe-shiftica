// @vitest-environment happy-dom
// @vitest-environment-options {"url":"https://noe-shiftica.com/blog"}
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest"
import { InPageReader, MOVE_WAIT, linkAction, watchAction } from "../inPageReader"

const ARTICLE = "https://noe-shiftica.com/blog/some-post"
const LIST = "https://noe-shiftica.com/blog"

describe("linkAction (links inside the in-page article)", () => {
    it("stays for links within the article itself", () => {
        expect(linkAction("#all", ARTICLE, LIST)).toBe("stay")
        expect(linkAction("/blog/some-post#chapter-2", ARTICLE, LIST)).toBe("stay")
        expect(linkAction("/blog/some-post/", ARTICLE, LIST)).toBe("stay")
    })
    it("goes back for the list it came from", () => {
        expect(linkAction("/blog", ARTICLE, LIST)).toBe("back")
        expect(linkAction("https://noe-shiftica.com/blog/", ARTICLE, LIST)).toBe("back")
        expect(linkAction("/blog/tag/ai", ARTICLE, "https://noe-shiftica.com/blog/tag/ai")).toBe("back")
    })
    it("leaves for anywhere else", () => {
        expect(linkAction("/blog/other-post", ARTICLE, LIST)).toBe("leave")
        expect(linkAction("/blog/tag/ai", ARTICLE, LIST)).toBe("leave")
        expect(linkAction("/dev", ARTICLE, LIST)).toBe("leave")
        expect(linkAction("https://example.com/x", ARTICLE, LIST)).toBe("leave")
        expect(linkAction("/blog?page=2", ARTICLE, LIST)).toBe("leave")
        expect(linkAction("/blog#top", ARTICLE, LIST)).toBe("leave") // a place on the list page: a real visit
    })
    it("leaves non-web links to the browser", () => {
        expect(linkAction("mailto:a@b.c", ARTICLE, LIST)).toBe("native")
        expect(linkAction("javascript:void 0", ARTICLE, LIST)).toBe("native")
        expect(linkAction("", ARTICLE, LIST)).toBe("native")
        expect(linkAction(null, ARTICLE, LIST)).toBe("native")
    })
})

describe("watchAction (the watch over the frame)", () => {
    const leaving = new Set(["/blog/some-post"])
    it("waits for the next article while the frame still shows the one it leaves", () => {
        expect(watchAction(ARTICLE, "https://noe-shiftica.com/blog/next", leaving, false)).toBe("wait")
        expect(watchAction(ARTICLE, "https://noe-shiftica.com/blog/next", leaving, true)).toBe("reload")
    })
    it("leaves the tab for anywhere else, moving or not", () => {
        expect(watchAction("https://noe-shiftica.com/dev", ARTICLE, new Set(), true)).toBe("leave")
        expect(watchAction("https://noe-shiftica.com/dev", ARTICLE, leaving, false)).toBe("leave")
        expect(watchAction("https://noe-shiftica.com/blog/some-post/", ARTICLE, leaving, false)).toBe("same")
    })
})

describe("moving on inside the frame (the router changes its URL late)", () => {
    const at = (path: string) => new URL(path, location.origin).href
    let now = 0
    let frameAt = ""
    let assign: ReturnType<typeof vi.fn>
    let replace: ReturnType<typeof vi.fn>
    let reader: InPageReader
    // The parts of the reader this is about, without a real frame load.
    type Inner = { stage: string; frameHref: () => string; frame: HTMLIFrameElement; frameNavigated: () => void; onMessage: (e: unknown) => void; onPop: (e: unknown) => void }
    let inner: Inner
    const follow = (path: string) => inner.onMessage({ source: inner.frame.contentWindow, origin: location.origin, data: { jw: "follow", href: at(path) } })
    const pop = (path: string) => { history.replaceState(null, "", path); inner.onPop(new Event("popstate")) }

    beforeEach(() => {
        now = 1000
        history.replaceState(null, "", "/blog")
        vi.spyOn(performance, "now").mockImplementation(() => now)
        assign = vi.spyOn(location, "assign").mockImplementation(() => {}) as never
        replace = vi.spyOn(location, "replace").mockImplementation(() => {}) as never
        vi.spyOn(document.body, "appendChild").mockImplementation((n) => n) // the frame never loads
        reader = new InPageReader("/blog/a", { parts: () => ({ pic: null, title: null }), returned: () => {} })
        inner = reader as unknown as Inner
        Object.defineProperty(inner.frame, "contentWindow", { value: { postMessage: vi.fn() } })
        inner.frame.getAnimations = () => [] // not in happy-dom
        inner.frameHref = () => frameAt
        inner.stage = "shown"
        frameAt = at("/blog/a")
    })
    afterEach(() => { reader.dispose(); vi.restoreAllMocks() })

    it("keeps the tab while the next article loads, then watches again", () => {
        follow("/blog/b")
        now += 9000
        inner.frameNavigated()
        expect(assign).not.toHaveBeenCalled()
        frameAt = at("/blog/b")
        inner.frameNavigated()
        expect(assign).not.toHaveBeenCalled()
        frameAt = at("/blog/a") // by itself, after it had arrived
        inner.frameNavigated()
        expect(assign).toHaveBeenCalledWith(at("/blog/a"))
    })
    it("keeps the tab on Back, and on Back then Forward before the frame has moved", () => {
        follow("/blog/b"); frameAt = at("/blog/b"); inner.frameNavigated()
        pop("/blog/a"); inner.frameNavigated()
        pop("/blog/b"); frameAt = at("/blog/a"); inner.frameNavigated()
        expect(assign).not.toHaveBeenCalled()
    })
    it("goes to the article in the address bar if the frame never gets there", () => {
        follow("/blog/b")
        now += MOVE_WAIT + 1
        inner.frameNavigated()
        expect(replace).toHaveBeenCalledWith(at("/blog/b"))
        expect(assign).not.toHaveBeenCalled()
    })
    it("still takes the tab to a third page while moving", () => {
        follow("/blog/b"); frameAt = at("/dev"); inner.frameNavigated()
        expect(assign).toHaveBeenCalledWith(at("/dev"))
    })
    it("goes on to the previous article when the browser's Back skipped to the list", () => {
        const go = vi.spyOn(history, "go").mockImplementation(() => {})
        follow("/blog/b"); frameAt = at("/blog/b"); inner.frameNavigated()
        follow("/blog/c"); frameAt = at("/blog/c"); inner.frameNavigated()
        pop("/blog")
        expect(go).toHaveBeenLastCalledWith(2)
        expect(inner.stage).toBe("shown")
        pop("/blog/b"); frameAt = at("/blog/b"); inner.frameNavigated()
        pop("/blog/a"); frameAt = at("/blog/a"); inner.frameNavigated()
        expect(go).toHaveBeenCalledOnce()
        pop("/blog")
        expect(inner.stage).not.toBe("shown")
    })
    it("does not put the list's Next screen into an article's entry", () => {
        const next = vi.spyOn(history, "pushState") // Next's patched one copies the list's screen
        const own = vi.spyOn(History.prototype, "pushState")
        follow("/blog/b")
        expect(own).toHaveBeenCalledWith(0, "", at("/blog/b"))
        expect(next.mock.calls.every(([state]) => state === 0)).toBe(true)
    })
})
