#!/usr/bin/env node
/**
 * publish-article.mjs — 記事フォルダ（.md + 画像）を /api/ai/posts に送る薄いクライアント（依存なし・Node 20+）。
 *
 * 前処理（<link>/<h1>/コメント/X の script の除去）・画像の media アップロードと埋め込み・
 * Lexical 変換・権限チェック・ApiLogs への記録は、すべてサーバー側（/api/ai/posts）が行う。
 * このスクリプトは .md と、本文が参照している画像ファイルを読んで JSON で送るだけ。
 *
 * 認証: 環境変数 NOE_PAYLOAD_API_KEY（管理画面 → 設定 → 外部AI連携 で発行したキー）
 *       NOE_PAYLOAD_URL（省略時 https://noe-shiftica.com）
 *
 * 下書き作成（同じ slug があれば下書きとして上書き更新）:
 *   node scripts/publish-article.mjs draft <article.md> \
 *     [--collection tech-posts] [--images <dir>] [--categories "22,ナレッジ"] [--tags "a,b"]
 *     [--hero <画像ファイル | media ID>] [--render markdown] [--status draft|published] [--dry-run]
 *   --hero: Hero 画像。ファイル名は記事フォルダ（--images）からの相対で、本文に無い画像でもよい
 *   --render markdown: 本文を Lexical ではなく Markdown 原文のまま表示するモードで送る
 *     （ai-box の中の画像や <img src="./…"> もアップロードする。noe-posts の記事はこれを使う）
 *   --status published: 下書きを経由せず、この本文のまま公開する（既定は draft）
 *
 * 記事フォルダの HTML（本文の `[…](./xxx.html)`・`<a href="./xxx.html">`）:
 *   - 送る本文では、そのリンクを HTMLホスティングの `/p/xxx` に書き換える（.md の正本は変えない）
 *   - --status published のときだけ、記事を送る前に HTML を hosted-pages へ作成・更新する
 *     （作った瞬間に公開 URL になるため、下書きでは上げない。あずま 2026-12-18）
 *   - スラッグはファイル名（拡張子なし）。ページ名は「<記事フォルダ>/<ファイル名>」で、
 *     同じスラッグでもページ名が違う（ほかで作ったページ）なら上書きせずに止める
 *   - キーに「HTMLホスティング」の 閲覧・作成・編集 の権限が要る
 *
 * 公開（最新の下書きをそのまま公開）:
 *   node scripts/publish-article.mjs publish <slug> [--collection tech-posts]
 */

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const BASE = (process.env.NOE_PAYLOAD_URL || 'https://noe-shiftica.com').replace(/\/$/, '')

function parseArgs(argv) {
  const [command, target, ...rest] = argv
  const opts = { collection: 'tech-posts', dryRun: false }
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]
    if (a === '--dry-run') opts.dryRun = true
    else if (a.startsWith('--')) opts[a.slice(2)] = rest[++i]
  }
  return { command, target, opts }
}

const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : [])

/** 本文が参照している画像ファイル名（独立行の `![alt](./file)`、コードフェンス内は除く） */
export function referencedImages(markdown) {
  const files = []
  let inFence = false
  for (const line of markdown.split('\n')) {
    const t = line.trim()
    if (/^```/.test(t)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const m = t.match(/^!\[[^\]]*\]\(([^)\s]+)\)$/)
    if (m) {
      let src = m[1]
      try {
        src = decodeURI(src)
      } catch {
        // keep as written
      }
      files.push(src.replace(/^\.\//, ''))
    }
  }
  return [...new Set(files)]
}

/** 本文中の相対パス画像すべて（--render markdown 用。サーバー側 referencedMarkdownImages と同じ規則） */
export function referencedImagesAll(markdown) {
  const files = new Set()
  let inFence = false
  const add = (raw) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|#|data:)/i.test(raw)) return
    if (/(^|\/)_assets\//.test(raw)) return
    let src = raw
    try {
      src = decodeURI(raw)
    } catch {
      // keep as written
    }
    if (/\.(png|jpe?g|gif|webp|svg)$/i.test(src)) files.add(src.replace(/^\.\//, ''))
  }
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    for (const m of line.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)[^)]*\)/g)) add(m[1])
    for (const m of line.matchAll(/<img\b[^>]*?\bsrc=["']([^"']+)["']/gi)) add(m[1])
  }
  return [...files]
}

/** hosted-pages のスラッグ規則（src/plugins/html-hosting/collection.ts の normalizeSlug と同じ） */
export function hostedSlug(file) {
  return path.posix
    .basename(String(file))
    .replace(/\.html?$/i, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// 本文のリンク: Markdown の `[text](url "title")`（画像 `![…]` は除く）と HTML の `href="url"`
const MD_LINK = /(?<!!)(\[[^\]]*\]\(\s*)([^)\s]+)([^)]*\))/g
const HREF = /(\bhref=)(["'])([^"']+)\2/gi

/** 記事フォルダの HTML を指す相対リンクなら { file, suffix }（suffix は #… や ?…）。違えば null */
function localHtml(raw) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/|#|data:)/i.test(raw)) return null
  const m = raw.match(/^([^?#]*\.html?)([?#].*)?$/i)
  if (!m) return null
  let file = m[1]
  try {
    file = decodeURI(file)
  } catch {
    // keep as written
  }
  file = path.posix.normalize(file.replace(/^\.\//, ''))
  if (file.startsWith('../') || file === '..') return null
  return { file, suffix: m[2] ?? '' }
}

/** コードフェンスとインラインコード（`…`）の外だけを fn で処理する */
function mapOutsideFences(markdown, fn) {
  let inFence = false
  return markdown
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence
        return line
      }
      if (inFence) return line
      return line
        .split(/(`+[^`]*`+)/)
        .map((part, i) => (i % 2 ? part : fn(part)))
        .join('')
    })
    .join('\n')
}

