"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { listUnder, returnToList } from "../cardTransition/reading"
import { beforeRouter } from "../shared/popGate"
import { documentTraversed, landed, leaveTrail, previous, stepTrail } from "../shared/trail"
import { arrive, autoPull, beginPull, busy, focusNext, goingBackTo, linkWay, OWNER, placeOf, putBack, type Journey, type Pull } from "./controller"
import { armed, intent, shouldCommit, startsAwayFromEdge, TOP_SLACK, velocity } from "./gesture"
import { DROP_AT, prepare } from "./liquid"
import { clearReturning, isReturning, setReturning } from "./returning"
import "./wave.css"

// Liquid Refraction (#006, lens of #007) uses the same #005 gesture and reader navigation contract.
// Modified clicks and unsupported cases keep their native link behavior.

type Next = { href: string; title: string }

/** Things a pull never starts on (other than the next link itself). */
const CONTROLS =
    'a, button, input, textarea, select, label, summary, video, audio, iframe, object, embed, [role="button"], [role="tab"], [contenteditable=""], [contenteditable="true"]'
const NO_START = ".cr-bar, .cr-toc, .cr-coach, [data-site-nav], .jw-overlay"

/** The page Back / Forward went to last; the article that then mounts there is already accounted for. */
let poppedTo = ""
let firstArticle = true
if (typeof window !== "undefined") {
    beforeRouter(() => {
        poppedTo = window.location.pathname
        setReturning(poppedTo)
        // Here and not in the component: the router swaps the article right after this.
        if (!framed()) landed(poppedTo, true)
    })
    // A tap after Back (on a link, say) is a new way to go: what it opens starts at its top.
    window.addEventListener("click", clearReturning, true)
}

/** Shown inside another page: no wave there, and its history is not ours. */
function framed(): boolean {
    try {
        return window.self !== window.top
    } catch {
        return true
    }
}

function inHorizontalScroller(target: Element): boolean {
    for (let el: Element | null = target; el && el !== document.documentElement; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1) {
            const ox = window.getComputedStyle(el).overflowX
            if (ox === "auto" || ox === "scroll") return true
        }
    }
    return false
}

function inFullScreenLayer(target: Element, root: Element): boolean {
    for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
        if (el === root) return false
        if (window.getComputedStyle(el).position === "fixed") {
            const r = el.getBoundingClientRect()
            if (r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8) return true
        }
    }
    return false
}

