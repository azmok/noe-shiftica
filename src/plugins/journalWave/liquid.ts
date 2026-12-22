/// <reference types="next/image-types/global" />
import lightUrl from "./plates/light.webp"
import nightUrl from "./plates/night.webp"
import inkUrl from "./plates/ink.webp"
import { fragment, vertex } from "./liquidShader"

const SAMPLERS = ["lightPlate", "nightPlate", "inkPlate", "glyph", "oldPage", "newPage"] as const
const PLATES = [lightUrl, nightUrl, inkUrl].map((x) => (typeof x === "string" ? (x as string) : x.src))
/** The page is fully behind the lens from here: the still under the canvas can go. */
const STILL_UNTIL = 2200
/** The canvas covers all of the screen until here; then the real page shows through (the shader's `clean`). */
export const CLEAR_AT = 2990
/** Where on the next link's rule the drop sits (right of the middle, as in the study). */
export const DROP_AT = 0.8
/** Pixel budgets of the lens: full, after two slow frames, after five. */
const BUDGET = [900000, 350000, 130000]

function surface(w: number, h: number) {
    const canvas = document.createElement("canvas")
    canvas.width = w
    canvas.height = h
    return canvas.getContext("2d")!
}

type Pen = CanvasRenderingContext2D
const visible = (s: CSSStyleDeclaration) => s.visibility === "visible" && s.opacity !== "0"

// Fills, hairlines and the rules drawn as inset shadows: without them the frames of the tags and
// buttons would blink out the moment the still takes over from the page.
function box(c: Pen, s: CSSStyleDeclaration, r: DOMRect) {
    if (!/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor)) {
        c.fillStyle = s.backgroundColor
        c.fillRect(r.left, r.top, r.width, r.height)
    }
    const rule = /^(rgba?\([^)]*\)) 0px (\d+(?:\.\d+)?)px 0px 0px inset$/.exec(s.boxShadow)
    if (rule) {
        c.fillStyle = rule[1]
        c.fillRect(r.left, r.top, r.width, Number(rule[2]))
    }
    const side = (style: string, color: string, size: string, x: number, y: number, w: number, h: number) => {
        if (style !== "solid" || !parseFloat(size)) return
        c.fillStyle = color
        c.fillRect(x, y, w, h)
    }
    const [t, e, b, l] = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(parseFloat)
    side(s.borderTopStyle, s.borderTopColor, s.borderTopWidth, r.left, r.top, r.width, t)
    side(s.borderBottomStyle, s.borderBottomColor, s.borderBottomWidth, r.left, r.bottom - b, r.width, b)
    side(s.borderLeftStyle, s.borderLeftColor, s.borderLeftWidth, r.left, r.top, l, r.height)
    side(s.borderRightStyle, s.borderRightColor, s.borderRightWidth, r.right - e, r.top, e, r.height)
}

// Only pictures whose pixels may be read (this site's own image route, CORS, inline): anything else could taint the canvas, and a
// tainted canvas cannot become a texture.
function picture(c: Pen, s: CSSStyleDeclaration, r: DOMRect, img: HTMLImageElement) {
    const own = img.crossOrigin === "anonymous" || /^(blob|data):/.test(img.currentSrc) || img.currentSrc.startsWith(location.origin + "/_next/image")
    if (!img.complete || !img.naturalWidth || !own) return
    const fit = s.objectFit === "cover" ? Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight) : 0
    const w = fit ? r.width / fit : img.naturalWidth,
        h = fit ? r.height / fit : img.naturalHeight
    c.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, r.left, r.top, r.width, r.height)
}

// A card lying in space (the list's): its three corners, measured with throwaway points, place its
// picture. Its box alone would be a big upright rectangle.
function tilted(c: Pen, el: HTMLElement) {
    const w = el.offsetWidth,
        h = el.offsetHeight
    if (!w || !h) return
    const [o, a, b] = [[0, 0], [w, 0], [0, h]].map(([x, y]) => {
        const point = el.ownerDocument.createElement("i")
        point.style.cssText = `position:absolute;width:0;height:0;left:${x}px;top:${y}px`
        el.append(point)
        const r = point.getBoundingClientRect()
        point.remove()
        return r
    })
    c.save()
    c.transform((a.left - o.left) / w, (a.top - o.top) / w, (b.left - o.left) / h, (b.top - o.top) / h, o.left, o.top)
    c.fillStyle = getComputedStyle(el).backgroundColor
    c.fillRect(0, 0, w, h)
    for (const img of el.querySelectorAll("img")) {
        const frame = img.parentElement!
        const at = frame === el ? { x: 0, y: 0 } : { x: frame.offsetLeft, y: frame.offsetTop }
        picture(c, getComputedStyle(img), new DOMRect(at.x, at.y, img.offsetWidth, img.offsetHeight), img)
    }
    c.restore()
}

