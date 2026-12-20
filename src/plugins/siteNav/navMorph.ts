// The nav grows out of a small sphere where the page was double tapped, and goes back into it.
// One fixed element (.sn-orb) is animated with the Web Animations API: position, size and corner
// radius move from the sphere to the nav's own box (or back). The real nav fades in on top near
// the end, so the glass and the items are never stretched.

export type Point = { x: number; y: number }

const D = 46 // sphere diameter (px)
const EASE = "cubic-bezier(0.62, 0, 0.22, 1)" // slow start, long soft landing: "ぬるっと"

type Box = { left: number; top: number; width: number; height: number; radius: number }

const frame = (b: Box, extra: Keyframe = {}): Keyframe => ({
    left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`,
    borderRadius: `${b.radius}px`, ...extra,
})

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
    const m1 = arc(p, c, 0.42)
    const m2 = arc(p, c, 0.78)
    // On the way it stretches a little along the path, then spreads into the nav's shape.
    return [
        frame(sphere(p, D * 0.2), { opacity: 0, offset: 0 }),
        frame(sphere(p), { opacity: 1, offset: 0.16 }),
        frame(sphere(m1, D * 1.12), { opacity: 1, offset: 0.46 }),
        frame({ left: m2.x - box.width * 0.32, top: m2.y - box.height * 0.42, width: box.width * 0.64, height: box.height * 0.84, radius: Math.min(box.radius * 1.6, D) }, { offset: 0.74 }),
        frame({ left: box.left - box.width * 0.012, top: box.top - box.height * 0.02, width: box.width * 1.024, height: box.height * 1.04, radius: box.radius }, { offset: 0.9 }),
        frame(box, { opacity: 1, offset: 1 }),
    ]
}

/** Plays the sphere ↔ nav morph. `dir` "in": from p to the nav; "out": from the nav back to p.
 *  `onNav` runs when the real nav should appear (in) / has started to go (out). */
export function playMorph(dir: "in" | "out", p: Point, nav: HTMLElement, onNav: () => void): Promise<void> {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce || typeof Element.prototype.animate !== "function") {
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
    const duration = dir === "in" ? 760 : 640
    const anim = orb.animate(frames, { duration, easing: EASE, fill: "forwards" })
    if (dir === "out") onNav() // the nav fades while the orb takes its place
    else window.setTimeout(onNav, duration * 0.82)
    return anim.finished
        .then(() => (dir === "in" ? orb.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-out", fill: "forwards" }).finished : undefined))
        .catch(() => {})
        .then(() => orb.remove())
}
