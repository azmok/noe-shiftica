"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { BadgeJapaneseYen, Code2, FileText, Home, LayoutGrid, MessageCircle, MoveVertical, PenLine, Search, User, Waves, X } from "lucide-react"
import { setSmoothScroll, smoothScrollOffered, smoothScrollOn, subscribeSmoothScroll } from "@/plugins/shared/smoothScroll"
import { activeTab, blogSection, docHref, hideNavOn, searchDocs, type SearchDoc } from "./search"
import { isBlankPoint, isDoubleTap, type Tap } from "./blankTap"
import { playMorph, type Point } from "./navMorph"
import { COACH_EVENT, COACH_KEY, NavCoach } from "./NavCoach"
import "./siteNav.css"
import { BrandMark } from "@/plugins/brandGraphics/BrandMark"

// The site's only navigation (glass).
// Phone and portrait screens (iPad upright too): a vertical rail at the bottom-left ("B. Left Rail").
// Landscape screens of 768px or more (PC, iPad sideways): the same look as one bar at the bottom,
// a little left of center on the page grid, with the bookmark at the bottom edge.
// Every page opens with the nav hidden (nothing shows). A double tap / double click on an empty part
// of the page grows it out of a small sphere at that point; the same gesture again sends it back
// into a sphere that shrinks away there (Azuma 2026-12-20). Esc and page changes hide it too.
// First visit: a guide (NavCoach) shows the gesture and stays until the visitor really does it.
// Both: Blog opens a small panel with General (/blog) and Dev (/dev).
// Search turns the nav into an input at the bottom; results show above it.

const TABS = [
    { key: "home", label: "Home", href: "/", Icon: Home },
    { key: "services", label: "Services", href: "/services", Icon: LayoutGrid },
    { key: "about", label: "About", href: "/about", Icon: User },
] as const

const DESK_LINKS = [
    { label: "Services", href: "/services", match: /^\/services(\/|$)/, Icon: LayoutGrid },
    { label: "Pricing", href: "/#pricing", match: null, Icon: BadgeJapaneseYen },
    { label: "About", href: "/about", match: /^\/about(\/|$)/, Icon: User },
]

const BLOG_ITEMS = [
    { key: "general", label: "General", note: "読みもの・お知らせ", href: "/blog", Icon: PenLine },
    { key: "dev", label: "Dev", note: "技術の記事", href: "/dev", Icon: Code2 },
] as const

const CONSULT_HREF = "/#contact"
const KIND_LABEL = { blog: "General", dev: "Dev" } as const

let indexPromise: Promise<SearchDoc[] | null> | null = null
/** null = the index could not be loaded. A failure is not kept: the next open tries again. */
function loadIndex(): Promise<SearchDoc[] | null> {
    indexPromise ??= fetch("/api/search-index")
        .then((r) => {
            if (!r.ok) throw new Error(`search-index ${r.status}`)
            return r.json()
        })
        .then((j: { docs?: unknown }) => (Array.isArray(j.docs) ? (j.docs as SearchDoc[]) : []))
        .catch(() => {
            indexPromise = null
            return null
        })
    return indexPromise
}

