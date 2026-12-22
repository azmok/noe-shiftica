"use client"
import { useCallback, useEffect, useRef } from "react"
import { KEY, NAME_PIC, NAME_TITLE, PIC_KEY, parseHand, pathOf, returnedFromArticle, type Hand, type HandPic } from "./shared"
import { READER_STATE } from "../shared/readerBridge"
import { atEnd, documentTraversed, landedOnList, leaveTrail } from "../shared/trail"
import { InPageReader, canReadInPage } from "./inPageReader"

/* The browser's types are newer than this project's lib.dom: only what is used here. */
interface VT { finished: Promise<void>; skipTransition(): void }
type SwapEvent = Event & { viewTransition?: VT | null; activation?: { entry?: { url: string } | null; navigationType?: string } | null }
type RevealEvent = Event & { viewTransition?: VT | null }

const read = () => { try { return parseHand(sessionStorage.getItem(KEY)) } catch { return null } }
const write = (h: Hand) => { try { sessionStorage.setItem(KEY, JSON.stringify(h)) } catch { /* private mode: no morph */ } }

/**
 * A small copy of the picture the open card shows, for the article to show until its own (larger)
 * picture has loaded (Azuma 2026-12-20: the hero went blank while it loaded). The copy is drawn
 * from the card's image into a canvas; if the pixels cannot be read, the image's URL is kept.
 */
function keepPicture(pic: HTMLElement | null, slug: string) {
    try { sessionStorage.removeItem(PIC_KEY) } catch { /* nothing to clear */ }
    if (!pic) return
    const imgs = Array.from(pic.querySelectorAll<HTMLImageElement>("img"))
    if (imgs.some((im) => im.classList.contains("lj-poster"))) return // Poster Kit art: the article has it inline
    const shown = imgs.reverse().find((im) => im.complete && im.naturalWidth > 0 && (!im.classList.contains("lj-hi") || im.hasAttribute("data-ready")))
    if (!shown) return
    const baked = shown.hasAttribute("data-baked")
    let src = shown.currentSrc || shown.src
    try {
        const w = Math.min(640, shown.naturalWidth)
        const h = Math.round((w * shown.naturalHeight) / shown.naturalWidth)
        const c = document.createElement("canvas")
        c.width = w
        c.height = h
        const g = c.getContext("2d")
        if (g) {
            g.drawImage(shown, 0, 0, w, h)
            src = c.toDataURL("image/jpeg", 0.82)
        }
    } catch { /* tainted canvas: keep the URL (likely still in the browser's cache) */ }
    if (src.startsWith("blob:")) return // a blob URL dies with this page
    const keep: HandPic = { slug, src, baked }
    try { sessionStorage.setItem(PIC_KEY, JSON.stringify(keep)) } catch { /* too big or private mode */ }
}

export interface ListTransition {
    /** The open card's picture and title (the parts that morph). */
    parts: () => { pic: HTMLElement | null; title: HTMLElement | null }
    /** Lay the open card back into the stack (the list's own close). */
    close: () => void
    /** Bring a card to the reading line without animation (used after a fresh load). */
    reveal: (slug: string) => void
    /** The open card down at once, and the list at its top (the wave after the newest article). */
    home?: () => void
}

/**
 * The list side of the card ⇄ article morph (noe-shiftica #003).
 *
 * - `opened(slug, href)` when a card has been opened: remember it, and ask the browser to get the
 *   article ready (speculation rules, prerender) so the morph starts at once.
 * - `leaving()` from the open card's links (plain left click): name the picture and title.
 *   `pageswap` keeps the morph only then; any other way out of the list is not morphed.
 * - Coming back from that article: the picture and title take the names again, the browser shrinks
 *   the article into the open card, then the card lies back into the stack ("一覧まで戻す").
 *   If the list was not kept in the back/forward cache it loads fresh, at that card, without a morph.
 */
