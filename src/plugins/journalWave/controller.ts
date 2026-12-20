// The Journal wave's live part (noe-shiftica #005): one overlay on <body>, outside React, so it
// survives the client-side route change from one article to the next. The source page starts a
// pull, commits it (one history push), and the destination page reports in when its headline can
// be measured. Everything is disposed on every way out (done, cancel, Back, error, timeout).

import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { commitDistance, pullProgress } from "./gesture"
import {
    clamp,
    easeInOut,
    frameAt,
    LOOK,
    PACE,
    pathOf,
    pointAt,
    pullFractions,
    pullPath,
    pullPeak,
    strandOrder,
    strandS,
    TIMING,
    wavePoints,
    type Geometry,
    type Rule,
} from "./wave"

export const OWNER = "journalWave"
const SVG = "http://www.w3.org/2000/svg"
const BACK_KEY = "jw-back-v1"

type Phase = "pull" | "settle" | "out" | "gone"

type Parts = {
    overlay: HTMLDivElement
    paper: HTMLDivElement
    svg: SVGSVGElement
    bow: SVGPathElement[]
    sweep: SVGPathElement
    square: SVGRectElement
    squareHalo: SVGCircleElement
    strands: SVGPathElement[]
    lead: SVGPathElement
    dot: SVGCircleElement
    halo: SVGCircleElement
    rule: SVGPathElement
    label: HTMLDivElement
    title: HTMLSpanElement
}

type Run = {
    phase: Phase
    parts: Parts
    link: HTMLAnchorElement
    source: HTMLElement | null
    href: string
    target: string
    nextTitle: string
    /** Pull state. */
    dx: number
    /** Last pull progress (kept while the bow relaxes after the commit). */
    p: number
    t0: number
    geometry: Geometry
    dest: HTMLElement | null
    revealed: boolean
    frame: number
    timer: number
    cleanups: (() => void)[]
}

let run: Run | null = null

/** A transition is on screen (pulling, settling or travelling). */
export const busy = () => run !== null

function el<K extends keyof SVGElementTagNameMap>(tag: K, cls: string, parent: Element): SVGElementTagNameMap[K] {
    const n = document.createElementNS(SVG, tag)
    n.setAttribute("class", cls)
    parent.appendChild(n)
    return n
}

function build(nextTitle: string): Parts {
    const overlay = document.createElement("div")
    overlay.className = "jw-overlay"
    overlay.setAttribute("aria-hidden", "true")
    const paper = document.createElement("div")
    paper.className = "jw-paper"
    overlay.appendChild(paper)
    const svg = document.createElementNS(SVG, "svg")
    svg.setAttribute("class", "jw-svg")
    overlay.appendChild(svg)
    const defs = el("defs", "", svg)
    const grad = el("radialGradient", "", defs)
    grad.id = "jw-halo-g"
    for (const [o, a] of [["0", "0.9"], ["0.35", "0.35"], ["1", "0"]]) {
        const stop = el("stop", "", grad)
        stop.setAttribute("offset", o)
        stop.setAttribute("stop-color", "var(--jw-y)")
        stop.setAttribute("stop-opacity", a)
    }
    const strandsG = el("g", "jw-strands", svg)
    const strands = Array.from({ length: LOOK.strandsPeak }, () => el("path", "jw-strand", strandsG))
    const bowG = el("g", "jw-bow", svg)
    const bow = pullFractions().map((_, i) => el("path", i === 0 ? "jw-bow-main" : "jw-bow-faint", bowG))
    const sweep = el("path", "jw-sweep", svg)
    const rule = el("path", "jw-rule", svg)
    const lead = el("path", "jw-lead", svg)
    const halo = el("circle", "jw-halo", svg)
    const dot = el("circle", "jw-dot", svg)
    const squareHalo = el("circle", "jw-halo", svg)
    const square = el("rect", "jw-square", svg)
    const label = document.createElement("div")
    label.className = "jw-label"
    const small = document.createElement("small")
    small.textContent = "次の記事"
    const title = document.createElement("span")
    title.textContent = nextTitle
    label.append(small, title)
    overlay.appendChild(label)
    document.body.appendChild(overlay)
    return { overlay, paper, svg, bow, sweep, square, squareHalo, strands, lead, dot, halo, rule, label, title }
}

