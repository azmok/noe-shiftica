// Back / Forward, heard before Next's router hears of it.
//
// The router redraws the page inside its own popstate listener (React flushes that at once), and
// listeners on window run in the order they were added, capture or not. Code that comes with a page
// opened later was therefore too late: the page was already another one. This one listener is added
// with the site's layout, before the router's, and calls whoever signed up.

/** Returns true when it keeps the event for itself (it then stops it, too): nobody else is asked. */
type Handler = (e: PopStateEvent) => boolean | void

const first: Handler[] = []
const rest: Handler[] = []
let installed = false

export function installPopGate() {
    if (installed || typeof window === "undefined") return
    installed = true
    window.addEventListener("popstate", (e) => {
        for (const f of [...first, ...rest]) if (f(e) === true) return
    }, true)
}
installPopGate()

/** `lead`: asked before the others. Returns the clean-up. */
export function beforeRouter(f: Handler, lead = false): () => void {
    installPopGate()
    const list = lead ? first : rest
    list.push(f)
    return () => {
        const i = list.indexOf(f)
        if (i >= 0) list.splice(i, 1)
    }
}
