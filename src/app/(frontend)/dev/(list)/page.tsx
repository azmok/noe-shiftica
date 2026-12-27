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
    // Self-referencing canonical. Without this, /dev inherits the root layout's
    // `canonical: "/"`, which would tell Google this page duplicates the homepage.
    canonical: "/dev",
  },
};

export default async function DevBlogPage() {
  // ISR: cached by Firebase App Hosting CDN. Cache is invalidated and pre-warmed
  // by revalidatePath() in TechPosts.ts afterChange/afterDelete hooks via /api/revalidate.

  const payload = await getPayload({ config: configPromise });

  let posts: any[] = [];

  try {
    const postsRes = await payload.find({
      collection: 'tech-posts',
      where: {
        _status: {
          equals: 'published',
        },
      },
      sort: '-publishedAt',
      limit: 100,
      depth: 1,
      overrideAccess: true,
      // Only what the list shows (and the tags). The article bodies are not read.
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
    posts = postsRes.docs;
  } catch (error) {
    console.error("[/dev] Payload query failed:", error);
    throw error;
  }

  return (
    <JournalList section="Developer" switchTo={{ label: "General", href: "/blog" }} title="Dev Journal" basePath="/dev" posts={posts.map(fromPayloadDoc)} tags={tagCountsOf(posts)} fallbackArt={await posterArtMap(posts)}>
      <Footer variant="blog" />
    </JournalList>
  );
}
