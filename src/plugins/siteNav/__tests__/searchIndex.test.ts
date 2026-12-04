import { describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { buildSearchIndex } from '../searchIndex'

describe('buildSearchIndex', () => {
    it('asks for published docs only, keeps public fields, merges newest first', async () => {
        const find = vi.fn(async ({ collection }: { collection: string }) => ({
            docs:
                collection === 'posts'
                    ? [
                          { title: 'B', slug: 'b', description: 'x'.repeat(300), publishedAt: '2026-10-01T00:00:00Z', customMetaData: { tags: ['t'] }, secret: 'no' },
                          { title: '', slug: 'empty' },
                      ]
                    : [{ title: 'D', slug: 'd', publishedAt: '2026-11-01T00:00:00Z' }],
        }))
        const docs = await buildSearchIndex({ find } as unknown as Payload)
        expect(find).toHaveBeenCalledTimes(2)
        for (const [args] of find.mock.calls) {
            expect(args).toMatchObject({ where: { _status: { equals: 'published' } }, draft: false })
        }
        expect(docs.map((d) => `${d.kind}/${d.slug}`)).toEqual(['dev/d', 'blog/b'])
        expect(docs[1].description).toHaveLength(240)
        expect(docs[1].tags).toEqual(['t'])
        expect(Object.keys(docs[1]).sort()).toEqual(['description', 'kind', 'publishedAt', 'slug', 'tags', 'title'])
    })
})
