"use client"

import Link from "next/link"
import { arrived } from "@/plugins/shared/arrival"
import { useListTransition } from "@/plugins/cardTransition/useListTransition"
import { articleComing, listParked, subscribeReading } from "@/plugins/cardTransition/reading"
import Lenis from "lenis"
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { offerSmoothScroll, smoothScrollOn, subscribeSmoothScroll } from "@/plugins/shared/smoothScroll"
import { ThemeToggle } from "@/plugins/siteTheme"
import { duoTable, tableValues, type Duo } from "@/plugins/chapterReader/duotone"
import { formatDate, pickImage, type JournalPost } from "./format"
import { canReadPixels } from "./duoBake"
import { useBakedArt } from "./useBakedArt"
import { AMP, AMP_FOCUS, fluidOutline, fluidSeed, noiseStrip } from "./fx"
import {
    PLANE, RATIO_FRONT, cardBrowseCss, cardTransform, capTransform, clamp01, edgeAngle, layers,
    activeIndex, faceAmount, frontFace, mixCap, mixCard, monthKey, wireScale, type CapPose, type CardPose,
} from "./motion"

/**
 * Layered Journal (noe-shiftica #002, approved by Azuma 2026-12-20).
 * Browse: the archive is one continuous vertical stack of axonometric cards, newest first. The page
 * scrolls as a normal page, smoothed by Lenis (wheel, trackpad and touch), so cards, captions, months,
 * ruler and guides move together on the GPU; the yellow connector follows the reading line.
 * coordinate, so cards, captions, months, ruler, guides and the yellow connector move together.
 * Select (click / tap / Enter): the archive recedes in Z behind a veil, the card turns to face the
 * viewer and its upright caption becomes a front-facing type group over the card's lower-left edge.
 * Close (×, Escape, background): the same timeline plays backwards from wherever it is.
 */
export interface LayeredJournalProps {
    /** This list's name in the breadcrumb: "General" (/blog) or "Developer" (/dev). */
    section: string
    /** The other list: the section label becomes a switch that goes there (General ⇄ Developer). */
    switchTo?: { label: string; href: string }
    /** Word under the count, e.g. "Journal". */
    title: string
    basePath: string
    /** "Blog" at the start of the breadcrumb (default: /blog). */
    blogHref?: string
    posts: JournalPost[]
    tags?: { name: string; count: number }[]
    activeTag?: string
    /** Artwork for posts without a picture (e.g. Poster Kit SVG data URLs), by slug. */
    fallbackArt?: Record<string, string>
    /** Class that defines the mono font variable; put on <html> so the site nav can use the face too. */
    fontClass?: string
    children?: React.ReactNode
}

type Mode = "browse" | "opening" | "open" | "closing"
const DURATION = 850 // ms for the whole opening (closing runs the same curve backwards)
const NARROW = 700 // px: below this the caption sits under the card (CSS uses the same breakpoint)
const SKEW = edgeAngle() // the captions run along the card's lower-right edge (≈ −35°)
// Primary duotone of the art: deep indigo → indigo → paper (light) / soft white (dark; never inverted).
const DUO_L = duoTable("#37308E", "#FBFAFF", "#111111")
const DUO_D = duoTable("#37308E", "#14132A", "#DCDBF0")
const DUOS = { light: DUO_L, dark: DUO_D }
// Pictures load near the reading line only: the fixed 3D view puts every card "on screen" for the
// browser's own lazy loading, which then fetched 10–18 pictures (5–12 MB) on the first view.
const EAGER = 3 // the first cards come with the page
/** The card at the reading line turns to face the viewer in place, at this size (Azuma 2026-12-20). */
const AHEAD = 4, BEHIND = 2 // around the active card
/** The snap glide: the usual eased delay, and the quickest when scrolls come in quick succession. */
const SNAP_EASE = 0.068, SNAP_FAST = 0.17
/** The glide of a tapped card on its way to the reading line, before it opens. */
const SNAP_TAP = 0.12
// Experimental looks (fx.ts): the ruler's two tick strips (the cards' waves run in a frame loop).
const NOISE_A = { "--m": noiseStrip(7, 173, 26, "#000"), "--mh": "173px" } as React.CSSProperties
const NOISE_B = { "--m": noiseStrip(31, 89, 7, "#000"), "--mh": "89px" } as React.CSSProperties

