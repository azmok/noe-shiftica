// The list's duotone, baked into the picture's pixels once (2026-12-20).
// On the cards it used to be a CSS `filter: url(#svg)`. WebKit runs SVG filters on the CPU and can
// repaint them while the 3D stack moves, which made scrolling stutter on iPhone. Baking gives the
// same colours as the SVG filter (feColorMatrix saturate 0 → feComponentTransfer table, in sRGB).
import type { Duo } from "@/plugins/chapterReader/duotone"

/** Rec. 709 weights: what feColorMatrix type="saturate" values="0" keeps. */
const WR = 0.2126, WG = 0.7152, WB = 0.0722

/** One channel of a 3-step table (feFuncX type="table"): linear between shadow, mid and light. */
function lut(duo: Duo, ch: 0 | 1 | 2): Uint8ClampedArray {
    const v = [duo.shadow[ch], duo.mid[ch], duo.light[ch]]
    const out = new Uint8ClampedArray(256)
    for (let i = 0; i < 256; i++) {
        const c = (i / 255) * 2 // n - 1 = 2 segments
        const k = Math.min(1, Math.floor(c))
        out[i] = Math.round((v[k] + (c - k) * (v[k + 1] - v[k])) * 255)
    }
    return out
}

/** Bake the duotone into RGBA pixels, in place. Alpha is kept. */
export function bakeDuo(px: Uint8ClampedArray, duo: Duo): Uint8ClampedArray {
    const r = lut(duo, 0), g = lut(duo, 1), b = lut(duo, 2)
    for (let i = 0; i < px.length; i += 4) {
        const y = Math.round(WR * px[i] + WG * px[i + 1] + WB * px[i + 2])
        px[i] = r[y]; px[i + 1] = g[y]; px[i + 2] = b[y]
    }
    return px
}

/** Hosts that answer with `Access-Control-Allow-Origin: *` (gcs-cors.json), so a canvas may read them. */
export function canReadPixels(url: string, origin: string): boolean {
    try {
        const u = new URL(url, origin)
        return u.origin === origin || u.hostname === "firebasestorage.googleapis.com" || u.hostname === "storage.googleapis.com"
    } catch {
        return false
    }
}

/** Luminance of RGBA pixels (what the duotone keeps), one byte per pixel. */
export function lumaOf(px: Uint8ClampedArray): Uint8Array {
    const out = new Uint8Array(px.length / 4)
    for (let i = 0, j = 0; i < px.length; i += 4, j++) out[j] = Math.round(WR * px[i] + WG * px[i + 1] + WB * px[i + 2])
    return out
}

/** RGBA pixels of the duotone from stored luminance (re-baking on a theme switch needs no download). */
export function duoFromLuma(luma: Uint8Array, duo: Duo, out = new Uint8ClampedArray(luma.length * 4)): Uint8ClampedArray {
    const r = lut(duo, 0), g = lut(duo, 1), b = lut(duo, 2)
    for (let i = 0, j = 0; j < luma.length; i += 4, j++) {
        const y = luma[j]
        out[i] = r[y]; out[i + 1] = g[y]; out[i + 2] = b[y]; out[i + 3] = 255
    }
    return out
}