/** 本文が相対リンクしている記事フォルダの HTML（フォルダからの相対パス。コードフェンス内は除く） */
export function referencedHtmlPages(markdown) {
  const files = new Set()
  mapOutsideFences(markdown, (line) => {
    for (const m of line.matchAll(MD_LINK)) {
      const h = localHtml(m[2])
      if (h) files.add(h.file)
    }
    for (const m of line.matchAll(HREF)) {
      const h = localHtml(m[3])
      if (h) files.add(h.file)
    }
    return line
  })
  return [...files]
}

/** 送る本文で、記事フォルダの HTML へのリンクを /p/<slug> に書き換える（コードフェンス内・外部 URL は触らない） */
export function rewriteHtmlLinks(markdown) {
  const to = (raw) => {
    const h = localHtml(raw)
    return h ? `/p/${hostedSlug(h.file)}${h.suffix}` : raw
  }
  return mapOutsideFences(markdown, (line) =>
    line
      .replace(MD_LINK, (_, pre, url, post) => `${pre}${to(url)}${post}`)
      .replace(HREF, (_, pre, q, url) => `${pre}${q}${to(url)}${q}`),
  )
}

/** 記事フォルダの HTML を読み、送る形（slug・ページ名・HTML）にする。ファイルが無ければ止める */
export function collectHtmlPages(markdown, dir, articleLabel) {
  const pages = referencedHtmlPages(markdown).map((file) => {
    const full = path.join(dir, file)
    if (!fs.existsSync(full)) throw new Error(`HTML が見つかりません: ${full}`)
    const slug = hostedSlug(file)
    if (!slug) throw new Error(`HTML のファイル名からスラッグを作れません（英数字を入れてください）: ${file}`)
    return { file, slug, title: `${articleLabel}/${file}`, html: fs.readFileSync(full, 'utf8') }
  })
  const seen = new Map()
  for (const p of pages) {
    if (seen.has(p.slug)) throw new Error(`同じスラッグになる HTML が2つあります: ${seen.get(p.slug)} と ${p.file}（/p/${p.slug}）`)
    seen.set(p.slug, p.file)
  }
  return pages
}

