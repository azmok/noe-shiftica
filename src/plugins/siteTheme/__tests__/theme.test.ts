import { describe, expect, it } from 'vitest'
import { isTheme, nextTheme, resolveTheme, themeInitScript, THEME_KEY } from '../theme'

describe('siteTheme', () => {
    it('stored choice wins over the OS', () => {
        expect(resolveTheme('light', true)).toBe('light')
        expect(resolveTheme('dark', false)).toBe('dark')
    })
    it('falls back to the OS for missing or broken values', () => {
        expect(resolveTheme(null, true)).toBe('dark')
        expect(resolveTheme(null, false)).toBe('light')
        expect(resolveTheme('', false)).toBe('light')
        expect(resolveTheme('blue', true)).toBe('dark')
    })
    it('flips', () => {
        expect(nextTheme('dark')).toBe('light')
        expect(nextTheme('light')).toBe('dark')
    })
    it('guards values', () => {
        expect(isTheme('light')).toBe(true)
        expect(isTheme(undefined)).toBe(false)
    })
    it('init script reads the key and sets data-theme', () => {
        const s = themeInitScript()
        expect(s).toContain(JSON.stringify(THEME_KEY))
        expect(s).toContain('dataset.theme')
        expect(() => new Function(s)).not.toThrow()
    })
})
