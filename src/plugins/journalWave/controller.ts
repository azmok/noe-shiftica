// The Journal wave's live part (noe-shiftica #005): one overlay on <body>, outside React, so it
// survives the client-side route change from one article to the next. The source page starts a
// pull, commits it (one history push), and the destination page reports in when its headline can
// be measured. Everything is disposed on every way out (done, cancel, Back, error, timeout).

import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { commitDistance, pullProgress } from "./gesture"
import { clamp, easeInOut, TIMING } from "./wave"
import { liquid, liquidTime } from "./liquid"
export const OWNER = "journalWave"
const BACK_KEY = "jw-back-v1"

type Point = { x: number; y: number }

type Run = {
    start?: Point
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
// Keep both the drop and the lens inside the viewport when the rule is offscreen.
function origin(r: Run): Point {
    const rect = r.link.getBoundingClientRect()
    if (r.start && (rect.top < 0 || rect.top >= innerHeight)) return r.start
    return { x: rect.left + rect.width * 0.5, y: rect.top }
}

function drawPull(r: Run, p: number) {
    const { x, y } = origin(r)
    r.drop.style.left = x + "px"
    r.drop.style.top = y + "px"
    r.drop.style.transform = "translate(-50%,-50%) scale(" + p + ")"
}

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
    r.lens?.dispose()
    r.overlay.remove()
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
export function beginPull(link: HTMLAnchorElement, nextTitle: string, start?: Point): Pull | null {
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
        start,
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
        drawPull(r, r.p)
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
        drawPull(r, p)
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
        drawPull(run, run.p)
        if (k >= 1) pull.commit(navigate)
        else run.frame = requestAnimationFrame(step)
    }
    run!.frame = requestAnimationFrame(step)
    return true
}

function commit(r: Run, navigate: () => void) {
    cancelAnimationFrame(r.frame)
    r.phase = "out"
    const { x, y } = origin(r)
    const source = r.link.closest<HTMLElement>("#article-page")
    const { jwFrom, jwTo } = r.link.dataset
    try {
        if (source)
            r.lens = liquid(source, jwTo || r.nextTitle.slice(0, 6), x, y, jwFrom)
    } catch {
        r.lens = null
    }
    const lens = r.lens
    const href = r.link.href
    const stop = () => {
        if (run === r) dispose(r)
    }
    if (lens) {
        r.overlay.replaceChildren(lens.canvas, lens.caption)
        window.addEventListener("popstate", stop)
        window.addEventListener("orientationchange", stop)
        lens.canvas.addEventListener("webglcontextlost", stop)
        r.cleanups.push(() => {
            window.removeEventListener("popstate", stop)
            window.removeEventListener("orientationchange", stop)
            lens.canvas.removeEventListener("webglcontextlost", stop)
        })
        lockInput(r)
    } else stop()
    // Remember where we left, for Back.
    try {
        sessionStorage.setItem(BACK_KEY, JSON.stringify({ path: location.pathname, y: window.scrollY, at: Date.now() }))
    } catch {
        /* storage blocked: Back just keeps the browser's own scroll */
    }

    const start = performance.now()
    try {
        lens?.draw(0)
    } catch {
        stop()
    }
    try {
        navigate()
    } catch {
        stop()
        location.assign(href)
        return
    }
    if (!lens || run !== r) return
    r.timer = window.setTimeout(() => {
        if (run !== r || r.dest) return
        stop()
        if (location.pathname === r.target) location.replace(href)
        else location.assign(href)
    }, TIMING.timeout)
    let ready: number | null = null,
        previous = start,
        slow = 0,
        held = false
    const tick = (now: number) => {
        if (run !== r) return
        const elapsed = now - start
        try {
            if (now - previous > 34) {
                slow++
                if (slow === 2 || slow === 5) lens.reduce(slow === 5)
            }
            previous = now
            if (r.dest && ready === null) {
                lens.destination(r.dest)
                ready = elapsed
            }
            const time = liquidTime(elapsed, ready)
            if (time >= 2000) {
                finish(r)
                return
            }
            if (!held || ready !== null) lens.draw(time)
            held = ready === null && time >= 1000
            if (held) return
        } catch {
            stop()
            return
        }
        r.frame = requestAnimationFrame(tick)
    }
    r.frame = requestAnimationFrame(tick)
    r.overlay.addEventListener("journal-ready", () => {
        if (held) r.frame = requestAnimationFrame(tick)
    })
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
        r.overlay.dispatchEvent(new Event("journal-ready"))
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
        const v = JSON.parse(sessionStorage.getItem(BACK_KEY) || "null") as {
            path?: string
            y?: number
            at?: number
        } | null
        if (v && v.path === path && typeof v.y === "number") return v.y
    } catch {
        /* nothing kept */
    }
    return null
}
