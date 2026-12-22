// "This page is on screen now", from a page the journal wave can end on to the wave itself. The list
// says so here instead of importing the wave (and its lens) into its own bundle.

type Arrive = (path: string, el: HTMLElement) => () => void
let sink: Arrive | null = null

/** The journal wave listens (once it is loaded). */
export function onArrival(f: Arrive) {
    sink = f
}

/** Call in a layout effect, before the first paint. Returns the clean-up. */
export function arrived(path: string, el: HTMLElement): () => void {
    return sink?.(path, el) ?? (() => {})
}
