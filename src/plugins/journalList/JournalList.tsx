import React from "react"
import Link from "next/link"
import Script from "next/script"
import { GcsImage } from "@/lib/GcsImage"
import { ThemeToggle } from "@/plugins/siteTheme"
import { interTight } from "@/plugins/chapterReader/fonts"
import { formatDate, pickImage, type JournalPost } from "./format"
import "./journal-list.css"

/**
 * The /blog and /dev list pages (and their tag pages) in the Swiss layout of the article pages:
 * palette = Color Studio preset "indigo-yellow-duo", type = Editorial Studio, 12-column grid.
 * Server component: only the theme button runs in the browser.
 */
export interface JournalListProps {
    /** Small label above the title, e.g. "Blog" or "Dev Journal". */
    kicker: string
    /** Where the kicker links (default: basePath). */
    kickerHref?: string
    /** The big title of the band. */
    title: string
    /** One line under the title. */
    lead?: string
    /** Where articles live: "/blog" or "/dev". Tag pages are `${basePath}/tag/<tag>`. */
    basePath: string
    posts: JournalPost[]
    tags?: string[]
    /** On a tag page: the tag (its chip is marked, "All" is not). */
    activeTag?: string
    /** Show the newest post large above the index (lists: yes, tag pages: no). */
    featured?: boolean
    /** Rendered last, inside the themed scope (the site footer). */
    children?: React.ReactNode
}

export function JournalList({ kicker, kickerHref, title, lead, basePath, posts, tags = [], activeTag, featured = true, children }: JournalListProps) {
    const first = featured && posts.length > 0 ? posts[0] : null
    const rest = first ? posts.slice(1) : posts
    const latest = posts.length > 0 ? formatDate(posts[0].publishedAt) : ""
    const activeKey = activeTag?.toLowerCase()
    // The open tag goes first after "All", so it is visible in the one-line row without scrolling.
    const chips = activeKey ? [...tags.filter((t) => t.toLowerCase() === activeKey), ...tags.filter((t) => t.toLowerCase() !== activeKey)] : tags

    return (
        <div className={`jl nt-scope ${interTight.variable}`}>
            <header className="jl-band">
                <div className="jl-wrap jl-g12">
                    <p className="jl-kicker">
                        <Link href="/">Noe Shiftica</Link>
                        <span aria-hidden="true">/</span>
                        <Link href={kickerHref ?? basePath}>{kicker}</Link>
                        {activeTag && (<><span aria-hidden="true">/</span><span>Tag</span></>)}
                    </p>
                    <div className="jl-tools"><ThemeToggle /></div>
                    <h1 className="jl-title">{title}</h1>
                    {lead && <p className="jl-lead">{lead}</p>}
                    <dl className="jl-stats">
                        <div><dt>Articles</dt><dd>{String(posts.length).padStart(2, "0")}</dd></div>
                        {latest && <div><dt>Latest</dt><dd>{latest}</dd></div>}
                        {tags.length > 0 && <div><dt>Tags</dt><dd>{String(tags.length).padStart(2, "0")}</dd></div>}
                    </dl>
                </div>
            </header>

            {tags.length > 0 && (
                <nav className="jl-tags jl-wrap" aria-label="Tags">
                    <Link href={basePath} className={activeKey ? undefined : "on"} aria-current={activeKey ? undefined : "page"}>All</Link>
                    {chips.map((tag) => {
                        const on = tag.toLowerCase() === activeKey
                        return (
                            <Link key={tag} href={`${basePath}/tag/${encodeURIComponent(tag)}`} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
                                {tag}
                            </Link>
                        )
                    })}
                </nav>
            )}

            {posts.length === 0 ? (
                <section className="jl-empty jl-wrap">
                    <h2>No articles yet</h2>
                    <p>記事が公開されると、ここに並びます。</p>
                </section>
            ) : (
                <>
                    {first && (
                        <section className="jl-feature jl-wrap" aria-label="Latest">
                            <Link href={`${basePath}/${first.slug}`} className="jl-g12">
                                <figure className="jl-ph">
                                    <FeatureImage post={first} />
                                </figure>
                                <div className="jl-ft">
                                    <p className="jl-label"><span className="jl-sq" aria-hidden="true" />Latest</p>
                                    <h2>{first.title}</h2>
                                    {first.description && <p className="jl-ex">{first.description}</p>}
                                    <p className="jl-meta"><time dateTime={first.publishedAt ?? undefined}>{formatDate(first.publishedAt)}</time></p>
                                    <span className="jl-go">読む <span aria-hidden="true">→</span></span>
                                </div>
                            </Link>
                        </section>
                    )}

                    {rest.length > 0 && (
                        <section className="jl-index jl-wrap" aria-labelledby="jl-index-h">
                            <header className="jl-ih">
                                <h2 id="jl-index-h">Index</h2>
                                <span>{String(rest.length).padStart(2, "0")}</span>
                            </header>
                            <ol className="jl-grid">
                                {rest.map((post, i) => {
                                    const img = pickImage(post)
                                    return (
                                        <li key={post.id}>
                                            <Link href={`${basePath}/${post.slug}`} className={img ? "jl-card" : "jl-card jl-text"}>
                                                <span className="jl-n">{String(i + (first ? 2 : 1)).padStart(2, "0")}</span>
                                                {img && (
                                                    <span className="jl-th">
                                                        <GcsImage src={img.url} alt="" preOptimized={img.pre} objectFit="cover" className="w-full h-full" sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 400px" />
                                                    </span>
                                                )}
                                                <time className="jl-d" dateTime={post.publishedAt ?? undefined}>{formatDate(post.publishedAt)}</time>
                                                <h3>{post.title}</h3>
                                            </Link>
                                        </li>
                                    )
                                })}
                            </ol>
                        </section>
                    )}
                </>
            )}

            {children}

            {/* Failsafe kept from the old list: images stuck at opacity 0 are shown after load. */}
            <Script
                id="force-image-visibility"
                strategy="afterInteractive"
                dangerouslySetInnerHTML={{
                    __html: `(function(){var f=function(){document.querySelectorAll('img').forEach(function(img){try{if(img.closest('.hidden'))return;if(img.style.opacity==='0'||getComputedStyle(img).opacity==='0'){img.style.setProperty('opacity','1','important');img.style.setProperty('visibility','visible','important');img.classList.add('is-forced-loaded');}}catch(e){}});};f();addEventListener('load',f);addEventListener('pageshow',f);var t=setInterval(f,1000);setTimeout(function(){clearInterval(t)},8000);})();`,
                }}
            />
        </div>
    )
}

function FeatureImage({ post }: { post: JournalPost }) {
    const img = pickImage(post, true)
    if (!img) return <span className="jl-noimg" aria-hidden="true"><span>{post.title.slice(0, 1)}</span></span>
    return <GcsImage src={img.url} alt={post.title} priority preOptimized={img.pre} objectFit="cover" className="w-full h-full" sizes="(max-width: 1100px) 100vw, 700px" />
}
