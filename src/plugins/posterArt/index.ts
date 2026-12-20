// posterArt: abstract Poster Kit art for posts without a hero picture (Azuma 2026-12-20:
// "ヒーロー画像が設定されない場合はポスターキットをランダムで配置する").
// Poster Kit is design-catalog's single source, copied into ./vendor by scripts/sync-poster-kit.mjs.
// "Random" is picked from the slug, so a post keeps the same art on every render (ISR, list card →
// article transition) while different posts get different art.
import "./vendor/texture.js"
import "./vendor/poster.js"

type PosterKitApi = {
    TYPES: Record<string, unknown>
    render: (type: string, tokens: Record<string, string>, opts?: Record<string, unknown>) => Promise<string>
}

/** Types that read well without text, photos or a canvas, on light and dark paper (checked 2026-12-20).
 * Rendered "bare": no text, and the types that can let the page show through (swiss-arcs) do. */
export const POSTER_TYPES = ["glass", "reeded", "swiss-arcs", "tiles", "hero-photo"] as const

/** indigo-yellow-duo (Color Studio preset) as Poster Kit tokens. */
const TOKENS = {
    background: "#FFFFFF",
    foreground: "#000000",
    primary: "#37308E",
    secondary: "#F7D700",
    tertiary: "#FCEDA5",
    fourth: "#888CEB",
    muted: "#636363",
}

/** FNV-1a: a stable number from the slug. */
export function hashSlug(slug: string): number {
    let h = 0x811c9dc5
    for (let i = 0; i < slug.length; i++) {
        h ^= slug.charCodeAt(i)
        h = Math.imul(h, 0x01000193) >>> 0
    }
    return h
}

export const posterTypeFor = (slug: string) => POSTER_TYPES[hashSlug(slug) % POSTER_TYPES.length]

const cache = new Map<string, Promise<string | null>>()

/** Poster art for a slug as an SVG data URL (null if Poster Kit fails). */
export function posterArtFor(slug: string): Promise<string | null> {
    let hit = cache.get(slug)
    if (!hit) {
        const kit = (globalThis as { PosterKit?: PosterKitApi }).PosterKit
        hit = kit
            ? kit
                  .render(posterTypeFor(slug), TOKENS, { bare: true, three: false })
                  .then((svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`)
                  .catch(() => null)
            : Promise.resolve(null)
        cache.set(slug, hit)
    }
    return hit
}

type WithPicture = { slug?: string | null; heroImage?: unknown; coverImage?: unknown }
const hasPicture = (p: WithPicture) =>
    [p.heroImage, p.coverImage].some((i) => !!i && typeof i === "object" && !!(i as { url?: string }).url)

/** Art only for posts with no picture: { slug: dataURL }. */
export async function posterArtMap(posts: WithPicture[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {}
    await Promise.all(
        posts
            .filter((p) => p.slug && !hasPicture(p))
            .map(async (p) => {
                const art = await posterArtFor(p.slug as string)
                if (art) out[p.slug as string] = art
            }),
    )
    return out
}

/** Art for one post, or null when it has its own picture. */
export const posterArtForPost = async (p: WithPicture) => (p.slug && !hasPicture(p) ? posterArtFor(p.slug) : null)
