"use client"

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
    ALL_KEY,
    buildPages,
    clampPage,
    groupChildren,
    parseHash,
    swipeDirection,
    type ReaderHeading,
    type ReaderPage,
} from "./pages"
import { ReaderCoach, detectDevice, type CoachDevice } from "./ReaderCoach"
import { swissType, swissTypeVars } from "./swissType"
import { attachEditorialLayout } from "./editorialLayout"
import { loadJapaneseFont } from "./fonts.client"
import { ThemeToggle } from "../siteTheme/ThemeToggle"
import { gestureTakenBy } from "../shared/gestureOwner"
import "./reader.css"
import "./editorial.css"
import "./prose.css"

// Chapter reader: turns the article into pages (cover → intro → one page per h2) that
// flip like an e-book, plus an "all" mode that shows everything. The body is server-rendered;
// this component only tags the body's top-level children with their chapter
// (data-cr-g) and toggles attributes on the reader root (.cr) — CSS does the hiding,
// so React-rendered body nodes are never moved.
//
// Controls (page mode): touch = swipe, mouse = left click (previous) / right click (next),
// Ctrl + right click = the browser's own menu, ← → keys.

type Mode = "page" | "all"

const COACH_KEY = "cr-coach-seen-v1"
/** Last chosen view (Article Editor: 縦に全部 / ページごと), remembered like the editor does. */
const VIEW_KEY = "cr-view-v1"
const INTERACTIVE =
    'a, button, input, textarea, select, label, summary, video, audio, iframe, object, embed, pre, [role="button"], [role="tab"], [contenteditable=""], [contenteditable="true"], .cr-bar, .cr-toc, .cr-coach, .cr-pager, .term, .term-pop, .ai-box__toggle'
const NO_SWIPE = ".cr-bar, .cr-toc, .cr-coach, [data-site-nav]"

const storage = {
    get(key: string): string | null {
        try {
            return window.localStorage.getItem(key)
        } catch {
            return null
        }
    },
    set(key: string, value: string) {
        try {
            window.localStorage.setItem(key, value)
        } catch {
            /* storage unavailable: the coach just shows again next time */
        }
    },
}

const isTyping = (el: Element | null) =>
    !!el && (/^(input|textarea|select)$/i.test(el.tagName) || (el as HTMLElement).isContentEditable)

/** True when the touch started inside something that scrolls sideways (tables, code). */
function inHorizontalScroller(target: Element): boolean {
    for (let el: Element | null = target; el && el !== document.documentElement; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1) {
            const ox = window.getComputedStyle(el).overflowX
            if (ox === "auto" || ox === "scroll") return true
        }
    }
    return false
}

/** True when the touch started in a full-screen layer outside the article (e.g. the site's mobile menu). */
function inOverlay(target: Element, root: Element): boolean {
    for (let el: Element | null = target; el && el !== document.body; el = el.parentElement) {
        if (el === root) return false
        if (window.getComputedStyle(el).position === "fixed") {
            const r = el.getBoundingClientRect()
            if (r.width >= window.innerWidth * 0.8 && r.height >= window.innerHeight * 0.8) return true
        }
    }
    return false
}

/** Swipes that start this close to the screen edge belong to the browser (back / forward). */
const EDGE = 20
/** A pointer that moves farther than this between down and up is a scroll, not a tap. */
const TAP_SLOP = 10

/** 全文表示（縦に全部）: lines of text. */
const ScrollIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
        <path d="M5 5h14M5 9.5h14M5 14h14M5 18.5h9" />
    </svg>
)
/** ページごと: an open book (Article Editor's paged icon). */
const BookIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 5.5c2.8-1.2 5.8-1.2 9 .8 3.2-2 6.2-2 9-.8v13c-2.8-1.2-5.8-1.2-9 .8-3.2-2-6.2-2-9-.8z" />
        <path d="M12 6.3v13" />
    </svg>
)

const tabText = (p: ReaderPage) => (p.num ? `${p.num}. ${p.label}` : p.label)

