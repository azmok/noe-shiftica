import { FOLLOW_ATTR, isHandover, isToReader, LIST_ATTR, READER_CLASS, READER_STATE, READING, TO_LIST_ATTR, type Handover, type ToFrame } from "../shared/readerBridge"
import { overshoot, writeTrail } from "../shared/trail"
import { pathOf } from "./shared"

/**
 * The article read inside the list (Azuma 2026-12-21, option B): the open card's article is loaded
 * into a full-screen frame over the list, and the address bar shows the article's URL (one history
 * entry). The list never leaves, so going back is ours to play: the article shrinks into the open
 * card like the opening run backwards, then the card lies back into the stack. Safari's own
 * swipe-back keeps its slide (a page cannot replace it); the list then lays the card down.
 *
 * The frame is the real article page (same origin, `frame-ancestors 'self'`), so everything in it
 * works as it does on its own. Its links leave the list for real (the whole tab goes there), except
 * the link back to the list (the same as Back) and links within the article itself.
 * The journal wave (#005) moves the frame on to the next article in place: the list then adds the
 * one history entry and keeps the address bar, and Back / Forward between those articles move the
 * frame (shared/readerBridge.ts). Back from the first article still lays the card down.
 * A reload, or anything that fails here, falls back to the article as a page of its own.
 */

/** One time line for both ways, the same as the cross-document morph (transition.css). */
const DURATION = 760
const EASE = "cubic-bezier(0.45, 0.05, 0.2, 1)"
/** How long the article may take to be ready before the tap just goes to the page. */
const READY_WAIT = 2500
/** Longest wait for the frame's first load before giving up on it. */
const LOAD_WAIT = 12000
/** Longest wait for the frame to reach the next article (the journal wave gives up by itself at 10 s). */
export const MOVE_WAIT = 15000

export type LinkAction = "stay" | "back" | "leave" | "native"

/**
 * What a click on a link inside the in-page article should do:
 * stay (the same page: a heading, "#all"), back (the list it came from: the same as Back),
 * leave (anywhere else: the whole tab goes there), native (not a web link: mailto: etc.).
 */
export function linkAction(href: string | null | undefined, article: string, list: string): LinkAction {
    if (!href) return "native"
    let u: URL
    try { u = new URL(href, article) } catch { return "native" }
    if (u.protocol !== "http:" && u.protocol !== "https:") return "native"
    const a = new URL(article)
    if (u.origin === a.origin && pathOf(u.href) === pathOf(a.href) && u.search === a.search) return "stay"
    const l = new URL(list, a)
    if (u.origin === l.origin && pathOf(u.href) === pathOf(l.href) && u.search === l.search && !u.hash) return "back"
    return "leave"
}

export type WatchAction = "same" | "wait" | "reload" | "leave"

/**
 * What the watch over the frame should do, seeing the frame at `here`:
 * same (it is where the address bar says), wait (it was told to move on and the next article is
 * still loading: a router changes the URL only once the page is there), reload (that never came:
 * the whole tab goes to the article in the address bar), leave (it went elsewhere by itself).
 */
export function watchAction(here: string, article: string, leaving: ReadonlySet<string | null>, late: boolean): WatchAction {
    const at = pathOf(here)
    if (at === pathOf(article)) return "same"
    if (!leaving.has(at)) return "leave"
    return late ? "reload" : "wait"
}

/** The list's side: where the open card's picture and title are, and laying the card down. */
export interface ReaderHost {
    parts: () => { pic: HTMLElement | null; title: HTMLElement | null }
    /** Called once the article has gone (the list then lays the open card back into the stack). */
    returned: () => void
    /** The wave after the newest article ends on the list: the card is down and the list at its top, at once. */
    home?: () => void
}

/** Whether this browser and page can read the article in place. */
export function canReadInPage(): boolean {
    if (typeof window === "undefined" || window.top !== window) return false
    if (typeof history.pushState !== "function" || typeof Element.prototype.animate !== "function") return false
    return true
}

/** Adds an article's history entry past Next's own pushState (see READER_STATE). */
function pushArticle(href: string) {
    History.prototype.pushState.call(history, READER_STATE, "", href)
}

