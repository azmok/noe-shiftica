import { describe, it, expect } from "vitest"
import { formatDate, pickImage, fromPayloadDoc, tagsOf, tagCountsOf } from "../format"

describe("formatDate", () => {
    it("formats an ISO date as YYYY.MM.DD", () => expect(formatDate("2026-12-20T03:00:00.000Z")).toBe("2026.12.20"))
    it("is empty for missing or broken input", () => {
        expect(formatDate(null)).toBe("")
        expect(formatDate(undefined)).toBe("")
        expect(formatDate("")).toBe("")
        expect(formatDate("not a date")).toBe("")
    })
})

describe("pickImage", () => {
    const base = { id: 1, title: "t", slug: "s" }
    it("prefers the pre-made medium size (CDN)", () =>
        expect(pickImage({ ...base, heroUrl: "h", heroMediumUrl: "hm", coverMediumUrl: "cm" })).toEqual({ url: "hm", pre: true }))
    it("uses the large size for the featured post", () =>
        expect(pickImage({ ...base, heroLargeUrl: "hl", heroMediumUrl: "hm" }, true)).toEqual({ url: "hl", pre: true }))
    it("falls back to the cover, then to the original", () => {
        expect(pickImage({ ...base, coverMediumUrl: "cm" })).toEqual({ url: "cm", pre: true })
        expect(pickImage({ ...base, coverUrl: "c" })).toEqual({ url: "c", pre: false })
    })
    it("is null without any picture", () => expect(pickImage(base)).toBeNull())
})

describe("fromPayloadDoc / tagsOf", () => {
    it("maps a depth-1 doc and tolerates ids instead of objects", () => {
        const doc = { id: 3, title: "T", slug: "s", publishedAt: "2026-01-01", heroImage: { url: "u", sizes: { medium: { url: "m" } } }, coverImage: 7 }
        expect(fromPayloadDoc(doc)).toMatchObject({ id: 3, heroUrl: "u", heroMediumUrl: "m", heroLargeUrl: null, coverUrl: null, description: null })
    })
    it("collects distinct, sorted string tags and skips junk", () => {
        const docs = [{ customMetaData: { tags: ["b", "a", "", 5] } }, { customMetaData: { tags: ["a", "c"] } }, { customMetaData: null }, {}]
        expect(tagsOf(docs)).toEqual(["a", "b", "c"])
    })
    it("is empty for no docs", () => expect(tagsOf([])).toEqual([]))
})

describe("tagCountsOf", () => {
    it("counts each tag once per doc, most used first, then by name", () => {
        const docs = [
            { customMetaData: { tags: ["AI", "Gemini", "AI"] } },
            { customMetaData: { tags: ["AI", " ", 3] } },
            { customMetaData: { tags: ["Blog"] } },
            { customMetaData: null },
            {},
        ]
        expect(tagCountsOf(docs)).toEqual([{ name: "AI", count: 2 }, { name: "Blog", count: 1 }, { name: "Gemini", count: 1 }])
    })
    it("is empty for no docs", () => expect(tagCountsOf([])).toEqual([]))
})
