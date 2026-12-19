import React from "react"
import { Footer } from "../components/Footer";
import { getPostsByStatus, getDistinctTags } from "@/lib/db";
import { JournalList } from "@/plugins/journalList";

// CDN TTL. revalidatePath() refreshes the ISR cache but does NOT purge the App Hosting
// CDN edge (verified 2026-10-04: Age kept growing after /api/revalidate). Without this the
// page is sent as `s-maxage=31536000` and the edge keeps serving the pre-edit HTML until the
// next deploy. 60s → the edge re-fetches within a minute of a CMS save.
export const revalidate = 60;

export const metadata = {
  alternates: {
    // Self-referencing canonical. Without this, /blog inherits the root layout's
    // `canonical: "/"`, which would tell Google this page duplicates the homepage.
    canonical: "/blog",
  },
};

export default async function BlogPage() {
  // ISR: cached natively by Firebase App Hosting CDN. On-demand revalidation via
  // revalidatePath() in Posts.ts afterChange/afterDelete hooks invalidates both the
  // Next.js Full Route Cache and the App Hosting CDN edge (no manual Cache-Control
  // header is set — see next.config.ts), so edits show without sacrificing BFCache/speed.
  // posts テーブルの _status = 'published' の記事のみ直接クエリ
  // Payload CMS のドラフトバージョン管理を完全にバイパスする
  let posts: Awaited<ReturnType<typeof getPostsByStatus>> = [];
  let tags: string[] = [];
  try {
    [posts, tags] = await Promise.all([
      getPostsByStatus('published'),
      getDistinctTags(),
    ]);
  } catch (error) {
    console.error("[ISR][/blog] DB query failed — preserving stale cache:", error);
    throw error;
  }

  return (
    <JournalList
      kicker="Blog"
      kickerHref="/blog"
      title="General"
      lead="読みもの・お知らせ"
      basePath="/blog"
      posts={posts}
      tags={tags}
    >
      <Footer variant="blog" />
    </JournalList>
  );
}