type Stage = "loading" | "ready" | "failed" | "entering" | "shown" | "leaving" | "gone"
type Box = { left: number; top: number; width: number; height: number }

const box = (r: DOMRect): Box => ({ left: r.left, top: r.top, width: r.width, height: r.height })
const visible = (b: Box | null) => !!b && b.width > 2 && b.height > 2
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** The copy's picture is painted before the original is hidden (no blank frame in between). */
const painted = async (fly: HTMLElement | null) => {
    const im = fly?.querySelector("img")
    if (im?.decode) await Promise.race([im.decode().catch(() => {}), wait(150)])
}

/** The picture the open card shows now (the sharp one over the stack's, when it has come). */
function shownPicture(pic: HTMLElement | null): HTMLImageElement | null {
    if (!pic) return null
    const imgs = Array.from(pic.querySelectorAll<HTMLImageElement>("img")).reverse()
    return imgs.find((im) => im.complete && im.naturalWidth > 0 && getComputedStyle(im).opacity !== "0") ?? null
}

/** A fixed copy of the open card's picture, for the flight between the card and the hero. */
function pictureFlyer(pic: HTMLElement | null, at: Box): HTMLElement | null {
    const src = shownPicture(pic)
    if (!src) return null
    const fly = document.createElement("div")
    fly.setAttribute("aria-hidden", "true")
    Object.assign(fly.style, { position: "fixed", left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px`, zIndex: "2147483600", pointerEvents: "none", overflow: "hidden", contain: "strict" })
    const im = src.cloneNode(false) as HTMLImageElement
    im.decoding = "sync"
    im.loading = "eager"
    im.removeAttribute("class")
    im.removeAttribute("data-lj-defer")
    const cs = getComputedStyle(src)
    Object.assign(im.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: cs.objectFit || "contain", filter: cs.filter, opacity: "1", transition: "none" })
    fly.appendChild(im)
    document.body.appendChild(fly)
    return fly
}

/** A fixed copy of the open card's title, for the cross-fade with the article's title. */
function titleFlyer(title: HTMLElement | null, at: Box): HTMLElement | null {
    if (!title) return null
    const cs = getComputedStyle(title)
    const fly = document.createElement("div")
    fly.setAttribute("aria-hidden", "true")
    fly.textContent = title.textContent
    Object.assign(fly.style, {
        position: "fixed", left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, margin: "0", zIndex: "2147483601", pointerEvents: "none",
        transformOrigin: "0 0", font: cs.font, fontFeatureSettings: cs.fontFeatureSettings, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight,
        color: cs.color, textTransform: cs.textTransform, textShadow: cs.textShadow, whiteSpace: cs.whiteSpace, wordBreak: cs.wordBreak, overflowWrap: cs.overflowWrap,
    })
    document.body.appendChild(fly)
    return fly
}

/** The title's flight: from one box to another, scaled by the ratio of the two type sizes. */
function titleFrames(from: Box, to: Box, scale: number): Keyframe[] {
    return [
        { transform: "translate(0px, 0px) scale(1)" },
        { transform: `translate(${(to.left - from.left).toFixed(1)}px, ${(to.top - from.top).toFixed(1)}px) scale(${scale.toFixed(4)})` },
    ]
}

const boxFrames = (from: Box, to: Box): Keyframe[] => [
    { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` },
    { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` },
]

/** Hides the article's hero and title while a copy flies in their place (inside the frame). */
const FRAME_CSS = `html[data-lj-in~="pic"] #article-page [data-lj-hero],html[data-lj-in~="title"] #article-page .cr-title{opacity:0!important;transition:none!important}`
    + `#article-page [data-lj-hero],#article-page .cr-title{transition:opacity .38s ease-out}`

export class InPageReader {
    private frame: HTMLIFrameElement
    private stage: Stage = "loading"
    private readyP: Promise<boolean>
    /** The article shown now; `visited` are the ones read in this frame, in history order. */
    private article: string
    private visited: string[] = []
    private at = 0
    private readonly listUrl: string
    private savedTitle = ""
    private watch = 0
    /** Paths the frame may still show while it moves on to `article`, and until when. */
    private readonly leaving = new Set<string | null>()
    private moveBy = 0
    /** Our own way back to the list (its link in the article), past the articles read here. */
    private toList = false
    private tries = 0
    /** The list is taking over under the wave: the frame stays until the wave is done. */
    private handing = false
    private flyers: HTMLElement[] = []

    constructor(href: string, private readonly host: ReaderHost) {
        this.article = new URL(href, location.href).href
        this.listUrl = location.href
        this.visited = [this.article]
        const f = document.createElement("iframe")
        f.className = READER_CLASS
        f.setAttribute(FOLLOW_ATTR, "")
        f.setAttribute(LIST_ATTR, pathOf(this.listUrl) ?? "")
        f.title = ""
        f.setAttribute("aria-hidden", "true")
        f.tabIndex = -1
        f.allowFullscreen = true
        Object.assign(f.style, { position: "fixed", inset: "0", width: "100%", height: "100%", border: "0", margin: "0", padding: "0", zIndex: "2147483000", visibility: "hidden", opacity: "0", pointerEvents: "none", background: "transparent", colorScheme: "normal" })
        this.frame = f
        this.readyP = new Promise<boolean>((resolve) => {
            let first = true
            const giveUp = setTimeout(() => { this.fail(); resolve(false) }, LOAD_WAIT)
            f.addEventListener("load", () => {
                if (!first) { this.frameNavigated(); return }
                first = false
                clearTimeout(giveUp)
                this.prepare().then((ok) => { if (!ok) this.fail(); else if (this.stage === "loading") this.stage = "ready"; resolve(ok) })
            })
        })
        f.src = this.article
        document.body.appendChild(f)
    }

    /** Whether a tap can open the article in place (false: let the link go to the page). */
    get usable() { return this.stage === "loading" || this.stage === "ready" }

    /** Whether the wave is ending on the list, still running in the frame over it. */
    get handingOver() { return this.handing && this.stage !== "gone" }

    /** Whether the article is on screen, or on its way in or out. */
    get active() { return this.stage === "entering" || this.stage === "shown" || this.stage === "leaving" }

    /** The reader tapped the open card's link. */
    async enter() {
        if (!this.usable) return
        this.stage = "entering"
        pushArticle(this.article)
        writeTrail(null)
        addEventListener("popstate", this.onPop)
        addEventListener("message", this.onMessage)
        const ready = await Promise.race([this.readyP, wait(READY_WAIT).then(() => false)])
        if (!ready || this.stage !== "entering") {
            // Not ready in time: the article as a page of its own, in place of the entry just added.
            if (this.stage === "entering") { this.stage = "failed"; location.replace(this.article) }
            return
        }
        await this.playIn()
    }

    /** The open card was closed or the list is going: drop the frame. */
    dispose() {
        this.stage = "gone"
        document.documentElement.removeAttribute(READING)
        removeEventListener("popstate", this.onPop)
        removeEventListener("message", this.onMessage)
        clearInterval(this.watch)
        this.flyers.forEach((el) => el.remove())
        this.flyers = []
        this.frame.remove()
        if (this.savedTitle) document.title = this.savedTitle
    }

    private fail() {
        if (this.stage === "loading" || this.stage === "ready") this.stage = "failed"
    }

    private get doc(): Document | null {
        try { return this.frame.contentDocument } catch { return null }
    }

    /** First load: check it is the article, hand its links over, wait for the hero picture. */
    private async prepare(): Promise<boolean> {
        const doc = this.doc
        const win = this.frame.contentWindow
        if (!doc || !win || !doc.querySelector("#article-page")) return false
        const st = doc.createElement("style")
        st.id = "lj-reader-css"
        st.textContent = FRAME_CSS
        doc.head.appendChild(st)
        win.addEventListener("click", this.onFrameClick, { capture: true })
        const hero = doc.querySelector<HTMLImageElement>("#article-page [data-lj-hero] img")
        if (hero && !(hero.complete && hero.naturalWidth > 0)) {
            await Promise.race([new Promise((r) => { hero.addEventListener("load", r, { once: true }); hero.addEventListener("error", r, { once: true }) }), wait(4000)])
        }
        if (hero?.decode) await Promise.race([hero.decode().catch(() => {}), wait(800)])
        return true
    }

    /** Links inside the article: back to the list = Back; elsewhere = the whole tab goes there. */
    private onFrameClick = (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
        if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
        if (a.hasAttribute("data-jw-next") || a.hasAttribute(TO_LIST_ATTR)) return // the journal wave takes it (and tells us: onMessage)
        const act = linkAction(a.getAttribute("href"), this.frameHref(), this.listUrl)
        if (act === "stay" || act === "native") return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (act === "back") {
            this.toList = true
            history.go(-(this.at + 1)) // past the articles read here, to the list
        }
        else location.assign(a.href)
    }

    private frameHref(): string {
        try { return this.frame.contentWindow?.location.href || this.article } catch { return this.article }
    }

    /** The frame went somewhere else by itself (a form, a script): take the whole tab there. */
    private frameNavigated() {
        if (this.stage !== "shown" && this.stage !== "entering") return
        const here = this.frameHref()
        const act = watchAction(here, this.article, this.leaving, performance.now() > this.moveBy)
        if (act === "wait") return
        if (act === "leave") { location.assign(here); return }
        if (act === "reload") { location.replace(this.article); return }
        this.leaving.clear()
        if (this.stage === "shown" && this.doc?.title && document.title !== this.doc.title) document.title = this.doc.title
    }

    /** The frame is on its way to another article: until it is there, it still shows the one before. */
    private moveTo(href: string) {
        this.leaving.add(pathOf(this.frameHref()))
        this.leaving.add(pathOf(this.article)) // moved again before it got there: it may pass through
        this.moveBy = performance.now() + MOVE_WAIT
        this.article = href
    }

    /** The journal wave in the frame moves on to the next article: the one history entry is ours. */
    private onMessage = (e: MessageEvent) => {
        if (e.source !== this.frame.contentWindow || e.origin !== location.origin || !e.data) return
        if (this.handing && isHandover(e.data, "done")) { this.dispose(); return }
        if (this.stage !== "shown") return
        if (isHandover(e.data, "list")) {
            this.toList = this.handing = true
            history.go(-(this.at + 1))
            return
        }
        if (!isToReader(e.data)) return
        let url: URL
        try { url = new URL(e.data.href, this.article) } catch { return }
        if (url.origin !== location.origin) return
        this.visited = this.visited.slice(0, this.at + 1)
        this.visited.push(url.href)
        this.at = this.visited.length - 1
        this.moveTo(url.href)
        pushArticle(url.href)
        this.keepTrail()
    }

    /** For the page that takes over if the tab is reloaded while reading (shared/trail.ts). */
    private trail() {
        return { base: pathOf(this.listUrl), paths: this.visited.map((v) => pathOf(v) ?? v), at: this.at }
    }

    private keepTrail() {
        writeTrail(this.trail())
    }

    private onPop = (e: PopStateEvent) => {
        const here = pathOf(location.href)
        if (this.handing && this.stage === "leaving") {
            if (here !== pathOf(this.listUrl)) location.reload() // forward again, before the wave was over
            return
        }
        if (here === pathOf(this.article)) return // forward again onto the article: it is still shown
        if (this.stage !== "shown" && this.stage !== "entering") return
        // The browser's Back skipped articles reached by a swipe: on to the one just before this.
        const over = this.stage === "shown" && !this.toList && here ? overshoot(this.trail(), here) : 0
        if (over > 0 && this.tries < 5) {
            this.tries++
            history.go(over)
            return
        }
        this.tries = 0
        // Back / Forward between articles read here: the frame shows that one.
        const i = this.visited.findIndex((v) => pathOf(v) === here)
        if (i >= 0 && this.stage === "shown") {
            const back = i < this.at
            this.at = i
            this.keepTrail()
            this.moveTo(this.visited[i])
            this.frame.contentWindow?.postMessage({ jw: "goto", href: this.article, back } satisfies ToFrame, location.origin)
            return
        }
        // Safari's swipe-back has already slid the list in: no second animation. From an article read
        // after the first one, the open card is not the one shown: no shrink into it either.
        if (this.handing) { void this.handOver(); return }
        const instant = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true || this.stage === "entering" || this.at > 0
        void this.playOut(instant)
    }

    /** The journal wave runs on in the frame and ends on the list, which gets ready behind it. */
    private async handOver() {
        this.stage = "leaving"
        writeTrail(null)
        clearInterval(this.watch)
        if (this.savedTitle) { document.title = this.savedTitle; this.savedTitle = "" }
        const { pic, title } = this.host.parts()
        if (pic) pic.style.visibility = ""
        if (title) title.style.visibility = ""
        await wait(60) // the browser puts the list's own scroll back after this popstate
        if (this.host.home) this.host.home()
        else this.host.returned()
        await wait(120) // the list draws itself without the open card
        this.frame.contentWindow?.postMessage({ jw: "listed" } satisfies Handover, location.origin)
        setTimeout(() => { if (this.handingOver) this.dispose() }, MOVE_WAIT)
    }

    private hideInFrame(which: string) {
        this.doc?.documentElement.setAttribute("data-lj-in", which)
    }

    private showInFrame() {
        this.doc?.documentElement.removeAttribute("data-lj-in")
    }

    private targets(): { hero: Box | null; title: Box | null; titleSize: number } {
        const doc = this.doc
        const hero = doc?.querySelector<HTMLElement>("#article-page [data-lj-hero]")
        const title = doc?.querySelector<HTMLElement>("#article-page .cr-title")
        const fs = title ? parseFloat(this.frame.contentWindow!.getComputedStyle(title).fontSize) : 0
        return { hero: hero ? box(hero.getBoundingClientRect()) : null, title: title ? box(title.getBoundingClientRect()) : null, titleSize: fs || 0 }
    }

    /** The open card turns into the article: its picture flies into the hero, its title into the title. */
    private async playIn() {
        const { pic, title } = this.host.parts()
        const t = this.targets()
        const picFrom = pic ? box(pic.getBoundingClientRect()) : null
        const titleFrom = title ? box(title.getBoundingClientRect()) : null
        const flyPic = visible(picFrom) && visible(t.hero) ? pictureFlyer(pic, picFrom!) : null
        const flyTitle = visible(titleFrom) && t.title ? titleFlyer(title, titleFrom!) : null
        this.flyers = [flyPic, flyTitle].filter((x): x is HTMLElement => !!x)
        await painted(flyPic)
        this.hideInFrame([flyPic ? "pic" : "", flyTitle ? "title" : ""].join(" ").trim())
        if (flyPic && pic) pic.style.visibility = "hidden"
        if (flyTitle && title) title.style.visibility = "hidden"
        const f = this.frame
        f.style.visibility = "visible"
        const runs: Animation[] = [f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 560, delay: 140, easing: "ease-out", fill: "forwards" })]
        if (flyPic) runs.push(flyPic.animate(boxFrames(picFrom!, t.hero!), { duration: DURATION, easing: EASE, fill: "forwards" }))
        if (flyTitle) {
            const s = t.titleSize && title ? t.titleSize / (parseFloat(getComputedStyle(title).fontSize) || t.titleSize) : 1
            runs.push(flyTitle.animate(titleFrames(titleFrom!, t.title!, s), { duration: DURATION, easing: EASE, fill: "forwards" }))
            runs.push(flyTitle.animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: DURATION * 0.8, easing: "ease-out", fill: "forwards" }))
            setTimeout(() => this.doc?.documentElement.setAttribute("data-lj-in", flyPic ? "pic" : ""), DURATION * 0.4)
        }
        await Promise.all(runs.map((a) => a.finished.catch(() => {})))
        if (this.stage !== "entering") return
        this.showInFrame()
        await wait(200) // the hero fades in over its copy, then the copy goes
        this.flyers.forEach((el) => el.remove())
        this.flyers = []
        if (pic) pic.style.visibility = ""
        if (title) title.style.visibility = ""
        if (this.stage !== "entering") return
        this.stage = "shown"
        document.documentElement.setAttribute(READING, "")
        f.style.opacity = "1"
        runs[0].cancel()
        f.style.pointerEvents = "auto"
        f.removeAttribute("aria-hidden")
        f.tabIndex = 0
        f.title = this.doc?.title || ""
        this.savedTitle = document.title
        if (this.doc?.title) document.title = this.doc.title
        try { this.frame.contentWindow?.focus() } catch { /* nothing to focus */ }
        // A soft navigation inside the frame (its own router): take the whole tab there.
        this.watch = window.setInterval(() => this.frameNavigated(), 500)
    }

    /** Back: the article shrinks into the open card (the opening run backwards); then the list lays it down. */
    private async playOut(instant: boolean) {
        this.stage = "leaving"
        document.documentElement.removeAttribute(READING)
        writeTrail(null)
        clearInterval(this.watch)
        if (this.savedTitle) { document.title = this.savedTitle; this.savedTitle = "" }
        const f = this.frame
        f.style.pointerEvents = "none"
        f.setAttribute("aria-hidden", "true")
        f.tabIndex = -1
        f.getAnimations().forEach((a) => a.cancel())
        this.flyers.forEach((el) => el.remove())
        this.flyers = []
        const { pic, title } = this.host.parts()
        if (pic) pic.style.visibility = ""
        if (title) title.style.visibility = ""
        if (instant || f.style.visibility !== "visible") {
            f.style.visibility = "hidden"
            f.style.opacity = "0"
            this.done()
            return
        }
        // Rewind to the top first, where the hero is (the opening ended there).
        const win = this.frame.contentWindow
        if (win && win.scrollY > 4) {
            win.scrollTo({ top: 0, behavior: "smooth" })
            const t0 = performance.now()
            while (win.scrollY > 2 && performance.now() - t0 < 700) await wait(30)
            win.scrollTo(0, 0)
        }
        const t = this.targets()
        const picTo = pic ? box(pic.getBoundingClientRect()) : null
        const titleTo = title ? box(title.getBoundingClientRect()) : null
        const flyPic = visible(picTo) && visible(t.hero) ? pictureFlyer(pic, t.hero!) : null
        const flyTitle = visible(titleTo) && t.title && title ? titleFlyer(title, titleTo!) : null
        this.flyers = [flyPic, flyTitle].filter((x): x is HTMLElement => !!x)
        await painted(flyPic)
        this.hideInFrame([flyPic ? "pic" : "", flyTitle ? "title" : ""].join(" ").trim())
        if (flyPic && pic) pic.style.visibility = "hidden"
        if (flyTitle && title) title.style.visibility = "hidden"
        const runs: Animation[] = [f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-in", fill: "forwards" })]
        if (flyPic) runs.push(flyPic.animate(boxFrames(t.hero!, picTo!), { duration: DURATION, easing: EASE, fill: "forwards" }))
        if (flyTitle && title) {
            // The card's title comes out of the article's: it starts at the article title's place and size.
            const s = t.titleSize ? t.titleSize / (parseFloat(getComputedStyle(title).fontSize) || t.titleSize) : 1
            const back = titleFrames(titleTo!, t.title!, s).reverse()
            runs.push(flyTitle.animate(back, { duration: DURATION, easing: EASE, fill: "forwards" }))
            runs.push(flyTitle.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1 }], { duration: DURATION, easing: "ease-in", fill: "forwards" }))
        }
        await Promise.all(runs.map((a) => a.finished.catch(() => {})))
        if (this.stage !== "leaving") return
        if (pic) pic.style.visibility = ""
        if (title) title.style.visibility = ""
        f.style.visibility = "hidden"
        f.style.opacity = "0"
        runs[0].cancel()
        this.showInFrame()
        this.flyers.forEach((el) => el.remove())
        this.flyers = []
        this.done()
    }

    private done() {
        this.stage = "gone"
        removeEventListener("popstate", this.onPop)
        removeEventListener("message", this.onMessage)
        this.host.returned()
    }
}