export function ChapterReader({ headings, hasIntro: hasIntroGuess }: { headings: ReaderHeading[]; hasIntro: boolean }) {
    const anchorRef = useRef<HTMLDivElement>(null)
    const barRef = useRef<HTMLDivElement>(null)
    const tabsRef = useRef<HTMLDivElement>(null)
    const progressRef = useRef<HTMLElement>(null)
    const rootRef = useRef<HTMLElement | null>(null)
    const kidsRef = useRef<HTMLElement[]>([])

    const [pages, setPages] = useState<ReaderPage[]>(() => buildPages(headings, hasIntroGuess))
    const [mode, setMode] = useState<Mode>("page")
    const [page, setPage] = useState(0)
    const [ready, setReady] = useState(false)
    const [mapped, setMapped] = useState(false)
    // Bumped to re-run the layout effect when only the scroll target changes.
    const [tick, setTick] = useState(0)
    const [visited, setVisited] = useState<Set<number>>(() => new Set([0]))
    const [tocOpen, setTocOpen] = useState(false)
    const [coach, setCoach] = useState<CoachDevice | null>(null)
    const [pagerSlot, setPagerSlot] = useState<HTMLElement | null>(null)
    const [railSlot, setRailSlot] = useState<HTMLElement | null>(null)

    const stateRef = useRef({ mode, page, pages })
    useLayoutEffect(() => {
        stateRef.current = { mode, page, pages }
    })
    const dirRef = useRef(0)
    // Where to scroll once the new page is on screen (set by navigation, run after the DOM update).
    const scrollRef = useRef<{ page: number; anchor: string | null } | null>(null)

    // ---- Map the body's top-level children to chapters (and re-map when the body changes) ----
    useEffect(() => {
        const root = anchorRef.current?.closest<HTMLElement>(".cr") ?? null
        rootRef.current = root
        if (!root) return
        setPagerSlot(root.querySelector<HTMLElement>("[data-cr-pager-slot]"))
        setRailSlot(root.querySelector<HTMLElement>("[data-cr-rail-slot]"))
        const body = root.querySelector<HTMLElement>("[data-cr-body]")
        if (!body) return

        const map = () => {
            kidsRef.current.forEach((k) => {
                k.removeAttribute("data-cr-g")
                k.removeAttribute("data-cr-on")
            })
            const h2s = Array.from(body.querySelectorAll<HTMLElement>("h2"))
            const parent = h2s[0]?.parentElement ?? null
            const flat = !!parent && h2s.every((h) => h.parentElement === parent)
            if (!parent || !flat) {
                // No h2 (or h2s nested in different wrappers): the whole body is one page.
                body.setAttribute("data-cr-g", "0")
                kidsRef.current = [body]
                setPages(buildPages(h2s.length ? [] : headings, true))
                return
            }
            body.removeAttribute("data-cr-g")
            const kids = Array.from(parent.children) as HTMLElement[]
            const groups = groupChildren(kids.map((k) => k.tagName === "H2"))
            kids.forEach((k, i) => k.setAttribute("data-cr-g", String(groups[i])))
            kidsRef.current = kids
            const hasIntro = kids.some(
                (k, i) =>
                    groups[i] === 0 &&
                    ((k.textContent ?? "").trim() !== "" || !!k.querySelector("img, picture, video, iframe, svg, table")),
            )
            const domHeadings: ReaderHeading[] = Array.from(body.querySelectorAll<HTMLElement>("h2, h3")).map((el) => ({
                id: el.dataset.headingId || el.id || "",
                text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
                level: el.tagName === "H2" ? 2 : 3,
            }))
            const serverH2 = headings.filter((h) => h.level === 2).length
            setPages(buildPages(serverH2 === h2s.length ? headings : domHeadings, hasIntro))
        }

        let frame = 0
        const mo = new MutationObserver(() => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(remap)
        })
        // Re-map when the body's own children (or the h2 container's) change, e.g. live preview.
        const remap = () => {
            mo.disconnect()
            map()
            mo.observe(body, { childList: true })
            const parent = body.querySelector("h2")?.parentElement
            if (parent && parent !== body) mo.observe(parent, { childList: true })
            setMapped(true)
        }
        remap()
        return () => {
            cancelAnimationFrame(frame)
            mo.disconnect()
        }
    }, [headings])

    // ---- Apply the current page to the DOM ----
    useLayoutEffect(() => {
        const root = rootRef.current
        if (!root || !ready) return
        const current = pages[page]
        root.setAttribute("data-cr-mode", mode)
        root.setAttribute("data-cr-at", mode === "page" && page === 0 ? "cover" : "body")
        root.toggleAttribute("data-cr-last", mode === "all" || page === pages.length - 1)
        kidsRef.current.forEach((k) => k.toggleAttribute("data-cr-on", mode === "all" || (current?.group != null && k.getAttribute("data-cr-g") === String(current.group))))
        const main = root.querySelector<HTMLElement>(".cr-main")
        if (main && dirRef.current && mode === "page") {
            main.classList.remove("cr-in-l", "cr-in-r")
            void main.offsetWidth
            main.classList.add(dirRef.current > 0 ? "cr-in-r" : "cr-in-l")
        }
        dirRef.current = 0
        const pending = scrollRef.current
        scrollRef.current = null
        if (pending) {
            const el = pending.anchor
                ? root.querySelector<HTMLElement>(`[id="${CSS.escape(pending.anchor)}"], [data-heading-id="${CSS.escape(pending.anchor)}"]`)
                : null
            if (el) el.scrollIntoView({ block: "start" })
            else if (pending.page === 0) window.scrollTo({ top: 0 })
            else if (anchorRef.current) window.scrollTo({ top: anchorRef.current.getBoundingClientRect().top + window.scrollY })
        }
    }, [mode, page, pages, ready, tick])

    // ---- Navigation ----
    const writeHash = useCallback((key: string | null) => {
        const url = key ? `#${encodeURIComponent(key)}` : window.location.pathname + window.location.search
        if (window.location.hash !== (key ? `#${encodeURIComponent(key)}` : "")) window.history.replaceState(window.history.state, "", url)
    }, [])

    const showPage = useCallback(
        (target: number, anchor: string | null = null) => {
            const { pages: ps, page: cur, mode: m } = stateRef.current
            const next = clampPage(target, ps.length)
            if (m === "page" && next === cur && !anchor) return
            dirRef.current = m === "page" ? Math.sign(next - cur) : 0
            storage.set(VIEW_KEY, "page")
            setMode("page")
            setPage(next)
            setVisited((v) => (v.has(next) ? v : new Set(v).add(next)))
            setTocOpen(false)
            writeHash(anchor ?? ps[next]?.key ?? null)
            scrollRef.current = { page: next, anchor }
            setTick((t) => t + 1)
        },
        [writeHash],
    )

    const showAll = useCallback(
        (anchor: string | null = null) => {
            storage.set(VIEW_KEY, "all")
            setMode("all")
            setTocOpen(false)
            writeHash(anchor ?? ALL_KEY)
            scrollRef.current = { page: 1, anchor }
            setTick((t) => t + 1)
        },
        [writeHash],
    )

    const go = useCallback((delta: number) => {
        const { mode: m, page: cur } = stateRef.current
        if (m !== "page") return
        showPage(cur + delta)
    }, [showPage])

    const groupOf = useCallback((id: string): number | null => {
        const root = rootRef.current
        if (!root) return null
        const el = root.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"], [data-heading-id="${CSS.escape(id)}"]`)
        const owner = el?.closest<HTMLElement>("[data-cr-g]")
        return owner ? Number(owner.getAttribute("data-cr-g")) : null
    }, [])

    const route = useCallback(() => {
        const r = parseHash(window.location.hash, stateRef.current.pages, groupOf)
        if (r.mode === "all") {
            setMode("all")
            scrollRef.current = { page: 1, anchor: null }
            setTick((t) => t + 1)
            return
        }
        setMode("page")
        setPage(r.page)
        setVisited((v) => new Set(v).add(r.page))
        scrollRef.current = { page: r.page, anchor: r.anchor }
        setTick((t) => t + 1)
    }, [groupOf])

    // First route once the chapters are mapped; then follow hash changes.
    useEffect(() => {
        if (ready || !mapped) return
        // No hash: full text unless the reader chose "page by page" before (Azuma 2026-12-20: 縦に全部 by default).
        if (!window.location.hash && storage.get(VIEW_KEY) !== "page") {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time choice of the first view
            setMode("all")
        } else route()
        // One-time switch from the server layout (everything shown) to the paged reader.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setReady(true)
        // The browser scrolls to a #heading after load in the full layout; redo it on the paged one.
        const onLoad = () => route()
        if (document.readyState !== "complete") window.addEventListener("load", onLoad, { once: true })
        return () => window.removeEventListener("load", onLoad)
    }, [mapped, ready, route])

    useEffect(() => {
        window.addEventListener("hashchange", route)
        return () => window.removeEventListener("hashchange", route)
    }, [route])

    // ---- Coach (how to turn pages): the first time pages are shown, reopen from the bar ----
    // Full text is the default now (2026-12-20), so it waits until the reader turns to pages.
    useEffect(() => {
        if (!ready || mode !== "page" || storage.get(COACH_KEY)) return
        const t = window.setTimeout(() => {
            setCoach(detectDevice())
        }, 700)
        return () => window.clearTimeout(t)
    }, [ready, mode])

    const closeCoach = useCallback(() => {
        setCoach(null)
        storage.set(COACH_KEY, "1")
    }, [])

    // ---- Input: clicks, right clicks, keys, swipes, in-page links ----
    useEffect(() => {
        const root = rootRef.current
        if (!root || !ready) return
        let pointer = "mouse"
        let clickTimer = 0
        let sx = 0, sy = 0, st = 0, swipeOk = false

        const onPointerDown = (e: PointerEvent) => {
            pointer = e.pointerType || "mouse"
        }

        const onClick = (e: MouseEvent) => {
            const target = e.target as Element
            // Cover buttons and other data-cr-go controls work in every mode.
            const goBtn = target.closest<HTMLElement>("[data-cr-go]")
            if (goBtn && root.contains(goBtn)) {
                e.preventDefault()
                const what = goBtn.dataset.crGo
                if (what === "next") showPage(1)
                else if (what === "all") showAll()
                else if (what === "toc") setTocOpen(true)
                return
            }
            // In-page #links (TOC, heading link icons, footnotes): open the right chapter first.
            const link = target.closest<HTMLAnchorElement>('a[href^="#"]')
            if (link && root.contains(link) && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
                let id = ""
                try {
                    id = decodeURIComponent((link.getAttribute("href") ?? "").slice(1))
                } catch {
                    id = ""
                }
                if (!id) return
                const r = parseHash("#" + id, stateRef.current.pages, groupOf)
                if (stateRef.current.mode === "all") {
                    e.preventDefault()
                    showAll(id)
                } else if (r.mode === "page" && (r.page > 0 || id === "")) {
                    e.preventDefault()
                    showPage(r.page, r.anchor)
                }
                // Otherwise (target outside the chapters) let the browser follow the link.
                return
            }
            // Left click = previous page (mouse only, page mode, not on controls, not while selecting text).
            if (stateRef.current.mode !== "page" || pointer !== "mouse" || e.button !== 0) return
            if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            if (target.closest(INTERACTIVE)) return
            if (window.getSelection()?.toString()) return
            window.clearTimeout(clickTimer)
            if (e.detail > 1) return // double click selects a word: don't flip
            clickTimer = window.setTimeout(() => {
                if (!window.getSelection()?.toString()) go(-1)
            }, 250)
        }

        const onContextMenu = (e: MouseEvent) => {
            // Right click = next page. Ctrl + right click keeps the browser's menu.
            if (stateRef.current.mode !== "page" || pointer !== "mouse" || e.ctrlKey) return
            const target = e.target as Element
            if (target.closest(".cr-coach") || isTyping(target)) return
            e.preventDefault()
            setTocOpen(false)
            go(1)
        }

        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setTocOpen(false)
                return
            }
            if (stateRef.current.mode !== "page" || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
            if (isTyping(document.activeElement) || document.querySelector(".cr-coach")) return
            if (e.key === "ArrowRight") {
                e.preventDefault()
                go(1)
            } else if (e.key === "ArrowLeft") {
                e.preventDefault()
                go(-1)
            }
        }

        const onTouchStart = (e: TouchEvent) => {
            const t = e.touches[0]
            const target = e.target as Element
            // Anywhere in the window counts, not only the article body.
            swipeOk =
                stateRef.current.mode === "page" &&
                e.touches.length === 1 &&
                t.clientX > EDGE &&
                t.clientX < window.innerWidth - EDGE &&
                !target.closest(NO_SWIPE) &&
                !inHorizontalScroller(target) &&
                !inOverlay(target, root)
            sx = t.clientX
            sy = t.clientY
            st = Date.now()
        }
        const onTouchEnd = (e: TouchEvent) => {
            if (!swipeOk) return
            swipeOk = false
            // One owner per gesture: another plugin (the Journal wave's pull) already took this one.
            if (gestureTakenBy("chapterReader")) return
            const t = e.changedTouches[0]
            if (window.getSelection()?.toString()) return
            const dir = swipeDirection(t.clientX - sx, t.clientY - sy, Date.now() - st)
            if (dir) go(dir)
        }

        root.addEventListener("pointerdown", onPointerDown, { capture: true })
        root.addEventListener("click", onClick)
        root.addEventListener("contextmenu", onContextMenu)
        window.addEventListener("touchstart", onTouchStart, { passive: true })
        window.addEventListener("touchend", onTouchEnd, { passive: true })
        document.addEventListener("keydown", onKey)
        return () => {
            window.clearTimeout(clickTimer)
            root.removeEventListener("pointerdown", onPointerDown, { capture: true })
            root.removeEventListener("click", onClick)
            root.removeEventListener("contextmenu", onContextMenu)
            window.removeEventListener("touchstart", onTouchStart)
            window.removeEventListener("touchend", onTouchEnd)
            document.removeEventListener("keydown", onKey)
        }
    }, [ready, go, showAll, showPage, groupOf])

    // ---- Editorial Studio type scale: body size / line pitch follow the screen width ----
    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        let frame = 0
        const apply = () => {
            const vw = document.documentElement.clientWidth || window.innerWidth
            for (const [k, v] of Object.entries(swissTypeVars(swissType(vw)))) root.style.setProperty(k, v)
        }
        const onResize = () => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(apply)
        }
        apply()
        window.addEventListener("resize", onResize)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener("resize", onResize)
        }
    }, [])

    // ---- Noto Sans JP after the first paint (fonts.client.ts), as in Editorial Studio ----
    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        return loadJapaneseFont(root)
    }, [])

    // ---- Article Editor layout: wide boxes (tables, code, pictures) and headings on the line grid ----
    const layoutRef = useRef<ReturnType<typeof attachEditorialLayout> | null>(null)
    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        const l = attachEditorialLayout(root)
        layoutRef.current = l
        return () => {
            l.dispose()
            layoutRef.current = null
        }
    }, [])
    // A page turn shows other chapters: measure them once they are on screen.
    useEffect(() => {
        layoutRef.current?.run()
    }, [ready, mode, page, pages])

    // ---- Bar height → sticky offsets; progress line; stuck headings; spy in "all" mode ----
    useEffect(() => {
        const root = rootRef.current
        const bar = barRef.current
        if (!root || !bar) return
        const ro = new ResizeObserver(() => root.style.setProperty("--cr-bar-h", `${bar.offsetHeight}px`))
        ro.observe(bar)
        return () => ro.disconnect()
    }, [])

    const [spy, setSpy] = useState(-1)
    useEffect(() => {
        const root = rootRef.current
        const bar = barRef.current
        if (!root || !bar || !ready) return
        let ticking = false
        const update = () => {
            ticking = false
            const { mode: m, page: cur, pages: ps } = stateRef.current
            const prog = progressRef.current
            if (prog) {
                if (m === "page") prog.style.width = `${ps.length > 1 ? (cur / (ps.length - 1)) * 100 : 100}%`
                else {
                    const r = root.getBoundingClientRect()
                    const span = r.height - window.innerHeight
                    prog.style.width = `${span > 0 ? Math.min(100, Math.max(0, (-r.top / span) * 100)) : 100}%`
                }
            }
            // The site's fixed header slides in on scroll-up: keep the bar just below it.
            const header = Array.from(document.querySelectorAll<HTMLElement>("header")).find(
                (h) => !root.contains(h) && window.getComputedStyle(h).position === "fixed",
            )
            const hb = header ? header.getBoundingClientRect() : null
            const stick = hb && hb.height > 0 && hb.bottom > 0 ? Math.round(hb.bottom) : 0
            root.style.setProperty("--cr-stick", `${stick}px`)
            const top = stick + bar.offsetHeight + 1
            root.querySelectorAll<HTMLElement>("[data-cr-body] h2").forEach((h) => {
                const rect = h.getBoundingClientRect()
                h.classList.toggle("cr-stuck", rect.height > 0 && rect.top <= top && rect.top >= top - 2)
            })
            if (m === "all") {
                const line = top + 80
                let k = 0
                ps.forEach((p, i) => {
                    if (p.group == null) return
                    const first = kidsRef.current.find((el) => el.getAttribute("data-cr-g") === String(p.group))
                    if (first && first.getBoundingClientRect().top <= line) k = i
                })
                setSpy(k)
                setVisited((v) => (v.has(k) ? v : new Set(v).add(k)))
            }
        }
        const onScroll = () => {
            if (ticking) return
            ticking = true
            requestAnimationFrame(update)
        }
        update()
        window.addEventListener("scroll", onScroll, { passive: true })
        window.addEventListener("resize", onScroll)
        document.addEventListener("transitionend", onScroll)
        document.addEventListener("transitionrun", onScroll)
        // The header's slide is a CSS transition: follow it frame by frame for its duration.
        let follow = 0
        const onRun = () => {
            const end = performance.now() + 600
            const step = () => {
                update()
                if (performance.now() < end) follow = requestAnimationFrame(step)
            }
            cancelAnimationFrame(follow)
            follow = requestAnimationFrame(step)
        }
        document.addEventListener("transitionstart", onRun)
        return () => {
            cancelAnimationFrame(follow)
            document.removeEventListener("transitionstart", onRun)
            document.removeEventListener("transitionend", onScroll)
            document.removeEventListener("transitionrun", onScroll)
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
        }
    }, [ready, mode, page, pages])

    // Keep the selected tab in view.
    useEffect(() => {
        const box = tabsRef.current
        const sel = box?.querySelector<HTMLElement>('[aria-selected="true"]')
        if (!box || !sel) return
        box.scrollTo({ left: sel.offsetLeft - box.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2, behavior: "smooth" })
    }, [mode, page, pages])

    // Close the TOC on a tap / click outside the bar. Only a real tap closes it: a touch that
    // turns into a scroll (pointercancel, or the finger moves) keeps it open, so the page can be
    // scrolled on touch devices without losing the list.
    useEffect(() => {
        if (!tocOpen) return
        let start: { id: number; x: number; y: number } | null = null
        const outside = (e: PointerEvent) => !barRef.current?.contains(e.target as Node)
        const onDown = (e: PointerEvent) => {
            start = outside(e) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
        }
        const onUp = (e: PointerEvent) => {
            const s = start
            start = null
            if (!s || s.id !== e.pointerId || !outside(e)) return
            if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > TAP_SLOP) return
            setTocOpen(false)
        }
        const onCancel = () => {
            start = null
        }
        document.addEventListener("pointerdown", onDown)
        document.addEventListener("pointerup", onUp)
        document.addEventListener("pointercancel", onCancel)
        return () => {
            document.removeEventListener("pointerdown", onDown)
            document.removeEventListener("pointerup", onUp)
            document.removeEventListener("pointercancel", onCancel)
        }
    }, [tocOpen])

    const pager = useMemo(() => {
        if (mode !== "page" || page === 0) return null
        const prev = page > 0 ? pages[page - 1] : null
        const next = page < pages.length - 1 ? pages[page + 1] : null
        return (
            <nav className="cr-pager" aria-label="章の移動">
                {prev && (
                    <button type="button" className="cr-pg cr-pg-prev" onClick={() => showPage(page - 1)}>
                        <small>← 前のページ</small>
                        <span>{tabText(prev)}</span>
                    </button>
                )}
                <span className="cr-pos" aria-label={`${page} / ${pages.length - 1} ページ`}>
                    {page} / {pages.length - 1}
                </span>
                {next && (
                    <button type="button" className="cr-pg cr-pg-next" onClick={() => showPage(page + 1)}>
                        <small>次のページ →</small>
                        <span>{tabText(next)}</span>
                    </button>
                )}
            </nav>
        )
    }, [mode, page, pages, showPage])

    return (
        <>
            <div ref={anchorRef} className="cr-anchor" aria-hidden="true" />
            <div ref={barRef} className="cr-bar" data-slot="toc">
                <div className="cr-bar-in">
                    <button
                        type="button"
                        className="cr-chip cr-tocbtn"
                        aria-expanded={tocOpen}
                        aria-controls="cr-toc"
                        onClick={() => setTocOpen((o) => !o)}
                    >
                        目次
                    </button>
                    <div ref={tabsRef} className="cr-tabs" role="tablist" aria-label="ページ">
                        {pages.map((p, i) => (
                            <button
                                key={`${p.key}-${i}`}
                                type="button"
                                role="tab"
                                className={`cr-tab${visited.has(i) ? " cr-read" : ""}${mode === "all" && spy === i ? " cr-spy" : ""}`}
                                aria-selected={mode === "page" && page === i}
                                title={p.title}
                                onClick={() => showPage(i)}
                            >
                                <span className="cr-dot" aria-hidden="true" />
                                {tabText(p)}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="cr-chip cr-view"
                        aria-label={mode === "all" ? "ページごとに表示する" : "全文を表示する"}
                        title={mode === "all" ? "ページごとに表示" : "全文を表示"}
                        onClick={() => {
                            if (stateRef.current.mode === "all") showPage(Math.max(1, spy))
                            else showAll()
                        }}
                    >
                        {mode === "all" ? <BookIcon /> : <ScrollIcon />}
                    </button>
                    <ThemeToggle className="cr-theme" />
                    <button
                        type="button"
                        className="cr-chip cr-help"
                        aria-label="めくり方"
                        title="めくり方"
                        onClick={() => setCoach(detectDevice())}
                    >
                        ?
                    </button>
                </div>
                <div className="cr-progress" aria-hidden="true">
                    <i ref={progressRef} />
                </div>
                {tocOpen && (
                    <div id="cr-toc" className="cr-toc">
                        <ol>
                            {pages.map((p, i) => (
                                <li key={`${p.key}-${i}`}>
                                    <button
                                        type="button"
                                        className={`cr-toc-item${mode === "page" && page === i ? " cr-now" : ""}`}
                                        onClick={() => (mode === "all" && p.group != null ? showAll(p.key || null) : showPage(i))}
                                    >
                                        <span className="cr-toc-num">{p.num ?? "–"}</span>
                                        <span className="cr-toc-t">{p.title}</span>
                                    </button>
                                    {p.subs.length > 0 && (
                                        <ul className="cr-toc-sub">
                                            {p.subs.map((s) => (
                                                <li key={s.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => (mode === "all" ? showAll(s.id) : showPage(i, s.id))}
                                                    >
                                                        {s.text}
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                            ))}
                        </ol>
                    </div>
                )}
            </div>
            {pagerSlot && pager ? createPortal(pager, pagerSlot) : null}
            {railSlot
                ? createPortal(
                      <nav className="cr-railtoc" aria-label="目次">
                          <h2>目次</h2>
                          <ol>
                              {pages.map((p, i) =>
                                  i === 0 ? null : (
                                      <li key={`${p.key}-${i}`}>
                                          <button
                                              type="button"
                                              className={(mode === "all" ? spy === i : page === i) ? "on" : undefined}
                                              aria-current={(mode === "all" ? spy === i : page === i) ? "true" : undefined}
                                              onClick={() => (mode === "all" && p.group != null ? showAll(p.key || null) : showPage(i))}
                                          >
                                              <span className="cr-rail-n">{p.num ?? "–"}</span>
                                              <span>{p.title}</span>
                                          </button>
                                      </li>
                                  ),
                              )}
                          </ol>
                      </nav>,
                      railSlot,
                  )
                : null}
            {coach && <ReaderCoach device={coach} onClose={closeCoach} />}
        </>
    )
}
