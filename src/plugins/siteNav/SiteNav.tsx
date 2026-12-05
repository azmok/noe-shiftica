"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronUp, Code2, FileText, Home, LayoutGrid, MessageCircle, PenLine, Search, User, X } from "lucide-react"
import { activeTab, blogSection, docHref, hideNavOn, isArticlePath, nextHidden, searchDocs, swipeX, type SearchDoc } from "./search"
import "./siteNav.css"

// The site's only navigation (glass).
// Phone (≤767px): a vertical rail at the bottom-left ("B. Left Rail"). Every page opens with it
// hidden: only a bookmark peeks out of the left edge. A tap or a right swipe on the bookmark (or a
// scroll up) slides the rail in; a left swipe on the rail (or a scroll down) slides it out again.
// On an article, a sideways swipe (a chapter turn) also hides it.
// PC (≥768px): one centered pill at the bottom.
// Both: Blog opens a small panel with General (/blog) and Dev (/dev).
// Search turns the nav into an input at the bottom; results show above it.

const TABS = [
    { key: "home", label: "Home", href: "/", Icon: Home },
    { key: "services", label: "Services", href: "/services", Icon: LayoutGrid },
    { key: "about", label: "About", href: "/about", Icon: User },
] as const

const DESK_LINKS = [
    { label: "Services", href: "/services", match: /^\/services(\/|$)/ },
    { label: "Pricing", href: "/#pricing", match: null },
    { label: "About", href: "/about", match: /^\/about(\/|$)/ },
]

const BLOG_ITEMS = [
    { key: "general", label: "General", note: "読みもの・お知らせ", href: "/blog", Icon: PenLine },
    { key: "dev", label: "Dev", note: "技術の記事", href: "/dev", Icon: Code2 },
] as const

const CONSULT_HREF = "/#contact"
const KIND_LABEL = { blog: "General", dev: "Dev" } as const

