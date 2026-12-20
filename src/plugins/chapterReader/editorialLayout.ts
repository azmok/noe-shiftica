// Editorial Studio's Article Editor layout, ported for the article page (2026-12-21).
//  1. Wide boxes (tables, code, pictures): the editor's swiss-layout. The box is 62% of the screen
//     (or the text width, if wider), its right edge on the nearest column edge. Tables and code stay
//     inside the page margins; pictures may go to the screen edges on tablets/phones.
//     Sets --tw / --mw / --mx / --fw / --fx on .cr-prose, --ar / --nat / --cpl / --cpr on figures.
//  2. snapSections: h2 / h3 tops sit on the half-line grid (--b), counted from the top of .cr-main.
// The arithmetic is pure (fitBox / snapGap) and unit-tested; attachEditorialLayout wires it to the DOM.

export const MEDIA_SHARE = 62 // % of the viewport, the editor's default (html[data-mw])

export type FitInput = {
    target: number // wanted width
    tw: number // text width (never narrower than this)
    L: number // usable range, left (viewport px)
    R: number // usable range, right
    proseLeft: number
    gridLeft: number
    gridWidth: number
    cols: number
    gap: number
}

/** The editor's fit(L, R): width and x offset (from the prose's left edge) of a wide box. */
export function fitBox(i: FitInput): { w: number; x: number } {
    const { target, tw, L, R, proseLeft, gridLeft: gl, gridWidth: gw, cols: n, gap: G } = i
    let W = Math.min(target, Math.max(tw, R - L))
    if (W <= tw + 0.5) return { w: tw, x: 0 }
    const left = Math.max(L, Math.min(proseLeft, R - W))
    // Growing to the right: end on the nearest column edge right of the text (not when it reaches past the grid).
    if (left + W < gl + gw - 0.5) {
        const step = (gw - (n - 1) * G) / n + G
        const textRight = proseLeft + tw
        const ends: number[] = []
        for (let k = 1; k <= n; k++) {
            const e = gl + k * step - G
            if (e >= textRight - 0.5 && e <= gl + gw + 0.5) ends.push(e)
        }
        if (ends.length) {
            const want = left + W
            const e = ends.reduce((p, c) => (Math.abs(c - want) < Math.abs(p - want) ? c : p))
            W = Math.max(tw, e - left)
        }
    }
    return { w: W, x: left - proseLeft }
}

/** Extra margin that moves a top edge at `top` (px from the grid origin) down onto the next multiple of `pitch`. */
export function snapGap(top: number, pitch: number): number {
    if (!(pitch > 0)) return 0
    const rem = ((top % pitch) + pitch) % pitch
    return rem > 0.5 && pitch - rem > 0.5 ? pitch - rem : 0
}

const r2 = (v: number) => Math.round(v * 100) / 100

/** Picture boxes in the body: <figure> (video, Lexical upload) and Lexical's image links (a > picture). */
function figures(prose: HTMLElement): HTMLElement[] {
    const out: HTMLElement[] = []
    prose.querySelectorAll<HTMLElement>(".cr-body figure, .cr-body a:has(> picture), .cr-body .cr-fig").forEach((f) => {
        if (f.closest(".cr-embed") || f.querySelector("audio")) return
        if (f.classList.contains("cr-hero")) return
        out.push(f)
    })
    return out
}

function ratio(f: HTMLElement) {
    const m = f.querySelector<HTMLElement>("img, video, svg, canvas, iframe")
    if (!m) return
    let w = 0
    let h = 0
    if (m instanceof SVGSVGElement) {
        const vb = m.viewBox?.baseVal
        if (vb?.width) {
            w = vb.width
            h = vb.height
        }
    } else {
        const img = m as HTMLImageElement & HTMLVideoElement
        w = Number(m.getAttribute("width")) || img.naturalWidth || img.videoWidth || 0
        h = Number(m.getAttribute("height")) || img.naturalHeight || img.videoHeight || 0
    }
    if (w && h) f.style.setProperty("--ar", `${w}/${h}`)
    if (m instanceof HTMLImageElement && m.naturalWidth && !/\.svg|image\/svg/.test(m.currentSrc || m.src)) {
        f.style.setProperty("--nat", `${m.naturalWidth}px`)
    }
}

