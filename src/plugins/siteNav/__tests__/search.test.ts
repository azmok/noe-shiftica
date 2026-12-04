import { describe, expect, it } from 'vitest'
import { activeTab, docHref, hideNavOn, normalize, searchDocs, tagsOf, type SearchDoc } from '../search'

const doc = (slug: string, title: string, extra: Partial<SearchDoc> = {}): SearchDoc => ({
    kind: 'blog', slug, title, description: '', tags: [], publishedAt: null, ...extra,
})
const docs = [
    doc('ai', '主要AIモデル比較', { description: 'Claude と GPT', tags: ['AI'] }),
    doc('remote', 'フルリモートの働き方', { description: 'AI で手を抜かない' }),
    doc('md', 'Markdown is dead のうそ', { kind: 'dev', tags: ['markdown'] }),
]

describe('normalize', () => {
    it('folds full-width and case', () => {
        expect(normalize('ＡＩ Model')).toBe('ai model')
    })
})

describe('searchDocs', () => {
    it('returns the newest docs for an empty query', () => {
        expect(searchDocs(docs, '   ', 2).map((d) => d.slug)).toEqual(['ai', 'remote'])
    })
    it('ranks title hits above description hits', () => {
        expect(searchDocs(docs, 'ai').map((d) => d.slug)).toEqual(['ai', 'remote'])
    })
    it('needs every word to match', () => {
        expect(searchDocs(docs, 'ai claude').map((d) => d.slug)).toEqual(['ai'])
        expect(searchDocs(docs, 'ai zzz')).toEqual([])
    })
    it('matches tags and full-width input', () => {
        expect(searchDocs(docs, 'ＭＡＲＫＤＯＷＮ').map((d) => d.slug)).toEqual(['md'])
    })
    it('respects the limit', () => {
        expect(searchDocs(docs, '', 1)).toHaveLength(1)
    })
})

describe('helpers', () => {
    it('builds hrefs per kind', () => {
        expect(docHref(docs[2])).toBe('/dev/md')
    })
    it('reads tags defensively', () => {
        expect(tagsOf({ tags: ['a', 1, '', 'b'] })).toEqual(['a', 'b'])
        expect(tagsOf(null)).toEqual([])
        expect(tagsOf({ tags: 'x' })).toEqual([])
    })
    it('maps paths to tabs', () => {
        expect(activeTab('/')).toBe('home')
        expect(activeTab('/services/scenarios')).toBe('services')
        expect(activeTab('/dev/x')).toBe('blog')
        expect(activeTab('/changelog')).toBe('blog')
        expect(activeTab('/about')).toBe('about')
        expect(activeTab('/privacy')).toBe(null)
        expect(activeTab('/blogger')).toBe(null)
    })
    it('hides on previews only', () => {
        expect(hideNavOn('/blog/x/preview')).toBe(true)
        expect(hideNavOn('/blog/preview-tips')).toBe(false)
    })
})
