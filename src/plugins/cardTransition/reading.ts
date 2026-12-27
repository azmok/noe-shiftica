import { beforeRouter } from "../shared/popGate"
import { overshoot, landed, readTrail, writeTrail } from "../shared/trail"
import { NAME_PIC, NAME_TITLE, pathOf as rawPath } from "./shared"

/**
 * One article read over the list it was opened from, in the same document (noe-shiftica #008).
 *
 * Next's router does the navigation: the list page stays mounted (parallel route) and the article
 * comes and goes in the @reader slot (intercepted route). This file decides what is on screen:
 *
 * open:  router.push → the article mounts unseen under the open card, the list held where it is
 *        → once its hero and layout are ready, a native View Transition swaps the two
 * back:  popstate is held back one frame → View Transition → the router takes the article away
 *        → the list is there as it was left, the hero shrinks into the open card, the card lies down
 *
 * The browser draws the motion (transition.css) between two snapshots; nothing here moves boxes.
 * Every other way in or out (Forward, a search result, Safari's own swipe, the journal wave, a
 * browser without View Transitions) swaps at once, before the next paint.
 */

/** The list's side. */
export interface ListHost {
    path: string
    push: (href: string) => void
    /** The open card's picture and title (the parts that morph). */
    parts: () => { pic: HTMLElement | null; title: HTMLElement | null }
    /** Lay the open card back into the stack. */
    close: () => void
    /** The card down at once and the list at its top (the wave's INDEX). */
    home: () => void
    /** The card down at once, the list where it is (the window's width changed: its poses are stale). */
    drop: () => void
    /** Bring this article's card to the reading line, without motion. */
    reveal: (path: string) => void
    /** Only the native navigation is left: name the parts for the cross-document morph. */
    fallback: () => void
    /** Its element on the page. */
    root: () => HTMLElement | null
}

type Phase = "list" | "asked" | "staged" | "entering" | "reading" | "leaving"
type Article = { path: string; el: HTMLElement }
type ViewTransitionLike = { finished: Promise<void>; ready: Promise<void>; updateCallbackDone: Promise<void>; skipTransition(): void }
type NavigationLike = { currentEntry?: { key: string } | null; entries(): { key: string }[]; traverseTo(key: string): { committed: Promise<unknown>; finished: Promise<unknown> } }

/** On <html> while an article is read over the list: the list is out of sight (transition.css). */
export const READING = "data-lj-reading"
/** On the wrapper around the list: held (still shown, out of the flow) or under (out of sight). */
export const LIST_ATTR = "data-lj-list"
/** On the article in the slot until it is shown. */
export const STAGED_ATTR = "data-lj-staged"
/** On <html>: which shared parts the article side has (transition.css names them). */
export const VT_ATTR = "data-lj-vt"

/** How long the article may take to arrive before the tap goes to the page itself. */
export const ARRIVE_WAIT = 20000
/** How long to wait for the hero and the first layout once it is there. */
export const READY_WAIT = 600
/** The router puts the list back from what it has; never freeze the page on it for longer. */
export const RETURN_WAIT = 1200

let host: ListHost | null = null
/** The element around the list (ListWithReader). */
let box: HTMLElement | null = null
/** The list has just been drawn, under its article (Back or Forward from another page): it was never scrolled. */
let fresh = false
/** Where the list was when Back / Forward left it (the browser may scroll the page before the article is there). */
let popY: number | null = null
let article: Article | null = null
let phase: Phase = "list"
/** The card's article: the only one that can shrink back into the card. */
let opened: string | null = null
let listY = 0
let listWidth = 0
let listKey: string | null = null
let run: ViewTransitionLike | null = null
let gone: (() => void) | null = null
let replaying = false
/** The journal wave is on its way to the list: it does the showing. */
let waveHome: ((list: HTMLElement) => void) | null = null
let arriveTimer = 0
let unlock: (() => void) | null = null
/** Bumped on every change of course: whatever was waiting for an earlier one drops out. */
let turn = 0
/** The article the slot showed last: a re-run of its effects (React's development mode) is not another one. */
let last: Article | null = null
/** Where each article was left, for Forward (Next only scrolls on a new navigation). */
const places = new Map<string, number>()