export function LayeredJournal({ section, switchTo, title, basePath, blogHref = "/blog", posts, tags = [], activeTag, fallbackArt = {}, fontClass, children }: LayeredJournalProps) {
    const total = posts.length
    const months = useMemo(() => posts.map((p) => monthKey(p.publishedAt)), [posts])

    const rootRef = useRef<HTMLDivElement>(null)
    const worldRef = useRef<HTMLDivElement>(null)
    const stackRef = useRef<HTMLDivElement>(null)
    const colRef = useRef<HTMLDivElement>(null)
    const veilRef = useRef<HTMLDivElement>(null)
    const frontRef = useRef<HTMLDivElement>(null)
    const wireHRef = useRef<HTMLDivElement>(null)
    const wireVRef = useRef<HTMLDivElement>(null)

    const [picked, setPicked] = useState<number | null>(null)
    /** The picture the stack card already shows: the opened card starts with it under the sharp one. */
    const [pickedUnder, setPickedUnder] = useState<Under | null>(null)
    /** Large pictures asked for ahead of a tap (kept so the cache holds them). */
    const prefetched = useRef(new Map<string, HTMLImageElement>())
    // The card ⇄ article morph's handles (set below, once the hook exists).
    const morph = useRef<{ nearby: (href: string) => void; opened: (slug: string, href: string, hero?: string | null) => void; closed: () => void } | null>(null)
    const [indexOpen, setIndexOpen] = useState(false)

    useBakedArt(colRef, DUOS)
    // The mono face for the site chrome on this page too (nav, see layered-journal.css).
    useEffect(() => {
        if (!fontClass) return
        const cls = fontClass.split(/\s+/).filter(Boolean)
        document.documentElement.classList.add(...cls)
        return () => document.documentElement.classList.remove(...cls)
    }, [fontClass])

    // Everything the frame loop needs lives here (no React state per frame).
    const st = useRef({
        target: 0, display: 0, last: 0, raf: 0,
        /** Page y of the archive box (the connector's coordinates start there). */
        archTop: 0,
        /** The active month's connector: its corner and how far down it may grow. */
        wire: null as null | { y0: number; yMin: number; yMax: number; lift: number },
        lenis: null as Lenis | null,
        /** Cards this many slots away from the active one are not drawn (fewer GPU layers). */
        span: 6,
        mode: "browse" as Mode, t: 0, dir: 0,
        centers: [] as number[], active: 0,
        /** The card at the reading line (-1: none; a tap on it opens it), and the stop a snap is gliding to (null: none). */
        focus: -1, near: 0, snapTo: null as number | null,
        /** When the last snap started (the pace of the reader's scrolling sets the glide's speed). */
        lastSnap: 0,
        /** Counts snaps: what a tap does after its glide (open the card) only if no newer one came. */
        snapToken: 0,
        /** Where the snap glide is heading (null: no glide). Lenis's targetScroll follows the glide
         *  itself, so a scroll during a glide must count on from here, not from where the page is. */
        snapDest: null as number | null,
        /** The captions turned toward the viewer, by card: their skew now (deg). */
        capSk: new Map<number, number>(),
        /** The stack was not measured because a card was open (the archive stands back then: its boxes are smaller). */
        stale: false,
        savedScroll: 0, savedFocus: null as HTMLElement | null,
        card0: null as CardPose | null, card1: null as CardPose | null,
        capB0: null as CapPose | null, capB1: null as CapPose | null,
        capF0: null as CapPose | null, capF1: null as CapPose | null,
        hB: 0, hF: 0,
        /** Blocks page scrolling while a card is open (non-passive listeners only then: on iOS a
         *  non-passive touchmove on the window makes every scroll wait for the main thread). */
        lock: (() => {}) as (on: boolean) => void,
    })

    /** Cards far from the active one are not drawn: every 3D-turned card is its own GPU layer,
     *  and the iPad stuttered while it moved all of them (Azuma 2026-12-20). */
    const cull = useCallback((i: number, all = false) => {
        const col = colRef.current
        if (!col) return
        const span = st.current.span
        col.querySelectorAll<HTMLElement>("[data-lj-slot]").forEach((el) => {
            const j = Number(el.getAttribute("data-lj-slot"))
            const far = j < i - span || j > i + span
            if (all || far !== el.hasAttribute("data-far")) el.toggleAttribute("data-far", far)
        })
    }, [])

    /* ---------- layout ---------- */
    const measure = useCallback(() => {
        const stack = stackRef.current
        if (!stack) return
        const s = st.current
        const slots = Array.from(stack.querySelectorAll<HTMLElement>("[data-lj-slot]"))
        const col = colRef.current
        // Culled cards have no box: draw them all for the measurement (only on a width change).
        slots.forEach((el) => el.removeAttribute("data-far"))
        // The list scrolls as a normal page: the stack starts wherever the page puts it.
        const top0 = stack.getBoundingClientRect().top + window.scrollY
        const base = top0 + (col ? col.offsetTop + (col.querySelector<HTMLElement>(".lj-archive")?.offsetTop ?? 0) : 0)
        s.archTop = base
        s.centers = slots.map((el) => {
            const card = el.querySelector<HTMLElement>(".lj-card")
            return base + el.offsetTop + (card ? card.offsetTop + card.offsetHeight / 2 : el.offsetHeight / 2)
        })
        const pitch = slots.length > 1 ? slots[1].offsetTop - slots[0].offsetTop : 0
        s.span = pitch > 0 ? Math.ceil(window.innerHeight / pitch) + 2 : 6
        cull(s.active, true)
    }, [cull])

    /** The yellow connector: from the active month's marker across, then down. The down part grows
     *  with the reading line through the month's cards (trackWire: a GPU-only scaleY per frame);
     *  a new month draws its line in. Two plain boxes instead of an SVG path, so scrolling never
     *  repaints a page-tall picture. */
    const wireFirst = useRef(-1)
    const trackWire = useCallback(() => {
        const s = st.current
        const v = wireVRef.current
        if (!s.wire || !v) return
        const read = s.display + window.innerHeight * 0.42 - s.archTop - s.wire.lift
        v.style.transform = `scaleY(${wireScale(s.wire.y0, s.wire.yMin, s.wire.yMax, read).toFixed(4)})`
    }, [])
    const drawConnector = useCallback((i: number) => {
        const s = st.current
        const col = colRef.current
        const h = wireHRef.current
        const v = wireVRef.current
        if (!col || !h || !v) return
        if (i < 0) { s.wire = null; wireFirst.current = -1; h.style.opacity = v.style.opacity = "0"; return }
        let first = i
        while (first > 0 && months[first - 1] === months[i]) first--
        let last = i
        while (last < months.length - 1 && months[last + 1] === months[i]) last++
        const slotAt = (k: number) => col.querySelector<HTMLElement>(`[data-lj-slot="${k}"]`)
        const firstSlot = slotAt(first)
        const lastSlot = slotAt(last)
        const label = firstSlot?.querySelector<HTMLElement>(".lj-month")
        const slot = slotAt(i)
        const card = slot?.querySelector<HTMLElement>(".lj-card") // the active card is never culled
        if (!firstSlot || !lastSlot || !label || !slot || !card) return
        // Layout coordinates inside the archive box. Every card sits the same way in its slot.
        const x0 = firstSlot.offsetLeft + label.offsetLeft + label.offsetWidth + 10
        const y0 = firstSlot.offsetTop + label.offsetTop + label.offsetHeight / 2
        const W = card.offsetWidth
        const x1 = slot.offsetLeft + card.offsetLeft + W / 2 - W * 0.43
        const cyIn = card.offsetTop + card.offsetHeight / 2
        const lift = W * 0.05
        const yMin = firstSlot.offsetTop + cyIn - lift
        const yMax = lastSlot.offsetTop + cyIn - lift
        s.wire = { y0, yMin, yMax, lift }
        h.style.left = `${x0.toFixed(1)}px`
        h.style.top = `${(y0 - 1).toFixed(1)}px`
        h.style.width = `${Math.max(0, x1 - x0 + 1).toFixed(1)}px`
        v.style.left = `${(x1 - 1).toFixed(1)}px`
        v.style.top = `${y0.toFixed(1)}px`
        v.style.height = `${Math.max(0, yMax - y0).toFixed(1)}px`
        h.style.opacity = v.style.opacity = "1"
        if (wireFirst.current !== first) {
            // A new month: the line is drawn in from its marker (CSS transition on the across part).
            wireFirst.current = first
            h.style.transition = "none"
            h.style.transform = "scaleX(0)"
            void h.offsetWidth
            h.style.transition = ""
            h.style.transform = "scaleX(1)"
        }
        trackWire()
    }, [months, trackWire])

    /** The active month's marker turns yellow. Written to the DOM directly: a React state here
     *  re-rendered the whole list every time the month changed while scrolling. */
    const markMonth = useCallback((i: number) => {
        const col = colRef.current
        if (!col) return
        col.querySelectorAll(".lj-month[data-on]").forEach((el) => el.removeAttribute("data-on"))
        if (i < 0) return
        let first = i
        while (first > 0 && months[first - 1] === months[i]) first--
        col.querySelector(`[data-lj-slot="${first}"] .lj-month`)?.setAttribute("data-on", "1")
    }, [months])

    /** The card at the reading line (CSS: data-focus; its wave calms down, a tap opens it). */
    const setFocus = useCallback((i: number) => {
        const s = st.current
        if (s.focus === i) return
        const col = colRef.current
        if (!col) return
        col.querySelector("[data-lj-slot][data-focus]")?.removeAttribute("data-focus")
        s.focus = i
        const slot = i >= 0 ? col.querySelector(`[data-lj-slot="${i}"]`) : null
        slot?.setAttribute("data-focus", "")
        // Resting here, not passing by: have the article ready before the tap.
        window.clearTimeout(s.near)
        const href = slot?.querySelector<HTMLAnchorElement>("a.lj-hit")?.getAttribute("href")
        if (href) s.near = window.setTimeout(() => { if (s.focus === i) morph.current?.nearby(href) }, 400)
    }, [])

    /**
     * Only the captions turn toward the viewer as their card nears the reading line; the cards keep
     * the stack's pose (Azuma 2026-12-21). The turn follows the scroll position frame by frame, so a
     * card that stops a little off the line leaves its caption part way round. Not on phones (their
     * captions lie flat under the card).
     */
    const faceCaps = useCallback(() => {
        const s = st.current
        const col = colRef.current
        if (!col) return
        const n = s.centers.length
        const next = new Map<number, number>()
        if (window.innerWidth >= NARROW && n > 0) {
            const line = s.display + window.innerHeight * 0.42
            const reach = n > 1 ? (s.centers[n - 1] - s.centers[0]) / (n - 1) : window.innerHeight
            for (let i = Math.max(0, s.active - 2); i <= Math.min(n - 1, s.active + 2); i++) {
                next.set(i, SKEW * (1 - faceAmount(s.centers[i] - line, reach)))
            }
        }
        const cap = (i: number) => col.querySelector<HTMLElement>(`[data-lj-slot="${i}"] .lj-cap`)
        s.capSk.forEach((_, i) => { if (!next.has(i)) { const el = cap(i); if (el) el.style.transform = "" } })
        next.forEach((sk, i) => {
            const was = s.capSk.get(i)
            if (was != null && Math.abs(was - sk) < 0.02) return
            const el = cap(i)
            if (el) el.style.transform = `skewY(${sk.toFixed(2)}deg)`
        })
        s.capSk = next
    }, [])

    /**
     * Where the page rests: the top (header), every card at the reading line, the bottom (footer).
     * A wheel turn, a swipe or a key goes to the next one whatever its size, with the same eased
     * delay as before (Azuma 2026-12-20: a small scroll only went half way).
     */
    const stops = useCallback(() => {
        const s = st.current
        const vh = window.innerHeight
        const max = Math.max(0, document.documentElement.scrollHeight - vh)
        const list: { y: number; card: number }[] = []
        s.centers.forEach((c, i) => list.push({ y: Math.min(max, Math.max(0, c - vh * 0.42)), card: i }))
        if (!list.length || list[0].y > 40) list.unshift({ y: 0, card: -1 })
        if (list[list.length - 1].y < max - 40) list.push({ y: max, card: -1 })
        return list
    }, [])
    const snapStep = useCallback((dir: number, toCard?: number, then?: () => void) => {
        const s = st.current
        if (s.mode !== "browse") return
        const token = ++s.snapToken // a newer scroll or tap drops what this one would do after its glide
        const list = stops()
        const gliding = s.snapDest != null && !!s.lenis?.isScrolling
        const now = gliding ? s.snapDest! : s.lenis ? s.lenis.animatedScroll : window.scrollY
        // The next stop that way from where the page is heading (a turn during a glide goes one further).
        let k = toCard != null ? list.findIndex((p) => p.card === toCard)
            : dir > 0 ? list.findIndex((p) => p.y > now + 8)
            : list.map((p) => p.y < now - 8).lastIndexOf(true)
        if (k < 0) k = toCard != null ? -1 : dir > 0 ? list.length - 1 : 0
        if (k < 0) return
        const to = list[k]
        s.snapTo = to.card
        s.snapDest = to.y
        if (to.card >= 0) setFocus(to.card)
        // The glide follows the reader's pace (Azuma 2026-12-20): a scroll after a pause glides with
        // the usual delay; scrolls in quick succession each count, and the page hurries to keep up.
        const t = performance.now()
        const gap = t - s.lastSnap
        s.lastSnap = t
        // A tap that also opens the card glides quicker (the card then comes forward).
        const lerp = then ? SNAP_TAP : toCard != null ? SNAP_EASE : SNAP_EASE + (SNAP_FAST - SNAP_EASE) * Math.min(1, Math.max(0, (900 - gap) / 650))
        const after = () => { if (then && token === s.snapToken && s.mode === "browse") then() }
        if (s.lenis) s.lenis.scrollTo(to.y, { lerp, force: true, onComplete: () => { s.snapTo = null; s.snapDest = null; after() } })
        else { window.scrollTo({ top: to.y, behavior: "smooth" }); s.snapTo = null; s.snapDest = null }
        if (!then) return
        // Open as soon as the card has arrived (not after the glide's long soft tail); not at all
        // if the reader scrolled somewhere else meanwhile.
        const t0 = performance.now()
        let last = window.scrollY, still = 0
        const look = () => {
            if (token !== s.snapToken || s.mode !== "browse") return
            const y = s.lenis ? s.lenis.animatedScroll : window.scrollY
            still = Math.abs(y - last) < 0.5 ? still + 1 : 0
            last = y
            const off = Math.abs(y - to.y)
            if (off < 2) {
                if (s.lenis) s.lenis.scrollTo(to.y, { immediate: true, force: true })
                s.snapTo = null; s.snapDest = null
                after()
            } else if ((still >= 6 || performance.now() - t0 > 2000) && off < 40) after()
            else if (still < 6 && performance.now() - t0 <= 2000) requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
    }, [stops, setFocus])

    /** Give the pictures around card i their source (the rest wait in data-lj-defer). */
    const reveal = useCallback((i: number) => {
        const col = colRef.current
        if (!col) return
        col.querySelectorAll<HTMLImageElement>("img[data-lj-defer]").forEach((img) => {
            const j = Number(img.closest("[data-lj-slot]")?.getAttribute("data-lj-slot"))
            if (j >= i - BEHIND && j <= i + AHEAD) {
                img.src = img.getAttribute("data-lj-defer") || ""
                img.removeAttribute("data-lj-defer")
            }
        })
        // The sharp picture the opened card uses, fetched while its card is on screen (Azuma
        // 2026-12-20), so a tap usually finds it ready.
        col.querySelectorAll<HTMLImageElement>("img[data-lj-hi]").forEach((img) => {
            const j = Number(img.closest("[data-lj-slot]")?.getAttribute("data-lj-slot"))
            const url = img.getAttribute("data-lj-hi") || ""
            if (!url || j < i - BEHIND || j > i + AHEAD || prefetched.current.has(url)) return
            const im = new Image()
            im.decoding = "async"
            if (corsOk(url)) im.crossOrigin = "anonymous" // the same request mode as the opened card's
            im.src = url
            prefetched.current.set(url, im)
        })
    }, [])

    /* ---------- selection pose at timeline t ---------- */
    const applySelection = useCallback((t: number) => {
        const s = st.current
        const L = layers(t)
        const world = worldRef.current
        const veil = veilRef.current
        const front = frontRef.current
        if (world) world.style.transform = t > 0 ? `perspective(900px) translate3d(0, 0, ${(-460 * L.bg).toFixed(1)}px)` : ""
        if (veil) veil.style.opacity = (L.bg * 0.62).toFixed(3)
        if (!front || !s.card0 || !s.card1 || !s.capB0 || !s.capB1 || !s.capF0 || !s.capF1) return
        const card = front.querySelector<HTMLElement>(".lj-card")
        const capB = front.querySelector<HTMLElement>(".lj-cap")
        const capF = front.querySelector<HTMLElement>(".lj-fcap")
        if (card) {
            const p = mixCard(s.card0, s.card1, L.card)
            p.z += Math.sin(Math.PI * L.card) * 60 // lift out of the slot on the way
            card.style.width = `${p.w.toFixed(2)}px`
            card.style.height = `${p.h.toFixed(2)}px`
            card.style.transform = cardTransform(p)
            // The stack card's margin, corner marks and shadow turn into the front card's on the
            // way, so the hand-over to the stack card at either end shows no jump (Azuma: "最後カクっ").
            const f = frontFace(L.card)
            card.style.boxShadow = f.shadow
            const art = card.querySelector<HTMLElement>(".lj-art")
            if (art) art.style.inset = f.inset
            card.querySelectorAll<HTMLElement>(".lj-x").forEach((x) => { x.style.opacity = f.marks })
        }
        const swing = Math.sin(Math.PI * L.text) * -14 // the type plane turns through 3D, not a flat slide
        if (capB) {
            const c = mixCap(s.capB0, s.capB1, L.text)
            c.ry += swing
            capB.style.transform = capTransform(c, s.hB)
            capB.style.opacity = (1 - L.swap).toFixed(3)
        }
        if (capF) {
            const c = mixCap(s.capF0, s.capF1, L.text)
            c.ry += swing
            capF.style.transform = capTransform(c, s.hF)
            capF.style.opacity = L.swap.toFixed(3)
        }
        front.querySelectorAll<HTMLElement>("[data-lj-ui]").forEach((el) => {
            el.style.opacity = L.ui.toFixed(3)
            el.style.pointerEvents = L.ui > 0.6 ? "auto" : "none"
        })
        // The picture and the lines of type become links only once the card has arrived (the
        // type's box itself lets taps through, so the dark beside short lines still closes).
        front.querySelectorAll<HTMLElement>("[data-lj-link]").forEach((el) => {
            el.style.pointerEvents = L.ui > 0.6 ? "auto" : "none"
        })
    }, [])

    const kickRef = useRef<() => void>(() => {})
    const finishClose = useCallback(() => {
        const s = st.current
        s.mode = "browse"; s.dir = 0; s.t = 0
        applySelection(0)
        if (worldRef.current) { worldRef.current.inert = false; worldRef.current.style.transformOrigin = "" }
        rootRef.current?.removeAttribute("data-lj-mode")
        morph.current?.closed()
        s.lock(false)
        // Put away under an article (Forward while it was closing): the page's scroll and focus are the article's.
        if (listParked()) { s.savedFocus = null; setPicked(null); return }
        if (s.lenis) { s.lenis.scrollTo(s.savedScroll, { immediate: true, force: true }); s.lenis.start() }
        else window.scrollTo({ top: s.savedScroll, left: 0, behavior: "instant" as ScrollBehavior })
        s.target = s.display = s.savedScroll
        if (s.stale) { s.stale = false; measure(); s.active = -1; kickRef.current() }
        setPicked(null)
        const f = s.savedFocus
        s.savedFocus = null
        if (f) requestAnimationFrame(() => f.focus({ preventScroll: true }))
    }, [applySelection, measure])

    /* ---------- the frame loop (runs only while something moves) ---------- */
    const frameRef = useRef<(now: number) => void>(() => {})
    const frame = (now: number) => {
        const s = st.current
        const dt = s.last ? Math.min(0.064, (now - s.last) / 1000) : 1 / 60
        s.last = now
        let again = false
        if (s.mode === "browse") {
            // Touch: follow the finger 1:1 (iOS momentum is already smooth; easing on top lagged).
            // Wheel / trackpad / keys: the soft GSAP-like follow.
            // Lenis has already smoothed the page scroll: follow it as it is.
            s.display = s.target
            const a = activeIndex(s.centers, s.display, window.innerHeight * 0.42)
            if (a !== s.active) { s.active = a; markMonth(a); reveal(a); drawConnector(a); cull(a) }
            else trackWire()
            if (s.snapTo == null && a !== s.focus) setFocus(a)
            faceCaps()
        } else if (s.dir !== 0) {
            s.t = clamp01(s.t + (s.dir * dt * 1000) / DURATION)
            applySelection(s.t)
            if (s.dir > 0 && s.t >= 1) { s.mode = "open"; s.dir = 0 }
            else if (s.dir < 0 && s.t <= 0) finishClose()
            else again = true
        }
        s.raf = again ? requestAnimationFrame((n) => frameRef.current(n)) : 0
        if (!again) s.last = 0
    }
    // The loop always runs the latest closure (it reads only refs, but this keeps it honest).
    useLayoutEffect(() => { frameRef.current = frame })
    const kick = useCallback(() => {
        const s = st.current
        if (!s.raf) s.raf = requestAnimationFrame((n) => frameRef.current(n))
    }, [])

    useLayoutEffect(() => { kickRef.current = kick })

    /* ---------- open / close ---------- */
    const open = useCallback((i: number, from: HTMLElement | null) => {
        const s = st.current
        if (s.mode !== "browse") return
        s.snapTo = null
        s.snapDest = null
        s.savedScroll = window.scrollY
        s.savedFocus = from
        s.target = s.display // freeze the rendered pose, not the raw scroll input
        if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; s.last = 0 }
        const shown = colRef.current?.querySelector<HTMLImageElement>(`[data-lj-slot="${i}"] img.lj-photo`)
        const src = shown && !shown.hasAttribute("data-lj-defer") && shown.complete && shown.naturalWidth > 0 ? shown.currentSrc || shown.src : ""
        setPickedUnder(src ? { src, baked: shown!.hasAttribute("data-baked") } : null)
        setPicked(i)
    }, [])

    const close = useCallback(() => {
        const s = st.current
        if (s.mode === "opening" || s.mode === "open") { s.mode = "closing"; s.dir = -1; kick() }
    }, [kick])

    // Card ⇄ article morph (cardTransition plugin, noe-shiftica #003): the open card's picture and
    // title turn into the article's hero and title, and back.
    const transition = useListTransition({
        parts: () => {
            const front = frontRef.current
            return { pic: front?.querySelector<HTMLElement>(".lj-card .lj-art") ?? null, title: front?.querySelector<HTMLElement>(".lj-f-title") ?? null }
        },
        close,
        root: () => rootRef.current,
        drop: (top) => {
            const s = st.current
            s.snapTo = null
            s.snapDest = null
            if (top) { s.savedScroll = 0; s.savedFocus = null }
            finishClose()
            kick()
        },
        reveal: (slug) => {
            const i = posts.findIndex((p) => p.slug === slug)
            const s = st.current
            if (i < 0) return
            requestAnimationFrame(() => {
                if (s.centers[i] == null || s.mode !== "browse") return
                const y = Math.max(0, s.centers[i] - window.innerHeight * 0.42)
                if (Math.abs(y - window.scrollY) < window.innerHeight * 0.25) return
                if (s.lenis) s.lenis.scrollTo(y, { immediate: true, force: true })
                else window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior })
            })
        },
    })
    useEffect(() => { morph.current = transition })
    // The journal wave may end here, after the newest article.
    useLayoutEffect(() => (rootRef.current ? arrived(window.location.pathname, rootRef.current) : undefined), [])

    // Once the front copy exists: measure the start and end poses, then play.
    useLayoutEffect(() => {
        if (picked == null) return
        const s = st.current
        const col = colRef.current
        const front = frontRef.current
        const slot = col?.querySelector<HTMLElement>(`[data-lj-slot="${picked}"]`)
        const card = slot?.querySelector<HTMLElement>(".lj-card")
        const cap = slot?.querySelector<HTMLElement>(".lj-cap")
        const fCap = front?.querySelector<HTMLElement>(".lj-fcap")
        const bCap = front?.querySelector<HTMLElement>(".lj-cap")
        const fTitle = fCap?.querySelector<HTMLElement>(".lj-f-title")
        const bTitle = cap?.querySelector<HTMLElement>(".lj-cap-title")
        if (!col || !front || !slot || !card || !cap || !fCap || !bCap) return
        const vw = window.innerWidth, vh = window.innerHeight
        const narrow = vw < NARROW
        const sr = slot.getBoundingClientRect() // the slot itself is not transformed
        const W = card.offsetWidth, H = card.offsetHeight
        // Start = the card exactly as it sits in the stack.
        s.card0 = { cx: sr.left + card.offsetLeft + W / 2, cy: sr.top + card.offsetTop + H / 2, w: W, h: H, z: 0, rx: PLANE.rx, rz: PLANE.rz, persp: PLANE.persp }
        // End = facing the viewer, 16:9, a little right of centre on wide screens (room for the type).
        const portrait = vh > vw * 1.15 // tablets held upright: use the width, not the height
        const wf = narrow ? vw * 0.92 : portrait ? Math.min(vw * 0.8, 900) : Math.min(vw * 0.62, 880, (vh * 0.62) / RATIO_FRONT)
        const hf = wf * RATIO_FRONT
        const cx1 = narrow ? vw / 2 : vw * 0.55
        const cy1 = narrow ? Math.max(hf / 2 + 72, vh * 0.3) : vh * 0.5
        s.card1 = { cx: cx1, cy: cy1, w: wf, h: hf, z: 0, rx: 0, rz: 0, persp: 1400 }
        // Captions. Start anchor = the stack caption's bottom-left (its skew keeps that point fixed);
        // start skew = where faceCaps has turned it.
        const sk0 = narrow ? 0 : s.capSk.get(picked) ?? SKEW
        const ax0 = sr.left + cap.offsetLeft
        const ay0 = sr.top + cap.offsetTop + cap.offsetHeight
        const left1 = cx1 - wf / 2
        const ax1 = narrow ? left1 + wf * 0.02 : left1 - wf * 0.08
        const groupW = narrow ? wf * 0.96 : Math.min(wf * 0.8, vw - ax1 - 24)
        fCap.style.width = `${groupW.toFixed(1)}px`
        bCap.style.width = `${cap.offsetWidth}px`
        s.hB = bCap.offsetHeight
        s.hF = fCap.offsetHeight
        const ay1 = narrow ? cy1 + hf / 2 + 22 + s.hF : cy1 + hf / 2 - hf * 0.1
        // Size ratio: the front title starts at the stack title's size.
        const fs0 = bTitle ? parseFloat(getComputedStyle(bTitle).fontSize) : 14
        const fs1 = fTitle ? parseFloat(getComputedStyle(fTitle).fontSize) : 40
        const k = fs1 / fs0
        s.capB0 = { x: ax0, y: ay0, z: 0, sk: sk0, ry: 0, s: 1 }
        s.capB1 = { x: ax1, y: ay1, z: 30, sk: 0, ry: 0, s: k * 0.9 }
        s.capF0 = { x: ax0, y: ay0, z: 0, sk: sk0, ry: 0, s: 1 / k }
        s.capF1 = { x: ax1, y: ay1, z: 30, sk: 0, ry: 0, s: 1 }
        // The world is as tall as the page: it backs away around the middle of the screen.
        if (worldRef.current) worldRef.current.style.transformOrigin = `50% ${(vh / 2 - worldRef.current.getBoundingClientRect().top).toFixed(1)}px`
        s.mode = "opening"; s.dir = 1; s.t = 0; s.last = 0
        rootRef.current?.setAttribute("data-lj-mode", "select")
        s.lock(true)
        s.lenis?.stop()
        if (worldRef.current) worldRef.current.inert = true
        applySelection(0)
        kick()
        front.querySelector<HTMLElement>("[data-lj-close]")?.focus({ preventScroll: true })
        const href = front.querySelector<HTMLAnchorElement>("a.lj-front-link")?.href
        if (href) morph.current?.opened(posts[picked].slug, href, posts[picked].heroUrl || posts[picked].coverUrl)
    }, [picked, applySelection, kick, posts])

    /* ---------- scroll input, resize, keys ---------- */
    // Smooth scroll can be switched off in the site menu (Azuma 2026-12-20, an experiment): then the
    // page scrolls as the browser does, with no glide and no snapping; the card nearest the reading
    // line still faces the viewer.
    const smooth = useSyncExternalStore(subscribeSmoothScroll, smoothScrollOn, () => true)
    // While an article is read over it the list neither listens nor scrolls: the page is the article's.
    const parked = useSyncExternalStore(subscribeReading, listParked, () => false)
    const coming = useSyncExternalStore(subscribeReading, articleComing, () => false)
    useEffect(() => (parked ? undefined : offerSmoothScroll()), [parked])
    useEffect(() => {
        if (parked) return
        const s = st.current
        rootRef.current?.setAttribute("data-lj-ready", "")
        // Smooth scrolling for wheel, trackpad and touch (Azuma 2026-12-20: "ぬるぬる"). The page
        // itself scrolls; the browser moves it on the GPU. Panels with their own scroll keep it.
        const PREVENT = ".lj-index, .sn-panel, .sn-coach, [data-lenis-prevent]"
        // Lenis follows a finger 1:1 while it is down (only the glide after it lifts is eased), so on a
        // phone the page did not feel smooth (Azuma 2026-12-20, iPhone). Here a drag is eased too: the
        // page trails the finger a little and settles, like the wheel. The glide stays Lenis's own.
        // Reduced motion is not honoured on purpose (Azuma's rule: motion never stops).
        // How far behind the page trails and how slowly it settles: about 1.5 s to stop after the
        // wheel or finger stops, the same on every device (Azuma 2026-12-20: "ディレイがかかって
        // イージングがかかる", 約1.5秒). Lenis eases per second (lerp × 60 /s), so it holds at 120 Hz too.
        const EASE = 0.068
        const gesture = { lastWheel: 0, prevAbs: 0, lastStep: 0, acc: 0, stepped: false }
        const resetTouch = () => { gesture.acc = 0; gesture.stepped = false }
        let lenis: Lenis | null = null
        if (smooth) lenis = new Lenis({
            autoRaf: true, lerp: EASE, syncTouch: true, syncTouchLerp: EASE, touchInertiaExponent: 1.75, smoothKeyboard: true,
            respectReducedMotion: false,
            prevent: (node) => !!node.closest?.(PREVENT),
            // One card per gesture (Azuma 2026-12-20): a wheel turn, a trackpad swipe (with its
            // momentum) or a finger swipe moves to the next card whatever its size; the page then
            // glides there with the same delay. Pinch zoom, sideways swipes and panels keep theirs.
            virtualScroll: ({ deltaX, deltaY, event }) => {
                if (!lenis || lenis.isStopped) return true
                if ((event.target as Element | null)?.closest?.(PREVENT)) return true
                if (event.type === "wheel" && (event as WheelEvent).ctrlKey) return true
                if (Math.abs(deltaX) > Math.abs(deltaY)) return true
                if (event.type === "keydown") return false // keys step in onKey (which prevents only the keys it uses)
                // A finger down is not a scroll yet: never cancel it (that cancelled the tap's click, so
                // a card could not be opened on the iPad), and let a glide in progress run on.
                if (event.type === "touchstart") { resetTouch(); return false }
                if (event.type === "touchend") return false // no fling on top: the step already happened
                if (event.cancelable) event.preventDefault()
                const now = performance.now()
                const a = Math.abs(deltaY)
                if (event.type === "wheel") {
                    // Every scroll counts, even while the page still glides (Azuma 2026-12-20): a new one
                    // is a wheel turn after a pause, a fresh push inside a trackpad's fading momentum, or
                    // the next notch of a mouse wheel turned quickly.
                    const w = event as WheelEvent
                    const since = now - gesture.lastWheel
                    const quiet = since > 140
                    const push = now - gesture.lastStep > 180 && a > gesture.prevAbs * 1.5 + 4
                    const notch = since > 25 && now - gesture.lastStep > 90 && (w.deltaMode !== 0 || (a >= 100 && a % 20 === 0))
                    gesture.lastWheel = now
                    gesture.prevAbs = a
                    if ((quiet || push || notch) && a >= 1) { gesture.lastStep = now; snapStep(Math.sign(deltaY)) }
                } else if (event.type === "touchmove") {
                    gesture.acc += deltaY
                    if (!gesture.stepped && Math.abs(gesture.acc) > 18) { gesture.stepped = true; snapStep(Math.sign(gesture.acc)) }
                }
                return false
            },
        })
        s.lenis = lenis
        s.target = s.display = window.scrollY
        if (s.mode === "browse") {
            measure()
            s.active = activeIndex(s.centers, s.display, window.innerHeight * 0.42)
            markMonth(s.active)
            reveal(s.active)
            drawConnector(s.active)
            cull(s.active, true)
        } else s.stale = true
        const onScroll = () => {
            if (s.mode !== "browse") { if (window.scrollY !== s.savedScroll) window.scrollTo({ top: s.savedScroll, left: 0, behavior: "instant" as ScrollBehavior }); return }
            s.target = window.scrollY
            kick()
        }
        const onWheel = (e: WheelEvent) => { if (s.mode !== "browse") e.preventDefault() }
        const onTouchMove = (e: TouchEvent) => { if (s.mode !== "browse") e.preventDefault() }
        const onKey = (e: KeyboardEvent) => {
            if (s.mode === "browse") {
                if (!s.lenis) return // smooth scroll off: the browser's own keys
                // Keys move a card at a time too.
                const el = e.target as HTMLElement | null
                if (e.metaKey || e.ctrlKey || e.altKey || el?.closest?.(`input, textarea, select, [contenteditable], ${PREVENT}`)) return
                const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && !el?.closest?.("a,button"))
                const up = ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey && !el?.closest?.("a,button"))
                if (down || up) { e.preventDefault(); snapStep(down ? 1 : -1) }
                else if (e.key === "Home" || e.key === "End") {
                    e.preventDefault()
                    const list = stops()
                    const to = e.key === "Home" ? list[0] : list[list.length - 1]
                    s.snapTo = null
                    s.snapDest = null
                    if (s.lenis) s.lenis.scrollTo(to.y, { lerp: EASE, force: true })
                    else window.scrollTo(0, to.y)
                }
                return
            }
            if (e.key === "Escape") { e.preventDefault(); close() }
            else if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) && !(e.target as HTMLElement)?.closest?.("a,button")) e.preventDefault()
        }
        const onResize = () => { if (s.mode !== "browse") { s.stale = true; return } measure(); drawConnector(s.active); kick() }
        // Safari's toolbars change the window height on almost every change of scroll direction.
        // The stack is laid out from the width only, so a height-only resize needs no re-measure.
        let lastW = window.innerWidth
        const onWinResize = () => {
            if (window.innerWidth === lastW) { kick(); return }
            lastW = window.innerWidth
            onResize()
        }
        let locked = false
        s.lock = (on) => {
            if (on === locked) return
            locked = on
            if (on) {
                window.addEventListener("wheel", onWheel, { passive: false })
                window.addEventListener("touchmove", onTouchMove, { passive: false })
            } else {
                window.removeEventListener("wheel", onWheel)
                window.removeEventListener("touchmove", onTouchMove)
            }
        }
        // Focus rings only for keyboard users: a tap or click marks the input as "pointer"
        // (the × got a yellow box and the card a yellow frame after a tap — Azuma 2026-12-20).
        const root = rootRef.current
        // Back from the article: the card is still open (it lies down next).
        if (s.mode !== "browse") { s.lock(true); lenis?.stop() }
        const onPointer = () => root?.setAttribute("data-lj-input", "pointer")
        const onKeyInput = (e: KeyboardEvent) => { if (!e.metaKey && !e.ctrlKey && !e.altKey) root?.setAttribute("data-lj-input", "key") }
        window.addEventListener("pointerdown", onPointer, { passive: true, capture: true })
        window.addEventListener("keydown", onKeyInput, { capture: true })
        window.addEventListener("scroll", onScroll, { passive: true })
        window.addEventListener("keydown", onKey)
        window.addEventListener("resize", onWinResize)
        const ro = new ResizeObserver(onResize)
        if (stackRef.current) ro.observe(stackRef.current)
        document.fonts?.ready.then(onResize).catch(() => {})
        return () => {
            if (s.raf) cancelAnimationFrame(s.raf)
            s.raf = 0
            window.removeEventListener("scroll", onScroll)
            s.lock(false)
            s.lock = () => {}
            lenis?.destroy()
            s.lenis = null
            s.snapTo = null
            s.snapDest = null
            window.removeEventListener("pointerdown", onPointer, { capture: true })
            window.removeEventListener("keydown", onKeyInput, { capture: true })
            window.removeEventListener("keydown", onKey)
            window.removeEventListener("resize", onWinResize)
            ro.disconnect()
        }
    }, [measure, cull, drawConnector, markMonth, reveal, kick, close, snapStep, stops, smooth, parked])

    /* ---------- the cards' fluid waves (experimental, fx.ts) ---------- */
    // Each card near the reading line waves like a liquid sheet; the card facing the viewer calms
    // down (smaller, slower waves) and the wave grows back as it leaves (Azuma 2026-12-20). A frame
    // loop rather than CSS keyframes, so the calming is a smooth change and not a jump.
    useEffect(() => {
        const col = colRef.current
        if (!col) return
        const cards = Array.from(col.querySelectorAll<HTMLElement>("[data-lj-slot]")).map((el, i) => ({
            el: el.querySelector<HTMLElement>(".lj-card"), fl: fluidSeed(1009 + i * 37), t: i * 3.1, amp: 0,
        }))
        let raf = 0, last = 0
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick)
            if (last && now - last < 30) return // about 30 updates a second is plenty for slow waves
            const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
            last = now
            const s = st.current
            if (s.mode !== "browse" || listParked()) return
            cards.forEach((c, i) => {
                if (!c.el) return
                if (i < s.active - BEHIND || i > s.active + AHEAD) {
                    if (c.amp) { c.amp = 0; c.el.style.clipPath = "" }
                    return
                }
                const focus = i === s.focus
                c.amp += ((focus ? AMP_FOCUS : AMP) - c.amp) * Math.min(1, dt * 2.2)
                c.t += dt * (focus ? 0.45 : 1)
                c.el.style.clipPath = fluidOutline(c.fl, c.t, c.amp)
            })
        }
        raf = requestAnimationFrame(tick)
        return () => {
            cancelAnimationFrame(raf)
            cards.forEach((c) => { if (c.el) c.el.style.clipPath = "" })
        }
    }, [posts])

    // Keyboard: a focused card is brought to the reading line.
    const pointerAt = useRef(0)
    const onFocusCard = (i: number, at: number) => {
        const s = st.current
        // A click focuses the link first: that click decides (bring the card here, or open it).
        if (at - pointerAt.current < 600) return
        if (s.mode !== "browse" || s.centers[i] == null || s.focus === i) return
        snapStep(0, i)
    }
    const onCardClick = (e: React.MouseEvent<HTMLAnchorElement>, i: number) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return // new tab etc. keep the link
        e.preventDefault()
        // Keep the click from the site's page-load bar (nextjs-toploader starts on any link click,
        // even a prevented one, and only stops on a navigation that never comes here). In the App
        // Router React listens on `document` too, so stopPropagation is not enough: React's listener
        // was added at hydration, before the bar's, so stopping the rest of `document`'s listeners works.
        e.stopPropagation()
        e.nativeEvent.stopImmediatePropagation()
        // A card away from the reading line comes there and then opens, in one tap (Azuma 2026-12-21);
        // the card at the line opens at once.
        const from = e.currentTarget
        if (st.current.focus !== i) { snapStep(0, i, () => open(i, from)); return }
        open(i, from)
    }

    const pickedPost = picked != null ? posts[picked] : null

    return (
        <div ref={rootRef} className="lj" data-lj-path={activeTag ? `${basePath}/tag/${encodeURIComponent(activeTag)}` : basePath} style={{ ["--lj-sk" as string]: `${SKEW.toFixed(2)}deg` }}>
            <div className="lj-view">
                <div ref={worldRef} className="lj-world">
                    <div ref={stackRef} className="lj-stack">
                        <div ref={colRef} className="lj-col">
                            <header className="lj-head">
                                <p className="lj-count" aria-label={`${total} articles`}>{String(total).padStart(3, "0")}</p>
                                <h1 className="lj-title">{activeTag ? `#${activeTag}` : title}</h1>
                                <p className="lj-brand"><Link href="/">Noe Shiftica</Link></p>
                                <nav className="lj-bar" aria-label="Breadcrumb">
                                    <span className="lj-crumb">
                                        <Link href={blogHref} prefetch={false}>Blog</Link><span aria-hidden="true">/</span>
                                        {switchTo ? (
                                            <Link className="lj-switch" href={switchTo.href} title={`${switchTo.label} に切り替え`} aria-label={`${section}（${switchTo.label} に切り替え）`}>
                                                <span>{section}</span>
                                                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 5h10l-3-3M14 11H4l3 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" /></svg>
                                            </Link>
                                        ) : <Link href={basePath} prefetch={false}>{section}</Link>}
                                        {activeTag && (<><span aria-hidden="true">/</span><span>#{activeTag}</span></>)}
                                    </span>
                                    <span className="lj-bar-r">
                                        <button type="button" className="lj-index-btn" aria-expanded={indexOpen} aria-controls="lj-index" onClick={() => setIndexOpen((v) => !v)}>
                                            Index <span aria-hidden="true">{indexOpen ? "−" : "+"}</span>
                                        </button>
                                        <ThemeToggle />
                                    </span>
                                </nav>
                                <i className="lj-plus" aria-hidden="true" />
                            </header>

                            {total > 0 ? (
                                <div className="lj-archive">
                                    <div className="lj-rail" aria-hidden="true">
                                        <div className="lj-rail-fx"><i className="lj-noise lj-noise-a" style={NOISE_A} /><i className="lj-noise lj-noise-b" style={NOISE_B} /></div>
                                    </div>
                                    <div className="lj-guides" aria-hidden="true"><i /><i /><i /></div>
                                    <div ref={wireHRef} className="lj-wire lj-wire-h" aria-hidden="true" />
                                    <div ref={wireVRef} className="lj-wire lj-wire-v" aria-hidden="true" />
                                    <ol className="lj-list">
                                        {posts.map((p, i) => {
                                            const firstOfMonth = i === 0 || months[i - 1] !== months[i]
                                            return (
                                                <li key={p.id} className="lj-slot" data-lj-slot={i} data-picked={picked === i ? "1" : undefined}>
                                                    {firstOfMonth && months[i] && (
                                                        <p className="lj-month"><span className="lj-mk" aria-hidden="true" />{months[i]}</p>
                                                    )}
                                                    <a className="lj-hit" href={`${basePath}/${p.slug}`} onPointerDown={(e) => { pointerAt.current = e.timeStamp }} onClick={(e) => onCardClick(e, i)} onFocus={(e) => onFocusCard(i, e.timeStamp)}>
                                                        <CardPlane post={p} fallback={fallbackArt[p.slug]} browse defer={i >= EAGER} />
                                                        <Caption post={p} n={total - i} />
                                                    </a>
                                                </li>
                                            )
                                        })}
                                    </ol>
                                </div>
                            ) : (
                                <p className="lj-empty">No articles yet. 記事が公開されると、ここに並びます。</p>
                            )}
                        </div>
                        <div className="lj-foot">{children}</div>
                    </div>
                </div>
                <div ref={veilRef} className="lj-veil" onClick={close} aria-hidden="true" />
                <div ref={frontRef} className="lj-front" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
                    {pickedPost && picked != null && (
                        <div role="dialog" aria-modal="true" aria-labelledby="lj-f-title" className="lj-front-in" onClick={(e) => { if (e.target === e.currentTarget) close() }}>
                            <CardPlane post={pickedPost} fallback={fallbackArt[pickedPost.slug]} under={pickedUnder}>
                                {/* The whole picture opens the article (Azuma 2026-12-20); the dark around it closes. */}
                                <a className="lj-front-link" href={`${basePath}/${pickedPost.slug}`} onClick={transition.leaving} data-lj-link aria-label={`${pickedPost.title} を読む`} />
                                {coming && <span className="lj-wait" role="status"><i aria-hidden="true" /><b lang="en">Loading</b></span>}
                                <button type="button" className="lj-close" aria-label="Close" data-lj-ui data-lj-close onClick={close}>
                                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" fill="none" /></svg>
                                </button>
                            </CardPlane>
                            <Caption post={pickedPost} n={total - picked} />
                            <a className="lj-fcap" href={`${basePath}/${pickedPost.slug}`} onClick={transition.leaving}>
                                <p className="lj-f-meta" data-lj-link><span className="lj-sq" aria-hidden="true" />{String(total - picked).padStart(3, "0")} / {formatDate(pickedPost.publishedAt)}</p>
                                <h2 className="lj-f-title" id="lj-f-title" data-lj-link>{pickedPost.title}</h2>
                                {pickedPost.description && <p className="lj-f-desc" data-lj-link>{pickedPost.description}</p>}
                            </a>
                        </div>
                    )}
                </div>
            </div>
            <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
                <DuoFilter id="lj-duo-l" duo={DUO_L} />
                <DuoFilter id="lj-duo-d" duo={DUO_D} />
            </svg>
            {indexOpen && <IndexPanel posts={posts} basePath={basePath} tags={tags} activeTag={activeTag} onClose={() => setIndexOpen(false)} />}
        </div>
    )
}

function DuoFilter({ id, duo }: { id: string; duo: Duo }) {
    return (
        <filter id={id} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
                <feFuncR type="table" tableValues={tableValues(duo, 0)} />
                <feFuncG type="table" tableValues={tableValues(duo, 1)} />
                <feFuncB type="table" tableValues={tableValues(duo, 2)} />
            </feComponentTransfer>
        </filter>
    )
}

/* ---------- the picture plane (grid, crosses, duotone art) ---------- */
type Under = { src: string; baked: boolean }

/** Storage pictures are fetched in CORS mode everywhere (stack, prefetch, opened card), so a picture
 *  already loaded for one is taken from the cache by the others instead of downloaded again. */
const corsOk = (url: string) => canReadPixels(url, process.env.NEXT_PUBLIC_SERVER_URL || "https://noe-shiftica.com")

function CardPlane({ post, fallback, browse, defer, under, children }: { post: JournalPost; fallback?: string; browse?: boolean; defer?: boolean; under?: Under | null; children?: React.ReactNode }) {
    const img = pickImage(post, !browse)
    // The stack's pictures get the duotone baked in (useBakedArt), which needs CORS-readable pixels.
    const bakeable = browse && img && corsOk(img.url)
    const hi = browse && img ? pickImage(post, true) : null
    const art = img ? (
        browse ? (
            <img src={defer ? undefined : img.url} data-lj-defer={defer ? img.url : undefined} alt="" decoding="async" className="lj-photo"
                crossOrigin={bakeable ? "anonymous" : undefined} data-lj-bake={bakeable ? "" : undefined}
                data-lj-hi={hi && hi.url !== img.url ? hi.url : undefined} />
        ) : <FrontArt url={img.url} under={under} />
    ) : fallback ? <img src={fallback} alt="" loading={browse ? "lazy" : "eager"} decoding="async" className="lj-poster" /> : null
    return (
        <div className="lj-card" style={browse ? { transform: cardBrowseCss() } : undefined}>
            <div className="lj-art">{art}</div>
            <i className="lj-x lj-x1" aria-hidden="true" /><i className="lj-x lj-x2" aria-hidden="true" /><i className="lj-x lj-x3" aria-hidden="true" />
            {children}
        </div>
    )
}

/* ---------- the upright caption beside a stack card ---------- */
function Caption({ post, n }: { post: JournalPost; n: number }) {
    return (
        <span className="lj-cap">
            <span className="lj-cap-title"><b>{String(n).padStart(3, "0")}</b> {post.title}</span>
            {post.description && <span className="lj-cap-desc">{post.description}</span>}
        </span>
    )
}

/* ---------- INDEX: flat navigation (searchable tags with counts, all posts) ---------- */
function IndexPanel({ posts, basePath, tags, activeTag, onClose }: {
    posts: JournalPost[]; basePath: string; tags: { name: string; count: number }[]; activeTag?: string; onClose: () => void
}) {
    const [q, setQ] = useState("")
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        const prev = document.activeElement as HTMLElement | null
        ref.current?.querySelector<HTMLInputElement>("input")?.focus()
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
        window.addEventListener("keydown", onKey)
        return () => { window.removeEventListener("keydown", onKey); prev?.focus({ preventScroll: true }) }
    }, [onClose])
    const needle = q.trim().toLowerCase()
    const isDate = (t: string) => /^\d{4}年\d{1,2}月$/.test(t) || /^\d{4}[-/.]\d{1,2}$/.test(t)
    const shown = tags.filter((t) => !needle || t.name.toLowerCase().includes(needle))
    const topics = shown.filter((t) => !isDate(t.name))
    const dates = shown.filter((t) => isDate(t.name))
    const list = needle ? posts.filter((p) => p.title.toLowerCase().includes(needle)) : posts
    const activeKey = activeTag?.toLowerCase()
    return (
        <div className="lj-index" id="lj-index" ref={ref} role="dialog" aria-modal="true" aria-label="Index" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
            <div className="lj-index-in">
                <div className="lj-index-top">
                    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tags and titles" aria-label="Search tags and titles" />
                    <button type="button" onClick={onClose} className="lj-index-x" aria-label="Close index">×</button>
                </div>
                <section>
                    <h2>Tags <span>{String(tags.length).padStart(2, "0")}</span></h2>
                    <p className="lj-chips">
                        <a href={basePath} aria-current={activeKey ? undefined : "page"}>All</a>
                        {topics.map((t) => (
                            <a key={t.name} href={`${basePath}/tag/${encodeURIComponent(t.name)}`} aria-current={t.name.toLowerCase() === activeKey ? "page" : undefined}>
                                {t.name}<small>{t.count}</small>
                            </a>
                        ))}
                    </p>
                    {dates.length > 0 && (
                        <p className="lj-chips lj-chips-date">
                            {dates.map((t) => (
                                <a key={t.name} href={`${basePath}/tag/${encodeURIComponent(t.name)}`} aria-current={t.name.toLowerCase() === activeKey ? "page" : undefined}>{t.name}<small>{t.count}</small></a>
                            ))}
                        </p>
                    )}
                </section>
                <section>
                    <h2>Articles <span>{String(list.length).padStart(2, "0")}</span></h2>
                    <ol className="lj-flat">
                        {list.map((p) => (
                            <li key={p.id}><a href={`${basePath}/${p.slug}`}><time>{formatDate(p.publishedAt)}</time>{p.title}</a></li>
                        ))}
                    </ol>
                </section>
            </div>
        </div>
    )
}

/**
 * The opened card's picture: the stack card's own picture underneath from the first frame (so the
 * card never stands up empty), and the sharp one fading in over it once it is loaded and decoded
 * (Azuma 2026-12-20). Only the top one fades: two opposite fades would dim the card half-way.
 */
function FrontArt({ url, under }: { url: string; under?: Under | null }) {
    const [ready, setReady] = useState(false)
    const ref = useRef<HTMLImageElement>(null)
    const done = useCallback(() => {
        const im = ref.current
        if (!im) return
        ;(im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => setReady(true))
    }, [])
    useEffect(() => {
        const im = ref.current
        if (im?.complete && im.naturalWidth > 0) done()
    }, [done])
    return (
        <>
            {under && under.src !== url && <img src={under.src} alt="" className="lj-photo" data-baked={under.baked ? "" : undefined} />}
            <img ref={ref} src={url} alt="" decoding="async" onLoad={done} crossOrigin={corsOk(url) ? "anonymous" : undefined}
                className={under && under.src !== url ? "lj-photo lj-hi" : "lj-photo"} data-ready={ready ? "" : undefined} />
        </>
    )
}
