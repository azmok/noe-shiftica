import { describe, it, expect } from 'vitest'
import { serializeJsonLd } from '@/lib/jsonLd'

describe('serializeJsonLd', () => {
  it('cannot be broken out of a <script> tag but parses back to the same data', () => {
    const data = { headline: '</script><script>alert(1)</script> & more', n: 1 }
    const out = serializeJsonLd(data)
    expect(out).not.toContain('</script')
    expect(out).not.toContain('<')
    expect(JSON.parse(out)).toEqual(data)
  })
})
