import { describe, expect, it } from 'vitest'
import { activeTab, blogSection, docHref, hideNavOn, isArticlePath, nextHidden, swipeX, normalize, searchDocs, tagsOf, type SearchDoc } from '../search'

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

describe('blogSection', () => {
    it('maps /blog to General and /dev to Dev', () => {
        expect(blogSection('/blog')).toBe('general')
        expect(blogSection('/blog/tag/ai')).toBe('general')
        expect(blogSection('/dev/x')).toBe('dev')
        expect(blogSection('/devtools')).toBe(null)
        expect(blogSection('/blogs')).toBe(null)
        expect(blogSection('/')).toBe(null)
    })
})

describe('nextHidden', () => {
    it('hides on scroll down, shows on scroll up, ignores small moves', () => {
        expect(nextHidden(0, 120)).toBe(true)
        expect(nextHidden(120, 60)).toBe(false)
        expect(nextHidden(100, 104)).toBe(null)
        expect(nextHidden(0, 30)).toBe(true) // down is down, even near the top
        expect(nextHidden(30, 0)).toBe(false)
        expect(nextHidden(0, 0)).toBe(null)
    })
})

describe('isArticlePath', () => {
    it('is true only on a single Blog / Dev article', () => {
        expect(isArticlePath('/blog/hello')).toBe(true)
        expect(isArticlePath('/dev/next-16/')).toBe(true)
        expect(isArticlePath('/blog')).toBe(false)
        expect(isArticlePath('/blog/tag')).toBe(false)
        expect(isArticlePath('/blog/tag/react')).toBe(false)
        expect(isArticlePath('/dev/x/preview')).toBe(false)
        expect(isArticlePath('/services/x')).toBe(false)
        expect(isArticlePath('')).toBe(false)
    })
})

describe('swipeX', () => {
    it('reads a quick sideways swipe', () => {
        expect(swipeX(60, 10, 200)).toBe(1)
        expect(swipeX(-60, -10, 200)).toBe(-1)
    })
    it('ignores short, slow or mostly vertical moves', () => {
        expect(swipeX(39, 0, 100)).toBe(0)
        expect(swipeX(80, 0, 801)).toBe(0)
        expect(swipeX(60, 50, 200)).toBe(0)
        expect(swipeX(0, 0, 0)).toBe(0)
    })
})

