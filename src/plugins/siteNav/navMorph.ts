// The nav grows out of a small sphere where the page was double tapped, and goes back into it.
// One fixed element (.sn-orb) is animated with the Web Animations API: position, size and corner
// radius move from the sphere to the nav's own box (or back). On the way it is a soft, wobbling
// blob (uneven elliptical corners) that spreads with a springy overshoot and settles into the nav's
// rounded box (Azuma 2026-12-20: "ぐにょんと広がって、ぐにょぐにょしたまま最後スクエアに収まる").
// Hiding plays the same path backwards. The real nav fades in on top near the end, so the glass and
// the items are never stretched.

export type Point = { x: number; y: number }

const D = 46 // sphere diameter (px)
const EASE = "cubic-bezier(0.45, 0, 0.25, 1)" // the springiness is in the keyframes themselves

type Box = { left: number; top: number; width: number; height: number; radius: number | string }

const frame = (b: Box, extra: Keyframe = {}): Keyframe => ({
    left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`,
    borderRadius: typeof b.radius === "number" ? `${b.radius}px` : b.radius, ...extra,
})

/** A box of w × h centred on c. */
const around = (c: Point, w: number, h: number, radius: number | string): Box => ({ left: c.x - w / 2, top: c.y - h / 2, width: w, height: h, radius })

function sphere(p: Point, d = D): Box {
    return { left: p.x - d / 2, top: p.y - d / 2, width: d, height: d, radius: d / 2 }
}

/** A point on the way from a to b, pushed sideways so the sphere travels along a soft arc. */
function arc(a: Point, b: Point, t: number, bend = 0.18): Point {
    const mx = a.x + (b.x - a.x) * t
    const my = a.y + (b.y - a.y) * t
    const dx = b.x - a.x, dy = b.y - a.y
    const k = Math.sin(Math.PI * t) * bend
    return { x: mx - dy * k, y: my + dx * k }
}

export function navBox(nav: HTMLElement): Box {
    const r = nav.getBoundingClientRect()
    const radius = parseFloat(getComputedStyle(nav).borderTopLeftRadius) || 24
    return { left: r.left, top: r.top, width: r.width, height: r.height, radius }
}

/** The keyframes from the sphere at p to the nav box (pure: tested). */
export function growFrames(p: Point, box: Box): Keyframe[] {
    const c = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    const m1 = arc(p, c, 0.45)
    const m2 = arc(p, c, 0.8)
    const W = box.width, H = box.height
    const r = typeof box.radius === "number" ? box.radius : 24
    // Blob corners: uneven elliptical radii (they interpolate, so the outline keeps wobbling).
    const blobA = "62% 38% 55% 45% / 46% 60% 40% 54%"
    const blobB = "38% 62% 42% 58% / 60% 42% 58% 40%"
    const blobC = `${r * 2.4}px ${r * 1.3}px ${r * 2.1}px ${r * 1.5}px / ${r * 1.4}px ${r * 2.3}px ${r * 1.2}px ${r * 2}px`
    const blobD = `${r * 1.2}px ${r * 1.7}px ${r * 1.1}px ${r * 1.6}px / ${r * 1.6}px ${r * 1.1}px ${r * 1.5}px ${r * 1.2}px`
    return [
        frame(sphere(p, D * 0.2), { opacity: 0, offset: 0 }),
        frame(sphere(p), { opacity: 1, offset: 0.12 }),
        // it squashes and stretches along its way (ぐにょん)
        frame(around(m1, D * 1.45, D * 0.82, blobA), { opacity: 1, offset: 0.32 }),
        frame(around(m2, Math.max(D, W * 0.6), Math.max(D, H * 0.55), blobB), { offset: 0.52 }),
        // spreads past the nav's size, then rebounds, still wobbling (ぐにょぐにょ)
        frame(around(c, W * 1.1, H * 0.93, blobC), { offset: 0.68 }),
        frame(around(c, W * 0.96, H * 1.05, blobD), { offset: 0.8 }),
        frame(around(c, W * 1.015, H * 0.99, `${r * 1.15}px`), { offset: 0.9 }),
        // and settles into the nav's own rounded box
        frame(box, { opacity: 1, offset: 1 }),
    ]
}

/** Plays the sphere ↔ nav morph. `dir` "in": from p to the nav; "out": from the nav back to p.
 *  `onNav` runs when the real nav should appear (in) / has started to go (out). */
export function playMorph(dir: "in" | "out", p: Point, nav: HTMLElement, onNav: () => void): Promise<void> {
    // Reduced motion is not honoured on purpose (Azuma's rule: motion never stops). On an iPad with
    // "Reduce Motion" on, the nav used to just appear.
    if (typeof Element.prototype.animate !== "function") {
        onNav()
        return Promise.resolve()
    }
    const box = navBox(nav)
    const orb = document.createElement("div")
    orb.className = "sn-orb"
    orb.setAttribute("aria-hidden", "true")
    document.body.appendChild(orb)
    const grow = growFrames(p, box)
    const frames = dir === "in" ? grow : grow.slice().reverse().map((k, i, a) => ({ ...k, offset: 1 - (grow[a.length - 1 - i].offset as number) }))
    const duration = dir === "in" ? 1100 : 900
    const anim = orb.animate(frames, { duration, easing: EASE, fill: "forwards" })
    if (dir === "out") onNav() // the nav fades while the orb takes its place
    else window.setTimeout(onNav, duration * 0.88) // after the rebound, as it settles
    return anim.finished
        .then(() => (dir === "in" ? orb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-out", fill: "forwards" }).finished : undefined))
        .catch(() => {})
        .then(() => orb.remove())
}
