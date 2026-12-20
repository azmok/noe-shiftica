/** The fields the list reads. /blog (lib/db PostSummary) and /dev (Payload docs) both map to this. */
export interface JournalPost {
    id: number | string
    title: string
    slug: string
    publishedAt?: string | null
    description?: string | null
    heroUrl?: string | null
    heroMediumUrl?: string | null
    heroLargeUrl?: string | null
    coverUrl?: string | null
    coverMediumUrl?: string | null
    coverLargeUrl?: string | null
}

/** "2026.12.20" (UTC date, as the old list showed it). Empty for a missing or broken date. */
export function formatDate(value: string | null | undefined): string {
    if (!value) return ""
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return ""
    return d.toISOString().slice(0, 10).replace(/-/g, ".")
}

/**
 * The picture to show: hero first, then cover. A pre-made size (medium; large for the
 * featured post) comes straight from the CDN (`pre`), the original goes through Next's optimizer.
 */
export function pickImage(post: JournalPost, large = false): { url: string; pre: boolean } | null {
    const sized = large
        ? post.heroLargeUrl || post.heroMediumUrl || post.coverLargeUrl || post.coverMediumUrl
        : post.heroMediumUrl || post.coverMediumUrl
    if (sized) return { url: sized, pre: true }
    const original = post.heroUrl || post.coverUrl
    return original ? { url: original, pre: false } : null
}

/** Map a Payload posts / tech-posts doc (depth 1) to a JournalPost. */
export function fromPayloadDoc(doc: any): JournalPost {
    const hero = doc.heroImage && typeof doc.heroImage === "object" ? doc.heroImage : null
    const cover = doc.coverImage && typeof doc.coverImage === "object" ? doc.coverImage : null
    return {
        id: doc.id,
        title: doc.title,
        slug: doc.slug,
        description: doc.description ?? null,
        publishedAt: doc.publishedAt ?? null,
        heroUrl: hero?.url || null,
        heroMediumUrl: hero?.sizes?.medium?.url || null,
        heroLargeUrl: hero?.sizes?.large?.url || null,
        coverUrl: cover?.url || null,
        coverMediumUrl: cover?.sizes?.medium?.url || null,
        coverLargeUrl: cover?.sizes?.large?.url || null,
    }
}

/** Distinct tags of the docs' customMetaData.tags, sorted. */
export function tagsOf(docs: any[]): string[] {
    const set = new Set<string>()
    for (const doc of docs) {
        const tags = doc?.customMetaData?.tags
        if (Array.isArray(tags)) for (const t of tags) if (typeof t === "string" && t.trim()) set.add(t)
    }
    return Array.from(set).sort()
}

/** Tags of the docs' customMetaData.tags with how many docs carry each, most used first (then by name). */
export function tagCountsOf(docs: readonly unknown[]): { name: string; count: number }[] {
    const counts = new Map<string, number>()
    for (const doc of docs) {
        const tags = (doc as { customMetaData?: { tags?: unknown } | null } | null)?.customMetaData?.tags
        if (!Array.isArray(tags)) continue
        const seen = new Set<string>()
        for (const t of tags) {
            if (typeof t !== "string" || !t.trim() || seen.has(t)) continue
            seen.add(t)
            counts.set(t, (counts.get(t) ?? 0) + 1)
        }
    }
    return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}
