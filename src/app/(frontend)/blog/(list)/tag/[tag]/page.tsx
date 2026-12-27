import React from "react";
import { Footer } from "../../../../components/Footer";
import { getPayload } from "payload";
import configPromise from "@payload-config";
import type { Metadata } from "next";
import { JournalList, fromPayloadDoc, tagCountsOf } from "@/plugins/journalList";
import { posterArtMap } from "@/plugins/posterArt";

// Cached like /blog (ISR, 60s). Without generateStaticParams a [tag] route is rendered on every
// request, and each render read every published post with its body (the bulk of the DB egress).
export const revalidate = 60;

// No tag is built ahead; each one is built on its first visit and then served from the cache.
export async function generateStaticParams() {
    return [];
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ tag: string }>;
}): Promise<Metadata> {
    const { tag } = await params;
    const decodedTag = typeof tag === 'string' ? decodeURIComponent(tag) : '';
    return {
        robots: {
            index: false,
            follow: true,
        },
        // Self-referencing canonical. Without this, the page inherits the root
        // layout's `canonical: "/"` and looks like a duplicate of the homepage.
        alternates: {
            canonical: `/blog/tag/${encodeURIComponent(decodedTag)}`,
        },
    };
}

export default async function TagPage({
    params,
}: {
    params: Promise<{ tag: string }>;
}) {
    const { tag } = await params;
    const decodedTag = typeof tag === 'string' ? decodeURIComponent(tag) : '';
    const payload = await getPayload({ config: configPromise });

    // Fetch published posts and filter by tag in-memory 
    // to avoid Payload/Postgres JSON path query compatibility issues
    const postsRes = await payload.find({
        collection: "posts",
        where: {
            _status: {
                equals: 'published',
            },
        },
        sort: '-publishedAt',
        limit: 1000,
        depth: 1,
        // Only what the list shows (and the tags to filter on). The article bodies are not read.
        select: {
            title: true,
            slug: true,
            description: true,
            publishedAt: true,
            heroImage: true,
            coverImage: true,
            customMetaData: true,
        },
    });

    const posts = postsRes.docs.filter((post) => {
        const meta = post.customMetaData as Record<string, any> | undefined;
        if (meta && Array.isArray(meta.tags)) {
            // Case-insensitive match for tags
            return meta.tags.some((t: any) =>
                String(t).toLowerCase() === decodedTag.toLowerCase()
            );
        }
        return false;
    });

    return (
        <JournalList
            section="General"
            switchTo={{ label: "Developer", href: "/dev" }}
            title="Journal"
            basePath="/blog"
            posts={posts.map(fromPayloadDoc)}
            fallbackArt={await posterArtMap(posts)}
            tags={tagCountsOf(postsRes.docs)}
            activeTag={decodedTag}
        >
            <Footer variant="blog" />
        </JournalList>
    );
}
