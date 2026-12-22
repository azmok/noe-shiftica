// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { liquid, prepare } from "../liquid"
import { fragment } from "../liquidShader"

// A WebGL2 stand-in that records calls: enough to check ownership and uniforms, not pixels.
type Call = [string, ...unknown[]]
let calls: Call[]
let contexts: number
let lost: boolean
let linked: boolean
let decode: () => Promise<void>

function fakeGl() {
    contexts++
    return new Proxy({} as Record<string, unknown>, {
        get(_, key: string) {
            if (/^[A-Z0-9_]+$/.test(key)) return key
            return (...args: unknown[]) => {
                calls.push([key, ...args])
                if (key === "getProgramParameter") return linked
                if (key === "isContextLost") return lost
                if (key === "getUniformLocation") return args[1]
                if (key === "getExtension") return { loseContext: () => calls.push(["loseContext"]) }
                if (/^create/.test(key)) return {}
            }
        },
    })
}
const pen = () =>
    new Proxy({} as Record<string, unknown>, {
        get: (_, key: string) => (key === "measureText" ? () => ({ actualBoundingBoxLeft: 0, actualBoundingBoxRight: 9, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 0, fontBoundingBoxAscent: 9 }) : key === "canvas" ? document.createElement("canvas") : () => {}),
        set: () => true,
    })

const count = (name: string) => calls.filter(([n]) => n === name).length
const last = (key: string) => calls.filter(([n, k]) => n === "uniform1f" && k === key).pop()?.[2]

beforeEach(() => {
    calls = []
    contexts = 0
    lost = false
    linked = true
    decode = () => Promise.resolve()
    vi.useFakeTimers()
    vi.stubGlobal("requestIdleCallback", undefined)
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((type: string) => (type === "webgl2" ? fakeGl() : pen())) as never)
    HTMLImageElement.prototype.decode = () => decode()
    document.body.innerHTML = '<article id="article-page"><p>text</p></article>'
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})
const start = () => liquid(document.querySelector<HTMLElement>("#article-page")!, "027", 300, 600, "026")

it("does nothing until idle, then hands the prepared lens over once", () => {
    const cancel = prepare()
    expect(contexts).toBe(0)
    vi.advanceTimersByTime(300)
    expect(contexts).toBe(1)
    const lens = start()!
    expect(contexts).toBe(1)
    cancel() // the source page unmounts mid-journey: the lens in use is not its to destroy
    expect(count("loseContext")).toBe(0)
    lens.dispose()
    lens.dispose()
    expect(count("loseContext")).toBe(1)
    expect(count("deleteTexture")).toBe(6)
    expect(count("deleteProgram")).toBe(1)
})

it("frees a prepared lens that was never used", () => {
    const cancel = prepare()
    vi.advanceTimersByTime(300)
    cancel()
    expect(count("loseContext")).toBe(1)
    prepare()() // left before idle: nothing is ever built
    vi.advanceTimersByTime(300)
    expect(contexts).toBe(1)
})

it("rebuilds when the prepared context was lost, and gives up when the program does not link", () => {
    prepare()
    vi.advanceTimersByTime(300)
    lost = true
    start()!.dispose()
    expect(contexts).toBe(2)
    linked = false
    expect(start()).toBeNull()
    expect(count("loseContext")).toBe(3)
})

it.each([
    ["load", 3],
    ["fail", 0],
])("plays with flat plates and takes the real ones when they %s", async (mode, extra) => {
    if (mode === "fail") decode = () => Promise.reject(new Error("offline"))
    const lens = start()!
    const before = count("texImage2D")
    lens.draw(1000)
    await vi.advanceTimersByTimeAsync(0)
    expect(count("texImage2D") - before).toBe(extra)
    lens.draw(4400)
    expect(count("drawArrays")).toBe(2)
    lens.dispose()
})

it("keeps the inner motion on its own clock", () => {
    const lens = start()!
    lens.draw(2780, 6000)
    expect(last("t")).toBe(2.78)
    expect(last("flow")).toBe(6)
    lens.dispose()
})

it("has no striped reflection under the lens (B.01.1)", () => {
    expect(fragment).not.toMatch(/26\.\*p\.x\+77\.\*p\.y/)
    // The number plane, bubbles and dye in the held lens run on flow, not on the held clock.
    expect(fragment).toContain("float rollT=flow-2.65;")
})