let indexPromise: Promise<SearchDoc[]> | null = null
function loadIndex(): Promise<SearchDoc[]> {
    indexPromise ??= fetch("/api/search-index")
        .then((r) => (r.ok ? r.json() : { docs: [] }))
        .then((j: { docs?: unknown }) => (Array.isArray(j.docs) ? (j.docs as SearchDoc[]) : []))
        .catch(() => {
            indexPromise = null
            return []
        })
    return indexPromise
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

export function SiteNav() {
    const pathname = usePathname() ?? "/"
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState("")
    const [docs, setDocs] = useState<SearchDoc[] | null>(null)
    const [cursor, setCursor] = useState(0)
    const [blogOpen, setBlogOpen] = useState(false)
    const [hidden, setHidden] = useState(true) // phone rail starts hidden on every page
    const inputRef = useRef<HTMLInputElement>(null)
    const rootRef = useRef<HTMLDivElement>(null)
    // Latest values for the window-level touch listeners, and until when a scroll up must not show the rail.
    const live = useRef({ isHidden: true, open: false, article: false })
    const quietUntil = useRef(0)

    const results = useMemo(() => (docs ? searchDocs(docs, query, 8) : []), [docs, query])
    const tab = activeTab(pathname)
    const section = blogSection(pathname)

    const openSearch = useCallback(() => {
        setOpen(true)
        setBlogOpen(false)
        loadIndex().then(setDocs)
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

    // Phone rail: hide while scrolling down, show on scroll up. (CSS applies it on phones only.)
    useEffect(() => {
        let lastY = window.scrollY
        let raf = 0
        const onScroll = () => {
            cancelAnimationFrame(raf)
            raf = requestAnimationFrame(() => {
                const y = Math.max(0, window.scrollY)
                // A chapter turn scrolls back up to the new chapter: that is not the reader asking for the nav.
                if (Date.now() < quietUntil.current) {
                    lastY = y
                    return
                }
                const next = nextHidden(lastY, y)
                if (next === null) return
                lastY = y
                setHidden(next)
                if (next) setBlogOpen(false)
            })
        }
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("scroll", onScroll)
        }
    }, [])


    useEffect(() => {
        live.current = { isHidden: hidden && !open && !blogOpen, open, article: isArticlePath(pathname) }
    })

    // Touch gestures (phone): pull the rail out by the bookmark, push it away on the rail, and
    // hide it when an article page is swiped sideways. The rail follows the finger while dragging.
    useEffect(() => {
        type Drag = { kind: "rail" | "handle" | "page"; x0: number; y0: number; t0: number; axis: "x" | "y" | null; dx: number; dy: number }
        let d: Drag | null = null
        let swallowClickUntil = 0
        const rail = () => rootRef.current?.querySelector<HTMLElement>(".sn-rail") ?? null
        const travel = (el: HTMLElement) => el.offsetWidth + 28 // matches translateX(calc(-100% - 28px))
        const place = (el: HTMLElement, x: number) => {
            const w = travel(el)
            el.style.transform = `translateX(${x}px)`
            el.style.opacity = String(Math.max(0, Math.min(1, 1 + x / w)))
        }
        const release = (el: HTMLElement | null) => {
            delete rootRef.current?.dataset.drag
            if (!el) return
            el.style.transform = ""
            el.style.opacity = ""
        }
        const onStart = (e: TouchEvent) => {
            d = null
            if (e.touches.length !== 1) return
            const target = e.target as Element
            const t = e.touches[0]
            const { isHidden, open: searching, article } = live.current
            let kind: Drag["kind"] | null = null
            if (target.closest(".sn-handle")) kind = isHidden ? "handle" : null
            else if (target.closest(".sn-rail")) kind = !isHidden && !searching ? "rail" : null
            else if (!target.closest("[data-site-nav]")) kind = article ? "page" : null
            if (kind) d = { kind, x0: t.clientX, y0: t.clientY, t0: Date.now(), axis: null, dx: 0, dy: 0 }
        }
        const onMove = (e: TouchEvent) => {
            if (!d || d.kind === "page") return
            const t = e.touches[0]
            d.dx = t.clientX - d.x0
            d.dy = t.clientY - d.y0
            if (!d.axis) {
                if (Math.abs(d.dx) < 8 && Math.abs(d.dy) < 8) return
                d.axis = Math.abs(d.dx) > Math.abs(d.dy) ? "x" : "y"
                if (d.axis === "x") rootRef.current?.setAttribute("data-drag", "")
            }
            const el = rail()
            if (d.axis !== "x" || !el) return
            const w = travel(el)
            // Past the resting place the rail only gives a little (rubber band).
            const rubber = (x: number) => (x > 0 ? Math.min(14, x * 0.2) : x)
            place(el, d.kind === "rail" ? rubber(d.dx) : rubber(Math.max(-w, -w + d.dx)))
        }
        const onEnd = (e: TouchEvent) => {
            if (!d) return
            const g = d
            d = null
            const t = e.changedTouches[0]
            const dx = t.clientX - g.x0
            const dy = t.clientY - g.y0
            const dir = swipeX(dx, dy, Date.now() - g.t0)
            if (g.kind === "page") {
                if (dir === 0) return
                quietUntil.current = Date.now() + 900
                setHidden(true)
                setBlogOpen(false)
                return
            }
            const el = rail()
            if (g.axis !== "x" || !el) return release(el)
            swallowClickUntil = Date.now() + 400 // a drag is not a tap on a tab
            const w = travel(el)
            release(el)
            if (g.kind === "rail" && (dir === -1 || dx < -w * 0.4)) {
                setHidden(true)
                setBlogOpen(false)
            } else if (g.kind === "handle" && (dir === 1 || dx > w * 0.4)) {
                setHidden(false)
            }
        }
        const onCancel = () => {
            d = null
            release(rail())
        }
        const onClick = (e: MouseEvent) => {
            if (Date.now() < swallowClickUntil) {
                e.preventDefault()
                e.stopPropagation()
            }
        }
        const root = rootRef.current
        window.addEventListener("touchstart", onStart, { passive: true })
        window.addEventListener("touchmove", onMove, { passive: true })
        window.addEventListener("touchend", onEnd, { passive: true })
        window.addEventListener("touchcancel", onCancel, { passive: true })
        root?.addEventListener("click", onClick, { capture: true })
        return () => {
            window.removeEventListener("touchstart", onStart)
            window.removeEventListener("touchmove", onMove)
            window.removeEventListener("touchend", onEnd)
            window.removeEventListener("touchcancel", onCancel)
            root?.removeEventListener("click", onClick, { capture: true })
        }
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

    const status = docs === null ? "読み込み中…" : results.length === 0 ? "見つかりませんでした" : `${results.length}件`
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
                            {docs !== null && results.length === 0 ? (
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
                        </nav>

                        {/* PC: one centered pill */}
                        <div className="sn-bar sn-deskbar">
                            <nav className="sn-nav sn-glass" aria-label="サイト">
                                <Link href="/" className="sn-brand" aria-current={pathname === "/" ? "page" : undefined}>
                                    Noe Shiftica<span aria-hidden="true">.</span>
                                </Link>
                                {DESK_LINKS.map((l) => (
                                    <Link key={l.label} href={l.href} className="sn-link" aria-current={l.match?.test(pathname) ? "page" : undefined}>
                                        {l.label}
                                    </Link>
                                ))}
                                    <button
                                        type="button"
                                        className="sn-link"
                                        aria-current={tab === "blog" ? "page" : undefined}
                                        aria-expanded={blogOpen}
                                        aria-haspopup="menu"
                                        data-open={blogOpen || undefined}
                                        onClick={toggleBlog}
                                    >
                                        {blogLabel}
                                        <ChevronUp className="sn-chev" size={14} strokeWidth={2.2} aria-hidden="true" />
                                    </button>
                            </nav>
                            <button type="button" className="sn-round sn-glass" data-sn-search aria-label="記事を検索" onClick={openSearch}>
                                <Search size={22} strokeWidth={2} aria-hidden="true" />
                                <span>検索</span>
                                <kbd className="sn-kbd">/</kbd>
                            </button>
                            <Link href={CONSULT_HREF} className="sn-cta">
                                <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
                                <span>無料相談</span>
                            </Link>
                        </div>
                        {/* Outside the glass on purpose: a blur inside another blur shows nothing behind it. */}
                        {blogOpen && <BlogPanel section={section} onPick={closeBlog} />}
                    </>
                )}
                <button
                    type="button"
                    className="sn-handle"
                    aria-label="メニューを出す（タップか右へスワイプ）"
                    aria-hidden={!isHidden}
                    tabIndex={isHidden ? 0 : -1}
                    onClick={() => setHidden(false)}
                >
                    <span className="sn-bookmark" aria-hidden="true" />
                </button>
            </div>
        </>
    )
}
