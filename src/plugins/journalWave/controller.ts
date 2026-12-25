// The Journal wave's live part (noe-shiftica #005): one overlay on <body>, outside React, so it
// survives the client-side route change from one article to the next. The source page starts a
// pull, commits it (one history push), and the destination page reports in when its headline can
// be measured. Everything is disposed on every way out (done, cancel, Back, error, timeout).

import { claimGesture, releaseGesture } from "../shared/gestureOwner"
import { commitDistance, pullProgress } from "./gesture"
import { onArrival } from "../shared/arrival"
import { BACK_ATTR } from "../shared/readerBridge"
import { markEnd } from "../shared/trail"
import { clamp, easeInOut, TIMING } from "./wave"
import { CLEAR_AT, DROP_AT, DURATION, liquid, liquidTime } from "./liquid"
export const OWNER = "journalWave"
const PLACES_KEY = "jw-places-v1"
/** The page we go to may need a moment to take its shape before the lens copies it (ms). */
const SHAPE_WAIT = { next: 0, list: 400, back: 1200 }

/** One way to go: to the next article, to the list after the newest one, or back to the one before. */
export type Journey = {
    kind: "next" | "list" | "back"
    href: string
    /** On the lens and in its caption. */
    label: string
    from?: string
    /** Where the drop hangs. */
    at: () => { x: number; y: number }
    source: HTMLElement
    /** Hides / shows the page we go to, when it is not the page itself (the list around the reader's frame). */
    hide?: (on: boolean) => void
    /** Back landed on an entry the router leaves alone. */
    landed?: () => void
    /** The list around the frame can take over. */
    done?: () => void
}

type Run = {
    phase: "pull" | "settle" | "out" | "gone"
    overlay: HTMLDivElement
    drop: HTMLDivElement
    lens: ReturnType<typeof liquid>
    way: Journey
    target: string
    dx: number
    p: number
    dest: HTMLElement | null
    held: number
    frame: number
    timer: number
    cleanups: (() => void)[]
}
let run: Run | null = null
export const busy = () => run !== null
const vw = () => document.documentElement.clientWidth || innerWidth
function drawPull(r: Run, p: number) {
    const { x, y } = r.way.at()
    r.drop.style.left = x + "px"
    r.drop.style.top = y + "px"
    r.drop.style.transform = "translate(-50%,-50%) scale(" + p + ")"
}
/** On with the link at the end of an article: the drop hangs on its top rule, or level with the finger when that is off screen. */
export function linkWay(link: HTMLAnchorElement, title: string, kind: "next" | "list" = "next", fingerY?: number): Journey {
    return {
        kind,
        href: link.href,
        label: link.dataset.jwTo || title.slice(0, 6),
        from: link.dataset.jwFrom,
        at: () => {
            const r = link.getBoundingClientRect()
            const x = r.left + r.width * DROP_AT
            if (fingerY === undefined || (r.top >= 0 && r.top < innerHeight)) return { x, y: r.top }
            return { x, y: Math.min(Math.max(fingerY, innerHeight * 0.25), innerHeight * 0.75) }
        },
        source: link.closest<HTMLElement>("#article-page") ?? link,
    }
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
    under(r, false)
    r.lens?.dispose()
    r.overlay.remove()
    releaseGesture(OWNER)
    r.phase = "gone"
    if (run === r) run = null
    if (r.dest) r.way.done?.()
}