const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())
export const subscribeReading = (f: () => void) => {
    subs.add(f)
    return () => { subs.delete(f) }
}
/** The list is out of the page's flow: it must not listen, measure or scroll. */
export const listParked = () => phase === "staged" || phase === "entering" || phase === "reading" || (phase === "leaving" && !!article)
export const readingPhase = () => phase

/** The card was tapped and its article is on the way: the card says so (LayeredJournal's bar). */
export const articleComing = () => phase === "asked" || phase === "staged"

/** Resolves once no article is on its way in: heavy work that can wait (fonts) would stall the motion. */
export function articleSettled(): Promise<void> {
    const moving = () => phase === "asked" || phase === "staged" || phase === "entering"
    return new Promise((r) => {
        if (!moving()) { r(); return }
        const stop = subscribeReading(() => { if (!moving()) { stop(); r() } })
    })
}

/** The path of the list under the article, when there is one. */
export const listUnder = (): string | null => (host && article ? host.path : null)

/** A path to compare: "/blog/日本" and "/blog/%E6%97%A5…" are the same page. */
function pathOf(url: string | null | undefined, base?: string): string | null {
    const p = rawPath(url, base)
    try {
        return p && decodeURIComponent(p)
    } catch {
        return p
    }
}
const listPath = () => pathOf(host?.path)
const html = () => document.documentElement
const nav = () => (window as unknown as { navigation?: NavigationLike }).navigation
const jump = (y: number) => window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior })
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const setPhase = (p: Phase) => { phase = p; tell() }

function seen(el: Element | null | undefined): boolean {
    if (!el) return false
    const r = el.getBoundingClientRect()
    return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth
}

/**
 * On screen or just outside it. A long title pushes the article's hero below the fold of a phone:
 * the picture still flies there, instead of vanishing where it was.
 */
function near(el: Element | null | undefined): boolean {
    if (!el) return false
    const r = el.getBoundingClientRect()
    return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight * 1.75
}

/** After the next paint (or soon, in a tab that paints nothing). */
function painted(f: () => void) {
    let done = false
    const go = () => { if (!done) { done = true; f() } }
    requestAnimationFrame(() => requestAnimationFrame(go))
    setTimeout(go, 120)
}

function nameCard(on: boolean, pic = true, title = true) {
    const p = host?.parts()
    if (p?.pic) p.pic.style.viewTransitionName = on && pic ? NAME_PIC : ""
    p?.pic?.parentElement?.toggleAttribute("data-lj-flying", on && pic)
    if (p?.title) p.title.style.viewTransitionName = on && title ? NAME_TITLE : ""
}
function nameArticle(pic: boolean, title: boolean) {
    const n = [pic ? "pic" : "", title ? "title" : ""].join(" ").trim()
    if (n) html().setAttribute(VT_ATTR, n)
    else html().removeAttribute(VT_ATTR)
}
const articleParts = () => ({ pic: article?.el.querySelector("[data-lj-hero]"), title: article?.el.querySelector(".cr-title") })

function startTransition(update: () => void | Promise<void>): ViewTransitionLike | null {
    const d = document as unknown as { startViewTransition?: (f: () => void | Promise<void>) => ViewTransitionLike }
    if (typeof d.startViewTransition !== "function" || document.visibilityState === "hidden") return null
    try {
        const vt = d.startViewTransition(update)
        vt.ready.catch(() => {}) // skipped (Back meanwhile, a resize): the page is already right
        vt.updateCallbackDone.catch(() => {})
        return vt
    } catch {
        return null
    }
}

/** No scrolling or keys on the unseen page while the card waits for its article. */
function lockInput() {
    unlock?.()
    const stop = (e: Event) => { if (e.cancelable) e.preventDefault() }
    const keys = (e: KeyboardEvent) => {
        if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) stop(e)
    }
    window.addEventListener("wheel", stop, { passive: false })
    window.addEventListener("touchmove", stop, { passive: false })
    window.addEventListener("keydown", keys, true)
    unlock = () => {
        window.removeEventListener("wheel", stop)
        window.removeEventListener("touchmove", stop)
        window.removeEventListener("keydown", keys, true)
        unlock = null
    }
}

/* ---------- the list in and out of the page's flow ---------- */

