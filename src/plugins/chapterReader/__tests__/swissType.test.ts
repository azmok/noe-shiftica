import { describe, expect, it } from 'vitest'
import { swissType } from '../swissType'

// Reference values measured in Editorial Studio (design-catalog, 2026-12-11).
describe('swissType (Editorial Studio balanced)', () => {
    it.each([
        [390, 14.5, 24],
        [820, 16, 28],
        [1180, 16, 28],
        [1280, 16.75, 30],
        [1440, 18, 32],
    ])('%ipx → %fpx / %ipx', (vw, fs, L) => {
        const v = swissType(vw)
        expect(v.fs).toBe(fs)
        expect(v.L).toBe(L)
        expect(v.q).toBe(L / 2)
    })
    it('h2 / h3 lines sit on the half-line grid', () => {
        for (const vw of [320, 390, 600, 820, 1280, 1440]) {
            const v = swissType(vw)
            expect(v.h2 % v.q).toBe(0)
            expect(v.h3 % v.q).toBe(0)
            expect(v.h2).toBeGreaterThanOrEqual(36)
            expect(v.h3).toBeGreaterThanOrEqual(24)
        }
    })
    it('survives silly widths', () => {
        expect(swissType(0).fs).toBe(14)
        expect(swissType(5000).fs).toBe(18)
    })
})
