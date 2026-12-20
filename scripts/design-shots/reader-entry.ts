import { InPageReader } from "../../src/plugins/cardTransition/inPageReader"

// The list side for reader-wave-demo.mjs: this branch's in-page reader (cardTransition #122) over a
// blank stand-in list, with the real production article in its frame. No card: nothing to fly.
// Like the list: the frame starts loading when the card opens, the tap comes once it is ready.
type W = Window & { __reader?: InPageReader; __returned?: boolean; __open?: (href: string) => Promise<void> }
const w = window as W
w.__open = async (href: string) => {
    w.__reader?.dispose() // the list drops the old frame when its card closes
    w.__returned = false
    const r = new InPageReader(href, { parts: () => ({ pic: null, title: null }), returned: () => (w.__returned = true) })
    w.__reader = r
    await (r as unknown as { readyP: Promise<boolean> }).readyP
    await r.enter()
}
