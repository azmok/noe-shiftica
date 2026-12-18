"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BadgeJapaneseYen, Code2, FileText, Home, LayoutGrid, MessageCircle, PenLine, Search, User, X } from "lucide-react"
import { activeTab, blogSection, docHref, hideNavOn, nextHidden, searchDocs, swipeX, type SearchDoc } from "./search"
import "./siteNav.css"
import { BrandMark } from "@/plugins/brandGraphics/BrandMark"

// The site's only navigation (glass).
// Phone and portrait screens (iPad upright too): a vertical rail at the bottom-left ("B. Left Rail").
// Landscape screens of 768px or more (PC, iPad sideways): the same look as one bar at the bottom,
// a little left of center on the page grid, with the bookmark at the bottom edge.
// Both open and close the same way. Every page opens with the nav hidden: only a bookmark peeks
// out of the edge. Only a tap on the bookmark opens it. Any scroll, a tap / click / swipe outside
// the nav, or a left swipe on the rail closes it again.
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

    // Phone rail closes on any scroll (up or down, 6px or more). Scrolling never opens it.
    useEffect(() => {
        let lastY = window.scrollY
        let raf = 0
        const onScroll = () => {
            cancelAnimationFrame(raf)
            raf = requestAnimationFrame(() => {
                const y = Math.max(0, window.scrollY)
                if (!nextHidden(lastY, y)) return
                lastY = y
                setHidden(true)
                setBlogOpen(false)
            })
        }
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => {
            cancelAnimationFrame(raf)
            window.removeEventListener("scroll", onScroll)
        }
    }, [])

    useEffect(() => {
        live.current = { isHidden: hidden && !open && !blogOpen, open }
    })

    // A tap, click or swipe anywhere outside the nav closes the rail (the start of the touch is enough).
    // The tap still reaches what it landed on. Not while searching: the search has its own close.
    useEffect(() => {
        const onDown = (e: PointerEvent) => {
            if (live.current.open || live.current.isHidden) return
            if (rootRef.current?.contains(e.target as Node)) return
            setHidden(true)
        }
        document.addEventListener("pointerdown", onDown, { capture: true })
        return () => document.removeEventListener("pointerdown", onDown, { capture: true })
    }, [])

    // A left swipe on the rail itself also pushes it away; the rail follows the finger while dragging.
    useEffect(() => {
        type Drag = { x0: number; y0: number; t0: number; axis: "x" | "y" | null }
        let d: Drag | null = null
        let swallowClickUntil = 0
        const rail = () => rootRef.current?.querySelector<HTMLElement>(".sn-rail") ?? null
        const travel = (el: HTMLElement) => el.offsetWidth + 28 // matches translateX(calc(-100% - 28px))
        const release = (el: HTMLElement | null) => {
            delete rootRef.current?.dataset.drag
            if (!el) return
            el.style.transform = ""
            el.style.opacity = ""
        }
        const onStart = (e: TouchEvent) => {
            d = null
            if (e.touches.length !== 1 || live.current.isHidden || live.current.open) return
            if (!(e.target as Element).closest(".sn-rail")) return
            const t = e.touches[0]
            d = { x0: t.clientX, y0: t.clientY, t0: Date.now(), axis: null }
        }
        const onMove = (e: TouchEvent) => {
            if (!d) return
            const t = e.touches[0]
            const dx = t.clientX - d.x0
            const dy = t.clientY - d.y0
            if (!d.axis) {
                if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
                d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
                if (d.axis === "x") rootRef.current?.setAttribute("data-drag", "")
            }
            const el = rail()
            if (d.axis !== "x" || !el) return
            // Past the resting place the rail only gives a little (rubber band).
            const x = dx > 0 ? Math.min(14, dx * 0.2) : dx
            el.style.transform = `translateX(${x}px)`
            el.style.opacity = String(Math.max(0, Math.min(1, 1 + x / travel(el))))
        }
        const onEnd = (e: TouchEvent) => {
            if (!d) return
            const g = d
            d = null
            const el = rail()
            if (g.axis !== "x" || !el) return release(el)
            const t = e.changedTouches[0]
            const dx = t.clientX - g.x0
            swallowClickUntil = Date.now() + 400 // a drag is not a tap on a tab
            const w = travel(el)
            release(el)
            if (swipeX(dx, t.clientY - g.y0, Date.now() - g.t0) === -1 || dx < -w * 0.4) {
                setHidden(true)
                setBlogOpen(false)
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
                        </nav>
                        {/* Outside the glass on purpose: a blur inside another blur shows nothing behind it. */}
                        {blogOpen && <BlogPanel section={section} onPick={closeBlog} />}
                    </>
                )}
                <button
                    type="button"
                    className="sn-handle"
                    aria-label="メニューを出す"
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
