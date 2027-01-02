/**
 * Unit tests: scripts/publish-article.mjs (no network)
 *
 * The script only decides which image files to attach; everything else is done by
 * /api/ai/posts (see src/plugins/ai-api/__tests__/unit.test.ts).
 */

import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import {
  collectHtmlPages,
  hostedSlug,
  referencedHtmlPages,
  referencedImages,
  rewriteHtmlLinks,
  upsertHostedPage,
} from '../../scripts/publish-article.mjs'

describe('referencedImages', () => {
  it('lists standalone image references once, decoded and without ./', () => {
    const md = [
      '![01_a](./01_a.png)',
      'text ![inline](./inline.png) is not standalone',
      '![](02_b.gif)',
      '![again](./01_a.png)',
      '![enc](./%E7%94%BB%E5%83%8F.png)',
    ].join('\n\n')
    expect(referencedImages(md)).toEqual(['01_a.png', '02_b.gif', '画像.png'])
  })

  it('ignores images inside fenced code', () => {
    const md = '```\n![x](./in-fence.png)\n```\n\n![y](./outside.png)'
    expect(referencedImages(md)).toEqual(['outside.png'])
  })
})

it('sends the MPM hero image even when the Markdown body does not reference it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mpm-publish-'))
  try {
    const article = join(dir, 'article.md')
    const hero = 'mpm-hero-98f1234d.webp'
    writeFileSync(article, '---\r\ntitle: Test\r\nhero: ./' + hero + '\r\n---\r\nBody')
    writeFileSync(join(dir, hero), 'fixture')
    const script = fileURLToPath(new URL('../../scripts/publish-article.mjs', import.meta.url))
    const stdout = execFileSync(process.execPath, [script, 'draft', article, '--render', 'markdown', '--dry-run'], { encoding: 'utf8' })
    const result = JSON.parse(stdout)
    expect(result.heroImage).toBe(hero)
    expect(result.images).toEqual([expect.stringContaining(hero)])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

it('runs when the script path contains a space (the Windows / %20 entry-point bug)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mpm publish '))
  try {
    const copy = join(dir, 'publish article.mjs')
    writeFileSync(copy, readFileSync(fileURLToPath(new URL('../../scripts/publish-article.mjs', import.meta.url))))
    const article = join(dir, 'article.md')
    writeFileSync(article, '---\ntitle: Test\n---\nBody')
    const stdout = execFileSync(process.execPath, [copy, 'draft', article, '--dry-run'], { encoding: 'utf8' })
    // The old entry-point check printed nothing and exited 0 here.
    expect(JSON.parse(stdout)).toMatchObject({ endpoint: expect.stringContaining('/api/ai/posts'), status: 'draft' })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('article-folder HTML → HTML hosting (/p/<slug>)', () => {
  it('slugs follow the hosted-pages rule (file name without extension)', () => {
    expect(hostedSlug('ai-release-timeline-2025-2026.html')).toBe('ai-release-timeline-2025-2026')
    expect(hostedSlug('sub/My_Page 2.HTML')).toBe('my-page-2')
    expect(hostedSlug('年表.html')).toBe('')
  })

  it('finds local HTML links in Markdown and href, not images, externals or fenced code', () => {
    const md = [
      '[年表](./timeline.html) と [節](timeline.html#y2025)',
      '<a href="./other.htm?x=1">x</a> <a href=\'https://example.com/a.html\'>ext</a>',
      '![img](./not-a-link.html) [root](/p/x.html) [up](../x.html) [hash](#a.html)',
      '<link rel="stylesheet" href="../../_assets/md/article.css" />',
      '```',
      '[code](./in-fence.html)',
      '```',
      '[enc](./%E5%B9%B4%E8%A1%A8-a.html) `<a href="./inline-code.html">`',
    ].join('\n')
    expect(referencedHtmlPages(md)).toEqual(['timeline.html', 'other.htm', '年表-a.html'])
  })

  it('rewrites only those links to /p/<slug>, keeping #fragment and ?query', () => {
    const md = [
      '[年表](./timeline.html "t") / [節](timeline.html#y2025)',
      '<a class="c" href="./other.htm?x=1">x</a>',
      '[ext](https://example.com/a.html) ![img](./pic.png) `[c](./c.html)`',
      '```',
      '[code](./in-fence.html)',
      '```',
    ].join('\n')
    expect(rewriteHtmlLinks(md)).toBe(
      [
        '[年表](/p/timeline "t") / [節](/p/timeline#y2025)',
        '<a class="c" href="/p/other?x=1">x</a>',
        '[ext](https://example.com/a.html) ![img](./pic.png) `[c](./c.html)`',
        '```',
        '[code](./in-fence.html)',
        '```',
      ].join('\n'),
    )
  })

  it('stops when a linked HTML file is missing, or two files share a slug', () => {
    const dir = mkdtempSync(join(tmpdir(), 'html-pages-'))
    try {
      writeFileSync(join(dir, 'a.html'), '<p>a</p>')
      writeFileSync(join(dir, 'A.htm'), '<p>A</p>')
      expect(collectHtmlPages('[a](./a.html)', dir, 'blog/post')).toEqual([
        { file: 'a.html', slug: 'a', title: 'blog/post/a.html', html: '<p>a</p>' },
      ])
      expect(() => collectHtmlPages('[x](./missing.html)', dir, 'blog/post')).toThrow(/HTML が見つかりません/)
      expect(() => collectHtmlPages('[a](./a.html) [b](./A.htm)', dir, 'blog/post')).toThrow(/同じスラッグ/)
      expect(collectHtmlPages('no links', dir, 'blog/post')).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  const page = { file: 'a.html', slug: 'a', title: 'blog/post/a.html', html: '<p>a</p>' }

  it('creates the page when the slug is free', async () => {
    const calls: unknown[][] = []
    const api = async (...args: unknown[]) => {
      calls.push(args)
      return args[0] === 'GET' ? { docs: [] } : {}
    }
    expect(await upsertHostedPage(page, api)).toBe('create')
    expect(calls[1]).toEqual(['POST', '', { title: page.title, slug: 'a', html: '<p>a</p>', css: '', js: '' }])
  })

  it('updates its own page and refuses a page made elsewhere', async () => {
    const calls: unknown[][] = []
    const own = async (...args: unknown[]) => {
      calls.push(args)
      return args[0] === 'GET' ? { docs: [{ id: 7, title: page.title }] } : {}
    }
    expect(await upsertHostedPage(page, own)).toBe('update')
    expect(calls[1][0]).toBe('PATCH')
    expect(calls[1][1]).toBe('/7')

    const other = async (method: string) => (method === 'GET' ? { docs: [{ id: 3, title: 'LP' }] } : {})
    await expect(upsertHostedPage(page, other)).rejects.toThrow(/別のページ（LP）/)
  })
})

it('dry-run lists the HTML page and the body link target without uploading', () => {
  const dir = mkdtempSync(join(tmpdir(), 'html-dry-'))
  try {
    const post = join(dir, 'blog', 'post')
    execFileSync('mkdir', ['-p', post])
    writeFileSync(join(post, 'post.md'), '---\ntitle: T\n---\n[年表](./timeline.html)')
    writeFileSync(join(post, 'timeline.html'), '<p>t</p>')
    const script = fileURLToPath(new URL('../../scripts/publish-article.mjs', import.meta.url))
    const out = (status: string) =>
      execFileSync('node', [script, 'draft', join(post, 'post.md'), '--render', 'markdown', '--status', status, '--dry-run'], {
        encoding: 'utf8',
      })
    expect(out('draft')).toContain('timeline.html → /p/timeline（下書きなので上げない）')
    expect(out('published')).toContain('"timeline.html → /p/timeline"')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe("What's New", () => {
  const SLUG = 'my-feature'
  const script = fileURLToPath(new URL('../../scripts/publish-article.mjs', import.meta.url))
  const run = (front: string, files: string[], args: string[] = [], body = 'Body') => {
    const root = mkdtempSync(join(tmpdir(), 'whats-new-'))
    try {
      const dir = join(root, 'whats-new', SLUG)
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, `${SLUG}.md`), `---\ntitle: T\n${front}\n---\n${body}`)
      for (const f of files) writeFileSync(join(dir, f), 'fixture')
      const argv = [script, 'draft', join(dir, `${SLUG}.md`), '--collection', 'whats-new', '--render', 'markdown', '--dry-run', ...args]
      const r = spawnSync(process.execPath, argv, { encoding: 'utf8' })
      return { code: r.status, err: r.stderr, json: r.status === 0 ? JSON.parse(r.stdout) : null }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
  const front = `slug: "${SLUG}"   # URL\nhero: ./${SLUG}-hero.webp`

  it('goes to its own endpoint with the hero and body images', () => {
    const { json } = run(front, [`${SLUG}-hero.webp`, `${SLUG}-01.webp`], ['--status', 'published'], `![a](./${SLUG}-01.webp)`)
    expect(json).toMatchObject({ status: 'published', heroImage: `${SLUG}-hero.webp` })
    expect(json.endpoint).toMatch(/\/api\/ai\/whats-new$/)
    expect(json.images).toHaveLength(2)
    expect(json).not.toHaveProperty('renderMode')
  })

  it('stops publishing without the hero file or the hero line; a draft goes without it', () => {
    expect(run(front, [], ['--status', 'published']).err).toContain('Hero 画像が見つかりません')
    expect(run(`slug: ${SLUG}`, [], ['--status', 'published']).err).toContain('ヒーロー画像が必要です')
    expect(run(`slug: ${SLUG}\nhero:`, [], ['--status', 'published']).err).toContain('ヒーロー画像が必要です')
    const draft = run(front, [])
    expect(draft.code).toBe(0)
    expect(draft.json).not.toHaveProperty('heroImage')
    expect(draft.err).toContain('まだ無い')
  })

  it('stops on a wrong image name or a slug that differs from the folder', () => {
    expect(run(`slug: ${SLUG}\nhero: ./hero.webp`, ['hero.webp']).err).toContain('画像の名前は')
    expect(run(`slug: ${SLUG}`, ['a.png'], [], '![a](./a.png)').err).toContain('画像の名前は')
    expect(run('slug: other', []).err).toContain('フォルダ名')
    expect(run('status: draft', []).err).toContain('slug がありません')
  })
})
