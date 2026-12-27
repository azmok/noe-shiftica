// @vitest-environment happy-dom
import { expect, it, vi } from "vitest"
import { beforeRouter } from "../popGate"

const pop = () => window.dispatchEvent(new PopStateEvent("popstate", { state: null }))

it("asks the leading handler first, and nobody after one that keeps the event", () => {
    const calls: string[] = []
    let keep = false
    const a = beforeRouter(() => { calls.push("wave") })
    const b = beforeRouter(() => { calls.push("reader"); return keep }, true)
    pop()
    expect(calls).toEqual(["reader", "wave"])
    keep = true
    calls.length = 0
    pop()
    expect(calls).toEqual(["reader"])
    a()
    b()
})

it("asks nobody who has left", () => {
    const f = vi.fn()
    beforeRouter(f)()
    pop()
    expect(f).not.toHaveBeenCalled()
})
