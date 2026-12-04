import { describe, expect, it } from 'vitest'
import { buildPages, chapterLabel, clampPage, groupChildren, parseHash, swipeDirection } from '../pages'

const h = (id: string, text: string, level: number) => ({ id, text, level })

describe('chapterLabel', () => {
    it('drops the subtitle after ──', () => {
        expect(chapterLabel('6月から何が変わった？ ── 3ヶ月半の大移動')).toBe('6月から何が変わった？')
    })
    it('drops a trailing parenthesis', () => {
        expect(chapterLabel('用途1：コードを書かせたい（開発者向け）')).toBe('用途1：コードを書かせたい')
    })
    it('keeps the text when nothing is left', () => {
        expect(chapterLabel('（おさらい）')).toBe('（おさらい）')
        expect(chapterLabel('')).toBe('')
    })
})

describe('buildPages', () => {
    const headings = [h('a', 'A ── sub', 2), h('a1', 'A1', 3), h('b', 'B', 2), h('b1', 'B1', 3), h('b2', 'B2', 3)]

    it('puts the cover first, then intro, then one page per h2', () => {
        const pages = buildPages(headings, true)
        expect(pages.map((p) => p.key)).toEqual(['', 'intro', 'a', 'b'])
        expect(pages.map((p) => p.group)).toEqual([null, 0, 1, 2])
        expect(pages[2]).toMatchObject({ label: 'A', title: 'A ── sub', num: 1 })
        expect(pages[3].subs.map((s) => s.id)).toEqual(['b1', 'b2'])
    })

    it('skips the intro when there is no content before the first h2', () => {
        expect(buildPages(headings, false).map((p) => p.key)).toEqual(['', 'a', 'b'])
    })

    it('makes a single body page when there is no h2', () => {
        const pages = buildPages([h('x', 'X', 3)], true)
        expect(pages.map((p) => p.label)).toEqual(['表紙', '本文'])
        expect(pages[1].subs.map((s) => s.id)).toEqual(['x'])
    })

    it('handles an empty article', () => {
        expect(buildPages([], false).map((p) => p.label)).toEqual(['表紙', '本文'])
    })
})

describe('groupChildren', () => {
    it('starts a new group at every h2', () => {
        expect(groupChildren([false, false, true, false, true, false])).toEqual([0, 0, 1, 1, 2, 2])
    })
    it('handles empty input', () => {
        expect(groupChildren([])).toEqual([])
    })
})

describe('parseHash', () => {
    const pages = buildPages([h('a', 'A', 2), h('a1', 'A1', 3), h('日本語', '日本語', 2)], true)
    const find = (id: string) => (id === 'a1' ? 1 : null)

    it('maps empty / unknown hashes to the cover', () => {
        expect(parseHash('', pages, find)).toEqual({ mode: 'page', page: 0, anchor: null })
        expect(parseHash('#nope', pages, find)).toEqual({ mode: 'page', page: 0, anchor: null })
        expect(parseHash('#%E0%A4%A', pages, find)).toEqual({ mode: 'page', page: 0, anchor: null })
    })
    it('maps #all, #intro and h2 ids', () => {
        expect(parseHash('#all', pages, find)).toEqual({ mode: 'all' })
        expect(parseHash('#intro', pages, find)).toEqual({ mode: 'page', page: 1, anchor: null })
        expect(parseHash('#' + encodeURIComponent('日本語'), pages, find)).toEqual({ mode: 'page', page: 3, anchor: null })
    })
    it('maps an inner anchor to its chapter and keeps the anchor', () => {
        expect(parseHash('#a1', pages, find)).toEqual({ mode: 'page', page: 2, anchor: 'a1' })
    })
})

describe('clampPage / swipeDirection', () => {
    it('clamps', () => {
        expect(clampPage(-1, 4)).toBe(0)
        expect(clampPage(9, 4)).toBe(3)
    })
    it('detects horizontal swipes only', () => {
        expect(swipeDirection(-120, 10, 200)).toBe(1)
        expect(swipeDirection(120, 10, 200)).toBe(-1)
        expect(swipeDirection(-40, 0, 200)).toBe(0)
        expect(swipeDirection(-120, 100, 200)).toBe(0)
        expect(swipeDirection(-120, 0, 900)).toBe(0)
    })
})
