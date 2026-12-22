// The Journal wave's live part (noe-shiftica #005): one overlay on <body>, outside React, so it
// survives the client-side route change from one article to the next. The source page starts a
// pull, commits it (one history push), and the destination page reports in when its headline can
// be measured. Everything is disposed on every way out (done, cancel, Back, error, timeout).

import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { commitDistance, pullProgress } from "./gesture"
import { clamp, easeInOut, TIMING } from "./wave"
import { CLEAR_AT, DROP_AT, DURATION, liquid, liquidTime } from "./liquid"
export const OWNER = "journalWave"
const BACK_KEY = "jw-back-v1"

type Run = {
    phase: "pull" | "settle" | "out" | "gone"
    overlay: HTMLDivElement
    drop: HTMLDivElement
    lens: ReturnType<typeof liquid>
    link: HTMLAnchorElement
    target: string
    nextTitle: string
    dx: number
    p: number
    dest: HTMLElement | null
    frame: number
    timer: number
    cleanups: (() => void)[]
}
let run: Run | null = null
export const busy = () => run !== null
const vw = () => document.documentElement.clientWidth || innerWidth
function drawPull(r: Run, rule: DOMRect, p: number) {
    r.drop.style.left = rule.left + rule.width * DROP_AT + "px"
    r.drop.style.top = rule.top + "px"
    r.drop.style.transform = "translate(-50%,-50%) scale(" + p + ")"
}
const ruleOf = (link: HTMLElement) => link.getBoundingClientRect()
function lockInput(r: Run) {
    const stop = (e: Event) => {
        if (e.cancelable) e.preventDefault()
    }
    const keys = (e: KeyboardEvent) => {
        if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End", "Enter"].includes(e.key))
            e.preventDefault()
    }
    window.addEventListener("wheel", stop, { passive: false })
    window.addEventListener("touchmove", stop, { passive: false })
    window.addEventListener("keydown", keys, true)
    r.overlay.classList.add("jw-lock")
    const off = () => {
        window.removeEventListener("wheel", stop)
        window.removeEventListener("touchmove", stop)
        window.removeEventListener("keydown", keys, true)
        r.overlay.classList.remove("jw-lock")
    }
    r.cleanups.push(off)
    return off
}

function dispose(r: Run) {
    cancelAnimationFrame(r.frame)
    window.clearTimeout(r.timer)
    r.cleanups.splice(0).forEach((f) => f())
    under(r, false)
    r.lens?.dispose()
    r.overlay.remove()
    releaseGesture(OWNER)
    r.phase = "gone"
    if (run === r) run = null
}

// The real page under the lens. Safari 26 does not draw a fixed layer behind its toolbars, but the
// page itself shows there: the next article's picture was in sight below the lens from the moment
// it arrived. It stays hidden until the lens lets the page through.
const UNDER = "data-jw-under"
const under = (r: Run, hide: boolean) => r.dest?.closest("#article-page")?.toggleAttribute(UNDER, hide)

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
    const overlay = document.createElement("div")
    overlay.className = "jw-overlay"
    overlay.setAttribute("aria-hidden", "true")
    const drop = document.createElement("div")
    drop.className = "jw-drop"
    overlay.append(drop)
    document.body.append(overlay)
    const r: Run = {
        phase: "pull",
        overlay,
        drop,
        lens: null,
        link,
        target,
        nextTitle,
        dx: 0,
        p: 0,
        dest: null,
        frame: 0,
        timer: 0,
        cleanups: [],
    }
    run = r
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
        const k = clamp((now - start) / TIMING.autoPull)
        run.dx = -dist * easeInOut(k)
        run.p = pullProgress(run.dx, vw())
        drawPull(run, ruleOf(link), run.p)
        if (k >= 1) pull.commit(navigate)
        else run.frame = requestAnimationFrame(step)
    }
    run!.frame = requestAnimationFrame(step)
    return true
}

