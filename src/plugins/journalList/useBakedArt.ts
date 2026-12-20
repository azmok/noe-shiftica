"use client"
import { useEffect, type RefObject } from "react"
import type { Duo } from "@/plugins/chapterReader/duotone"
import { duoFromLuma, lumaOf } from "./duoBake"

/** Longest side of a baked picture: a stack card is at most ~420 CSS px wide and seen tilted. */
const MAX = 720

/**
 * Swaps each stack picture (`img[data-lj-bake]`, loaded with crossOrigin) for a smaller copy with
 * the duotone baked into its pixels, one at a time in idle moments, so the moving cards carry no
 * CSS filter (WebKit runs SVG filters on the CPU). It draws the picture already on screen, so
 * nothing is downloaded twice. Until a copy is ready, and if one cannot be made, the picture keeps
 * the CSS filter, which looks the same. A theme switch re-bakes from the kept luminance.
 */
export function useBakedArt(scope: RefObject<HTMLElement | null>, duo: { light: Duo; dark: Duo }) {
    useEffect(() => {
        const root = scope.current
        if (!root || typeof document === "undefined") return
        const html = document.documentElement
        const themeOf = () => (html.dataset.theme === "light" ? "light" : "dark") as "light" | "dark"
        type Kept = { luma: Uint8Array; w: number; h: number; urls: Partial<Record<"light" | "dark", string>> }
        const kept = new Map<HTMLImageElement, Kept>()
        const queue: HTMLImageElement[] = []
        let busy = false
        let dead = false

        const idle = (fn: () => void) => {
            if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 1500 })
            else setTimeout(fn, 60) // Safari before 18.x has no requestIdleCallback
        }
        const show = (img: HTMLImageElement, url: string) => {
            img.src = url
            img.setAttribute("data-baked", "")
        }
        const paint = async (k: Kept, theme: "light" | "dark") => {
            if (k.urls[theme]) return k.urls[theme]!
            const c = document.createElement("canvas")
            c.width = k.w
            c.height = k.h
            const ctx = c.getContext("2d")
            if (!ctx) throw new Error("no canvas")
            const out = ctx.createImageData(k.w, k.h)
            duoFromLuma(k.luma, duo[theme], out.data)
            ctx.putImageData(out, 0, 0)
            const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.9))
            if (!blob) throw new Error("no blob")
            return (k.urls[theme] = URL.createObjectURL(blob))
        }
        const bake = async (img: HTMLImageElement) => {
            if (dead || !img.isConnected || img.hasAttribute("data-lj-nobake")) return
            let k = kept.get(img)
            if (!k) {
                const s = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight))
                const w = Math.max(1, Math.round(img.naturalWidth * s))
                const h = Math.max(1, Math.round(img.naturalHeight * s))
                const c = document.createElement("canvas")
                c.width = w
                c.height = h
                const ctx = c.getContext("2d", { willReadFrequently: true })
                if (!ctx) throw new Error("no canvas")
                ctx.drawImage(img, 0, 0, w, h)
                k = { luma: lumaOf(ctx.getImageData(0, 0, w, h).data), w, h, urls: {} } // throws if the picture is tainted
                kept.set(img, k)
            }
            const theme = themeOf()
            const url = await paint(k, theme)
            if (!dead && img.isConnected && themeOf() === theme) show(img, url)
        }
        const pump = () => {
            if (busy || dead) return
            const img = queue.shift()
            if (!img) return
            busy = true
            idle(() => {
                bake(img)
                    .catch(() => img.setAttribute("data-lj-nobake", "")) // keep the CSS filter
                    .finally(() => { busy = false; pump() })
            })
        }
        const enqueue = (img: HTMLImageElement) => {
            if (!queue.includes(img)) queue.push(img)
            pump()
        }
        const imgs = Array.from(root.querySelectorAll<HTMLImageElement>("img[data-lj-bake]"))
        const onLoad = (e: Event) => {
            const img = e.currentTarget as HTMLImageElement
            if (!img.hasAttribute("data-baked")) enqueue(img)
        }
        for (const img of imgs) {
            if (img.complete && img.naturalWidth) enqueue(img)
            else img.addEventListener("load", onLoad, { once: true })
        }

        // Theme switch: the copy for the new theme (made at once from the kept luminance).
        const mo = new MutationObserver(() => kept.forEach((_k, img) => { img.removeAttribute("data-baked"); enqueue(img) }))
        mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] })

        return () => {
            dead = true
            mo.disconnect()
            queue.length = 0
            for (const img of imgs) img.removeEventListener("load", onLoad)
            kept.forEach((k) => Object.values(k.urls).forEach((u) => u && URL.revokeObjectURL(u)))
        }
    }, [scope, duo])
}
