/**
 * Unit tests: POST /api/ai/whats-new（Payload は模擬。Markdown → Lexical の変換は模擬）
 * 最後に、What's New のページと同じ標準の RichText で、本文の画像が表示されることを見る。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { RichText } from '@payloadcms/richtext-lexical/react'

const parseMarkdownToLexical = vi.hoisted(() => vi.fn())
vi.mock('@/plugins/markdownImport', () => ({ parseMarkdownToLexical }))
vi.mock('@/lib/translateToSlug', () => ({ translateToSlug: vi.fn(async () => 'translated') }))

import { aiPostsCreateHandler } from '@/plugins/ai-api/endpoints/posts'
import { aiWhatsNewHandler, isWhatsNewImageName, parseWhatsNewDate } from '@/plugins/ai-api/endpoints/whatsNew'

const db = { find: vi.fn(), create: vi.fn(), update: vi.fn(), findByID: vi.fn(), auth: vi.fn() }
const client = (whatsNew: Record<string, boolean>, media: Record<string, boolean> = { create: true }) => ({
  id: 2,
  collection: 'api-clients',
  name: 'noe-posts',
  enabled: true,
  permissions: { whatsNew, media },
})

const SLUG = 'markdown-post-manager'
const md = (front = '', body = `本文です。\n\n![画面](./${SLUG}-01.webp)\n\nおわり`) => `---
title: "Markdown Post Manager"
slug: "${SLUG}"
description: "概要の文"
date: "2027-01-05"
hero: ./${SLUG}-hero.webp
seo_title: "検索の題"
status: published
custom_key: "保存しない"
# written_by: claude-chat
${front}---

${body}
`
const image = (name: string, data = name) => ({ filename: name, data: Buffer.from(data).toString('base64') })
const images = [image(`${SLUG}-hero.webp`), image(`${SLUG}-01.webp`)]
const full = { markdown: md(), images, heroImage: `${SLUG}-hero.webp`, status: 'published' }

let current: Record<string, unknown> | undefined
let media: Array<{ id: number; filename: string; filesize: number }>
let store: Record<string, unknown>

const post = async (body: unknown, handler = aiWhatsNewHandler) => {
  const request = new Request('http://localhost/api/ai/whats-new', { method: 'POST', body: JSON.stringify(body) })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const res = (await handler(Object.assign(request, { payload: { ...db, config: {} }, user: null }) as any)) as Response
  return { status: res.status, json: await res.json() }
}
const calls = (fn: typeof db.create, collection: string) =>
  fn.mock.calls.map(([a]) => a).filter((a) => a.collection === collection)
const wrote = () => calls(db.create, 'whats-new').length + calls(db.update, 'whats-new').length + calls(db.create, 'media').length

beforeEach(() => {
  vi.clearAllMocks()
  current = undefined
  media = []
  db.auth.mockResolvedValue({ user: client({ create: true, update: true }) })
  db.find.mockImplementation(async ({ collection, where }) =>
    collection === 'media'
      ? { docs: media.filter((m) => m.filename === where.filename.equals) }
      : { docs: current ? [current] : [] },
  )
  db.create.mockImplementation(async ({ collection, data, file }) => {
    if (collection === 'media') {
      const doc = { id: 100 + media.length, filename: file.name, filesize: file.size }
      media.push(doc)
      return doc
    }
    if (collection === 'whats-new') return (store = { id: 40, ...data })
    return {}
  })
  db.update.mockImplementation(async ({ id, data }) => (store = { id, ...data }))
  db.findByID.mockImplementation(async () => store)
  parseMarkdownToLexical.mockImplementation(async (text: string) => ({
    lexical: {
      root: {
        type: 'root',
        children: text
          .replace(/^---[\s\S]*?\n---\n/, '')
          .split('\n')
          .filter((l) => l.trim())
          .map((l) =>
            l.startsWith('```') ? { type: 'block', fields: {} } : { type: 'paragraph', children: [{ type: 'text', text: l }] },
          ),
      },
    },
  }))
})

describe('frontmatter と画像', () => {
  it('公開：whats-new の項目に対応させ、ほかのキーは保存しない', async () => {
    const res = await post(full)
    expect(res.status).toBe(201)
    expect(res.json).toMatchObject({ operation: 'create', status: 'published', id: '40', url: `/whats-new/${SLUG}` })
    const [call] = calls(db.create, 'whats-new')
    expect(call.overrideAccess).toBe(false)
    const { content, ...rest } = call.data
    expect(rest).toEqual({
      title: 'Markdown Post Manager',
      slug: SLUG,
      excerpt: '概要の文',
      publishedAt: '2027-01-05T00:00:00.000Z',
      status: 'published',
      featuredImage: 101,
      seo: { metaTitle: '検索の題' },
    })
    expect(content.root.children[1]).toMatchObject({ type: 'upload', relationTo: 'media', value: 100 })
    expect(calls(db.create, 'posts')).toHaveLength(0)
  })

  it('同じ画像が本文とヒーローにあっても、取り込みは1回', async () => {
    await post({ ...full, markdown: md('', `![a](./${SLUG}-hero.webp)\n\n![b](./${SLUG}-hero.webp)`) })
    expect(calls(db.create, 'media')).toHaveLength(1)
  })

  it('ヒーローなし：公開は止め、下書きは通す', async () => {
    expect((await post({ ...full, heroImage: undefined })).status).toBe(400)
    expect(wrote()).toBe(0)
    expect((await post({ ...full, heroImage: undefined, status: 'draft' })).json.status).toBe('draft')
  })

  it.each([
    ['共通の名前', `![x](./hero.webp)`],
    ['ほかの記事の名前', `![x](./other-01.webp)`],
    ['png', `![x](./${SLUG}-01.png)`],
    ['上のフォルダ', `![x](../${SLUG}-01.webp)`],
    ['文中の画像', `文 ![x](./${SLUG}-01.webp) 文`],
    ['img タグ', `<img src="./${SLUG}-01.webp">`],
    ['コードの囲み', '```\ncode\n```'],
  ])('止める：%s', async (_, body) => {
    expect((await post({ ...full, markdown: md('', body) })).status).toBe(400)
    expect(wrote()).toBe(0)
  })

  it('同じ名前の画像は、取り込みで圧縮されてサイズが変わっていても使い回す（再送で media を増やさない）', async () => {
    media = [{ id: 7, filename: `${SLUG}-hero.webp`, filesize: 1 }]
    const res = await post(full)
    expect(res.json).toMatchObject({ heroImageId: 7, reusedImages: [`${SLUG}-hero.webp`] })
    expect(calls(db.create, 'media').map((c) => c.file.name)).toEqual([`${SLUG}-01.webp`])
  })

  it.each([
    ['frontmatter なし', '本文だけ'],
    ['YAML 以外の frontmatter', '---js\n({})\n---\n本文'],
    ['壊れた YAML', '---\ntitle: "x\n---\n本文'],
    ['日付なし', md().replace(/^date.*\n/m, '')],
    ['無い日付', md().replace('2027-01-05', '2027-02-31')],
    ['雛形のままの日付', md().replace('2027-01-05', 'YYYY-MM-DD')],
    ['slug なし', md().replace(/^slug.*\n/m, '')],
    ['本文なし', md('', '')],
    ['空', ''],
  ])('400：%s', async (_, markdown) => {
    expect((await post({ ...full, markdown })).status).toBe(400)
    expect(wrote()).toBe(0)
  })

  it('status の打ち間違いは下書きにせず止める', async () => {
    expect((await post({ ...full, status: 'publish' })).status).toBe(400)
  })
})

describe('公開済みと下書き', () => {
  it('公開済みへの下書きは飛ばす。編集の権限が無くても同じ', async () => {
    current = { id: 36, slug: SLUG, status: 'published' }
    db.auth.mockResolvedValue({ user: client({ create: true }) })
    const res = await post({ ...full, status: 'draft' })
    expect(res).toMatchObject({ status: 200, json: { skipped: true, status: 'published' } })
    expect(wrote()).toBe(0)
  })

  it('公開済みへの公開は 409', async () => {
    current = { id: 36, slug: SLUG, status: 'published' }
    expect(await post(full)).toMatchObject({ status: 409, json: { code: 'already-published' } })
    expect(wrote()).toBe(0)
  })

  it('下書きは更新・公開でき、書いていない seo は残す', async () => {
    current = { id: 36, slug: SLUG, status: 'draft', seo: { metaDescription: '前の説明' } }
    expect(await post(full)).toMatchObject({ status: 200, json: { operation: 'update', status: 'published', id: '36' } })
    expect(calls(db.update, 'whats-new')[0].data.seo).toEqual({ metaTitle: '検索の題', metaDescription: '前の説明' })
  })

  it('DB から読み直した状態が違えば、成功と言わない', async () => {
    db.findByID.mockResolvedValue({ id: 40, slug: SLUG, status: 'draft' })
    expect((await post(full)).status).toBe(500)
  })
})

describe('権限', () => {
  it('キーが違えば 401、What\'s New の権限が無ければ 403', async () => {
    db.auth.mockResolvedValue({ user: null })
    expect((await post(full)).status).toBe(401)
    db.auth.mockResolvedValue({ user: client({ read: true }) })
    expect((await post(full)).status).toBe(403)
    expect(wrote()).toBe(0)
  })

  it('作成だけのキー：新規は通り、下書きの更新は 403', async () => {
    db.auth.mockResolvedValue({ user: client({ create: true }) })
    expect((await post(full)).status).toBe(201)
    current = { id: 36, slug: SLUG, status: 'draft' }
    const res = await post(full)
    expect(res.status).toBe(403)
    expect(res.json.error).toContain('"update"')
  })

  it('Media の作成が無ければ 403', async () => {
    db.auth.mockResolvedValue({ user: client({ create: true }, {}) })
    expect((await post(full)).status).toBe(403)
    expect(wrote()).toBe(0)
  })
})

it("/api/ai/posts に What's New を送っても Blog に入らない", async () => {
  expect((await post({ ...full, collection: 'whats-new' }, aiPostsCreateHandler)).status).toBe(400)
  expect(calls(db.create, 'posts')).toHaveLength(0)
})

it('名前と日付の規則', () => {
  expect(isWhatsNewImageName('a-b', 'a-b-hero-v2.webp')).toBe(true)
  expect(isWhatsNewImageName('a-b', 'a-b-02-v3.webp')).toBe(true)
  expect(isWhatsNewImageName('a-b', 'a-b-1.webp')).toBe(false)
  expect(isWhatsNewImageName('a', 'a-b-hero.webp')).toBe(false)
  expect(parseWhatsNewDate('2027-01-05T09:00:00+09:00')).toBe('2027-01-05T00:00:00.000Z')
  expect(parseWhatsNewDate(new Date('2027-01-05'))).toBe('2027-01-05T00:00:00.000Z')
})

it("What's New のページと同じ標準の RichText は、本文の画像を表示する", () => {
  const value = { id: 1, url: 'https://example.com/a.webp', filename: 'a.webp', mimeType: 'image/webp', alt: '画面', width: 10, height: 5 }
  const data = {
    root: { type: 'root', children: [{ type: 'upload', relationTo: 'media', value, fields: null, format: '', version: 3 }] },
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const html = renderToStaticMarkup(createElement(RichText, { data: data as any }))
  expect(html).toContain('<img alt="画面"')
  expect(html).toContain('src="https://example.com/a.webp"')
})
