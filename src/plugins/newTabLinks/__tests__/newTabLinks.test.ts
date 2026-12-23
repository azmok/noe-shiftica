import { describe, expect, it } from "vitest"
import { linksInNewTab, newTabRel, opensNewTab } from "../index"

describe("opensNewTab", () => {
    it("takes web links, ours and others", () => {
        for (const h of ["/blog/a", "https://noe-shiftica.com/blog/a", "HTTPS://example.com", "//example.com", "./b", " /p/x "]) expect(opensNewTab(h)).toBe(true)
    })
    it("leaves in-page links, other schemes and empty values", () => {
        for (const h of ["#intro", " #x", "mailto:a@example.com", "tel:0120", "javascript:void(0)", "", "  ", null, undefined]) expect(opensNewTab(h)).toBe(false)
    })
})

describe("newTabRel", () => {
    it("hides the referrer from other sites only", () => {
        expect(newTabRel("/blog/a")).toBe("noopener")
        expect(newTabRel("https://example.com")).toBe("noopener noreferrer")
    })
})

describe("linksInNewTab", () => {
    it("adds target and rel, keeping the other attributes", () => {
        expect(linksInNewTab('<p><a class="x" href="/blog/a?b=1&amp;c=2">A</a></p>')).toBe('<p><a target="_blank" rel="noopener" class="x" href="/blog/a?b=1&amp;c=2">A</a></p>')
        expect(linksInNewTab("<a href='https://example.com' title='a > b'>A</a>")).toBe(`<a target="_blank" rel="noopener noreferrer" href='https://example.com' title='a > b'>A</a>`)
    })
    it("replaces another target / rel, and does not mistake data-target for it", () => {
        expect(linksInNewTab('<a target="_self" rel="nofollow" data-target="z" href="/a">A</a>')).toBe('<a target="_blank" rel="noopener" data-target="z" href="/a">A</a>')
    })
    it("leaves what is already right, in-page links, anchors without href, other tags and empty input", () => {
        for (const h of ["", '<a target="_blank" href="/a">A</a>', '<a href="#fn1">1</a>', '<a id="x">A</a>', '<abbr title="a">A</abbr>', "&lt;a href=&quot;/a&quot;&gt;"]) expect(linksInNewTab(h)).toBe(h)
    })
    it("does not touch scripts, styles and comments", () => {
        const h = `<script>el.innerHTML = "<a href='/a'>A</a>"</script><!-- <a href="/a">A</a> --><style>a{}</style>`
        expect(linksInNewTab(h)).toBe(h)
    })
})
