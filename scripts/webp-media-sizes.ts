/**
 * Re-make the `medium` (800px) and `large` (1920px) sizes of published posts' hero / cover
 * pictures that are still PNG/JPEG (uploaded before Media.ts switched sizes to WebP in 2026-10)
 * as WebP q85, through the production endpoint POST /api/media/:id/sizes/:size.
 * The endpoint saves them under a new `.webp` name (sizeFilename) and leaves the old file.
 * Originals are not touched. Azuma approved 2026-12-20 ("新しい .webp として足す").
 *
 * No GCS key is needed here: the server writes with its own credentials.
 *   NOE_PAYLOAD_API_KEY=... pnpm exec tsx scripts/webp-media-sizes.ts             # dry run (server-side, writes nothing)
 *   NOE_PAYLOAD_API_KEY=... pnpm exec tsx scripts/webp-media-sizes.ts --apply     # write
 *   ... --apply --id=62                                                           # one media doc
 */
import sharp from 'sharp'

const SITE = process.env.NOE_SITE_URL || 'https://noe-shiftica.com'
const KEY = process.env.NOE_PAYLOAD_API_KEY
const APPLY = process.argv.includes('--apply')
const ONLY = process.argv.find((a) => a.startsWith('--id='))?.split('=')[1]
const SIZES = { medium: 800, large: 1920 } as const
const UA = 'Mozilla/5.0 (compatible; noe-shiftica-maintenance)'

type Size = { filename?: string | null; mimeType?: string | null; filesize?: number | null; width?: number | null }
type Media = { id: number; filename: string; url: string; mimeType: string; width: number; sizes?: Record<string, Size> }

const auth = () => ({ Authorization: `api-clients API-Key ${KEY}`, 'User-Agent': UA })
const kb = (n?: number | null) => (n ? `${Math.round(n / 1024)}KB` : '-')

async function targets(): Promise<Media[]> {
  const seen = new Map<number, Media>()
  for (const c of ['posts', 'tech-posts']) {
    const q = 'limit=500&depth=1&where[_status][equals]=published&select[heroImage]=true&select[coverImage]=true'
    const res = await fetch(`${SITE}/api/${c}?${q}`, { headers: { 'User-Agent': UA } })
    if (!res.ok) throw new Error(`${c}: ${res.status}`)
    const { docs } = (await res.json()) as { docs: Record<string, unknown>[] }
    for (const d of docs) for (const k of ['heroImage', 'coverImage']) {
      const m = d[k] as Media | null
      if (m && typeof m === 'object' && m.id && !seen.has(m.id)) seen.set(m.id, m)
    }
  }
  return [...seen.values()].filter((m) => !ONLY || String(m.id) === ONLY)
}

async function main() {
  if (!KEY) throw new Error('NOE_PAYLOAD_API_KEY is not set')
  const list = await targets()
  const jobs = list.flatMap((m) =>
    (Object.keys(SIZES) as (keyof typeof SIZES)[])
      .filter((s) => m.sizes?.[s]?.filename && m.sizes[s].mimeType !== 'image/webp')
      .map((s) => ({ m, s })),
  )
  console.log(`${APPLY ? 'APPLY' : 'DRY RUN'}: ${jobs.length} size(s) in ${new Set(jobs.map((j) => j.m.id)).size} picture(s)\n`)
  let before = 0, after = 0, failed = 0
  for (const { m, s } of jobs) {
    const old = m.sizes![s]
    const endpoint = `${SITE}/api/media/${m.id}/sizes/${s}`
    // Server-side dry run first: the deploy must name the new file .webp (an older one answers 400).
    const probe = await fetch(endpoint, { method: 'POST', headers: { ...auth(), 'x-noe-dry-run': 'size-filename' } })
    const p = (await probe.json().catch(() => ({}))) as { next?: string; error?: string }
    if (!probe.ok || !p.next?.endsWith('.webp')) {
      console.log(`#${m.id} ${s}: STOP — probe ${probe.status} ${p.error ?? JSON.stringify(p)}`)
      failed++
      if (APPLY) break
      continue
    }
    const src = await fetch(m.url)
    if (!src.ok) { console.log(`#${m.id} ${s}: original ${src.status}`); failed++; continue }
    const webp = await sharp(Buffer.from(await src.arrayBuffer()))
      .resize({ width: SIZES[s], withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
    before += old.filesize ?? 0
    after += webp.length
    console.log(`#${m.id} ${s}: ${old.filename} (${kb(old.filesize)}) -> ${p.next} (${kb(webp.length)})`)
    if (!APPLY) continue
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(webp)], { type: 'image/webp' }), p.next)
    const res = await fetch(endpoint, { method: 'POST', headers: auth(), body: form })
    const out = (await res.json().catch(() => ({}))) as { filename?: string; error?: string }
    if (!res.ok || out.filename !== p.next) {
      console.log(`   FAILED ${res.status} ${out.error ?? JSON.stringify(out)}`)
      failed++
      break
    }
    const check = await fetch(`https://firebasestorage.googleapis.com/v0/b/noe-shiftica.firebasestorage.app/o/${encodeURIComponent(out.filename)}?alt=media`, { method: 'HEAD' })
    console.log(`   saved, served ${check.status} ${check.headers.get('content-type')}`)
    if (!check.ok) { failed++; break }
  }
  console.log(`\nsizes ${kb(before)} -> ${kb(after)}; failed ${failed}`)
  if (failed) process.exitCode = 1
}

main().catch((e) => { console.error(e); process.exit(1) })
