"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { FileText, Home, LayoutGrid, MessageCircle, Search, User, X } from "lucide-react"
import { activeTab, docHref, hideNavOn, searchDocs, type SearchDoc } from "./search"
import "./siteNav.css"

// The site's only navigation: a glass bar at the bottom of the screen ("Split + Search").
// Phone: tabs capsule + search circle + lime "無料相談" circle. PC: one centered pill.
// Search opens in place of the bar; results show above it.

const TABS = [
    { key: "home", label: "Home", href: "/", Icon: Home },
    { key: "services", label: "Services", href: "/services", Icon: LayoutGrid },
    { key: "blog", label: "Blog", href: "/blog", Icon: FileText },
    { key: "about", label: "About", href: "/about", Icon: User },
] as const

const DESK_LINKS = [
    { label: "Services", href: "/services", match: /^\/services(\/|$)/ },
    { label: "Pricing", href: "/#pricing", match: null },
    { label: "About", href: "/about", match: /^\/about(\/|$)/ },
    { label: "Blog", href: "/blog", match: /^\/(blog|whats-new|changelog)(\/|$)/ },
    { label: "Dev", href: "/dev", match: /^\/dev(\/|$)/ },
]

const CONSULT_HREF = "/#contact"
const KIND_LABEL = { blog: "Blog", dev: "Dev" } as const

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

export function SiteNav() {
    const pathname = usePathname() ?? "/"
    const router = useRouter()
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState("")
    const [docs, setDocs] = useState<SearchDoc[] | null>(null)
    const [cursor, setCursor] = useState(0)
    const inputRef = useRef<HTMLInputElement>(null)
    const searchBtnRef = useRef<HTMLButtonElement>(null)

    const results = useMemo(() => (docs ? searchDocs(docs, query, 8) : []), [docs, query])
    const tab = activeTab(pathname)

    const openSearch = useCallback(() => {
        setOpen(true)
        loadIndex().then(setDocs)
    }, [])
    const closeSearch = useCallback((refocus = true) => {
        setOpen(false)
        setQuery("")
        setCursor(0)
        if (refocus) requestAnimationFrame(() => searchBtnRef.current?.focus())
    }, [])

    // Close on navigation (reset during render, React's pattern for "state follows a prop").
    const [lastPath, setLastPath] = useState(pathname)
    if (pathname !== lastPath) {
        setLastPath(pathname)
        setOpen(false)
        setQuery("")
        setCursor(0)
    }

    useEffect(() => {
        if (open) inputRef.current?.focus()
    }, [open])

    // "/" or Ctrl/⌘+K opens search from anywhere (not while typing).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                openSearch()
            } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(document.activeElement)) {
                e.preventDefault()
                openSearch()
            }
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [openSearch])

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

    return (
        <>
            {open && <button type="button" className="sn-scrim" aria-label="検索を閉じる" tabIndex={-1} onClick={() => closeSearch()} />}
            <div className="sn-root" data-site-nav data-open={open || undefined}>
                {open && (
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
                )}

                <div className="sn-bar">
                    {open ? (
                        <>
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
                        </>
                    ) : (
                        <>
                            <nav className="sn-nav sn-glass" aria-label="サイト">
                                <div className="sn-tabs">
                                    {TABS.map(({ key, label, href, Icon }) => (
                                        <Link key={key} href={href} className="sn-tab" aria-current={tab === key ? "page" : undefined}>
                                            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                                            <span>{label}</span>
                                        </Link>
                                    ))}
                                </div>
                                <div className="sn-desk">
                                    <Link href="/" className="sn-brand" aria-current={pathname === "/" ? "page" : undefined}>
                                        Noe Shiftica<span aria-hidden="true">.</span>
                                    </Link>
                                    {DESK_LINKS.map((l) => (
                                        <Link
                                            key={l.label}
                                            href={l.href}
                                            className="sn-link"
                                            aria-current={l.match?.test(pathname) ? "page" : undefined}
                                        >
                                            {l.label}
                                        </Link>
                                    ))}
                                </div>
                            </nav>
                            <button ref={searchBtnRef} type="button" className="sn-round sn-glass" aria-label="記事を検索" onClick={openSearch}>
                                <Search size={22} strokeWidth={2} aria-hidden="true" />
                                <span className="sn-only-desk">検索</span>
                                <kbd className="sn-kbd sn-only-desk">/</kbd>
                            </button>
                            <Link href={CONSULT_HREF} className="sn-cta">
                                <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
                                <span>無料相談</span>
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </>
    )
}
