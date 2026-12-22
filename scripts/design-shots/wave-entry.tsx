import React from "react"
import { createRoot, type Root } from "react-dom/client"
import { ChapterReader } from "../../src/plugins/chapterReader/ChapterReader"
import { JournalWave } from "../../src/plugins/journalWave"
import { arrived } from "../../src/plugins/shared/arrival"

// Journal wave demo (noe-shiftica #005): the production article page with this branch's reader and
// JournalWave mounted. "Client-side navigation" is imitated: push() adds one history entry, fetches the
// next article's real production HTML, unmounts the old page's React parts and swaps #article-page,
// then mounts the reader and JournalWave on the new one (as the Next router would). Back restores it.

type W = Window & { __navDelay?: number; __navFail?: boolean; __pushes?: number; __mountPage?: (doc: Document | null) => void }
const w = window as W
w.__pushes = 0
let roots: Root[] = []

const slugOf = (path: string) => path.replace(/\/+$/, "").split("/").pop() ?? ""
const nextOf = (page: HTMLElement) => {
    const a = page.querySelector<HTMLAnchorElement>(".cr-more a.cr-more-next")
    if (!a) return null
    const href = new URL(a.href).pathname
    if (!/^\/blog(\/[^/]+)?$/.test(href)) return null
    a.setAttribute("data-jw-next", "")
    if (href === "/blog") a.setAttribute("data-jw-to", "INDEX") // newest: on to the list
    return { href, title: a.querySelector("span")?.textContent ?? "" }
}

function mount() {
    const page = document.querySelector<HTMLElement>("#article-page")!
    const root = page.querySelector<HTMLElement>(".cr")!
    const main = root.querySelector<HTMLElement>(".cr-main")!
    const body = root.querySelector("[data-cr-body]")!
    const headings = Array.from(body.querySelectorAll<HTMLElement>("h2, h3")).map((el) => ({ id: el.dataset.headingId || el.id || "", text: (el.textContent ?? "").trim(), level: (el.tagName === "H2" ? 2 : 3) as 2 | 3 }))
    root.querySelectorAll(".cr-anchor, .cr-bar").forEach((e) => e.remove())
    const host = document.createElement("div")
    host.style.display = "contents"
    main.before(host)
    const wave = document.createElement("span")
    page.prepend(wave)
    const next = nextOf(page)
    const r1 = createRoot(host)
    const r2 = createRoot(wave)
    // Same commit for both, like the real page (JournalWave's layout effect runs before the first paint).
    r2.render(<JournalWave slug={slugOf(location.pathname)} basePath="/blog" next={next} />)
    r1.render(<ChapterReader headings={headings} hasIntro={true} />)
    roots = [r1, r2]
}

const cache = new Map<string, string>()
async function load(path: string): Promise<string> {
    if (!cache.has(path)) {
        const res = await fetch(path, { credentials: "omit" })
        if (!res.ok) throw new Error(String(res.status))
        cache.set(path, await res.text())
    }
    return cache.get(path)!
}

/** The list, as far as the wave is concerned: a page that says it is there. */
function showList() {
    roots.forEach((r) => r.unmount())
    roots = []
    const list = document.createElement("main")
    list.className = "lj"
    list.innerHTML = "<h1>LIST</h1>"
    document.querySelector("#article-page")!.replaceWith(list)
    arrived(location.pathname, list)
}

async function swapTo(path: string) {
    if (path === "/blog") return showList()
    const html = await load(path)
    const doc = new DOMParser().parseFromString(html, "text/html")
    const fresh = doc.querySelector("#article-page")
    if (!fresh) throw new Error("no article")
    roots.forEach((r) => r.unmount())
    roots = []
    const page = document.querySelector<HTMLElement>("#article-page, main.lj")!
    page.replaceWith(document.importNode(fresh, true))
    document.title = doc.title
    // React mounts the new route in one go; mount synchronously like a commit.
    const { flushSync } = await import("react-dom")
    flushSync(() => mount())
}

w.__mountPage = () => mount()
;(w as unknown as { __router: unknown }).__router = {
    push(href: string) {
        w.__pushes = (w.__pushes ?? 0) + 1
        history.pushState({ demo: true }, "", href)
        const delay = w.__navDelay ?? 120
        if (w.__navFail) return
        setTimeout(() => { swapTo(href).catch((e) => console.error("nav failed", e)) }, delay)
    },
    // Inside the in-page reader's frame (reader-wave-demo.mjs) the frame moves without a history entry.
    // Like the Next router, the URL changes only once the next article is there (the list must wait for it).
    replace(href: string) {
        w.__pushes = (w.__pushes ?? 0) + 1
        const delay = w.__navDelay ?? 700 // longer than the list's watch (500 ms)
        if (w.__navFail) return
        const path = new URL(href, location.href).pathname
        setTimeout(() => { load(path).then(() => { history.replaceState({ demo: true }, "", href); return swapTo(path) }).catch((e) => console.error("nav failed", e)) }, delay)
    },
    prefetch(href: string) { if (href !== "/blog") load(href).catch(() => {}) },
}
window.addEventListener("popstate", () => { swapTo(location.pathname).catch((e) => console.error("back failed", e)) })
mount()
