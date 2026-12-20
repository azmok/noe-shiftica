import { describe, it, expect } from "vitest"
import { linkAction } from "../inPageReader"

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