/** The Next column's top border (or the stacked link's) as a rule in viewport px. */
function ruleOf(link: HTMLElement): Rule {
    const r = link.getBoundingClientRect()
    return { x0: r.left, x1: r.right, y: r.top + 1 }
}

const vw = () => document.documentElement.clientWidth || window.innerWidth
const vh = () => window.innerHeight

function sizeSvg(p: Parts) {
    p.svg.setAttribute("viewBox", `0 0 ${vw()} ${vh()}`)
}

function setPath(n: SVGPathElement, d: string, opacity: number) {
    n.setAttribute("d", d)
    n.style.opacity = String(clamp(opacity))
}

function setDot(n: SVGCircleElement | SVGRectElement, x: number, y: number, size: number, opacity: number) {
    if (n instanceof SVGRectElement) {
        n.setAttribute("x", String(x - size / 2))
        n.setAttribute("y", String(y - size / 2))
        n.setAttribute("width", String(size))
        n.setAttribute("height", String(size))
    } else {
        n.setAttribute("cx", String(x))
        n.setAttribute("cy", String(y))
        n.setAttribute("r", String(size))
    }
    n.style.opacity = String(clamp(opacity))
}

const hide = (...ns: (SVGElement | HTMLElement)[]) => ns.forEach((n) => (n.style.opacity = "0"))

/** Draw the pull (03): the column's border bows up behind a tiny yellow square. */
function drawPull(r: Run, rule: Rule, p: number, fade = 1) {
    const { parts } = r
    const peak = pullPeak(rule, p, vh())
    const fr = pullFractions()
    parts.bow.forEach((n, i) => setPath(n, pullPath(rule, peak, fr[i]), (i === 0 ? 1 : 0.55 * clamp(p * 2)) * fade))
    setPath(parts.sweep, pullPath(rule, { x: peak.x, y: peak.y + 4 }, 0.92), clamp(p * 1.6) * fade)
    const size = 5 + 3 * clamp(p)
    setDot(parts.square, peak.x, peak.y, size, clamp(p * 4) * fade)
    setDot(parts.squareHalo, peak.x, peak.y, 10 + 18 * clamp(p), clamp(p * 3) * fade)
}

function lockInput(r: Run) {
    const stop = (e: Event) => {
        if (e.cancelable) e.preventDefault()
    }
    const keys = (e: KeyboardEvent) => {
        if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End", "Enter"].includes(e.key)) e.preventDefault()
    }
    window.addEventListener("wheel", stop, { passive: false })
    window.addEventListener("touchmove", stop, { passive: false })
    window.addEventListener("keydown", keys, true)
    r.parts.overlay.classList.add("jw-lock")
    const off = () => {
        window.removeEventListener("wheel", stop)
        window.removeEventListener("touchmove", stop)
        window.removeEventListener("keydown", keys, true)
        r.parts.overlay.classList.remove("jw-lock")
    }
    r.cleanups.push(off)
    return off
}

function dispose(r: Run) {
    cancelAnimationFrame(r.frame)
    window.clearTimeout(r.timer)
    r.cleanups.splice(0).forEach((f) => f())
    r.parts.overlay.remove()
    r.link.removeAttribute("data-jw-pull")
    if (r.source) r.source.style.removeProperty("transform")
    if (r.dest) r.dest.removeAttribute("data-jw-enter")
    releaseGesture(OWNER)
    r.phase = "gone"
    if (run === r) run = null
}

/** Stop everything at once (Back, unmount, error). */
export function abort() {
    if (run) dispose(run)
}

// ------------------------------------------------------------------ pull

export type Pull = {
    update(dx: number): void
    cancel(): void
    commit(navigate: () => void): void
}

