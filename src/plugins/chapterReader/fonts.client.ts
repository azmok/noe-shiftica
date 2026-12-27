// Noto Sans JP for the article page, as in Editorial Studio (Azuma 2026-12-21: "Noto Sans JP を記事だけ").
// Not next/font/google: that fetches from Google at build time and has broken the production build
// (see app/(frontend)/homeFonts.ts). Not in the first paint either: its ~120 unicode-range chunks made
// the first layout of Japanese text take seconds on phones (app/(frontend)/layout.tsx). So the page first
// shows in the device's font; after mount this adds Google Fonts' stylesheet, loads the chunks the
// article's own characters need, and only then switches the reader over (.cr-jp in reader.css) in one go.

import { articleSettled } from "../cardTransition/reading"

const SHEET_ID = "noe-jp-font"
const SHEET_URL = "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700;900&display=swap"
const WEIGHTS = [400, 500, 700, 900]
const GIVE_UP_MS = 6000

function sheet(): Promise<void> {
    let link = document.getElementById(SHEET_ID) as HTMLLinkElement | null
    if (link?.dataset.loaded === "1") return Promise.resolve()
    if (!link) {
        for (const href of ["https://fonts.googleapis.com", "https://fonts.gstatic.com"]) {
            const pc = document.createElement("link")
            pc.rel = "preconnect"
            pc.href = href
            if (href.includes("gstatic")) pc.crossOrigin = "anonymous"
            document.head.appendChild(pc)
        }
        link = document.createElement("link")
        link.id = SHEET_ID
        link.rel = "stylesheet"
        link.href = SHEET_URL
        document.head.appendChild(link)
    }
    const el = link
    return new Promise((resolve, reject) => {
        el.addEventListener("load", () => {
            el.dataset.loaded = "1"
            resolve()
        }, { once: true })
        el.addEventListener("error", () => reject(new Error("font sheet")), { once: true })
    })
}

/** Starts loading Noto Sans JP and adds .cr-jp to the reader when it is ready. Returns a cleanup. */
export function loadJapaneseFont(root: HTMLElement): () => void {
    if (root.classList.contains("cr-jp")) return () => {}
    let done = false
    const on = () => {
        if (done) return
        done = true
        root.classList.add("cr-jp")
    }
    // The characters on this page (deduplicated): only their chunks are fetched.
    const chars = Array.from(new Set(Array.from(root.textContent ?? ""))).join("") || "あ"
    const link = document.getElementById(SHEET_ID)
    if (link?.dataset.loaded === "1" && WEIGHTS.every((w) => document.fonts.check(`${w} 16px "Noto Sans JP"`, chars))) {
        on() // an earlier article brought them all: no change of type later
        return () => {}
    }
    let giveUp = 0
    // Every chunk that arrives lays the page out again: not while a card is turning into this article.
    articleSettled()
        .then(() => {
            if (done) return
            giveUp = window.setTimeout(on, GIVE_UP_MS)
            return sheet()
        })
        .then(() => done ? undefined : Promise.allSettled(WEIGHTS.map((w) => document.fonts.load(`${w} 16px "Noto Sans JP"`, chars))))
        .then(on, on)
        .finally(() => window.clearTimeout(giveUp))
    return () => {
        done = true
        window.clearTimeout(giveUp)
    }
}
