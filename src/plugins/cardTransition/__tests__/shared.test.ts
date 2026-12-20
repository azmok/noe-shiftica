import { describe, expect, it } from "vitest"
import { ARTICLE_SCRIPT } from "../articleScript"
import { arrivedFromCard, BACK_TTL, OPEN_TTL, parseHand, pathOf, returnedFromArticle, type Hand } from "../shared"

const now = 1_800_000_000_000
const hand: Hand = { list: "/blog", to: "/blog/a-post", slug: "a-post", at: now - 5_000 }

describe("cardTransition hand-over", () => {
    it("reads only a complete record", () => {
        expect(parseHand(JSON.stringify(hand))).toEqual(hand)
        expect(parseHand("")).toBeNull()
        expect(parseHand(null)).toBeNull()
        expect(parseHand("{bad")).toBeNull()
        expect(parseHand(JSON.stringify({ list: "/blog" }))).toBeNull()
    })

    it("compares paths, not whole URLs", () => {
        expect(pathOf("https://noe-shiftica.com/blog/a-post/?x=1#h")).toBe("/blog/a-post")
        expect(pathOf("/blog")).toBe("/blog")
        expect(pathOf("/")).toBe("/")
        expect(pathOf("")).toBeNull()
    })

    it("morphs into the article only from that list's open card", () => {
        expect(arrivedFromCard(hand, "https://noe-shiftica.com/blog/a-post", "https://noe-shiftica.com/blog", now)).toBe(true)
        expect(arrivedFromCard(hand, "https://noe-shiftica.com/blog/a-post", null, now)).toBe(true)
        expect(arrivedFromCard(hand, "https://noe-shiftica.com/blog/other", "https://noe-shiftica.com/blog", now)).toBe(false)
        expect(arrivedFromCard(hand, "https://noe-shiftica.com/blog/a-post", "https://noe-shiftica.com/dev", now)).toBe(false)
        expect(arrivedFromCard({ ...hand, at: now - OPEN_TTL - 1 }, "/blog/a-post", "/blog", now)).toBe(false)
        expect(arrivedFromCard(null, "/blog/a-post", "/blog", now)).toBe(false)
    })

    it("morphs back only right after the article said so", () => {
        expect(returnedFromArticle({ ...hand, back: now - 200 }, "https://noe-shiftica.com/blog", now)).toBe(true)
        expect(returnedFromArticle(hand, "/blog", now)).toBe(false)
        expect(returnedFromArticle({ ...hand, back: now - BACK_TTL - 1 }, "/blog", now)).toBe(false)
        expect(returnedFromArticle({ ...hand, back: now - 200 }, "/dev", now)).toBe(false)
    })

    it("ships the article script as valid JavaScript with the shared key", () => {
        expect(() => new Function(ARTICLE_SCRIPT)).not.toThrow()
        expect(ARTICLE_SCRIPT).toContain('"lj-vt-v1"')
    })
})

describe("the picture hand-over", () => {
    it("reads only a usable copy", async () => {
        const { parsePic } = await import("../shared")
        expect(parsePic(JSON.stringify({ slug: "a", src: "data:image/jpeg;base64,AAA", baked: true }))).toEqual({ slug: "a", src: "data:image/jpeg;base64,AAA", baked: true })
        expect(parsePic(JSON.stringify({ slug: "a", src: "" }))).toBeNull()
        expect(parsePic("nope")).toBeNull()
    })

    it("refuses a picture URL that would break out of the CSS string", () => {
        const m = ARTICLE_SCRIPT.match(/\/\["[^\]]*\]\//)
        expect(m).not.toBeNull()
        const re = new Function(`return ${m![0]}`)() as RegExp
        expect(re.test('x")}body{display:none')).toBe(true)
        expect(re.test("a\\b")).toBe(true)
        expect(re.test("a\nb")).toBe(true)
        expect(re.test("data:image/jpeg;base64,/9j/4AAQ+=")).toBe(false)
    })
})
