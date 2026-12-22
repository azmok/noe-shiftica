import React from "react"
import { jetbrainsMono } from "./fonts"
import { LayeredJournal } from "./LayeredJournal"
import type { JournalPost } from "./format"
import "./layered-journal.css"
import "@/plugins/cardTransition/transition.css"
import "@/plugins/journalWave/wave.css"

/**
 * The /blog and /dev lists and their tag pages: the Layered Journal (noe-shiftica #002).
 * Server component: renders the full list (real links, SEO) and hands it to the client stack.
 */
export interface JournalListProps {
    /** This list's name in the breadcrumb: "General" (/blog) or "Developer" (/dev). */
    section: string
    /** The other list (the section label becomes a General ⇄ Developer switch). */
    switchTo?: { label: string; href: string }
    /** Word under the article count, e.g. "Journal". */
    title: string
    /** Where articles live: "/blog" or "/dev". Tag pages are `${basePath}/tag/<tag>`. */
    basePath: string
    /** "Blog" at the start of the breadcrumb (default: /blog). */
    blogHref?: string
    posts: JournalPost[]
    /** Tags with their article counts (the INDEX panel). */
    tags?: { name: string; count: number }[]
    /** On a tag page: the tag. */
    activeTag?: string
    /** Artwork for posts without a picture, by slug. */
    fallbackArt?: Record<string, string>
    /** Rendered last, inside the themed scope (the site footer). */
    children?: React.ReactNode
}

export function JournalList({ section, switchTo, title, basePath, blogHref, posts, tags = [], activeTag, fallbackArt, children }: JournalListProps) {
    return (
        <div className={`nt-scope ${jetbrainsMono.variable}`}>
            <LayeredJournal section={section} switchTo={switchTo} title={title} basePath={basePath} blogHref={blogHref} posts={posts} tags={tags} activeTag={activeTag} fallbackArt={fallbackArt} fontClass={jetbrainsMono.variable}>
                {children}
            </LayeredJournal>
        </div>
    )
}