/** Start pulling the next link's top border. Null when something is already running. */
export function beginPull(link: HTMLAnchorElement, nextTitle: string): Pull | null {
    if (run) return null
    const href = link.href
    let target = ""
    try {
        target = new URL(href, location.href).pathname
    } catch {
        return null
    }
    const parts = build(nextTitle)
    sizeSvg(parts)
    hide(parts.paper, parts.rule, parts.lead, parts.dot, parts.halo, parts.label, ...parts.strands)
    const r: Run = {
        phase: "pull",
        parts,
        link,
        source: link.closest<HTMLElement>("#article-page"),
        href,
        target,
        nextTitle,
        dx: 0,
        p: 0,
        t0: 0,
        geometry: { from: ruleOf(link), wave: { x0: 0, x1: vw(), y: vh() * LOOK.base }, to: null, readyAt: null },
        dest: null,
        revealed: false,
        frame: 0,
        timer: 0,
        cleanups: [],
    }
    run = r
    link.setAttribute("data-jw-pull", "")
    const draw = () => {
        if (r.phase !== "pull") return
        r.p = pullProgress(r.dx, vw())
        drawPull(r, ruleOf(link), r.p)
    }
    draw()
    return {
        update(dx) {
            if (r.phase !== "pull") return
            r.dx = dx
            cancelAnimationFrame(r.frame)
            r.frame = requestAnimationFrame(draw)
        },
        cancel() {
            if (r.phase !== "pull") return
            settle(r)
        },
        commit(navigate) {
            if (r.phase !== "pull") return
            commit(r, navigate)
        },
    }
}

/** Short release, reversal or cancel: back to the plain border in 180ms; URL, focus, scroll untouched. */
function settle(r: Run) {
    r.phase = "settle"
    const from = r.p
    const start = performance.now()
    const step = (now: number) => {
        if (r.phase !== "settle") return
        const k = clamp((now - start) / TIMING.settle)
        const p = from * (1 - easeInOut(k))
        drawPull(r, ruleOf(r.link), p)
        if (k >= 1) dispose(r)
        else r.frame = requestAnimationFrame(step)
    }
    r.frame = requestAnimationFrame(step)
}

/** Plain click / Enter on the next link: a short automatic pull, then the same journey. */
export function autoPull(link: HTMLAnchorElement, nextTitle: string, navigate: () => void): boolean {
    const pull = beginPull(link, nextTitle)
    if (!pull) return false
    claimGesture(OWNER)
    const start = performance.now()
    const dist = commitDistance(vw())
    const step = (now: number) => {
        if (!run || run.phase !== "pull") return
        const k = clamp((now - start) / (TIMING.autoPull * PACE))
        run.dx = -dist * easeInOut(k)
        run.p = pullProgress(run.dx, vw())
        drawPull(run, ruleOf(link), run.p)
        if (k >= 1) pull.commit(navigate)
        else run.frame = requestAnimationFrame(step)
    }
    run!.frame = requestAnimationFrame(step)
    return true
}

// ------------------------------------------------------------------ the journey

function commit(r: Run, navigate: () => void) {
    r.phase = "out"
    r.geometry.from = ruleOf(r.link)
    r.t0 = performance.now()
    const unlock = lockInput(r)
    // Back / Forward while travelling: stop at once, the router shows the page it goes to.
    const onPop = () => dispose(r)
    window.addEventListener("popstate", onPop)
    r.cleanups.push(() => window.removeEventListener("popstate", onPop))
    // Remember where we left, for Back.
    try {
        sessionStorage.setItem(BACK_KEY, JSON.stringify({ path: location.pathname, y: window.scrollY, at: Date.now() }))
    } catch {
        /* storage blocked: Back just keeps the browser's own scroll */
    }
    // Slow or failed route: after the timeout, load the page natively.
    r.timer = window.setTimeout(() => {
        if (run === r && r.geometry.readyAt == null) {
            const href = r.href
            dispose(r)
            window.location.assign(href)
        }
    }, TIMING.timeout)
    hide(r.parts.label)
    // Exactly one history push.
    try {
        navigate()
    } catch {
        dispose(r)
        window.location.assign(r.href)
        return
    }
    const tick = (now: number) => {
        if (run !== r) return
        const t = (now - r.t0) / PACE // the design timeline, played slower
        const g = r.geometry
        g.wave = { x0: 0, x1: vw(), y: vh() * LOOK.base }
        sizeSvg(r.parts)
        if (r.dest) {
            const to = destRule(r.dest)
            if (to) {
                g.to = to
                if (g.readyAt == null) g.readyAt = t
            }
        }
        const f = frameAt(t, g)
        draw(r, f)
        if (f.reveal >= 0 && !r.revealed && r.dest) {
            r.revealed = true
            r.dest.setAttribute("data-jw-enter", "go")
            unlock() // the page is usable as soon as it shows
        }
        if (f.done) {
            finish(r)
            return
        }
        r.frame = requestAnimationFrame(tick)
    }
    r.frame = requestAnimationFrame(tick)
}

