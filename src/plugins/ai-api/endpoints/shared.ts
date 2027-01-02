import type { Payload, PayloadRequest, TypedUser } from 'payload'
import { type Operation, canAccess, isActiveUser, isApiClient } from '../../api-clients/permissions'

/**
 * /api/ai/posts と /api/ai/whats-new が共有する部品：認証・呼び出しログ・権限エラーの文・画像の取り込み。
 */

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

/**
 * SVG は文字のファイルなので、スクリプトなどを仕込める。<img> で表示する限りスクリプトは動かないが、
 * 画像の URL を直接開くと動くので、危ない要素を含むものは受け付けない（Payload の validateSvg と同じ方針）。
 */
const UNSAFE_SVG_PATTERNS = [
  /<script[\s>]/i,
  /\son\w+\s*=/i,
  /javascript:/i,
  /data:text\/html/i,
  /<foreignObject[\s>]/i,
  /<iframe[\s>]/i,
  /<object[\s>]/i,
  /<embed[\s>]/i,
  /<!ENTITY/i,
  /<!DOCTYPE[^>]*\[/i,
  /@import/i,
]

export function isSafeSvg(buffer: Buffer): boolean {
  const text = buffer.toString('utf8')
  return !UNSAFE_SVG_PATTERNS.some((re) => re.test(text))
}

/** 1リクエストで受け付ける画像の合計サイズ（デコード後）。base64 で約1.33倍になり、App Hosting（Cloud Run）のリクエスト上限 32MB に収まるように */
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

export interface ImageInput {
  filename?: unknown
  data?: unknown
  alt?: unknown
}

/** x-api-key / Bearer を Payload 標準の `api-clients API-Key` 形式に揃えたヘッダーを返す */
function normalizeAuthHeaders(request: { headers: Headers }): Headers {
  const authHeader = request.headers.get('authorization') ?? ''
  const apiKey =
    request.headers.get('x-api-key')?.trim() ||
    (authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : '')

  const headers = new Headers(request.headers)
  if (apiKey) headers.set('authorization', `api-clients API-Key ${apiKey}`)
  return headers
}

/**
 * API キー（またはログイン中の管理者セッション）を検証して、有効な利用者を返す。
 * Payload が認証済みの req.user（`api-clients API-Key` 形式・セッション）をまず使い、
 * x-api-key / Bearer で来た場合だけ標準形式に直して認証し直す。
 */
export async function authenticate(req: PayloadRequest): Promise<TypedUser | null> {
  if (isActiveUser(req.user)) return req.user
  const headers = normalizeAuthHeaders(req)
  try {
    const { user } = await req.payload.auth({ headers })
    return isActiveUser(user) ? user : null
  } catch {
    return null
  }
}

function clientIdOf(user: unknown): number | undefined {
  if (!isApiClient(user) || user.id === undefined) return undefined
  const id = Number(user.id)
  return Number.isFinite(id) ? id : undefined
}

function clientLabelOf(user: unknown): string {
  if (isApiClient(user)) return user.name || `api-client #${user.id}`
  const email = (user as { email?: string } | null)?.email
  return email ? `admin: ${email}` : 'unknown'
}

/**
 * Helper to record operation results in ApiLogs collection.
 */
export async function recordApiLog(
  payload: Payload,
  user: unknown,
  data: {
    action: 'post' | 'delete'
    status: 'success' | 'error'
    responseStatus: number
    postTitle?: string
    postSlug?: string
    postId?: string
    clientIp?: string
    requestSummary?: string
    errorMessage?: string
  },
) {
  try {
    await payload.create({
      collection: 'api-logs',
      data: {
        ...data,
        client: clientIdOf(user),
        clientName: user ? clientLabelOf(user) : '（認証失敗）',
      },
    })
  } catch (err: any) {
    console.error('[AI Post API] Failed to record API log:', err.message)
  }
}

export function forbidden(operation: Operation, collection: string) {
  return `Forbidden: this API key is not allowed to "${operation}" in "${collection}". Ask the site admin to enable it in 外部AI連携.`
}

export const baseName = (p: string) => p.split('/').pop() ?? p

/**
 * 本文で参照している画像を media の ID に解決する。
 * 同名ファイルが media にあり、送られたデータとサイズが同じ（またはデータが送られていない）なら
 * 再利用する。別記事の同名・別画像を取り違えないよう、サイズが違えば新規にアップロードする
 * （Payload が名前の重複を -1 などで回避する）。アップロードは呼び出し元として実行するので、
 * Media の「作成」権限が必要。
 */
export async function resolveImages(
  payload: Payload,
  user: TypedUser,
  refs: { src: string; alt: string }[],
  inputs: ImageInput[],
): Promise<{ mediaIds: Array<number | string> } | { error: string; status: number }> {
  if (refs.length === 0) return { mediaIds: [] }

  const provided = new Map<string, { buffer: Buffer; mimetype: string; alt?: string }>()
  let totalBytes = 0
  for (const img of inputs) {
    if (typeof img?.filename !== 'string' || typeof img?.data !== 'string') {
      return { error: 'Each item in "images" needs "filename" and base64 "data"', status: 400 }
    }
    const name = baseName(img.filename)
    const mimetype = IMAGE_MIME[name.split('.').pop()?.toLowerCase() ?? '']
    if (!mimetype) {
      return { error: `Unsupported image type: ${name} (png / jpg / gif / webp / svg only)`, status: 400 }
    }
    const buffer = Buffer.from(img.data.replace(/^data:[^;,]+;base64,/, ''), 'base64')
    if (mimetype === 'image/svg+xml' && !isSafeSvg(buffer)) {
      return { error: `SVG contains scripts or other unsafe content: ${name}`, status: 400 }
    }
    totalBytes += buffer.length
    if (totalBytes > MAX_IMAGE_BYTES) {
      return { error: `Images exceed ${MAX_IMAGE_BYTES / 1024 / 1024}MB in total`, status: 413 }
    }
    provided.set(name, { buffer, mimetype, alt: typeof img.alt === 'string' ? img.alt : undefined })
  }

  const mediaIds: Array<number | string> = []
  for (const ref of refs) {
    const name = baseName(ref.src)
    // Internal lookup by filename so re-sending the same article does not duplicate media.
    const existing = await payload.find({
      collection: 'media',
      where: { filename: { equals: name } },
      limit: 1,
      depth: 0,
    })
    const file = provided.get(name)
    const found = existing.docs[0] as { id: number | string; filesize?: number | null } | undefined
    if (found && (!file || found.filesize === file.buffer.length)) {
      mediaIds.push(found.id)
      continue
    }

    if (!file) {
      return {
        error: `Image "${ref.src}" is referenced in the markdown but was not sent in "images"`,
        status: 400,
      }
    }
    if (!canAccess(user, 'media', 'create')) {
      return { error: forbidden('create', 'media'), status: 403 }
    }
    const created = await payload.create({
      collection: 'media',
      data: { alt: file.alt || ref.alt },
      file: { data: file.buffer, mimetype: file.mimetype, name, size: file.buffer.length },
      user,
      overrideAccess: false,
    })
    mediaIds.push(created.id)
  }
  return { mediaIds }
}
