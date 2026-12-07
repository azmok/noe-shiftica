import { describe, expect, it } from 'vitest'
import { brandDots, inPolygon } from '../geometry'

describe('brandGraphics geometry', () => {
  it('full は 13×13 の点で、N の中の点は大きい', () => {
    const dots = brandDots('full')
    expect(dots).toHaveLength(169)
    const inN = dots.filter((d) => d.inN)
    expect(inN.length).toBeGreaterThan(40)
    expect(Math.min(...inN.map((d) => d.r))).toBeGreaterThan(Math.max(...dots.filter((d) => !d.inN).map((d) => d.r)))
  })

  it('small は 7×7 で、N は縦2本と対角線', () => {
    const dots = brandDots('small')
    expect(dots).toHaveLength(49)
    expect(dots.filter((d) => d.inN)).toHaveLength(7 + 7 + 5)
  })

  it('small の 5×5 も作れる', () => {
    expect(brandDots('small', 5)).toHaveLength(25)
  })

  it('N の多角形の内外を判定できる', () => {
    expect(inPolygon(15, 50)).toBe(true) // 左の縦棒
    expect(inPolygon(85, 50)).toBe(true) // 右の縦棒
    expect(inPolygon(50, 85)).toBe(false) // 対角線の下の空き
    expect(inPolygon(-1, -1)).toBe(false)
  })
})
