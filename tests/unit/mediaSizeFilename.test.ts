import { describe, expect, it } from 'vitest'
import { sizeFilename } from '../../src/collections/mediaEndpoints'

describe('sizeFilename', () => {
  it('keeps the name when the format is unchanged', () => {
    expect(sizeFilename('a-800x446.webp', 'image/webp', 'a', 'medium')).toBe('a-800x446.webp')
    expect(sizeFilename('a-1200x630.jpeg', 'image/jpeg', 'a', 'og')).toBe('a-1200x630.jpeg')
  })
  it('adds a new name with the right extension when the format changes', () => {
    expect(sizeFilename('IMG_0138-800x446.png', 'image/webp', 'IMG_0138', 'medium')).toBe('IMG_0138-800x446.webp')
    expect(sizeFilename('Todd-rose-800x446.PNG', 'image/webp', 'Todd-rose', 'medium')).toBe('Todd-rose-800x446.webp')
    expect(sizeFilename('a.b-800x446.png', 'image/webp', 'a.b', 'medium')).toBe('a.b-800x446.webp')
  })
  it('makes a name when the size has none', () => {
    expect(sizeFilename(undefined, 'image/webp', 'a', 'large')).toBe('a-large.webp')
    expect(sizeFilename('', 'image/png', 'a', 'large')).toBe('a-large.png')
  })
  it('falls back to .webp for an unknown type, and handles a name without an extension', () => {
    expect(sizeFilename(null, 'application/octet-stream', 'a', 'medium')).toBe('a-medium.webp')
    expect(sizeFilename('noext', 'image/webp', 'a', 'medium')).toBe('noext.webp')
  })
})