/** Out of the flow at the very place it is: the picture on screen does not change. */
function holdList() {
    const w = box
    if (!w) return
    listWidth = innerWidth
    w.setAttribute(LIST_ATTR, "held")
    w.scrollTop = listY
}
function hideList() {
    const w = box
    if (!w) return
    w.setAttribute(LIST_ATTR, "under")
    w.inert = true
    html().setAttribute(READING, "")
}
function showList() {
    html().removeAttribute(READING)
    const w = box
    if (w) {
        w.inert = false
        w.setAttribute(LIST_ATTR, "")
    }
    jump(listY)
}

/* ---------- the way in ---------- */

/** The open card's link was tapped. False: let the link navigate by itself. */
export function openArticle(href: string, push: (href: string) => void): boolean {
    if (!host || phase !== "list") return phase !== "list" // a second tap on the way in is not another one
    const path = pathOf(href, location.href)
    if (!path) return false
    opened = path
    listY = window.scrollY
    listKey = nav()?.currentEntry?.key ?? null
    // Back must not scroll the article to the list's place before the list is there. Only this entry:
    // the article's own gets the browser's way back (articleMounted).
    history.scrollRestoration = "manual"
    setPhase("asked")
    const mine = ++turn
    writeTrail(null)
    // The bar on the card first: putting the article together can hold the page for a moment.
    painted(() => { if (mine === turn && phase === "asked") push(href) })
    arriveTimer = window.setTimeout(() => {
        if (mine !== turn || article) return
        phase = "list"
        host?.fallback()
        location.assign(href)
    }, ARRIVE_WAIT)
    return true
}

/** From the slot, before the first paint of the article in it. Returns the clean-up. */
export function articleMounted(path: string, el: HTMLElement): () => void {
    window.clearTimeout(arriveTimer)
    const again = last?.el === el && last.path === (pathOf(path) ?? path) && phase !== "list"
    article = last = { path: pathOf(path) ?? path, el }
    if (host && !again) {
        // Our own push copied "manual" from the list's entry.
        if (phase === "asked") history.scrollRestoration = "auto"
        if (phase === "asked" && article.path === opened) stage()
        else if (phase !== "reading") showAtOnce()
        else tell()
    }
    return () => {
        if (article?.el !== el) return
        article = null
        // The next article may be mounting in this same commit (the wave): only then is it still reading.
        queueMicrotask(() => { if (!article) articleGone() })
    }
}

/** Remembers where an article is left. */
export function keepArticlePlace() {
    if (article && phase === "reading") places.set(article.path, window.scrollY)
}

/** Forward, a search result, the next article after a reload …: no card to start from. */
function showAtOnce() {
    const was = phase
    if (was === "list") {
        listY = fresh ? 0 : popY ?? window.scrollY
        listKey = null
    }
    popY = null
    run?.skipTransition()
    turn++
    holdList()
    hideList()
    if (was !== "asked") opened = null
    jump(places.get(article!.path) ?? 0)
    setPhase("reading")
    if (!opened && host!.parts().pic) host!.drop() // a card still open from before
}

function stage() {
    const mine = ++turn
    article!.el.setAttribute(STAGED_ATTR, "")
    holdList()
    setPhase("staged")
    jump(0)
    lockInput()
    void ready(article!.el).then(() => { if (mine === turn && article) enter() })
}

/** Laid out (the chapter reader has said where it is) and the hero's picture decoded, or long enough. */
async function ready(el: HTMLElement) {
    const until = performance.now() + READY_WAIT
    const left = () => Math.max(0, until - performance.now())
    const hero = el.querySelector<HTMLImageElement>("[data-lj-hero] img")
    const picture = async () => {
        if (!hero) return
        if (!(hero.complete && hero.naturalWidth > 0)) {
            await new Promise<void>((r) => {
                hero.addEventListener("load", () => r(), { once: true })
                hero.addEventListener("error", () => r(), { once: true })
            })
        }
        await hero.decode?.().catch(() => {})
    }
    const layout = async () => { while (!el.querySelector(".cr[data-cr-at]") && left() > 0) await wait(16) }
    await Promise.race([Promise.all([picture(), layout()]), wait(READY_WAIT)])
    if (hero && !(hero.complete && hero.naturalWidth > 0)) under(hero)
}

