import type { PayloadHandler } from 'payload'
import matter from 'gray-matter'
import { parseMarkdownToLexical } from '../../markdownImport'
import { canAccess } from '../../api-clients/permissions'
import { prepareMarkdownSource, referencedMarkdownImages } from '../../markdownPostManager/prepare'
import { openLinksInNewTab, prepareArticleMarkdown, replaceImagePlaceholders } from '../markdown'
import { type ImageInput, authenticate, baseName, forbidden, recordApiLog, resolveImages } from './shared'

/**
 * POST /api/ai/whats-new — noe-posts の whats-new/<slug>/<slug>.md を What's New に入れる。
 *
 * 本文（JSON）: { markdown, images: [{ filename, data(base64) }], heroImage?: ファイル名, status: "draft" | "published" }
 * frontmatter: title / slug / description → excerpt / date → publishedAt / seo_title・seo_description → seo。
 * ほかのキーは保存しない（公開の REST から読めるため）。
 *
 * /api/ai/posts との違い：whats-new には下書きの版も、版の印（markdownRevision）も無い。そのため
 *   - 公開済みのものは Git から変えない。下書きは飛ばし（skipped）、公開は 409 で止める
 *   - 画像の名前は <slug>-hero.webp / <slug>-01.webp（作り直しは -v2）に限る。media は名前で再利用するので、
 *     ほかの記事の画像を取り違えないため
 */

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** 画像名の決まり。scripts/publish-article.mjs の whatsNewImageError と同じ規則 */
export function isWhatsNewImageName(slug: string, name: string): boolean {
  return name.startsWith(`${slug}-`) && /^(?:hero|\d{2})(?:-v\d+)?\.webp$/.test(name.slice(slug.length + 1))
}

