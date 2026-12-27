import React from "react"
import { Footer } from "../../components/Footer";
import { getPayload } from "payload";
import configPromise from "@payload-config";
import { JournalList, fromPayloadDoc, tagCountsOf } from "@/plugins/journalList";
import { posterArtMap } from "@/plugins/posterArt";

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
  // Published rows of the posts table only (the same rows getPostsByStatus read), now with the
  // summary (description) and tags the Layered Journal shows. The article bodies are not read.
  let docs: any[] = [];
  try {
    const payload = await getPayload({ config: configPromise });
    const res = await payload.find({
      collection: "posts",
      where: { _status: { equals: "published" } },
      sort: "-publishedAt",
      limit: 1000,
      depth: 1,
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
    docs = res.docs;
  } catch (error) {
    console.error("[ISR][/blog] DB query failed — preserving stale cache:", error);
    throw error;
  }

  return (
    <JournalList section="General" switchTo={{ label: "Developer", href: "/dev" }} title="Journal" basePath="/blog" posts={docs.map(fromPayloadDoc)} tags={tagCountsOf(docs)} fallbackArt={await posterArtMap(docs)}>
      <Footer variant="blog" />
    </JournalList>
  );
}