export function JournalWave({ slug, basePath = "/blog", next }: { slug: string; basePath?: string; next: Next | null }) {
    const anchor = useRef<HTMLSpanElement>(null)
    const router = useRouter()

    // ---- Destination side: on the journey's target, hide the headline parts until they rise in ----
    useLayoutEffect(() => {
        const page = anchor.current?.closest<HTMLElement>("#article-page")
        const root = page?.querySelector<HTMLElement>(".cr")
        if (!root) return
        return arrive(`${basePath}/${slug}`, root)
    }, [slug, basePath])

    // ---- Back to the page we left: the reader where they were, focus on the next link ----
    useEffect(() => {
        const path = `${basePath}/${slug}`
        if (!isReturning(path)) return
        const place = placeOf(path)
        const root = anchor.current?.closest("#article-page")?.querySelector<HTMLElement>(".cr")
        if (!place || !root || goingBackTo(path)) return
        // Put it back until it holds (the page can still be growing as pictures load), at most ~1.2s;
        // the reader's own scroll or keys end it at once.
        let frame = 0
        let held = 0
        const until = performance.now() + 1200
        const stop = () => {
            cancelAnimationFrame(frame)
            frame = 0
            off()
        }
        const off = () => {
            window.removeEventListener("wheel", stop)
            window.removeEventListener("touchstart", stop)
            window.removeEventListener("keydown", stop)
        }
        window.addEventListener("wheel", stop, { passive: true })
        window.addEventListener("touchstart", stop, { passive: true })
        window.addEventListener("keydown", stop)
        const put = () => {
            held = putBack(place, root) ? held + 1 : 0
            if (held < 3 && performance.now() < until) {
                frame = requestAnimationFrame(put)
                return
            }
            off()
            if (place.end !== undefined) focusNext(root)
        }
        frame = requestAnimationFrame(put)
        return stop
    }, [slug, basePath])

    // ---- A page of its own: Back goes to the article before, also where the browser skips it ----
    useEffect(() => {
        if (framed()) return
        const path = `${basePath}/${slug}`
        const opened = firstArticle && documentTraversed()
        firstArticle = false
        // After the popstate that may have brought it here has been handled.
        const settle = window.setTimeout(() => {
            if (poppedTo !== path) landed(path, opened)
            poppedTo = ""
        }, 0)
        const onShow = (e: PageTransitionEvent) => {
            if (e.persisted) landed(window.location.pathname, true)
        }
        const onHide = () => leaveTrail()
        window.addEventListener("pageshow", onShow)
        window.addEventListener("pagehide", onHide)
        return () => {
            window.clearTimeout(settle)
            window.removeEventListener("pageshow", onShow)
            window.removeEventListener("pagehide", onHide)
        }
    }, [slug, basePath])

    // ---- Source side: arm at the end, pull, commit ----
    const nextHref = next?.href ?? null
    const nextTitle = next?.title ?? ""
    useEffect(() => {
        if (!nextHref) return
        if (framed()) return
        const page = anchor.current?.closest<HTMLElement>("#article-page")
        const root = page?.querySelector<HTMLElement>(".cr")
        const link = page?.querySelector<HTMLAnchorElement>("a[data-jw-next]")
        if (!page || !root || !link) return
        // The list this article is read over (cardTransition), if any.
        const under = listUnder()
        const inPlace = under === basePath
        /** The other links to the list on this page (not over another list, a tag's: that link leaves it). */
        const lists =
            under && !inPlace
                ? []
                : Array.from(page.querySelectorAll<HTMLAnchorElement>("a[href]")).filter(
                      (a) => a !== link && a.getAttribute("href") === basePath && (!a.target || a.target === "_self"),
                  )
        const navigator = (href: string) => inPlace && href === basePath
            ? () => returnToList((list) => void arrive(basePath, list))
            : () => {
                  // The list before it, unless the article was opened from somewhere else. (The reader's
                  // fallback replaces its own entry: then the referrer is the article itself.)
                  const from = document.referrer ? new URL(document.referrer) : null
                  const own = !from || (from.origin === window.location.origin && from.pathname === window.location.pathname)
                  const base = under ?? (own ? basePath : from.origin === window.location.origin ? from.pathname : null)
                  stepTrail(window.location.pathname, href, base)
                  router.push(href, { scroll: false })
              }

        const navigate = navigator(nextHref)

        const onward = (by = link, fingerY?: number): Journey => {
            const toList = by !== link || nextHref === basePath
            const way = linkWay(by, nextTitle, toList ? "list" : "next", fingerY)
            if (by !== link) {
                way.label = "INDEX"
                way.from = link.dataset.jwFrom
            }
            return toList && inPlace ? { ...way, returns: true } : way
        }

        // Back to the article this one was reached from: at its top, by a swipe to the right.
        const before = () => {
            if (window.scrollY > TOP_SLACK || (root.getAttribute("data-cr-mode") === "page" && root.getAttribute("data-cr-at") !== "cover")) return null
            return previous(window.location.pathname)
        }
        const backward = (to: string): Journey => {
            const place = placeOf(to)
            const title = root.querySelector(".cr-title")
            return {
                kind: "back",
                href: to,
                label: place?.n || "BACK",
                from: link.dataset.jwFrom || placeOf(window.location.pathname)?.n,
                at: () => {
                    const h = window.innerHeight
                    const t = title?.getBoundingClientRect().top ?? h / 2
                    return { x: document.documentElement.clientWidth * (1 - DROP_AT), y: Math.min(Math.max(t, h * 0.25), h * 0.75) }
                },
                source: page,
            }
        }

        // Armed state, kept fresh on scroll / resize.
        let isArmed = false
        const pageMode = () => root.getAttribute("data-cr-mode") === "page"
        let prefetched = false
        let unprepare: (() => void) | undefined
        let frame = 0
        const check = () => {
            frame = 0
            const more = root.querySelector<HTMLElement>(".cr-more")
            const l = link.getBoundingClientRect()
            const end = more ? more.getBoundingClientRect().bottom : l.bottom
            isArmed = armed({
                lastChapter: root.hasAttribute("data-cr-last"),
                pageMode: pageMode(),
                next: l.height > 0 ? { top: l.top, bottom: l.bottom } : null,
                endBottom: end,
                viewportH: window.innerHeight,
            })
            // At the top of an article reached by a swipe: the way back is ready too (once this wave is over).
            if (!unprepare && !busy() && before()) unprepare = prepare()
            // Prefetch only this route, near the end (the router's own cache).
            if (!prefetched && root.hasAttribute("data-cr-last") && l.height > 0 && (isArmed || l.top < window.innerHeight * 2)) {
                prefetched = true
                if (!(inPlace && nextHref === basePath)) router.prefetch(nextHref)
                unprepare ??= prepare()
            }
        }
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(check)
        }
        check()
        const later = window.setTimeout(schedule, 6000)
        const mo = new MutationObserver(schedule)
        mo.observe(root, { attributes: true, attributeFilter: ["data-cr-last", "data-cr-mode"] })

        let pull: Pull | null = null
        let track: { id: number; x: number; y: number; claimed: boolean; next: boolean; prev: string | null; back: boolean; samples: [number, number][] } | null = null
        let suppressClick = 0

        /** `links`: a swipe may start on a link, as it may for the page turns (sources and related articles fill many last pages). */
        const startOk = (target: Element, x: number, links = false) => {
            if (busy()) return false
            if (!startsAwayFromEdge(x, document.documentElement.clientWidth || window.innerWidth)) return false
            const control = target.closest(CONTROLS)
            if (control && control !== link && !link.contains(control) && !(links && control.matches("a[href]"))) return false
            if (target.closest(NO_START) || inHorizontalScroller(target) || inFullScreenLayer(target, page)) return false
            if (window.getSelection()?.toString()) return false
            return true
        }
        const move = (x: number, y: number, e: Event) => {
            if (!track) return
            const dx = (x - track.x) * (track.back ? -1 : 1)
            const dy = y - track.y
            track.samples.push([performance.now(), x])
            if (track.samples.length > 12) track.samples.shift()
            if (!track.claimed) {
                const i = intent(dx, dy)
                if (i === "pending") return
                track.back = i === "release" && !!track.prev && intent(-dx, dy) === "claim"
                if ((track.back ? false : i === "release" || !track.next) || !claimGesture(OWNER)) {
                    track = null
                    return
                }
                track.claimed = true
                pull = beginPull(track.back ? backward(track.prev!) : onward(link, track.y))
                if (!pull) {
                    releaseGesture(OWNER)
                    track = null
                    return
                }
            }
            if (e.cancelable) e.preventDefault()
            pull?.update(Math.min(0, (x - track.x) * (track.back ? -1 : 1)))
        }
        const end = (x: number, cancelled: boolean) => {
            const t = track
            track = null
            if (!t || !t.claimed || !pull) return
            suppressClick = performance.now() + 500
            const way = t.back ? -1 : 1
            const dx = (x - t.x) * way
            const v = velocity(t.samples) * way
            const p = pull
            pull = null
            if (!cancelled && shouldCommit(dx, v, document.documentElement.clientWidth || window.innerWidth)) p.commit(t.back ? () => window.history.back() : navigate)
            else p.cancel()
            // Let the chapter reader's own touchend see the gesture is taken, then hand it back.
            window.setTimeout(() => {
                if (!busy()) releaseGesture(OWNER)
            }, 0)
        }

        // Touch: start anywhere on the page (vertical pan and pinch stay the browser's).
        const onTouchStart = (e: TouchEvent) => {
            if (e.touches.length !== 1) {
                if (track?.claimed) end(track.x, true)
                track = null
                return
            }
            const t = e.touches[0]
            const prev = before()
            if ((!isArmed && !prev) || !startOk(e.target as Element, t.clientX, isArmed && pageMode())) return
            track = { id: t.identifier, x: t.clientX, y: t.clientY, claimed: false, next: isArmed, prev, back: false, samples: [[performance.now(), t.clientX]] }
        }
        const onTouchMove = (e: TouchEvent) => {
            if (!track) return
            if (e.touches.length !== 1) {
                if (track.claimed) end(track.x, true)
                track = null
                return
            }
            const t = e.touches[0]
            move(t.clientX, t.clientY, e)
        }
        const onTouchEnd = (e: TouchEvent) => {
            if (!track) return
            const t = Array.from(e.changedTouches).find((c) => c.identifier === track!.id) ?? e.changedTouches[0]
            end(t ? t.clientX : track.x, e.type === "touchcancel")
        }

        // Mouse / pen: drag inside the Continue Reading block (body text keeps its selection).
        const onPointerDown = (e: PointerEvent) => {
            if (e.pointerType === "touch" || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            const target = e.target as Element
            if (!isArmed || !target.closest(".cr-more") || !startOk(target, e.clientX)) return
            e.preventDefault() // no text selection / native link drag while pulling
            track = { id: e.pointerId, x: e.clientX, y: e.clientY, claimed: false, next: true, prev: null, back: false, samples: [[performance.now(), e.clientX]] }
        }
        const onPointerMove = (e: PointerEvent) => {
            if (!track || e.pointerId !== track.id) return
            move(e.clientX, e.clientY, e)
        }
        const onPointerUp = (e: PointerEvent) => {
            if (!track || e.pointerId !== track.id) return
            end(e.clientX, e.type === "pointercancel")
        }
        const onDragStart = (e: DragEvent) => {
            if (track) e.preventDefault()
        }

        // A finger or the mouse on a link to the list: the list and the lens get ready while it is down.
        const onListDown = () => {
            if (!inPlace) router.prefetch(basePath)
            if (!busy()) unprepare ??= prepare()
        }

        // Click / Enter on the next link or a link to the list: the short automatic pull. Modifier clicks stay native.
        const onClick = (e: MouseEvent) => {
            const target = e.target as Element | null
            // The click that ends a drag (anywhere) is not a page turn or a second journey.
            if (performance.now() < suppressClick) {
                suppressClick = 0
                e.preventDefault()
                e.stopPropagation()
                return
            }
            const by = target && [link, ...lists].find((a) => a.contains(target))
            if (!by) return
            if (busy()) {
                e.preventDefault()
                e.stopPropagation()
                return
            }
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            if (by.target && by.target !== "_self") return
            e.preventDefault()
            // Keep the router's own link handler, the page-load bar and the way back to the list (cardTransition) out of it.
            e.stopPropagation()
            if (!autoPull(onward(by), by === link ? navigate : navigator(basePath))) window.location.assign(by.href)
        }

        window.addEventListener("scroll", schedule, { passive: true })
        window.addEventListener("resize", schedule)
        window.addEventListener("touchstart", onTouchStart, { passive: true })
        window.addEventListener("touchmove", onTouchMove, { passive: false })
        window.addEventListener("touchend", onTouchEnd, { passive: true })
        window.addEventListener("touchcancel", onTouchEnd, { passive: true })
        window.addEventListener("pointerdown", onPointerDown)
        window.addEventListener("pointermove", onPointerMove)
        window.addEventListener("pointerup", onPointerUp)
        window.addEventListener("pointercancel", onPointerUp)
        link.addEventListener("dragstart", onDragStart)
        lists.forEach((a) => a.addEventListener("pointerdown", onListDown))
        window.addEventListener("click", onClick, true)
        return () => {
            cancelAnimationFrame(frame)
            window.clearTimeout(later)
            mo.disconnect()
            if (pull) pull.cancel()
            unprepare?.()
            window.removeEventListener("scroll", schedule)
            window.removeEventListener("resize", schedule)
            window.removeEventListener("touchstart", onTouchStart)
            window.removeEventListener("touchmove", onTouchMove)
            window.removeEventListener("touchend", onTouchEnd)
            window.removeEventListener("touchcancel", onTouchEnd)
            window.removeEventListener("pointerdown", onPointerDown)
            window.removeEventListener("pointermove", onPointerMove)
            window.removeEventListener("pointerup", onPointerUp)
            window.removeEventListener("pointercancel", onPointerUp)
            link.removeEventListener("dragstart", onDragStart)
            window.removeEventListener("click", onClick, true)
            lists.forEach((a) => a.removeEventListener("pointerdown", onListDown))
        }
    }, [nextHref, nextTitle, router, basePath])

    return <span ref={anchor} hidden />
}