/** The nav shape on screen now: the rail (phone, portrait) or the bar (landscape). */
function shownNav(root: HTMLElement | null): HTMLElement | null {
    return Array.from(root?.querySelectorAll<HTMLElement>(".sn-rail, .sn-deskbar") ?? []).find((el) => getComputedStyle(el).display !== "none") ?? null
}
function navCenter(root: HTMLElement | null): Point {
    const r = shownNav(root)?.getBoundingClientRect()
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

const isTyping = (el: Element | null) =>
    !!el && (/^(input|textarea|select)$/i.test(el.tagName) || (el as HTMLElement).isContentEditable)

/** The sub panel under Blog: General and Dev. */
function BlogPanel({ section, onPick }: { section: "general" | "dev" | null; onPick: () => void }) {
    return (
        <div className="sn-sub sn-glass" role="menu" aria-label="Blog">
            {BLOG_ITEMS.map(({ key, label, note, href, Icon }, i) => (
                <Link
                    key={key}
                    href={href}
                    role="menuitem"
                    className="sn-subitem"
                    aria-current={section === key ? "page" : undefined}
                    style={{ animationDelay: `${i * 60}ms` }}
                    onClick={onPick}
                >
                    <span className="sn-subicon">
                        <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="sn-subtext">
                        <span className="sn-sublabel">{label}</span>
                        <span className="sn-subnote">{note}</span>
                    </span>
                </Link>
            ))}
        </div>
    )
}

/**
 * Smooth scroll on / off, at the end of the menu, only while the article list is on the page
 * (it offers the switch: shared/smoothScroll). An experiment to compare the two (Azuma 2026-12-20).
 */
function SmoothSwitch() {
    const offered = useSyncExternalStore(subscribeSmoothScroll, smoothScrollOffered, () => false)
    const on = useSyncExternalStore(subscribeSmoothScroll, smoothScrollOn, () => true)
    if (!offered) return null
    return (
        <button
            type="button"
            className="sn-tab sn-smooth"
            aria-pressed={on}
            aria-label={on ? "スムーズスクロール：オン（押すとオフ）" : "スムーズスクロール：オフ（押すとオン）"}
            onClick={() => setSmoothScroll(!on)}
        >
            {on ? <Waves size={19} strokeWidth={1.8} aria-hidden="true" /> : <MoveVertical size={19} strokeWidth={1.8} aria-hidden="true" />}
            <span>Smooth</span>
            <span className="sn-smooth-state" aria-hidden="true">{on ? "ON" : "OFF"}</span>
        </button>
    )
}

export function SiteNav() {
    const pathname = usePathname() ?? "/"
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState("")
    const [docs, setDocs] = useState<SearchDoc[] | null>(null)
    const [loadFailed, setLoadFailed] = useState(false)
    const [cursor, setCursor] = useState(0)
    const [blogOpen, setBlogOpen] = useState(false)
    const [hidden, setHidden] = useState(true) // phone rail starts hidden on every page
    const inputRef = useRef<HTMLInputElement>(null)
    const rootRef = useRef<HTMLDivElement>(null)
    // Latest values for the window-level listeners.
    const live = useRef({ isHidden: true, open: false })

    const results = useMemo(() => (docs ? searchDocs(docs, query, 8) : []), [docs, query])
    const tab = activeTab(pathname)
    const section = blogSection(pathname)

    const openSearch = useCallback(() => {
        setOpen(true)
        setBlogOpen(false)
        setLoadFailed(false)
        loadIndex().then((d) => (d ? setDocs(d) : setLoadFailed(true)))
    }, [])
    const closeSearch = useCallback((refocus = true) => {
        setOpen(false)
        setQuery("")
        setCursor(0)
        if (!refocus) return
        // Two search buttons exist (rail / pill); focus the one on screen.
        requestAnimationFrame(() => {
            const btns = rootRef.current?.querySelectorAll<HTMLButtonElement>("[data-sn-search]") ?? []
            Array.from(btns).find((b) => b.offsetParent !== null)?.focus()
        })
    }, [])

    // Close everything on navigation (reset during render, React's pattern for "state follows a prop").
    const [lastPath, setLastPath] = useState(pathname)
    if (pathname !== lastPath) {
        setLastPath(pathname)
        setOpen(false)
        setQuery("")
        setCursor(0)
        setBlogOpen(false)
        setHidden(true)
    }

    useEffect(() => {
        if (open) inputRef.current?.focus()
    }, [open])

    // "/" or Ctrl/⌘+K opens search from anywhere (not while typing). Esc closes the Blog panel.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                openSearch()
            } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(document.activeElement)) {
                e.preventDefault()
                openSearch()
            } else if (e.key === "Escape") {
                setBlogOpen(false)
            }
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [openSearch])

    // The Blog panel closes on a tap or click anywhere outside the nav.
    useEffect(() => {
        if (!blogOpen) return
        const onDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setBlogOpen(false)
        }
        document.addEventListener("pointerdown", onDown)
        return () => document.removeEventListener("pointerdown", onDown)
    }, [blogOpen])

    useEffect(() => {
        live.current = { isHidden: hidden && !open && !blogOpen, open }
    })

    /* ---------- show / hide: the sphere morph ---------- */
    const busy = useRef(false)
    const lastPoint = useRef<Point | null>(null)
    const visibleNav = useCallback(() => shownNav(rootRef.current), [])
    const [coach, setCoach] = useState<null | "try" | "done">(null)
    const coachRef = useRef(coach)
    useEffect(() => { coachRef.current = coach })
    const showAt = useCallback((p: Point) => {
        const nav = visibleNav()
        if (busy.current) return
        lastPoint.current = p
        if (!nav) { setHidden(false); return }
        busy.current = true
        playMorph("in", p, nav, () => setHidden(false)).then(() => { busy.current = false })
        if (coachRef.current === "try") {
            try { localStorage.setItem(COACH_KEY, "done") } catch { /* private mode */ }
            setCoach("done")
            window.setTimeout(() => setCoach(null), 2600)
        }
    }, [visibleNav])
    const hideAt = useCallback((p: Point) => {
        const nav = visibleNav()
        if (busy.current) return
        const done = () => { setHidden(true); setBlogOpen(false) }
        if (!nav) { done(); return }
        busy.current = true
        playMorph("out", p, nav, done).then(() => { busy.current = false })
    }, [visibleNav])
    const toggleAt = useCallback((p: Point) => {
        if (live.current.open) return
        if (live.current.isHidden) showAt(p)
        else hideAt(p)
    }, [showAt, hideAt])

    // Double tap (touch / pen) or double click (mouse) on an empty part of the page.
    useEffect(() => {
        let prev: Tap | null = null
        let down: Tap | null = null
        let lastTouch = -1e9
        const onDown = (e: PointerEvent) => {
            if (e.pointerType === "mouse") return
            lastTouch = e.timeStamp
            down = { t: e.timeStamp, x: e.clientX, y: e.clientY }
        }
        const onUp = (e: PointerEvent) => {
            if (e.pointerType === "mouse" || !down) return
            const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || e.timeStamp - down.t > 400
            down = null
            const cur = { t: e.timeStamp, x: e.clientX, y: e.clientY }
            if (moved || !isBlankPoint(e.target as Element, cur.x, cur.y)) { prev = null; return }
            if (isDoubleTap(prev, cur)) { prev = null; toggleAt(cur) }
            else prev = cur
        }
        const onCancel = () => { down = null; prev = null }
        const onDbl = (e: MouseEvent) => {
            if (e.timeStamp - lastTouch < 1000) return // a touch double tap was handled above
            if (!isBlankPoint(e.target as Element, e.clientX, e.clientY)) return
            window.getSelection()?.removeAllRanges()
            toggleAt({ x: e.clientX, y: e.clientY })
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !live.current.isHidden && !live.current.open) hideAt(lastPoint.current ?? navCenter(rootRef.current))
        }
        document.addEventListener("pointerdown", onDown, { passive: true, capture: true })
        document.addEventListener("pointerup", onUp, { passive: true, capture: true })
        document.addEventListener("pointercancel", onCancel, { passive: true, capture: true })
        document.addEventListener("dblclick", onDbl)
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("pointerdown", onDown, { capture: true })
            document.removeEventListener("pointerup", onUp, { capture: true })
            document.removeEventListener("pointercancel", onCancel, { capture: true })
            document.removeEventListener("dblclick", onDbl)
            document.removeEventListener("keydown", onKey)
        }
    }, [toggleAt, hideAt])

    /* ---------- first-visit guide ---------- */
    const [touch, setTouch] = useState(false)
    useEffect(() => {
        const isTouch = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches
        const show = () => { setTouch(isTouch()); setHidden(true); setBlogOpen(false); setCoach("try") }
        window.addEventListener(COACH_EVENT, show)
        let seen = false
        try { seen = localStorage.getItem(COACH_KEY) === "done" } catch { seen = true }
        let timer = 0
        if (!seen) {
            // Wait for the chapter reader's own first-visit guide to go first.
            const tryShow = () => {
                if (hideNavOn(window.location.pathname)) return
                if (document.querySelector(".cr-coach")) { timer = window.setTimeout(tryShow, 1500); return }
                setTouch(isTouch())
                setCoach((c) => c ?? "try")
            }
            timer = window.setTimeout(tryShow, 900)
        }
        return () => { window.removeEventListener(COACH_EVENT, show); window.clearTimeout(timer) }
    }, [])

    if (hideNavOn(pathname)) return null

    const go = (doc: SearchDoc | undefined) => {
        if (!doc) return
        router.push(docHref(doc))
        closeSearch(false)
    }

    const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown") {
            e.preventDefault()
            setCursor((c) => Math.min(results.length - 1, c + 1))
        } else if (e.key === "ArrowUp") {
            e.preventDefault()
            setCursor((c) => Math.max(0, c - 1))
        } else if (e.key === "Enter") {
            e.preventDefault()
            go(results[cursor])
        } else if (e.key === "Escape") {
            e.preventDefault()
            closeSearch()
        }
    }

    const status = docs === null ? (loadFailed ? "読み込めませんでした" : "読み込み中…") : results.length === 0 ? "見つかりませんでした" : `${results.length}件`
    const isHidden = hidden && !open && !blogOpen
    const toggleBlog = () => setBlogOpen((o) => !o)
    const closeBlog = () => setBlogOpen(false)
    const blogLabel = section === "dev" ? "Dev" : "Blog"

    return (
        <>
            {open && <button type="button" className="sn-scrim" aria-label="検索を閉じる" tabIndex={-1} onClick={() => closeSearch()} />}
            <div ref={rootRef} className="sn-root" data-site-nav data-open={open || undefined} data-hidden={isHidden || undefined}>
                {open ? (
                    <>
                        <div className="sn-panel sn-glass" id="sn-results">
                            <p className="sn-head">{query.trim() ? "検索結果" : "新しい記事"}</p>
                            {docs === null && loadFailed ? (
                                <p className="sn-empty">記事の一覧を読み込めませんでした。少し時間をおいて、もう一度開いてください。</p>
                            ) : docs !== null && results.length === 0 ? (
                                <p className="sn-empty">「{query.trim()}」に合う記事は見つかりませんでした。</p>
                            ) : (
                                <ul className="sn-list">
                                    {(docs === null ? [] : results).map((d, i) => (
                                        <li key={`${d.kind}/${d.slug}`}>
                                            <Link
                                                href={docHref(d)}
                                                className={i === cursor ? "sn-item on" : "sn-item"}
                                                onMouseEnter={() => setCursor(i)}
                                                onClick={() => closeSearch(false)}
                                            >
                                                <span className="sn-kind">{KIND_LABEL[d.kind]}</span>
                                                <span className="sn-title">{d.title}</span>
                                                {d.description && <span className="sn-desc">{d.description}</span>}
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <p className="sn-sr" aria-live="polite">
                                {status}
                            </p>
                        </div>
                        <div className="sn-bar">
                            <label className="sn-field sn-glass">
                                <Search size={20} strokeWidth={2} aria-hidden="true" />
                                <input
                                    ref={inputRef}
                                    type="search"
                                    value={query}
                                    onChange={(e) => {
                                        setQuery(e.target.value)
                                        setCursor(0)
                                    }}
                                    onKeyDown={onInputKey}
                                    placeholder="記事を検索"
                                    aria-label="記事を検索"
                                    aria-controls="sn-results"
                                    enterKeyHint="search"
                                    autoComplete="off"
                                />
                            </label>
                            <button type="button" className="sn-round sn-glass" aria-label="検索を閉じる" onClick={() => closeSearch()}>
                                <X size={22} strokeWidth={2} aria-hidden="true" />
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        {/* Phone: vertical rail */}
                        <nav className="sn-rail sn-glass" aria-label="サイト">
                            {TABS.slice(0, 2).map(({ key, label, href, Icon }) => (
                                <Link key={key} href={href} className="sn-tab" aria-current={tab === key ? "page" : undefined}>
                                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                                    <span>{label}</span>
                                </Link>
                            ))}
                            <button
                                    type="button"
                                    className="sn-tab"
                                    aria-current={tab === "blog" ? "page" : undefined}
                                    aria-expanded={blogOpen}
                                    aria-haspopup="menu"
                                    data-open={blogOpen || undefined}
                                    onClick={toggleBlog}
                                >
                                    <FileText size={20} strokeWidth={1.8} aria-hidden="true" />
                                    <span>{blogLabel}</span>
                                </button>
                            {TABS.slice(2).map(({ key, label, href, Icon }) => (
                                <Link key={key} href={href} className="sn-tab" aria-current={tab === key ? "page" : undefined}>
                                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                                    <span>{label}</span>
                                </Link>
                            ))}
                            <span className="sn-sep" aria-hidden="true" />
                            <button type="button" className="sn-tab" data-sn-search aria-label="記事を検索" onClick={openSearch}>
                                <Search size={20} strokeWidth={2} aria-hidden="true" />
                                <span>Search</span>
                            </button>
                            <Link href={CONSULT_HREF} className="sn-tab sn-tab-cta">
                                <MessageCircle size={19} strokeWidth={2} aria-hidden="true" />
                                <span>無料相談</span>
                            </Link>
                            <SmoothSwitch />
                        </nav>

                        {/* Wide screens (landscape): the same look laid out as one bar at the bottom */}
                        <nav className="sn-deskbar sn-glass" aria-label="サイト">
                            <Link href="/" className="sn-brand" aria-current={pathname === "/" ? "page" : undefined}>
                                <BrandMark size={22} variant="small" radius={5} />
                                Noe Shiftica<span aria-hidden="true">.</span>
                            </Link>
                            <span className="sn-sep" aria-hidden="true" />
                            {DESK_LINKS.map(({ label, href, match, Icon }) => (
                                <Link key={label} href={href} className="sn-tab" aria-current={match?.test(pathname) ? "page" : undefined}>
                                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                                    <span>{label}</span>
                                </Link>
                            ))}
                            <button
                                type="button"
                                className="sn-tab"
                                aria-current={tab === "blog" ? "page" : undefined}
                                aria-expanded={blogOpen}
                                aria-haspopup="menu"
                                data-open={blogOpen || undefined}
                                onClick={toggleBlog}
                            >
                                <FileText size={20} strokeWidth={1.8} aria-hidden="true" />
                                <span>{blogLabel}</span>
                            </button>
                            <span className="sn-sep" aria-hidden="true" />
                            <button type="button" className="sn-tab" data-sn-search aria-label="記事を検索（/）" title="検索（/ キー）" onClick={openSearch}>
                                <Search size={20} strokeWidth={2} aria-hidden="true" />
                                <span>Search</span>
                            </button>
                            <Link href={CONSULT_HREF} className="sn-tab sn-tab-cta">
                                <MessageCircle size={19} strokeWidth={2} aria-hidden="true" />
                                <span>無料相談</span>
                            </Link>
                            <SmoothSwitch />
                        </nav>
                        {/* Outside the glass on purpose: a blur inside another blur shows nothing behind it. */}
                        {blogOpen && <BlogPanel section={section} onPick={closeBlog} />}
                    </>
                )}
                {/* Keyboard: a "show the menu" button that appears on focus (the gesture needs a pointer). */}
                <button
                    type="button"
                    className="sn-skip"
                    aria-hidden={!isHidden}
                    tabIndex={isHidden ? 0 : -1}
                    onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect()
                        showAt({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
                    }}
                >
                    メニューを出す
                </button>
            </div>
            {coach && <NavCoach touch={touch} done={coach === "done"} onKeyboard={() => showAt({ x: window.innerWidth / 2, y: window.innerHeight / 2 })} />}
        </>
    )
}