function layoutMedia(root: HTMLElement) {
    const prose = root.querySelector<HTMLElement>(".cr-prose")
    const grid = prose?.parentElement
    if (!prose || !grid || !prose.offsetWidth) return
    const de = document.documentElement
    const vw = de.clientWidth || window.innerWidth
    const gs = getComputedStyle(grid)
    const gr = grid.getBoundingClientRect()
    const pl = parseFloat(gs.paddingLeft) || 0
    const gl = gr.left + pl
    const gw = gr.width - pl - (parseFloat(gs.paddingRight) || 0)
    const pr = prose.getBoundingClientRect()
    const rail = root.querySelector<HTMLElement>(".cr-rail")
    const railLeft = !!rail && getComputedStyle(rail).position === "sticky" && rail.getBoundingClientRect().right <= pr.left + 1
    const fs = parseFloat(getComputedStyle(prose).fontSize) || 16
    // Text width: the first visible paragraph (35em, or the column when narrower).
    const tp = Array.from(prose.querySelectorAll<HTMLElement>("[data-cr-body] p")).find((p) => p.offsetWidth && !p.closest(".cr-embed, li, td, th, blockquote, figure"))
    const tw = Math.min(pr.width, tp ? tp.getBoundingClientRect().width : 35 * fs)
    const cols = gs.gridTemplateColumns.split(" ").filter(Boolean).length || 12
    const G = parseFloat(gs.columnGap) || 0
    const target = Math.max(tw, (vw * MEDIA_SHARE) / 100)
    const base = { target, tw, proseLeft: pr.left, gridLeft: gl, gridWidth: gw, cols, gap: G }
    const m = fitBox({ ...base, L: railLeft ? pr.left : gl, R: gl + gw })
    const f = railLeft || target <= gw + 0.5 ? m : fitBox({ ...base, L: 0, R: vw })
    prose.style.setProperty("--tw", `${Math.floor(tw)}px`)
    prose.style.setProperty("--mw", `${Math.floor(m.w)}px`)
    prose.style.setProperty("--mx", `${Math.round(m.x)}px`)
    prose.style.setProperty("--fw", `${Math.floor(f.w)}px`)
    prose.style.setProperty("--fx", `${Math.round(f.x)}px`)
    for (const fig of figures(prose)) {
        fig.classList.add("cr-fig")
        ratio(fig)
    }
    // Captions stay inside the page margins even when the picture reaches the screen edges.
    for (const fig of figures(prose)) {
        const r = fig.getBoundingClientRect()
        if (!r.width) continue
        fig.style.setProperty("--cpl", `${Math.max(0, Math.round(gl - r.left))}px`)
        fig.style.setProperty("--cpr", `${Math.max(0, Math.round(r.right - (gl + gw)))}px`)
    }
}

function snapHeadings(root: HTMLElement) {
    const main = root.querySelector<HTMLElement>(".cr-main")
    if (!main) return
    const heads = Array.from(root.querySelectorAll<HTMLElement>("[data-cr-body] :is(h2, h3)")).filter(
        (h) => !h.closest(".cr-embed"),
    )
    for (const h of heads) h.style.marginTop = ""
    const pitch = parseFloat(getComputedStyle(root).getPropertyValue("--b")) || 0
    if (!pitch) return
    const origin = main.getBoundingClientRect().top
    // Top to bottom: each added margin moves the ones below, so measure after each change.
    for (const h of heads) {
        if (!h.getClientRects().length) continue
        const gap = snapGap(h.getBoundingClientRect().top - origin, pitch)
        if (!gap) continue
        const m = parseFloat(getComputedStyle(h).marginTop) || 0
        h.style.marginTop = `${r2(m + gap)}px`
    }
}

/** Runs the layout now and on resize / picture load / font load / body changes. Returns the cleanup. */
export function attachEditorialLayout(root: HTMLElement): { run: () => void; dispose: () => void } {
    let frame = 0
    let timer = 0
    const run = () => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
            // Keep what the reader is looking at in place while the margins change.
            const de = document.documentElement
            const at = document.elementFromPoint(window.innerWidth / 2, window.innerHeight * 0.3)
            const anchor = at && root.contains(at) ? { el: at, y: at.getBoundingClientRect().top } : null
            de.style.overflowAnchor = "none"
            layoutMedia(root)
            snapHeadings(root)
            if (anchor?.el.isConnected && window.scrollY > 0) {
                const d = anchor.el.getBoundingClientRect().top - anchor.y
                if (Math.abs(d) > 0.5) window.scrollBy(0, d)
            }
            requestAnimationFrame(() => {
                de.style.overflowAnchor = ""
            })
        })
    }
    const later = () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(run, 60)
    }
    const onLoad = (e: Event) => {
        const t = e.target as HTMLElement | null
        if (t && (t.tagName === "IMG" || t.tagName === "VIDEO") && root.contains(t)) later()
    }
    window.addEventListener("resize", later)
    window.addEventListener("orientationchange", later)
    root.addEventListener("load", onLoad, true)
    root.addEventListener("loadedmetadata", onLoad, true)
    const body = root.querySelector<HTMLElement>("[data-cr-body]")
    const mo = body ? new MutationObserver(later) : null
    if (body && mo) mo.observe(body, { childList: true, subtree: true })
    document.fonts?.ready.then(later).catch(() => {})
    document.fonts?.addEventListener?.("loadingdone", later)
    run()
    return {
        run,
        dispose: () => {
            cancelAnimationFrame(frame)
            window.clearTimeout(timer)
            window.removeEventListener("resize", later)
            window.removeEventListener("orientationchange", later)
            root.removeEventListener("load", onLoad, true)
            root.removeEventListener("loadedmetadata", onLoad, true)
            mo?.disconnect()
            document.fonts?.removeEventListener?.("loadingdone", later)
        },
    }
}
