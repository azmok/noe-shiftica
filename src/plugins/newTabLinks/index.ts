import { toInternalHref } from "@/lib/articleLinks"

/**
 * Every link in an article body opens a new tab (Azuma 2026-12-24).
 * Links inside the page (#…) and non-web schemes (mailto:, tel:, javascript:) stay as they are.
 * The "opens in a new tab" mark is drawn by chapterReader/prose.css on `a[target="_blank"]`.
 */
export function opensNewTab(href: string | null | undefined): boolean {
    const value = href?.trim()
    if (!value || value.startsWith("#")) return false
    return !/^[a-z][a-z0-9+.-]*:/i.test(value) || /^https?:/i.test(value)
}

/** Our own pages keep the referrer (analytics); other sites do not get it. */
export const newTabRel = (href: string): string => (toInternalHref(href) ? "noopener" : "noopener noreferrer")

// Scripts, styles and comments are skipped whole: an "<a …>" inside a JS string must not be touched.
const TAG_RE = /<(script|style|textarea)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|<a(?=\s)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi

const attrOf = (attrs: string, name: string): string | undefined => {
    const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attrs)
    return m ? (m[1] ?? m[2] ?? m[3]) : undefined
}

const without = (attrs: string, name: string): string =>
    attrs.replace(new RegExp(`\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s"'>]+))?(?=\\s|$)`, "gi"), "")

/** The same rule for a string of HTML (Markdown articles, raw HTML blocks). */
export function linksInNewTab(html: string): string {
    return html.replace(TAG_RE, (tag, _raw: string | undefined, attrs: string | undefined) => {
        if (attrs === undefined) return tag
        const href = attrOf(attrs, "href")
        if (!href || !opensNewTab(href) || attrOf(attrs, "target")?.toLowerCase() === "_blank") return tag
        return `<a target="_blank" rel="${newTabRel(href)}"${without(without(attrs, "target"), "rel")}>`
    })
}
