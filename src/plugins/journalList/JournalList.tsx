import React from "react"
import { jetbrainsMono } from "./fonts"
import { LayeredJournal } from "./LayeredJournal"
import type { JournalPost } from "./format"
import "./layered-journal.css"

/**
 * The /blog and /dev lists and their tag pages: the Layered Journal (noe-shiftica #002).
 * Server component: renders the full list (real links, SEO) and hands it to the client stack.
 */
export interface JournalListProps {
    /** Breadcrumb section: "Blog" or "Dev". */
    section: string
    /** Word under the article count, e.g. "Journal". */
    title: string
    /** Where articles live: "/blog" or "/dev". Tag pages are `${basePath}/tag/<tag>`. */
    basePath: string
    /** "Archive" in the breadcrumb (default: /blog). */
    archiveHref?: string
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

export function JournalList({ section, title, basePath, archiveHref, posts, tags = [], activeTag, fallbackArt, children }: JournalListProps) {
    return (
        <div className={`nt-scope ${jetbrainsMono.variable}`}>
            <LayeredJournal section={section} title={title} basePath={basePath} archiveHref={archiveHref} posts={posts} tags={tags} activeTag={activeTag} fallbackArt={fallbackArt}>
                {children}
            </LayeredJournal>
        </div>
    )
}
