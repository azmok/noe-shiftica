// The article list's smooth scroll (Layered Journal: eased glide, one card per scroll) can be
// switched off from the site menu, to compare it with the browser's own scrolling (Azuma
// 2026-12-20, an experiment). The list offers the switch while it is on the page; the menu shows it
// only then. The choice is kept per browser. Shared so neither plugin imports the other.

export const SMOOTH_SCROLL_KEY = "noe.smoothScroll"
export const SMOOTH_SCROLL_EVENT = "noe:smooth-scroll"

let offered = 0

const changed = () => {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(SMOOTH_SCROLL_EVENT))
}

/** On unless switched off in this browser. */
export function smoothScrollOn(): boolean {
    try {
        return localStorage.getItem(SMOOTH_SCROLL_KEY) !== "off"
    } catch {
        return true
    }
}

export function setSmoothScroll(on: boolean) {
    try {
        if (on) localStorage.removeItem(SMOOTH_SCROLL_KEY)
        else localStorage.setItem(SMOOTH_SCROLL_KEY, "off")
    } catch {
        // storage blocked: nothing to keep
    }
    changed()
}

/** The list calls this while mounted; the returned function withdraws the offer. */
export function offerSmoothScroll(): () => void {
    offered++
    changed()
    let done = false
    return () => {
        if (done) return
        done = true
        offered--
        changed()
    }
}

export function smoothScrollOffered(): boolean {
    return offered > 0
}

/** For useSyncExternalStore: the switch, the offer, and another tab's choice. */
export function subscribeSmoothScroll(cb: () => void): () => void {
    const onStorage = (e: StorageEvent) => { if (e.key === SMOOTH_SCROLL_KEY) cb() }
    window.addEventListener(SMOOTH_SCROLL_EVENT, cb)
    window.addEventListener("storage", onStorage)
    return () => {
        window.removeEventListener(SMOOTH_SCROLL_EVENT, cb)
        window.removeEventListener("storage", onStorage)
    }
}
