import type { Payload } from 'payload'
import { tagsOf, type SearchDoc, type SearchKind } from './search'

const COLLECTIONS: [collection: 'posts' | 'tech-posts', kind: SearchKind][] = [
    ['posts', 'blog'],
    ['tech-posts', 'dev'],
]

type Row = { title?: unknown; slug?: unknown; description?: unknown; publishedAt?: unknown; customMetaData?: unknown }

/**
 * Public search index: published posts only, and only fields that are already public
 * on the article pages (title, slug, description, tags, date). Newest first.
 */
export async function buildSearchIndex(payload: Payload): Promise<SearchDoc[]> {
    const lists = await Promise.all(
        COLLECTIONS.map(async ([collection, kind]) => {
            const res = await payload.find({
                collection,
                where: { _status: { equals: 'published' } },
                sort: '-publishedAt',
                depth: 0,
                limit: 1000,
                pagination: false,
                draft: false,
                select: { title: true, slug: true, description: true, publishedAt: true, customMetaData: true },
            })
            return (res.docs as Row[])
                .filter((d) => typeof d.slug === 'string' && d.slug && typeof d.title === 'string' && d.title)
                .map<SearchDoc>((d) => ({
                    kind,
                    title: d.title as string,
                    slug: d.slug as string,
                    description: typeof d.description === 'string' ? d.description.slice(0, 240) : '',
                    tags: tagsOf(d.customMetaData).slice(0, 12),
                    publishedAt: typeof d.publishedAt === 'string' ? d.publishedAt : null,
                }))
        }),
    )
    return lists.flat().sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
}