// What is on screen, from live measurements. Range handles line breaks, ruby and mixed font sizes
// without reflowing a copy of the document. Pinned bars are painted last, as on the page.
function capture(root: HTMLElement, w: number, h: number, dark: boolean) {
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h)))
    const c = surface(Math.round(w * scale), Math.round(h * scale))
    c.scale(scale, scale)
    c.fillStyle = dark ? "black" : "white"
    c.fillRect(0, 0, w, h)
    const range = new Range()
    const pinned: Element[] = []
    const letters = (node: Text, s: CSSStyleDeclaration) => {
        c.font = [s.fontStyle, s.fontWeight, s.fontSize, s.fontFamily].join(" ")
        c.fillStyle = s.color
        const rise = c.measureText("x").fontBoundingBoxAscent
        let offset = 0
        for (const letter of node.data) {
            range.setStart(node, offset)
            offset += letter.length
            range.setEnd(node, offset)
            const at = range.getBoundingClientRect()
            if (at.width && at.bottom > 0 && at.top < h) c.fillText(letter, at.left, at.top + rise)
        }
    }
    const paint = (el: Element, top = false) => {
        if (el.matches("script,style,noscript,svg,iframe,video,.jw-overlay")) return
        const s = getComputedStyle(el)
        if (s.display === "none" || s.opacity === "0") return
        // Drawn through a mask (the list's grain): as a plain box it would be a solid bar.
        if (s.maskImage && s.maskImage !== "none") return
        if (!top && (s.position === "fixed" || s.position === "sticky")) {
            pinned.push(el)
            return
        }
        const r = el.getBoundingClientRect()
        const seen = r.width > 0 && r.bottom > 0 && r.top < h
        // Off-screen blocks are skipped whole, so a long article costs no more than a short one.
        if (!seen && r.height > 0) return
        if (seen && visible(s) && s.transform.startsWith("matrix3d")) return tilted(c, el as HTMLElement)
        if (seen && visible(s)) {
            if (el.localName === "img") picture(c, s, r, el as HTMLImageElement)
            else box(c, s, r)
        }
        for (const child of el.childNodes) {
            // nodeType, not instanceof: the list can be the page around this frame.
            if (child.nodeType === 1) paint(child as Element)
            else if (child.nodeType === 3 && (child as Text).data.trim() && seen && visible(s)) letters(child as Text, s)
        }
    }
    paint(root)
    for (let i = 0; i < pinned.length; i++) paint(pinned[i], true)
    return c.canvas
}

type Kit = { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; program: WebGLProgram; textures: WebGLTexture[]; dead: boolean }
let spare: Kit | null = null

function upload(kit: Kit, name: (typeof SAMPLERS)[number], source: TexImageSource) {
    const { gl } = kit
    const i = SAMPLERS.indexOf(name)
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, kit.textures[i])
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
}

function destroy(kit: Kit) {
    if (kit.dead) return
    kit.dead = true
    kit.textures.forEach((tex) => kit.gl.deleteTexture(tex))
    kit.gl.deleteProgram(kit.program)
    kit.gl.getExtension("WEBGL_lose_context")?.loseContext()
    kit.canvas.width = 0
}

// Context, program and textures. The browser may compile on another thread, so nothing here asks
// for the result; liquid() checks it. The marble and ink plates arrive when they arrive: until
// then (or if they never do) one flat pixel stands in, and the lens still plays to the end.
function build(): Kit | null {
    const canvas = document.createElement("canvas")
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false })
    if (!gl) return null
    const program = gl.createProgram()!
    for (const [type, code] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
        const s = gl.createShader(type)!
        gl.shaderSource(s, code)
        gl.compileShader(s)
        gl.attachShader(program, s)
        gl.deleteShader(s)
    }
    gl.linkProgram(program)
    const textures = SAMPLERS.map((name, i) => {
        const tex = gl.createTexture()!
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
        const flat = name === "lightPlate" ? [255, 255, 255, 255] : [0, 0, 0, name === "glyph" ? 0 : 255]
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(flat))
        return tex
    })
    const kit: Kit = { canvas, gl, program, textures, dead: false }
    PLATES.forEach((url, i) => {
        const image = new Image()
        image.src = url
        image
            .decode()
            .then(() => {
                if (!kit.dead) upload(kit, SAMPLERS[i], image)
            })
            .catch(() => {})
    })
    return kit
}