/** The hero has not come: the card's picture stands in for it, and it fades in over that. */
function under(hero: HTMLImageElement) {
    const box = hero.closest<HTMLElement>("[data-lj-hero]")
    const shown = Array.from(host?.parts().pic?.querySelectorAll<HTMLImageElement>("img") ?? []).reverse().find((im) => im.complete && im.naturalWidth > 0)
    const src = shown?.currentSrc || shown?.src
    if (!box || !shown || !src || /["\\\n]/.test(src)) return
    const st = document.createElement("style")
    st.textContent = `#article-page [data-lj-hero]::before{content:"";position:absolute;inset:0;background:url("${src}") center/contain no-repeat${shown.hasAttribute("data-baked") ? "" : ";filter:var(--cr-duo)"}}`
        + `#article-page [data-lj-hero] img{transition:opacity .6s cubic-bezier(.25,.1,.25,1)}html[data-lj-wait] #article-page [data-lj-hero] img{opacity:0!important}`
    document.head.appendChild(st)
    html().setAttribute("data-lj-wait", "")
    let over = false
    const end = () => {
        if (over) return
        over = true
        html().removeAttribute("data-lj-wait")
        setTimeout(() => st.remove(), 4000)
    }
    hero.addEventListener("load", () => { void (hero.decode?.() ?? Promise.resolve()).catch(() => {}).then(end) }, { once: true })
    hero.addEventListener("error", end, { once: true })
    setTimeout(end, 8000)
}

function enter() {
    const mine = ++turn
    phase = "entering"
    const card = host!.parts()
    const pic = seen(card.pic)
    const title = seen(card.title)
    const swap = () => {
        nameCard(false)
        if (mine !== turn || !article) return
        article.el.removeAttribute(STAGED_ATTR)
        hideList()
        jump(0)
        const a = articleParts()
        nameArticle(pic && near(a.pic), title && seen(a.title))
    }
    const settled = () => {
        if (run === vt) run = null
        if (mine !== turn) return
        nameArticle(false, false)
        unlock?.()
        setPhase("reading")
        focusArticle()
    }
    nameCard(true, pic, title)
    const vt = startTransition(swap)
    run = vt
    if (vt) vt.finished.then(settled, settled)
    else {
        swap()
        settled()
    }
}

/** The reader is in the article now, for keys and screen readers too (no ring: it is the whole page). */
function focusArticle() {
    const page = article?.el.querySelector<HTMLElement>("#article-page")
    if (!page || article!.el.contains(document.activeElement)) return
    page.setAttribute("tabindex", "-1")
    page.style.outline = "none"
    page.focus({ preventScroll: true })
}

/* ---------- the way back ---------- */

/** Whether going back now can shrink the article into its card. */
function canShrink(): boolean {
    const p = host?.parts()
    return !waveHome && !!article && article.path === opened && innerWidth === listWidth && !!p?.pic
}

/** Before Next's own listener (popGate): it takes the article away as soon as it hears of this. */
function onPop(e: PopStateEvent): boolean | void {
    if (replaying || !host) return
    const here = pathOf(location.href)
    if (!article) {
        if (phase === "list" && here !== listPath()) popY = window.scrollY
        return
    }
    if (here === article.path) return // a #heading
    keepArticlePlace()
    if (here !== listPath()) return
    if (!waveHome) {
        // The browser's Back skipped articles reached by a swipe: on to the one just before this.
        const t = readTrail()
        if (t && overshoot(t, location.pathname) > 0) {
            e.stopImmediatePropagation()
            if (!landed(location.pathname, true)) replay(e.state)
            return true
        }
    }
    const slid = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true
    if (slid || phase !== "reading" || !canShrink()) return
    e.stopImmediatePropagation()
    leave(e.state)
    return true
}

function replay(state: unknown) {
    replaying = true
    try {
        window.dispatchEvent(new PopStateEvent("popstate", { state }))
    } finally {
        replaying = false
    }
}

function leave(state: unknown) {
    const mine = ++turn
    phase = "leaving"
    const a = articleParts()
    // Read on past the hero: it has no picture to shrink. The card's comes up in its own place instead
    // of dragging the reader to the top first.
    nameArticle(near(a.pic), seen(a.title))
    let told = false
    const tellRouter = () => { if (!told) { told = true; replay(state) } }
    const vt = startTransition(() => {
        const back = new Promise<void>((r) => { gone = r })
        nameArticle(false, false)
        tellRouter()
        return Promise.race([back, wait(RETURN_WAIT)])
    })
    run = vt
    if (!vt) {
        nameArticle(false, false)
        tellRouter()
        return
    }
    const settled = () => {
        if (run === vt) run = null
        tellRouter() // skipped before it began
        nameCard(false)
        if (mine === turn) nameArticle(false, false)
    }
    vt.finished.then(settled, settled)
}

/** The router has taken the article away and nothing came in its place: the list again, at once. */
function articleGone() {
    window.clearTimeout(arriveTimer)
    if (!host) { reset(); return }
    if (phase === "list") return // another list came with it: it starts as it is
    const was = phase
    const left = last?.path ?? null
    const shrink = was === "leaving" && !!gone
    const vt = run
    turn++
    unlock?.()
    if (was === "entering" || was === "staged") vt?.skipTransition()
    nameCard(false)
    nameArticle(false, false)
    const wave = waveHome
    waveHome = null
    const list = host
    if (was === "entering" || was === "staged") last?.el.removeAttribute(STAGED_ATTR)
    showList()
    const here = pathOf(location.href) === pathOf(list.path)
    if (here) history.scrollRestoration = "auto"
    opened = null
    setPhase("list")
    if (wave) {
        list.home()
        const root = list.root()
        if (root) wave(root)
        return
    }
    if (!shrink) {
        gone = null
        const resized = innerWidth !== listWidth
        if (list.parts().pic) {
            if (resized) list.drop()
            else list.close()
        }
        if (left && (resized || fresh)) list.reveal(left)
        fresh = false
        return
    }
    const p = list.parts()
    nameCard(true, seen(p.pic), seen(p.title))
    const done = gone!
    gone = null
    // The list listens again after this commit (its effects); then the browser takes its picture.
    setTimeout(done, 0)
    const lay = () => { nameCard(false); if (host === list && phase === "list") list.close() }
    if (vt) vt.finished.then(lay, lay)
    else lay()
}

/** Back to the list this article was opened from: its own history entry, not another copy of it. */
export function returnToList(wave?: (list: HTMLElement) => void) {
    if (!host || !article) return
    waveHome = wave ?? null
    const trail = readTrail()
    const first = !trail || trail.at === 0
    const direct = first && article.path === opened
    writeTrail(null) // on purpose: nothing was skipped
    const n = nav()
    if (listKey && n?.entries().some((x) => x.key === listKey)) {
        const r = n.traverseTo(listKey)
        r.committed.catch(() => {})
        r.finished.catch(() => {})
    } else if (direct) history.back()
    else host.push(host.path)
}

/* ---------- who is there ---------- */

/** The element around the list and the slot's list side. */
export function listBox(el: HTMLElement | null) {
    box = el
}

/** A plain tap on any link to the list under the article (the site menu, a breadcrumb, a tag). */
function onListLink(e: MouseEvent) {
    if (!host || !article || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]")
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
    const to = new URL(a.href, location.href)
    if (to.origin !== location.origin || to.search || to.hash || pathOf(a.href) !== listPath()) return
    e.preventDefault()
    e.stopImmediatePropagation()
    returnToList()
}

export function registerList(h: ListHost): () => void {
    host = h
    fresh = true
    popY = null
    setTimeout(() => { if (host === h && !article) fresh = false }, 0)
    const quiet = beforeRouter(onPop, true)
    // On document: the journal wave takes its links first (window, capture).
    document.addEventListener("click", onListLink, true)
    // Mounted under an article that is already shown (a reload further on, then Back and Forward).
    if (article && phase === "list") showAtOnce()
    return () => {
        if (host !== h) return
        quiet()
        document.removeEventListener("click", onListLink, true)
        host = null
        reset()
    }
}

function reset() {
    turn++
    window.clearTimeout(arriveTimer)
    unlock?.()
    run?.skipTransition()
    run = null
    gone = null
    waveHome = null
    opened = null
    listKey = null
    if (typeof document !== "undefined") {
        html().removeAttribute(READING)
        nameArticle(false, false)
        article?.el.removeAttribute(STAGED_ATTR)
        if (box) {
            box.inert = false
            box.setAttribute(LIST_ATTR, "")
        }
    }
    phase = "list"
}

// A tap on a #heading makes a history entry the router does not know (no state). Coming back to it from
// the next article, it left that one on screen under this one's address. Written again through the
// router's own replaceState, the entry becomes one of its own.
if (typeof window !== "undefined") {
    window.addEventListener("hashchange", (e) => {
        if (history.state === null && pathOf(e.oldURL) === pathOf(e.newURL)) history.replaceState(null, "", location.href)
    })
}