export function useListTransition(api: ListTransition) {
    const apiRef = useRef(api)
    useEffect(() => { apiRef.current = api })
    const leavingRef = useRef(false)
    const rulesRef = useRef<HTMLScriptElement | null>(null)
    /** The open card's article, read in place over the list (inPageReader.ts). */
    const readerRef = useRef<InPageReader | null>(null)

    const name = useCallback((on: boolean, which: { pic?: boolean; title?: boolean } = { pic: true, title: true }) => {
        const { pic, title } = apiRef.current.parts()
        if (pic) pic.style.viewTransitionName = on && which.pic ? NAME_PIC : ""
        if (title) title.style.viewTransitionName = on && which.title ? NAME_TITLE : ""
    }, [])

    const dropRules = useCallback(() => {
        rulesRef.current?.remove()
        rulesRef.current = null
    }, [])

    const opened = useCallback((slug: string, href: string) => {
        const to = pathOf(href, location.href)
        if (!to) return
        write({ list: pathOf(location.href) ?? location.pathname, to, slug, at: Date.now() })
        dropRules()
        readerRef.current?.dispose()
        readerRef.current = null
        // Read in place (Azuma 2026-12-21): the article loads now, behind the list, and Back plays the
        // way in backwards. Otherwise (and for a reload of the article) the cross-document morph below.
        if (canReadInPage()) {
            readerRef.current = new InPageReader(href, { parts: () => apiRef.current.parts(), returned: () => apiRef.current.close(), home: () => (apiRef.current.home ?? apiRef.current.close)() })
            return
        }
        // Chromium: render the article in the background, so the morph does not wait for the network.
        if (typeof HTMLScriptElement !== "undefined" && "supports" in HTMLScriptElement && HTMLScriptElement.supports("speculationrules")) {
            const s = document.createElement("script")
            s.type = "speculationrules"
            s.textContent = JSON.stringify({ prerender: [{ urls: [to], eagerness: "immediate" }] })
            document.head.appendChild(s)
            rulesRef.current = s
        }
    }, [dropRules])

    const closed = useCallback(() => {
        dropRules()
        // The wave still runs in the frame, over the list: it takes the frame away itself.
        if (!readerRef.current?.handingOver) {
            readerRef.current?.dispose()
            readerRef.current = null
        }
        leavingRef.current = false
        name(false)
    }, [dropRules, name])

    const leaving = useCallback((e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        const reader = readerRef.current
        if (reader?.usable) {
            e.preventDefault()
            e.stopPropagation()
            e.nativeEvent.stopImmediatePropagation()
            void reader.enter()
            return
        }
        leavingRef.current = true
        name(true)
        const h = read()
        if (h) keepPicture(apiRef.current.parts().pic, h.slug)
        // No page-load bar over the morph (Azuma 2026-12-20: seamless without it). nextjs-toploader
        // starts on any link click at `document`; React's listener there runs first, so stopping the
        // rest of `document`'s listeners keeps it quiet. The link itself still navigates.
        e.stopPropagation()
        e.nativeEvent.stopImmediatePropagation()
    }, [name])

    useEffect(() => {
        const onSwap = (ev: Event) => {
            const vt = (ev as SwapEvent).viewTransition
            if (!vt) return
            if (!leavingRef.current) vt.skipTransition()
        }
        const onReveal = (ev: Event) => {
            const vt = (ev as RevealEvent).viewTransition
            const h = read()
            const back = returnedFromArticle(h, location.href, Date.now())
            const { pic } = apiRef.current.parts()
            leavingRef.current = false
            if (back && h && pic) {
                // Kept in the back/forward cache: the card is still open. Morph into it, then close.
                name(true, { pic: h.pic !== false, title: h.title !== false })
                write({ ...h, back: undefined })
                const done = () => { name(false); apiRef.current.close() }
                if (vt) vt.finished.then(done, done)
                else requestAnimationFrame(done)
                return
            }
            name(false)
            if (vt) vt.skipTransition()
            if (pic) apiRef.current.close() // back to the list by any other way: still lay the card down
        }
        // Browsers without `pagereveal` (no morph): still lay the open card down when coming back.
        const onShow = (ev: PageTransitionEvent) => {
            if (ev.persisted && landedOnList(location.pathname, true)) return
            if (!ev.persisted || "onpagereveal" in window) return
            leavingRef.current = false
            name(false)
            apiRef.current.close()
        }
        // Forward again onto an article that was read in place: the list cannot show it any more,
        // so load the article as a page of its own (its URL is already in the address bar).
        const onPop = (ev: PopStateEvent) => {
            if (ev.state === READER_STATE && !readerRef.current?.active) location.reload()
        }
        const onHide = () => { if (atEnd()) leaveTrail() }
        addEventListener("pagehide", onHide)
        addEventListener("popstate", onPop)
        addEventListener("pageswap", onSwap)
        addEventListener("pagereveal", onReveal)
        addEventListener("pageshow", onShow)
        // Loaded fresh after going back (no back/forward cache): start at that card.
        const skipped = landedOnList(location.pathname, documentTraversed())
        const h = read()
        if (!skipped && h && returnedFromArticle(h, location.href, Date.now())) {
            write({ ...h, back: undefined })
            apiRef.current.reveal(h.slug)
        }
        return () => {
            removeEventListener("pagehide", onHide)
            removeEventListener("popstate", onPop)
            readerRef.current?.dispose()
            readerRef.current = null
            removeEventListener("pageswap", onSwap)
            removeEventListener("pagereveal", onReveal)
            removeEventListener("pageshow", onShow)
        }
    }, [name])

    return { opened, closed, leaving }
}