/** Payload 標準の REST（/api/hosted-pages）を API キーで呼ぶ */
async function hostedApi(method, pathAndQuery, body) {
  const key = process.env.NOE_PAYLOAD_API_KEY
  if (!key) throw new Error('NOE_PAYLOAD_API_KEY が設定されていません。')
  const res = await fetch(`${BASE}/api/hosted-pages${pathAndQuery}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `api-clients API-Key ${key}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const json = await res.json().catch(() => ({}))
  if (res.status === 401 || res.status === 403) {
    throw new Error(
      `HTMLホスティングに書けません（${res.status}）。管理画面 → 設定 → 外部AI連携 で、このキーに「HTMLホスティング」の 閲覧・作成・編集 を付けてください。`,
    )
  }
  if (!res.ok) {
    const msg = json.errors?.map((e) => e.message).join(' / ') || json.message || 'unknown error'
    throw new Error(`HTMLホスティング ${method} ${res.status}: ${msg}`)
  }
  return json
}

/** HTML を hosted-pages に作成、またはスラッグで更新する。ほかで作った同じスラッグのページは上書きしない */
export async function upsertHostedPage(page, api = hostedApi) {
  const found = await api('GET', `?where[slug][equals]=${encodeURIComponent(page.slug)}&limit=1&depth=0`)
  const existing = found.docs?.[0]
  const data = { title: page.title, slug: page.slug, html: page.html, css: '', js: '' }
  if (!existing) {
    await api('POST', '', data)
    return 'create'
  }
  if (existing.title !== page.title) {
    throw new Error(
      `/p/${page.slug} は別のページ（${existing.title || '名前なし'}）が使っています。HTML のファイル名を変えるか、管理画面でそのページを確かめてください。`,
    )
  }
  await api('PATCH', `/${existing.id}`, data)
  return 'update'
}

async function send(body) {
  const key = process.env.NOE_PAYLOAD_API_KEY
  if (!key) throw new Error('NOE_PAYLOAD_API_KEY が設定されていません。')
  const res = await fetch(`${BASE}/api/ai/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${res.status}: ${json.error ?? 'unknown error'}${json.details ? ` (${json.details})` : ''}`)
  return json
}

async function draft(mdPath, opts) {
  const markdown = fs.readFileSync(mdPath, 'utf8')
  const dir = opts.images || path.dirname(mdPath)
  const refs = opts.render === 'markdown' ? referencedImagesAll(markdown) : referencedImages(markdown)
  const images = refs.map((src) => {
    const file = path.join(dir, src)
    if (!fs.existsSync(file)) throw new Error(`画像が見つかりません: ${file}`)
    return { filename: path.basename(src), data: fs.readFileSync(file).toString('base64') }
  })

  // --hero はファイル名か media ID。ファイルなら（本文で参照済みでなければ）images に足して送る
  let heroImage
  const frontmatter = markdown.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1]
  const generatedHero = frontmatter?.match(/^hero:\s*\.\/(mpm-hero-[\da-f-]+\.webp)[ \t]*\r?$/m)?.[1]
  const hero = opts.hero || generatedHero
  if (hero) {
    if (/^\d+$/.test(hero)) heroImage = Number(hero)
    else {
      const file = path.join(dir, hero)
      if (!fs.existsSync(file)) throw new Error(`Hero 画像が見つかりません: ${file}`)
      heroImage = path.basename(hero)
      if (!images.some((i) => i.filename === heroImage)) {
        images.push({ filename: heroImage, data: fs.readFileSync(file).toString('base64') })
      }
    }
  }

  // 記事フォルダの HTML：無ければここで止める。送る本文はリンクを /p/<slug> に書き換える
  // ページ名は「blog/<記事フォルダ>」＋ファイル名（ほかで作った同じスラッグのページと見分ける印）
  const articleDir = path.resolve(path.dirname(mdPath))
  const articleLabel = `${path.basename(path.dirname(articleDir))}/${path.basename(articleDir)}`
  const htmlPages = collectHtmlPages(markdown, dir, articleLabel)
  const status = opts.status === 'published' ? 'published' : 'draft'

  const body = {
    collection: opts.collection,
    markdown: htmlPages.length ? rewriteHtmlLinks(markdown) : markdown,
    images,
    status,
    ...(opts.render ? { renderMode: opts.render } : {}),
    ...(opts.categories ? { categories: list(opts.categories) } : {}),
    ...(opts.tags ? { tags: list(opts.tags) } : {}),
    ...(heroImage !== undefined ? { heroImage } : {}),
  }

  if (opts.dryRun) {
    console.log(
      JSON.stringify(
        {
          endpoint: `${BASE}/api/ai/posts`,
          collection: body.collection,
          status: body.status,
          renderMode: body.renderMode,
          images: images.map((i) => `${i.filename} (${Math.round((i.data.length * 3) / 4 / 1024)} KB)`),
          categories: body.categories,
          tags: body.tags,
          heroImage: body.heroImage,
          htmlPages: htmlPages.map(
            (p) => `${p.file} → /p/${p.slug}${status === 'published' ? '' : '（下書きなので上げない）'}`,
          ),
        },
        null,
        2,
      ),
    )
    return
  }

  // 公開のときだけ、記事より先に HTML を上げる（記事が公開された時点でリンクが開くように）
  if (status === 'published') {
    for (const page of htmlPages) {
      const op = await upsertHostedPage(page)
      console.log(`HTML を${op === 'create' ? '作成' : '更新'}しました: ${BASE}/p/${page.slug}（${page.file}）`)
    }
  } else if (htmlPages.length) {
    console.log(`HTML は公開のときに上げます（${htmlPages.map((p) => `/p/${p.slug}`).join(', ')}）`)
  }

  const res = await send(body)
  const published = body.status === 'published'
  console.log(`${published ? '公開' : res.operation === 'create' ? '下書きを作成' : '下書きを更新'}しました: ${res.slug}`)
  if (res.heroImageId !== undefined) console.log(`  Hero 画像: media #${res.heroImageId}`)
  console.log(`  管理画面: ${BASE}${res.adminUrl}`)
  console.log(`  公開URL（公開後）: ${BASE}${res.url}`)
  // noe-posts の publish Action が読む1行（DB に入ったことの確認用。公開済み＋版の印があれば、Git から消してよい）
  console.log(`noe-result status=${res.status || body.status} revision=${res.markdownRevision || ''}`)
}

async function publish(slug, opts) {
  const res = await send({ collection: opts.collection, slug, status: 'published' })
  console.log(`公開しました: ${BASE}${res.url}`)
}

// Compare as file URLs: `new URL(import.meta.url).pathname` is `/C:/...` with %20 for spaces on
// Windows, so the old path comparison never matched there and the script silently did nothing.
const isMain = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (isMain) {
  const { command, target, opts } = parseArgs(process.argv.slice(2))
  const run = command === 'draft' ? draft : command === 'publish' ? publish : null
  if (!run || !target) {
    console.error('usage: publish-article.mjs draft <article.md> [options] | publish <slug> [options]')
    process.exit(1)
  }
  run(target, opts).catch((e) => {
    console.error(`✖ ${e.message}`)
    process.exit(1)
  })
}