function commit(r: Run, navigate: () => void) {
    cancelAnimationFrame(r.frame)
    r.phase = "out"
    const rect = ruleOf(r.link)
    const source = r.link.closest<HTMLElement>("#article-page")
    const { jwFrom, jwTo } = r.link.dataset
    try {
        if (source)
            r.lens = liquid(source, jwTo || r.nextTitle.slice(0, 6), rect.left + rect.width * DROP_AT, rect.top, jwFrom)
    } catch {
        r.lens = null
    }
    const lens = r.lens
    const href = r.link.href
    const stop = () => {
        if (run === r) dispose(r)
    }
    // Keep the pending destination even when the GPU cannot draw. Both reader
    // routes use scroll:false, so only arrive() can reset the new article.
    let unlock: (() => void) | undefined
    const fallback = () => {
        unlock?.()
        if (run !== r) return
        cancelAnimationFrame(r.frame)
        r.overlay.remove()
        r.lens?.dispose()
        r.lens = null
        under(r, false)
        if (r.dest) finish(r)
    }
    window.addEventListener("popstate", stop)
    window.addEventListener("orientationchange", fallback)
    r.cleanups.push(() => {
        window.removeEventListener("popstate", stop)
        window.removeEventListener("orientationchange", fallback)
    })
    if (lens) {
        r.overlay.replaceChildren(lens.still, r.drop, lens.canvas, lens.caption)
        r.drop.classList.add("jw-melt")
        unlock = lockInput(r)
        const lost = fallback
        lens.canvas.addEventListener("webglcontextlost", lost)
        r.cleanups.push(() => lens.canvas.removeEventListener("webglcontextlost", lost))
    } else fallback()
    try {
        sessionStorage.setItem(BACK_KEY, JSON.stringify({ path: location.pathname, to: r.target, y: window.scrollY }))
    } catch {
        /* storage blocked: Back just keeps the browser's own scroll */
    }
    r.timer = window.setTimeout(() => {
        if (run !== r) return
        if (r.dest) return finish(r)
        stop()
        if (location.pathname === r.target) location.replace(href)
        else location.assign(href)
    }, TIMING.timeout)
    const start = performance.now()
    try {
        lens?.draw(0)
    } catch {
        fallback()
    }
    try {
        navigate()
    } catch {
        stop()
        location.assign(href)
        return
    }
    if (!lens || !r.lens || run !== r) return
    let ready: number | null = null,
        previous = start,
        slow = 0,
        elapsed = 0
    const tick = (now: number) => {
        if (run !== r || !r.lens) return
        const delta = Math.max(0, now - previous)
        elapsed += Math.min(delta, 120)
        previous = Math.max(previous, now)
        try {
            if (delta > 34) {
                slow++
                if (slow === 2 || slow === 5) lens.reduce(slow === 5)
            }
            if (r.dest && ready === null) {
                lens.destination(r.dest)
                ready = elapsed
                window.clearTimeout(r.timer)
                r.timer = window.setTimeout(() => {
                    if (run === r) finish(r)
                }, DURATION + 1500)
            }
            const time = liquidTime(elapsed, ready)
            if (time >= DURATION) return finish(r)
            // After the copy for the lens is taken (it reads what is visible), in the same frame.
            under(r, ready !== null && time < CLEAR_AT)
            lens.draw(time, elapsed)
        } catch {
            fallback()
            return
        }
        r.frame = requestAnimationFrame(tick)
    }
    r.frame = requestAnimationFrame(tick)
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

export function arrive(slugPath: string, dest: HTMLElement): () => void {
    const r = run
    if (r && r.phase === "out" && r.target === slugPath) {
        r.dest = dest
        window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
        if (!r.lens) finish(r)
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
        const v = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null") as {
            path?: string
            y?: number
            to?: string
        } | null
        if (v?.to === path) return 0
        if (v && v.path === path && typeof v.y === "number") return v.y
    } catch {
        /* nothing kept */
    }
    return null
}