// The real page under the lens. Safari 26 does not draw a fixed layer behind its toolbars, but the
// page itself shows there: the next article's picture was in sight below the lens from the moment
// it arrived. It stays hidden until the lens lets the page through.
const UNDER = "data-jw-under"
function under(r: Run, hide: boolean) {
    if (!r.dest) return
    if (r.way.hide) r.way.hide(hide)
    else (r.dest.closest("#article-page") ?? r.dest).toggleAttribute(UNDER, hide)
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

/** Start pulling. Null when something is already running. */
export function beginPull(way: Journey): Pull | null {
    if (run) return null
    let target = ""
    try {
        target = new URL(way.href, location.href).pathname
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
        way,
        target,
        dx: 0,
        p: 0,
        dest: null,
        held: 0,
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
export function autoPull(way: Journey, navigate: () => void): boolean {
    const pull = beginPull(way)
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
    const { way } = r
    const back = way.kind === "back"
    const here = location.pathname
    const drop = way.at()
    try {
        r.lens = liquid(way.source, way.label, drop.x, drop.y, way.from)
    } catch {
        r.lens = null
    }
    const lens = r.lens
    const href = way.href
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
    let tries = 0
    let popped = false
    const onPop = () => {
        if (run !== r) return
        // Going back is the way itself, once (the router may have drawn the article already, in this
        // same event); entries of the article we leave (its #links) are passed.
        if (back && !popped) {
            if (location.pathname === r.target) {
                popped = true
                return way.landed?.()
            }
            if (location.pathname === here && tries++ < 5) return navigate()
        }
        stop()
    }
    if (back) {
        document.documentElement.setAttribute(BACK_ATTR, "")
        r.cleanups.push(() => document.documentElement.removeAttribute(BACK_ATTR))
    }
    window.addEventListener("popstate", onPop)
    window.addEventListener("orientationchange", fallback)
    r.cleanups.push(() => {
        window.removeEventListener("popstate", onPop)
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
    if (!back) keepPlace(r)
    r.timer = window.setTimeout(() => {
        if (run !== r) return
        if (r.dest) return finish(r)
        stop()
        const tab = way.done ? window.parent.location : location // the list, not inside the frame
        if (location.pathname === r.target) tab.replace(href)
        else tab.assign(href)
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
        came = 0,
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
            if (r.dest && back) pin(r)
            if (r.dest && ready === null) came ||= elapsed
            if (r.dest && ready === null && (elapsed - came >= SHAPE_WAIT[way.kind] || (back && r.held >= 3))) {
                under(r, false) // the copy takes what is visible; hidden again below, in the same frame
                lens.destination(r.dest)
                if (way.hide) document.documentElement.setAttribute("data-jw-through", "")
                ready = elapsed
                window.clearTimeout(r.timer)
                r.timer = window.setTimeout(() => {
                    if (run === r) finish(r)
                }, DURATION + 1500)
            }
            const time = liquidTime(elapsed, ready)
            if (time >= DURATION) return finish(r)
            under(r, time < CLEAR_AT)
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
    const { dest } = r
    const h1 = r.dest?.querySelector<HTMLElement>(".cr-title")
    const back = r.way.kind === "back"
    if (r.way.hide) document.documentElement.setAttribute("data-jw-through", "") // the frame goes next
    dispose(r)
    if (back) {
        if (dest) focusNext(dest)
        return
    }
    if (h1) {
        if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1")
        h1.setAttribute("data-jw-focus", "")
        h1.focus({ preventScroll: true })
    }
}

/** Focus on the link the article was left by; its ring shows from the first key. */
export function focusNext(root: HTMLElement) {
    const link = root.querySelector<HTMLElement>("a[data-jw-next]")
    if (!link) return
    link.setAttribute("data-jw-focus", "")
    const show = () => {
        link.removeAttribute("data-jw-focus")
        window.removeEventListener("keydown", show, true)
        link.removeEventListener("blur", show)
    }
    link.focus({ preventScroll: true })
    window.addEventListener("keydown", show, true)
    link.addEventListener("blur", show)
}

// ------------------------------------------------------------------ destination / Back

export function arrive(slugPath: string, dest: HTMLElement): () => void {
    const r = run
    if (r && r.phase === "out" && r.target === slugPath) {
        r.dest = dest
        if (r.way.kind === "back") pin(r)
        else if (!r.way.hide) window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior })
        if (r.way.kind === "list" && !r.way.hide) markEnd() // before the list asks how it was reached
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

onArrival(arrive)

/** Whether a wave is on its way back to this article (it puts the reader in place itself). */
export const goingBackTo = (path: string) => !!run && run.phase === "out" && run.way.kind === "back" && run.target === path

// ------------------------------------------------------------------ places

/** Where each article was left: the scroll, and how far its end was from the bottom of the screen. */
export type Place = { y: number; end?: number; hash?: string; n?: string }
const places = (): Record<string, Place> => {
    try {
        return JSON.parse(sessionStorage.getItem(PLACES_KEY) || "null") ?? {}
    } catch {
        return {}
    }
}
export const placeOf = (path: string): Place | null => places()[path] ?? null

function keepPlace(r: Run) {
    const root = r.way.source.querySelector<HTMLElement>(".cr")
    const more = root?.querySelector(".cr-more")
    const title = root?.querySelector(".cr-title")?.textContent?.trim().slice(0, 6)
    // A #heading opens its chapter; the full text says so with #all.
    const hash = location.hash && root?.getAttribute("data-cr-mode") === "all" ? "#all" : location.hash
    const all = places()
    const end = more ? more.getBoundingClientRect().bottom - innerHeight : undefined
    all[location.pathname] = {
        y: window.scrollY,
        // Left near its top (the link to the list there): the pictures below are still to come, not those above.
        end: end !== undefined && end < window.scrollY ? end : undefined,
        hash,
        n: r.way.from || title,
    }
    if (r.way.kind === "next") all[r.target] = { y: 0, n: r.way.label }
    try {
        sessionStorage.setItem(PLACES_KEY, JSON.stringify(all))
    } catch {
        /* storage blocked: Back just keeps the browser's own scroll */
    }
}

/** Scrolls to where the article was left. True when it was there already. */
export function putBack(place: Place, root: HTMLElement): boolean {
    const end = place.end === undefined ? undefined : root.querySelector(".cr-more")?.getBoundingClientRect()
    if (end && !end.height) return false // its chapter is not open yet
    // From the end, not the top: pictures above may not have their height yet.
    const y = Math.max(0, end ? window.scrollY + end.bottom - innerHeight - place.end! : place.y)
    // A page still too short to scroll that far is not there yet, wherever it stops.
    if (Math.abs(window.scrollY - y) <= 2) return true
    window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior })
    return false
}

function pin(r: Run) {
    const place = placeOf(r.target)
    // The chapter reader has laid out its pages once it says where it is.
    if (!r.dest || !place) return
    const still = putBack(place, r.dest)
    r.held = still && r.dest.hasAttribute("data-cr-at") ? r.held + 1 : 0
}