/** Near the end of an article: get the lens ready in idle time, so the swipe itself never waits. */
export function prepare() {
    const make = () => {
        try {
            spare ??= build()
        } catch {
            /* no lens: the link still works */
        }
    }
    if (typeof requestIdleCallback === "function") {
        const id = requestIdleCallback(make, { timeout: 1500 })
        return () => {
            cancelIdleCallback(id)
            release()
        }
    }
    const id = setTimeout(make, 200)
    return () => {
        clearTimeout(id)
        release()
    }
}

function release() {
    if (spare) destroy(spare)
    spare = null
}

// Each digit fills its own third of the plane, heavy and close, as in the study. When the published
// number is unknown the label is the start of the title: that is fitted as one run.
function glyphs(label: string) {
    const c = surface(1536, 768)
    c.font = "bold 420px Arial,sans-serif"
    const parts = /^\d{1,4}$/.test(label) ? [...label] : [label]
    const cell = 1536 / parts.length
    parts.forEach((part, i) => {
        c.save()
        c.translate(i * cell, 0)
        if (part === "1") {
            c.scale(cell / 512, 1)
            c.beginPath()
            for (const [x, y] of [[50, 128], [258, 14], [410, 14], [410, 754], [200, 754], [200, 245], [50, 315]]) c.lineTo(x, y)
            c.fill()
        } else {
            const m = c.measureText(part)
            c.translate(39, 44)
            c.scale((cell - 78) / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), 680 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))
            c.lineWidth = 19
            c.lineJoin = "round"
            c.strokeText(part, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
            c.fillText(part, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
        }
        c.restore()
    })
    return c.canvas
}

export function liquid(source: HTMLElement, number: string, x: number, y: number, from = "") {
    const w = document.documentElement.clientWidth,
        h = innerHeight
    const dark = document.documentElement.dataset.theme !== "light"
    if (spare?.gl.isContextLost()) release()
    const kit = spare ?? build()
    spare = null
    if (!kit) return null
    const { canvas, gl, program } = kit
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        destroy(kit)
        return null
    }
    gl.useProgram(program)
    const uniform = (key: string) => gl.getUniformLocation(program, key)
    SAMPLERS.forEach((name, i) => gl.uniform1i(uniform(name), i))
    const still = capture(source, w, h, dark)
    still.className = "jw-still"
    upload(kit, "oldPage", still)
    upload(kit, "glyph", glyphs(number))
    gl.uniform1f(uniform("theme"), Number(dark))
    gl.uniform1f(uniform("aspect"), w / h)
    gl.uniform2f(uniform("origin"), x / w, y / h)
    const caption = document.createElement("div")
    caption.className = "jw-caption"
    caption.textContent = "Journal / NOE SHIFTICA"
    const pair = document.createElement("span")
    pair.textContent = from ? from + " → " + number : number
    caption.append(pair)
    const time = uniform("t"),
        flow = uniform("flow")
    canvas.className = "jw-lens"
    function resize(limit: number) {
        const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(limit / (w * h)))
        canvas.width = Math.round(w * scale)
        canvas.height = Math.round(h * scale)
        gl.viewport(0, 0, canvas.width, canvas.height)
    }
    resize(BUDGET[0])
    return {
        still,
        canvas,
        caption,
        destination: (el: HTMLElement) => upload(kit, "newPage", capture(el, w, h, dark)),
        /** ms: the journey's clock (holds on a slow route). fluid: real elapsed time, never holds. */
        draw(ms: number, fluid = ms) {
            still.style.display = ms < STILL_UNTIL ? "" : "none"
            caption.style.opacity = String(Math.max(0, Math.min(1, (ms - 1640) / 520, (3380 - ms) / 390)))
            gl.uniform1f(time, ms / 1000)
            gl.uniform1f(flow, fluid / 1000)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
        reduce: (low = false) => resize(BUDGET[low ? 2 : 1]),
        dispose() {
            destroy(kit)
            still.width = 0
        },
    }
}

export const DURATION = 4500
const HOLD = 2780

export function liquidTime(elapsed: number, ready: number | null, duration: 4500 | 3600 = DURATION) {
    const scale = DURATION / duration
    return Math.min(
        DURATION,
        Math.min(HOLD, (ready ?? elapsed) * scale) + (ready === null ? 0 : (elapsed - ready) * scale),
    )
}
