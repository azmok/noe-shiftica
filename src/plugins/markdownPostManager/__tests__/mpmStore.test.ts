import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'

// public/mpm-app/store.js はブラウザ用（window.NoeStore）。管理画面のタブ（/mpm-app/）として読み込み、
// GitHub の中継（/api/mpm/github）をメモリ上の小さな偽物で受ける。
const SOURCE = readFileSync(resolve(__dirname, '../../../../public/mpm-app/store.js'), 'utf8')
const PATH = 'dev/a/a.md'

type Files = Record<string, Record<string, string>> // branch → path → text
let files: Files
let puts: { branch: string; path: string; text: string }[]

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64')
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function fakeFetch(input: string, init: RequestInit = {}) {
  if (input === '/api/mpm/config') return json({ repo: 'azmok/noe-posts', hasToken: true })
  const path = new URL(input, 'http://x').searchParams.get('path') ?? ''
  const url = new URL(path, 'http://gh')
  const raw = (init.headers as Record<string, string> | undefined)?.Accept === 'application/vnd.github.raw'
  if (url.pathname.endsWith('/branches')) return json(Object.keys(files).map((name) => ({ name })))
  const ref = url.pathname.match(/\/git\/ref\/heads\/(.+)$/)
  if (ref) {
    const branch = decodeURIComponent(ref[1])
    return files[branch] ? json({ object: { sha: 'head-' + branch } }) : json({ message: 'Not Found' }, 404)
  }
  const contents = url.pathname.match(/\/contents\/(.+)$/)
  if (contents) {
    const file = contents[1].split('/').map(decodeURIComponent).join('/')
    if (init.method === 'PUT') {
      const body = JSON.parse(String(init.body))
      const text = Buffer.from(body.content, 'base64').toString('utf8')
      puts.push({ branch: body.branch, path: file, text })
      files[body.branch][file] = text
      return json({ content: { sha: 'new' }, commit: { sha: 'c1' } })
    }
    const branch = url.searchParams.get('ref') ?? 'main'
    const text = files[branch]?.[file]
    if (text == null) return json({ message: 'Not Found' }, 404)
    if (raw) return new Response(text)
    return json({ sha: 'sha-' + branch, content: b64(text), encoding: 'base64' })
  }
  return json({ message: 'unexpected ' + path }, 500)
}

async function loadStore() {
  const g = globalThis as Record<string, unknown>
  g.window = globalThis
  g.location = { pathname: '/mpm-app/index.html', hostname: 'noe-shiftica.com' }
  g.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }
  g.fetch = fakeFetch
  new Function(SOURCE)()
  const store = g.NoeStore as {
    init(): Promise<unknown>
    setRef(path: string, ref: string | null): void
    read(path: string): Promise<string>
    write(path: string, content: string, images?: unknown, original?: string): Promise<{ branch: string }>
  }
  await store.init()
  return store
}

beforeEach(() => {
  puts = []
})

describe('Markdown Post Manager: saving after picking "main"', () => {
  it('refuses to overwrite newer edits on the draft branch with the older main copy', async () => {
    files = { main: { [PATH]: '# 公開版\n' }, 'draft/a': { [PATH]: '# 公開版\n\n下書きの新しい編集\n' } }
    const store = await loadStore()
    store.setRef(PATH, 'main')
    const original = await store.read(PATH)
    await expect(store.write(PATH, original + '\nmain で直した行\n', {}, original)).rejects.toThrow(/新しい編集が消える/)
    expect(puts).toEqual([])
    expect(files['draft/a'][PATH]).toContain('下書きの新しい編集')
  })

  it('still saves when the draft branch holds the same text that was shown', async () => {
    files = { main: { [PATH]: '# 公開版\n' }, 'draft/a': { [PATH]: '# 公開版\n' } }
    const store = await loadStore()
    store.setRef(PATH, 'main')
    const original = await store.read(PATH)
    const res = await store.write(PATH, original + '直した\n', {}, original)
    expect(res.branch).toBe('draft/a')
    expect(puts).toEqual([{ branch: 'draft/a', path: PATH, text: '# 公開版\n直した\n' }])
  })

  it('saves normally when the article was read from the draft branch itself', async () => {
    files = { main: { [PATH]: '# 公開版\n' }, 'draft/a': { [PATH]: '# 下書き\n' } }
    const store = await loadStore()
    const original = await store.read(PATH)
    expect(original).toBe('# 下書き\n')
    await store.write(PATH, original + '追記\n', {}, original)
    expect(puts).toHaveLength(1)
  })
})
