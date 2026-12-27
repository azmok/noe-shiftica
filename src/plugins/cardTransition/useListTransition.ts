"use client"
import { useCallback, useEffect, useLayoutEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types"
import { KEY, NAME_PIC, NAME_TITLE, PIC_KEY, parseHand, pathOf, returnedFromArticle, type Hand, type HandPic } from "./shared"
import { atEnd, documentTraversed, landedOnList, leaveTrail } from "../shared/trail"
import { preloadHero } from "./heroImage"
import { listParked, openArticle, registerList } from "./reading"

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
    /** The open card down at once; `top`: and the list at its top (the wave after the newest article). */
    drop: (top?: boolean) => void
    /** The list's element. */
    root: () => HTMLElement | null
}

/**
 * The list side of the card ⇄ article morph (noe-shiftica #003, in one document since #008).
 *
 * - `opened(slug, href, hero)` when a card has been opened: the router gets the article, the browser
 *   its hero, so a tap finds both ready.
 * - `leaving()` from the open card's links (plain left click): the article is read over the list
 *   (reading.ts), and Back shrinks it into the card again.
 * - If the article cannot be shown there, the link opens it as a page of its own, with the browser's
 *   cross-document transition where it has one; that is also how a list that had to load again finds
 *   its card (`reveal`).
 */
export function useListTransition(api: ListTransition) {
    const apiRef = useRef(api)
    useEffect(() => { apiRef.current = api })
    const leavingRef = useRef(false)
    const heroRef = useRef<HTMLImageElement | null>(null)
    const router = useRouter()

    const name = useCallback((on: boolean, which: { pic?: boolean; title?: boolean } = { pic: true, title: true }) => {
        const { pic, title } = apiRef.current.parts()
        if (pic) pic.style.viewTransitionName = on && which.pic ? NAME_PIC : ""
        if (title) title.style.viewTransitionName = on && which.title ? NAME_TITLE : ""
    }, [])

    /** A card has come to rest at the reading line: its article is fetched before anyone taps it. */
    const nearby = useCallback((href: string) => {
        const to = pathOf(href, location.href)
        const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        if (to && !net?.saveData) router.prefetch(to, { kind: PrefetchKind.FULL })
    }, [router])

    const opened = useCallback((slug: string, href: string, hero?: string | null) => {
        const to = pathOf(href, location.href)
        if (!to) return
        write({ list: pathOf(location.href) ?? location.pathname, to, slug, at: Date.now() })
        router.prefetch(to, { kind: PrefetchKind.FULL })
        heroRef.current = hero ? preloadHero(hero) : null
    }, [router])

    const closed = useCallback(() => {
        heroRef.current = null
        leavingRef.current = false
        name(false)
    }, [name])

    /** The next navigation is a page load that morphs from the open card. */
    const leaveDocument = useCallback(() => {
        leavingRef.current = true
        name(true)
        const h = read()
        if (h) keepPicture(apiRef.current.parts().pic, h.slug)
    }, [name])

    const leaving = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        // No page-load bar over the morph (Azuma 2026-12-20: seamless without it). nextjs-toploader
        // starts on any link click at `document`; React's listener there runs first, so stopping the
        // rest of `document`'s listeners keeps it quiet.
        e.stopPropagation()
        e.nativeEvent.stopImmediatePropagation()
        const href = e.currentTarget.getAttribute("href")
        if (href && openArticle(href, (to) => router.push(to, { scroll: false }))) {
            e.preventDefault()
            return
        }
        leaveDocument() // the link itself still navigates
    }, [router, leaveDocument])

    // Before the first paint: the article of this list may already be there (Back from another page).
    useLayoutEffect(() => {
        const path = pathOf(location.href) ?? location.pathname
        const root = apiRef.current.root()
        // Under an article the address is the article's: the list knows its own.
        const own = root?.getAttribute("data-lj-path") ?? path
        return registerList({
            path: own,
            push: (href) => router.push(href),
            parts: () => apiRef.current.parts(),
            close: () => apiRef.current.close(),
            home: () => apiRef.current.drop(true),
            drop: () => apiRef.current.drop(),
            reveal: (article) => apiRef.current.reveal(decodeURIComponent(article.slice(article.lastIndexOf("/") + 1))),
            fallback: leaveDocument,
            root: () => apiRef.current.root(),
        })
    }, [router, leaveDocument])

    useEffect(() => {
        const onSwap = (ev: Event) => {
            const vt = (ev as SwapEvent).viewTransition
            if (!vt) return
            if (!leavingRef.current) vt.skipTransition()
        }
        const onReveal = (ev: Event) => {
            const vt = (ev as RevealEvent).viewTransition
            if (listParked()) { vt?.skipTransition(); return } // an article is being read over the list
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
            if (listParked()) return
            if (ev.persisted && landedOnList(location.pathname, true)) return
            if (!ev.persisted || "onpagereveal" in window) return
            leavingRef.current = false
            name(false)
            apiRef.current.close()
        }
        const onHide = () => { if (atEnd()) leaveTrail() }
        addEventListener("pagehide", onHide)
        addEventListener("pageswap", onSwap)
        addEventListener("pagereveal", onReveal)
        addEventListener("pageshow", onShow)
        const stop = () => {
            removeEventListener("pagehide", onHide)
            removeEventListener("pageswap", onSwap)
            removeEventListener("pagereveal", onReveal)
            removeEventListener("pageshow", onShow)
        }
        // Loaded fresh after going back (no back/forward cache): start at that card.
        if (listParked()) return stop
        const skipped = landedOnList(location.pathname, documentTraversed())
        const h = read()
        // Left for an article and loaded again since: the browser was told to leave the scroll alone.
        const again = !skipped && history.scrollRestoration === "manual"
        if (again) {
            history.scrollRestoration = "auto"
            window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
            if (h && pathOf(location.href) === pathOf(h.list)) apiRef.current.reveal(h.slug)
            return stop
        }
        if (!skipped && h && returnedFromArticle(h, location.href, Date.now())) {
            write({ ...h, back: undefined })
            apiRef.current.reveal(h.slug)
        }
        return stop
    }, [name])

    return { nearby, opened, closed, leaving }
}
