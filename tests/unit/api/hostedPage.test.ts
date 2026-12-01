import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'

const find = vi.hoisted(() => vi.fn())
vi.mock('payload', () => ({ getPayload: async () => ({ find }) }))
vi.mock('@payload-config', () => ({ default: {} }))

import { GET } from '@/app/p/[slug]/route'

const call = (slug: string) => GET(new Request(`http://localhost/p/${slug}`), { params: Promise.resolve({ slug }) })

describe('GET /p/<slug> — hosted pages run isolated from the site origin', () => {
  it('serves the page with a CSP sandbox that keeps scripts but drops same-origin access', async () => {
    find.mockResolvedValueOnce({ docs: [{ title: 'Demo', html: '<p>hi</p>', css: '', js: 'console.log(1)' }] })
    const res = await call('demo')
    expect(res.status).toBe(200)
    const csp = res.headers.get('content-security-policy') ?? ''
    expect(csp).toMatch(/^sandbox /)
    expect(csp).toContain('allow-scripts')
    expect(csp).not.toContain('allow-same-origin')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('returns 404 for unknown slugs', async () => {
    find.mockResolvedValueOnce({ docs: [] })
    expect((await call('missing')).status).toBe(404)
  })
})

describe('admin previews never run article scripts with the admin session', () => {
  it('Markdown editor preview iframe is sandboxed without allow-scripts', () => {
    const src = readFileSync('src/plugins/markdownPostManager/admin/MarkdownEditorField.tsx', 'utf8')
    expect(src).toMatch(/<iframe ref=\{frameRef\} title="プレビュー" sandbox="allow-same-origin" \/>/)
  })

  it('Markdown Post Manager tab preview iframe is sandboxed without allow-scripts', () => {
    const html = readFileSync('public/mpm-app/index.html', 'utf8')
    const frame = html.match(/<iframe id="frame"[^>]*>/)?.[0] ?? ''
    expect(frame).toContain('sandbox="allow-same-origin"')
    expect(frame).not.toContain('allow-scripts')
  })

  it('HTML file preview runs the file in an opaque origin', () => {
    const src = readFileSync('src/plugins/html-file-manager/views/PreviewViewClient.tsx', 'utf8')
    expect(src).not.toContain('dangerouslySetInnerHTML')
    expect(src).toContain('sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"')
  })
})
