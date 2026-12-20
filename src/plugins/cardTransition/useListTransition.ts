"use client"
import { useCallback, useEffect, useRef } from "react"
import { KEY, NAME_PIC, NAME_TITLE, parseHand, pathOf, returnedFromArticle, type Hand } from "./shared"

/* The browser's types are newer than this project's lib.dom: only what is used here. */
interface VT { finished: Promise<void>; skipTransition(): void }
type SwapEvent = Event & { viewTransition?: VT | null; activation?: { entry?: { url: string } | null; navigationType?: string } | null }
type RevealEvent = Event & { viewTransition?: VT | null }

const read = () => { try { return parseHand(sessionStorage.getItem(KEY)) } catch { return null } }
const write = (h: Hand) => { try { sessionStorage.setItem(KEY, JSON.stringify(h)) } catch { /* private mode: no morph */ } }

export interface ListTransition {
    /** The open card's picture and title (the parts that morph). */
    parts: () => { pic: HTMLElement | null; title: HTMLElement | null }
    /** Lay the open card back into the stack (the list's own close). */
    close: () => void
    /** Bring a card to the reading line without animation (used after a fresh load). */
    reveal: (slug: string) => void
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
        leavingRef.current = false
        name(false)
    }, [dropRules, name])

    const leaving = useCallback((e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
        leavingRef.current = true
        name(true)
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
            if (!ev.persisted || "onpagereveal" in window) return
            leavingRef.current = false
            name(false)
            apiRef.current.close()
        }
        addEventListener("pageswap", onSwap)
        addEventListener("pagereveal", onReveal)
        addEventListener("pageshow", onShow)
        // Loaded fresh after going back (no back/forward cache): start at that card.
        const h = read()
        if (h && returnedFromArticle(h, location.href, Date.now())) {
            write({ ...h, back: undefined })
            apiRef.current.reveal(h.slug)
        }
        return () => {
            removeEventListener("pageswap", onSwap)
            removeEventListener("pagereveal", onReveal)
            removeEventListener("pageshow", onShow)
        }
    }, [name])

    return { opened, closed, leaving }
}
