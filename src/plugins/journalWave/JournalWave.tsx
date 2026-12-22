"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { isToFrame, READER_CLASS, whereShown, type ToReader } from "../shared/readerBridge"
import { documentTraversed, landed, leaveTrail, stepTrail } from "../shared/trail"
import { abort, arrive, autoPull, backPosition, beginPull, busy, OWNER, type Pull } from "./controller"
import { armed, intent, shouldCommit, startsAwayFromEdge, velocity } from "./gesture"
import { prepare } from "./liquid"
import "./wave.css"

// Liquid Refraction (#006, lens of #007) uses the same #005 gesture and reader navigation contract.
// Modified clicks and unsupported cases keep their native link behavior.

type Next = { href: string; title: string }

/** Things a pull never starts on (other than the next link itself). */
const CONTROLS =
    'a, button, input, textarea, select, label, summary, video, audio, iframe, object, embed, [role="button"], [role="tab"], [contenteditable=""], [contenteditable="true"]'
const NO_START = ".cr-bar, .cr-toc, .cr-coach, [data-site-nav], .jw-overlay"

let lastPop = 0
/** The page Back / Forward went to last; the article that then mounts there is already accounted for. */
let poppedTo = ""
let firstArticle = true
if (typeof window !== "undefined")
    window.addEventListener("popstate", () => {
        lastPop = Date.now()
        poppedTo = window.location.pathname
        // Here and not in the component: Next may have swapped the article already. The list's reader keeps its own.
        if (whereShown() === "top" && !document.querySelector("." + READER_CLASS)) landed(poppedTo, true)
    })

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
        if (Date.now() - lastPop > 1500) return
        const path = `${basePath}/${slug}`
        const y = backPosition(path)
        if (y == null) return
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
            if (Math.abs(window.scrollY - y) > 2) {
                held = 0
                window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior })
            } else held++
            if (held < 3 && performance.now() < until) {
                frame = requestAnimationFrame(put)
                return
            }
            off()
            if (y > 0) anchor.current?.closest("#article-page")?.querySelector<HTMLElement>("a[data-jw-next]")?.focus({ preventScroll: true })
        }
        frame = requestAnimationFrame(put)
        return stop
    }, [slug, basePath])

    // ---- A page of its own: Back goes to the article before, also where the browser skips it ----
    useEffect(() => {
        if (whereShown() !== "top") return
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

    // ---- Inside the list's in-page reader: Back / Forward at the list move this frame ----
    useEffect(() => {
        if (whereShown() !== "reader") return
        const onMessage = (e: MessageEvent) => {
            if (e.source !== window.parent || e.origin !== window.location.origin || !isToFrame(e.data)) return
            abort()
            lastPop = Date.now() // Back restores the source, Forward opens at the top.
            router.replace(e.data.href, { scroll: false })
        }
        window.addEventListener("message", onMessage)
        return () => window.removeEventListener("message", onMessage)
    }, [router])

    // ---- Source side: arm at the end, pull, commit ----
    const nextHref = next?.href ?? null
    const nextTitle = next?.title ?? ""
    useEffect(() => {
        if (!nextHref) return
        // Inside the list's in-page reader (cardTransition #122, an iframe) the frame moves on in place and
        // the list keeps the address bar and history (one push there). Any other frame: no wave.
        const shown = whereShown()
        if (shown === "frame") return
        const page = anchor.current?.closest<HTMLElement>("#article-page")
        const root = page?.querySelector<HTMLElement>(".cr")
        const link = page?.querySelector<HTMLAnchorElement>("a[data-jw-next]")
        if (!page || !root || !link) return
        const href = nextHref
        const navigate =
            shown === "reader"
                ? () => {
                      window.parent.postMessage({ jw: "follow", href } satisfies ToReader, window.location.origin)
                      router.replace(href, { scroll: false })
                  }
                : () => {
                      // The list before it, unless the article was opened from somewhere else. (The reader's
                      // fallback replaces its own entry: then the referrer is the article itself.)
                      const from = document.referrer ? new URL(document.referrer) : null
                      const own = !from || (from.origin === window.location.origin && from.pathname === window.location.pathname)
                      const base = own ? basePath : from.origin === window.location.origin ? from.pathname : null
                      stepTrail(window.location.pathname, href, base)
                      router.push(href, { scroll: false })
                  }

        // Armed state, kept fresh on scroll / resize.
        let isArmed = false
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
                next: l.height > 0 ? { top: l.top, bottom: l.bottom } : null,
                endBottom: end,
                viewportH: window.innerHeight,
            })
            // Prefetch only this route, near the end (the router's own cache).
            if (!prefetched && root.hasAttribute("data-cr-last") && l.height > 0 && l.top < window.innerHeight * 2) {
                prefetched = true
                router.prefetch(href)
                unprepare = prepare()
            }
        }
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(check)
        }
        check()
        const mo = new MutationObserver(schedule)
        mo.observe(root, { attributes: true, attributeFilter: ["data-cr-last", "data-cr-mode"] })

        let pull: Pull | null = null
        let track: { id: number; x: number; y: number; claimed: boolean; samples: [number, number][] } | null = null
        let suppressClick = 0

        const startOk = (target: Element, x: number) => {
            if (!isArmed || busy()) return false
            if (!startsAwayFromEdge(x, document.documentElement.clientWidth || window.innerWidth)) return false
            const control = target.closest(CONTROLS)
            if (control && control !== link && !link.contains(control)) return false
            if (target.closest(NO_START) || inHorizontalScroller(target) || inFullScreenLayer(target, page)) return false
            if (window.getSelection()?.toString()) return false
            return true
        }
        const move = (x: number, y: number, e: Event) => {
            if (!track) return
            const dx = x - track.x
            const dy = y - track.y
            track.samples.push([performance.now(), x])
            if (track.samples.length > 12) track.samples.shift()
            if (!track.claimed) {
                const i = intent(dx, dy)
                if (i === "pending") return
                if (i === "release" || !claimGesture(OWNER)) {
                    track = null
                    return
                }
                track.claimed = true
                pull = beginPull(link, nextTitle)
                if (!pull) {
                    releaseGesture(OWNER)
                    track = null
                    return
                }
            }
            if (e.cancelable) e.preventDefault()
            pull?.update(Math.min(0, dx))
        }
        const end = (x: number, cancelled: boolean) => {
            const t = track
            track = null
            if (!t || !t.claimed || !pull) return
            suppressClick = performance.now() + 500
            const dx = x - t.x
            const v = velocity(t.samples)
            const p = pull
            pull = null
            if (!cancelled && shouldCommit(dx, v, document.documentElement.clientWidth || window.innerWidth)) p.commit(navigate)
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
            if (!startOk(e.target as Element, t.clientX)) return
            track = { id: t.identifier, x: t.clientX, y: t.clientY, claimed: false, samples: [[performance.now(), t.clientX]] }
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
            if (!target.closest(".cr-more") || !startOk(target, e.clientX)) return
            e.preventDefault() // no text selection / native link drag while pulling
            track = { id: e.pointerId, x: e.clientX, y: e.clientY, claimed: false, samples: [[performance.now(), e.clientX]] }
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

        // Click / Enter on the next link: the short automatic pull. Modifier clicks stay native.
        const onClick = (e: MouseEvent) => {
            const target = e.target as Element | null
            // The click that ends a drag (anywhere) is not a page turn or a second journey.
            if (performance.now() < suppressClick) {
                suppressClick = 0
                e.preventDefault()
                e.stopPropagation()
                return
            }
            if (!target || !(target === link || link.contains(target))) return
            if (busy()) {
                e.preventDefault()
                e.stopPropagation()
                return
            }
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            if (link.target && link.target !== "_self") return
            e.preventDefault()
            // Keep the router's own link handler, the page-load bar and the reader's click handler out of it.
            e.stopPropagation()
            if (!autoPull(link, nextTitle, navigate)) window.location.assign(href)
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
        window.addEventListener("click", onClick, true)
        return () => {
            cancelAnimationFrame(frame)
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
        }
    }, [nextHref, nextTitle, router, basePath])

    return <span ref={anchor} hidden />
}
