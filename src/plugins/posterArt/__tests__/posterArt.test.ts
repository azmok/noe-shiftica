import { describe, expect, it } from "vitest"
import { POSTER_TYPES, hashSlug, posterArtFor, posterArtMap, posterTypeFor } from "../index"

describe("posterArt", () => {
    it("picks a stable type per slug", () => {
        expect(posterTypeFor("abc")).toBe(posterTypeFor("abc"))
        expect(POSTER_TYPES).toContain(posterTypeFor("developer-tech-blog-launch"))
        expect(hashSlug("")).toBe(0x811c9dc5)
    })
    it("spreads slugs over several types", () => {
        const seen = new Set(Array.from({ length: 40 }, (_, i) => posterTypeFor(`post-${i}`)))
        expect(seen.size).toBeGreaterThan(3)
    })
    it("renders an SVG data URL", async () => {
        const url = await posterArtFor("gemini-conversation-philosophy-of-beauty")
        expect(url).toMatch(/^data:image\/svg\+xml;base64,/)
        expect(Buffer.from(url!.split(",")[1], "base64").toString()).toContain("<svg")
    })
    it("only gives art to posts without a picture", async () => {
        const m = await posterArtMap([{ slug: "a" }, { slug: "b", heroImage: { url: "https://x/y.webp" } }, { slug: "c", coverImage: null }])
        expect(Object.keys(m).sort()).toEqual(["a", "c"])
    })
})
