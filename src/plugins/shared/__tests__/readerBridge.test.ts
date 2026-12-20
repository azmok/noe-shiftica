import { describe, it, expect } from "vitest"
import { isToFrame, isToReader, whereShown } from "../readerBridge"

describe("readerBridge messages", () => {
    it("knows the frame's follow message", () => {
        expect(isToReader({ jw: "follow", href: "/blog/next" })).toBe(true)
        expect(isToReader({ jw: "follow" })).toBe(false)
        expect(isToReader({ jw: "goto", href: "/blog/next", back: true })).toBe(false)
        expect(isToReader(null)).toBe(false)
        expect(isToReader("follow")).toBe(false)
    })
    it("knows the list's goto message", () => {
        expect(isToFrame({ jw: "goto", href: "/blog/a", back: true })).toBe(true)
        expect(isToFrame({ jw: "goto", href: "/blog/a", back: false })).toBe(true)
        expect(isToFrame({ jw: "goto", href: "/blog/a" })).toBe(false)
        expect(isToFrame({ jw: "follow", href: "/blog/a" })).toBe(false)
        expect(isToFrame(undefined)).toBe(false)
    })
    it("is a page of its own outside a browser", () => {
        expect(whereShown()).toBe("top")
    })
})
