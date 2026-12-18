import { describe, expect, it } from 'vitest'
import { activeTab, blogSection, docHref, hideNavOn, nextHidden, swipeX, normalize, searchDocs, tagsOf, type SearchDoc } from '../search'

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
    it('folds hiragana into katakana', () => {
        expect(normalize('たいぷれす')).toBe('タイプレス')
        expect(normalize('やる気')).toBe(normalize('ヤル気'))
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
    it('finds a katakana tag from katakana, hiragana and half-width input', () => {
        const typeless = [doc('typeless', '話せる場所なのに', { tags: ['Typeless', 'タイプレス'] }), ...docs]
        for (const q of ['タイプレス', 'たいぷれす', 'ﾀｲﾌﾟﾚｽ', 'typeless', 'ＴＹＰＥＬＥＳＳ']) {
            expect(searchDocs(typeless, q).map((d) => d.slug)).toEqual(['typeless'])
        }
    })
    it('ignores spaces inside the text', () => {
        const cc = [doc('cc', 'Claude Code で書く', { tags: ['Noe Shiftica'] })]
        expect(searchDocs(cc, 'claudecode').map((d) => d.slug)).toEqual(['cc'])
        expect(searchDocs(cc, 'noeshiftica').map((d) => d.slug)).toEqual(['cc'])
    })
    it('does not join two tags into one word', () => {
        expect(searchDocs([doc('t', 'x', { tags: ['AB', 'CD'] })], 'bc')).toEqual([])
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
    it('closes on any scroll of 6px or more, up or down', () => {
        expect(nextHidden(0, 120)).toBe(true)
        expect(nextHidden(120, 60)).toBe(true)
        expect(nextHidden(100, 106)).toBe(true)
        expect(nextHidden(106, 100)).toBe(true)
        expect(nextHidden(100, 105)).toBe(false)
        expect(nextHidden(0, 0)).toBe(false)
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

