// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest"
import { abort, arrive, backPosition, beginPull, busy } from "../controller"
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
    beginPull(link, "Next")!.commit(navigate)
    expect(navigate).toHaveBeenCalledOnce()
    expect(beginPull(link, "Next")).toBeNull()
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
    expect(backPosition("/blog/027")).toBe(0)
    expect(busy()).toBe(false)
    if (mode !== "unavailable") expect(dispose).toHaveBeenCalledOnce()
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