function draw(r: Run, f: ReturnType<typeof frameAt>) {
    const { parts } = r
    parts.paper.style.opacity = String(f.paper)
    if (r.source && r.source.isConnected) r.source.style.transform = `translateX(${-f.drift}px)`
    // The pull's bow relaxes into the moving line.
    if (f.bow > 0.01) drawPull(r, f.rule, r.p * f.bow, f.bow)
    else hide(...parts.bow, parts.sweep, parts.square, parts.squareHalo)
    // The release wave (04).
    const amp = (vw() < 600 ? 0.8 : 1) * Math.min(220, Math.max(60, Math.min(vw(), vh()) * 0.3)) * f.amp
    const order = strandOrder()
    order.forEach((k, i) => {
        const lit = clamp(f.lit - i)
        const n = parts.strands[k]
        if (f.strands <= 0.01 || lit <= 0) {
            n.style.opacity = "0"
            return
        }
        setPath(n, pathOf(wavePoints(f.rule, strandS(k), amp, f.front)), lit * f.strands)
    })
    // The yellow pulse along the leading strand, left to right.
    if (f.holding) {
        setPath(parts.lead, "", 0)
        const x = (f.rule.x0 + f.rule.x1) / 2
        setDot(parts.dot, x, f.rule.y, 3, f.pulseOpacity)
        setDot(parts.halo, x, f.rule.y, 16, f.pulseOpacity * 0.8)
        parts.label.style.opacity = "1"
        parts.label.classList.add("jw-hold")
        parts.label.style.transform = `translate(${Math.round(f.rule.x1 - 16)}px, ${Math.round(f.rule.y - 10)}px) translate(-100%, -100%)`
    } else {
        parts.label.style.opacity = "0"
        const lead = wavePoints(f.rule, 0.62, amp, f.front)
        const u = f.pulse
        const tail = Math.max(0, u - 0.22)
        const seg = lead.filter((_, i) => {
            const v = i / (lead.length - 1)
            return v >= tail && v <= u
        })
        const head = pointAt(lead, u)
        setPath(parts.lead, pathOf([...seg, head]), f.pulseOpacity * f.strands)
        const size = vw() < 600 ? 18 : 28
        setDot(parts.dot, head[0], head[1], 3.5, f.pulseOpacity * f.strands)
        setDot(parts.halo, head[0], head[1], size, f.pulseOpacity * f.strands)
    }
    setPath(parts.rule, `M${f.rule.x0} ${f.rule.y}L${f.rule.x1} ${f.rule.y}`, f.ruleOpacity)
}

/** The destination's headline block, measured: the rule lands just above it. */
function destRule(dest: HTMLElement): Rule | null {
    const title = dest.querySelector<HTMLElement>(".cr-title")
    const block = dest.querySelector<HTMLElement>(".cr-hg") ?? title
    if (!title || !block) return null
    const t = title.getBoundingClientRect()
    const b = block.getBoundingClientRect()
    if (t.height <= 0 || b.width <= 0) return null
    return { x0: b.left, x1: b.right, y: Math.max(8, t.top - 10) }
}

function finish(r: Run) {
    const h1 = r.dest?.querySelector<HTMLElement>(".cr-title")
    dispose(r)
    if (h1) {
        if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1")
        h1.setAttribute("data-jw-focus", "")
        h1.focus({ preventScroll: true })
    }
}

// ------------------------------------------------------------------ destination / Back

/**
 * Called by the article that just mounted. On the journey's target it hides the headline parts
 * (they rise in later), resets the scroll behind the cover and lets the overlay measure it.
 * Returns a cleanup for the page's unmount.
 */
export function arrive(slugPath: string, dest: HTMLElement): () => void {
    const r = run
    if (r && r.phase === "out" && r.target === slugPath) {
        r.dest = dest
        dest.setAttribute("data-jw-enter", "wait")
        window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
        // Only a real unmount (route left mid-journey) ends it; a dev re-run of effects keeps it.
        return () => {
            queueMicrotask(() => {
                if (run === r && !dest.isConnected) dispose(r)
            })
        }
    }
    return () => {}
}

/** Where to put the reader back when they return with Back (null if not this page). */
export function backPosition(path: string): number | null {
    try {
        const v = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null") as { path?: string; y?: number; at?: number } | null
        if (v && v.path === path && typeof v.y === "number") return v.y
    } catch {
        /* nothing kept */
    }
    return null
}