/** frontmatter の date（YYYY-MM-DD か ISO 日時。YAML が Date にしたものも可）→ ISO。だめなら undefined */
export function parseWhatsNewDate(value: unknown): string | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T.+)?$/.test(value.trim())) return undefined
  const text = value.trim()
  const date = new Date(text)
  // 2027-02-31 のような無い日付は、翌月に繰り上がるので弾く
  const day = new Date(`${text.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || Number.isNaN(day.getTime())) return undefined
  return day.toISOString().slice(0, 10) === text.slice(0, 10) ? date.toISOString() : undefined
}

const pickString = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)

/** What's New のページ（標準の RichText）が表示できない block ノード（コードの囲み・生の HTML）があるか */
function hasBlockNode(node: unknown): boolean {
  const n = node as { type?: string; children?: unknown[] } | undefined
  return n?.type === 'block' || Boolean(n?.children?.some(hasBlockNode))
}

export const aiWhatsNewHandler: PayloadHandler = async (req) => {
  const { payload } = req
  const clientIp = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
  const user = await authenticate(req)
  const log: { postTitle?: string; postSlug?: string; postId?: string; requestSummary?: string } = {}

  const fail = async (status: number, error: string, extra: Record<string, unknown> = {}) => {
    await recordApiLog(payload, user, {
      action: 'post',
      status: 'error',
      responseStatus: status,
      clientIp,
      ...log,
      errorMessage: error,
    })
    return Response.json({ error, ...extra }, { status })
  }

  if (!user) return fail(401, 'Unauthorized: Invalid or missing API key')
  const mayCreate = canAccess(user, 'whats-new', 'create')
  const mayUpdate = canAccess(user, 'whats-new', 'update')
  if (!mayCreate && !mayUpdate) return fail(403, forbidden('create', 'whats-new'))

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let body: any
  try {
    body = (await req.json?.()) ?? {}
  } catch {
    return fail(400, 'Invalid JSON body')
  }

  const status = body.status ?? 'draft'
  if (status !== 'draft' && status !== 'published') return fail(400, '"status" must be "draft" or "published"')
  const wantsPublish = status === 'published'
  if (typeof body.markdown !== 'string') return fail(400, 'Field "markdown" is required')
  const markdown: string = body.markdown.trimStart()
  const images: ImageInput[] = Array.isArray(body.images) ? body.images : []

  // frontmatter は YAML だけ（先頭行は「---」のみ）
  if (!/^---[ \t]*\r?\n/.test(markdown)) return fail(400, 'frontmatter（先頭の --- から --- まで）がありません')
  let fm: Record<string, unknown>
  let content: string
  try {
    const parsed = matter(markdown)
    fm = parsed.data ?? {}
    content = parsed.content ?? ''
  } catch (e) {
    return fail(400, `frontmatter を読めません: ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`)
  }

  const title = pickString(fm.title)
  const slug = pickString(fm.slug)
  const publishedAt = parseWhatsNewDate(fm.date)
  const heroImage = pickString(body.heroImage)
  log.postTitle = title
  log.postSlug = slug
  log.requestSummary = JSON.stringify({
    title,
    slug,
    status,
    collection: 'whats-new',
    markdownLength: markdown.length,
    images: images.map((img) => (typeof img?.filename === 'string' ? img.filename : '?')),
    ...(heroImage ? { heroImage } : {}),
  })

  if (!title) return fail(400, 'frontmatter の title がありません')
  if (!slug || !SLUG_RE.test(slug)) return fail(400, 'frontmatter の slug は英小文字・数字・ハイフンで書いてください')
  if (!publishedAt) return fail(400, 'frontmatter の date を YYYY-MM-DD で書いてください')
  if (!content.trim()) return fail(400, '本文がありません')
  if (wantsPublish && !heroImage) return fail(400, '公開にはヒーロー画像が必要です（hero: ./' + slug + '-hero.webp）')

  // 独立した行の画像だけが画像として入る。文中や <img> の画像は黙って消えるので、先に止める
  const prepared = prepareArticleMarkdown(markdown)
  const refs = prepared.images
  const standalone = new Set(refs.map((r) => r.src))
  const lost = referencedMarkdownImages(prepareMarkdownSource(content)).find((src) => !standalone.has(src))
  if (lost) return fail(400, `画像は1行に1枚だけ、![説明](./ファイル名) の形で書いてください: ${lost}`)
  const badName = [...refs.map((r) => r.src), ...(heroImage ? [heroImage] : [])].find(
    (name) => !isWhatsNewImageName(slug, name),
  )
  if (badName) {
    return fail(400, `画像の名前は ${slug}-hero.webp か ${slug}-01.webp の形にしてください（作り直しは -v2）: ${badName}`)
  }

  try {
    const existing = await payload.find({
      collection: 'whats-new',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
    })
    const current = existing.docs[0]
    const operation = current ? 'update' : 'create'
    if (current) log.postId = String(current.id)

    // 公開済みは DB が正本。権限や画像より先に見て、公開中のページにも media にも触らない
    if (current?.status === 'published') {
      if (wantsPublish) {
        return fail(409, `公開済みなので Git からは変えません。直すときは管理画面で: /admin/collections/whats-new/${current.id}`, {
          code: 'already-published',
        })
      }
      const reason = '公開済みなので、下書きは送りませんでした（送ると公開中のページが消えるため）'
      await recordApiLog(payload, user, {
        action: 'post',
        status: 'success',
        responseStatus: 200,
        clientIp,
        ...log,
        errorMessage: reason,
      })
      return Response.json({
        success: true,
        operation: 'skip',
        skipped: true,
        reason,
        id: String(current.id),
        slug,
        status: current.status,
        url: `/whats-new/${slug}`,
        adminUrl: `/admin/collections/whats-new/${current.id}`,
      })
    }

    if (!(operation === 'create' ? mayCreate : mayUpdate)) return fail(403, forbidden(operation, 'whats-new'))

    const { lexical } = await parseMarkdownToLexical(prepared.markdown, payload.config)
    if (hasBlockNode(lexical.root)) {
      return fail(400, "What's New のページは、コードの囲み（```）と HTML のかたまりを表示できません。文章か画像に直してください")
    }

    // 同じ名前で中身が違う画像は、作り直し。送るたびに media が増えるので、-v2 の名前にしてもらう
    const heroRefs = heroImage && !standalone.has(heroImage) ? [{ src: heroImage, alt: title }] : []
    const allRefs = [...refs, ...heroRefs]
    for (const name of new Set(allRefs.map((r) => r.src))) {
      const sent = images.find((i) => typeof i?.filename === 'string' && baseName(i.filename) === name)
      if (typeof sent?.data !== 'string') continue
      const same = await payload.find({
        collection: 'media',
        where: { filename: { equals: name } },
        limit: 1,
        depth: 0,
      })
      const size = Buffer.from(sent.data.replace(/^data:[^;,]+;base64,/, ''), 'base64').length
      if (same.docs[0] && same.docs[0].filesize !== size) {
        return fail(409, `同じ名前で中身の違う画像があります。作り直した画像は名前に -v2 を付けてください: ${name}`)
      }
    }
    // 同じ画像を2回使っていても1回だけ取り込む
    const unique = [...new Map(allRefs.map((r) => [r.src, r])).values()]
    const uploaded = await resolveImages(payload, user, unique, images)
    if ('error' in uploaded) return fail(uploaded.status, uploaded.error)
    const idOf = new Map(unique.map((r, i) => [r.src, uploaded.mediaIds[i]]))

    replaceImagePlaceholders(
      lexical as Parameters<typeof replaceImagePlaceholders>[0],
      refs.map((r) => idOf.get(r.src)!),
    )
    openLinksInNewTab(lexical as Parameters<typeof openLinksInNewTab>[0])

    const heroImageId = heroImage ? Number(idOf.get(heroImage)) : undefined
    const metaTitle = pickString(fm.seo_title)
    const metaDescription = pickString(fm.seo_description)
    const data = {
      title,
      slug,
      excerpt: pickString(fm.description) ?? '',
      content: lexical,
      publishedAt,
      status: status as 'draft' | 'published',
      ...(heroImageId !== undefined ? { featuredImage: heroImageId } : {}),
      ...(metaTitle || metaDescription
        ? { seo: { ...current?.seo, ...(metaTitle ? { metaTitle } : {}), ...(metaDescription ? { metaDescription } : {}) } }
        : {}),
    }
    // 呼び出し元として保存し、コレクション側でも権限（外部AI連携）を確かめる
    const saved = current
      ? await payload.update({ collection: 'whats-new', id: current.id, data, user, overrideAccess: false })
      : await payload.create({ collection: 'whats-new', data, user, overrideAccess: false })
    log.postId = String(saved.id)

    // noe-posts は、この status を見て Git から記事を消す。書いたつもりの値ではなく、DB から読み直した値を返す
    const stored = await payload.findByID({ collection: 'whats-new', id: saved.id, depth: 0 })
    if (stored.status !== status) return fail(500, `保存した状態が違います（${stored.status}）`)

    const responseStatus = operation === 'create' ? 201 : 200
    await recordApiLog(payload, user, { action: 'post', status: 'success', responseStatus, clientIp, ...log })
    return Response.json(
      {
        success: true,
        operation,
        id: String(stored.id),
        slug: stored.slug,
        status: stored.status,
        url: `/whats-new/${stored.slug}`,
        adminUrl: `/admin/collections/whats-new/${stored.id}`,
        mediaIds: refs.map((r) => idOf.get(r.src)),
        ...(heroImageId !== undefined ? { heroImageId } : {}),
      },
      { status: responseStatus },
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    console.error("[AI What's New API] Error saving:", error)
    return fail(500, `Internal Server Error: ${message}`)
  }
}
