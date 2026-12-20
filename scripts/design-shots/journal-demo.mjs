// Runnable Layered Journal demo (one self-contained HTML) + motion frames on PC / iPad / iPhone × light / dark.
// Usage (from the noe-shiftica root):
//   node scripts/design-shots/journal-demo.mjs [outDir] [--poster-kit ../design-catalog] [--no-shots] [--video]
// Data: the public API (published posts / tech-posts). Posts without a picture get Poster Kit art
// (design-catalog plugins/poster-kit, run in Node) when the design-catalog checkout is given / found.
import { createRequire } from "module"
import fs from "fs"
import path from "path"
import vm from "vm"
import { fileURLToPath } from "url"

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "../..")
const args = process.argv.slice(2)
const flag = (f) => args.includes(f)
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined }
const OUT = path.resolve(args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1] === "--poster-kit")) || "/tmp/lj-demo")
const PK = path.resolve(opt("--poster-kit") || path.join(ROOT, "../design-catalog"))
fs.mkdirSync(OUT, { recursive: true })

const SITE = "https://noe-shiftica.com"
const SEL = ["title", "slug", "publishedAt", "description", "heroImage", "coverImage", "customMetaData"].map((k) => `select%5B${k}%5D=true`).join("&")
const get = async (c) => (await (await fetch(`${SITE}/api/${c}?where%5B_status%5D%5Bequals%5D=published&depth=1&limit=200&sort=-publishedAt&${SEL}`)).json()).docs
// Keep only what the list reads (smaller file, nothing private).
const slim = (d) => ({ id: d.id, title: d.title, slug: d.slug, publishedAt: d.publishedAt, description: d.description ?? null,
  customMetaData: { tags: d.customMetaData?.tags ?? [] },
  heroImage: d.heroImage && typeof d.heroImage === "object" ? { url: d.heroImage.url, sizes: { medium: { url: d.heroImage.sizes?.medium?.url }, large: { url: d.heroImage.sizes?.large?.url } } } : null,
  coverImage: d.coverImage && typeof d.coverImage === "object" ? { url: d.coverImage.url, sizes: { medium: { url: d.coverImage.sizes?.medium?.url }, large: { url: d.coverImage.sizes?.large?.url } } } : null })
const posts = (await get("posts")).map(slim)
const tech = (await get("tech-posts")).map(slim)

// Poster Kit for posts without a picture.
const art = {}
const bare = [...posts, ...tech].filter((d) => !d.heroImage?.url && !d.coverImage?.url)
if (bare.length && fs.existsSync(path.join(PK, "plugins/poster-kit/poster.js"))) {
  vm.runInThisContext(fs.readFileSync(path.join(PK, "plugins/texture-kit/texture.js"), "utf8"))
  vm.runInThisContext(fs.readFileSync(path.join(PK, "plugins/poster-kit/poster.js"), "utf8"))
  const tok = { background: "#FBFAFF", foreground: "#111111", primary: "#37308E", secondary: "#F7D700", tertiary: "#FCEDA5", fourth: "#888CEB", muted: "#636363" }
  const types = ["swiss-arcs", "swiss-grid"]
  for (const [i, d] of bare.entries()) {
    const svg = await globalThis.PosterKit.render(types[i % types.length], tok, { bare: true, clear: false })
    art[d.slug] = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`
  }
  console.log(`poster-kit: ${bare.length} posts without a picture`)
} else if (bare.length) console.log(`poster-kit not found at ${PK}: ${bare.length} posts keep an empty plane`)

// Bundle the real component for the browser.
const pnpm = path.join(ROOT, "node_modules/.pnpm")
const esbuild = require(path.join(pnpm, fs.readdirSync(pnpm).filter((d) => /^esbuild@\d/.test(d)).sort().pop(), "node_modules/esbuild"))
const stub = (p) => path.join(HERE, "stubs", p)
await esbuild.build({
  entryPoints: [path.join(HERE, "demo-entry.tsx")], bundle: true, minify: true, jsx: "automatic", platform: "browser", format: "iife",
  outfile: path.join(OUT, "demo.js"), loader: { ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' },
  nodePaths: [path.join(ROOT, "node_modules")], logLevel: "error",
  plugins: [{ name: "stub", setup(b) {
    b.onResolve({ filter: /^next\/script$/ }, () => ({ path: stub("script.tsx") }))
    b.onResolve({ filter: /^next\/link$/ }, () => ({ path: stub("link.tsx") }))
    b.onResolve({ filter: /^\.\/fonts$/ }, (a) => a.importer.includes("journalList") ? { path: stub("jb-font.ts") } : undefined)
  } }],
})
const js = fs.readFileSync(path.join(OUT, "demo.js"), "utf8")
const P = (f) => fs.readFileSync(path.join(ROOT, "src/plugins", f), "utf8")
const font = fs.readFileSync(path.join(ROOT, "src/plugins/journalList/fonts/jetbrains-mono-latin-variable.woff2")).toString("base64")
const css = [
  `@font-face{font-family:"JetBrains Mono";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 800;font-display:block}`,
  P("siteTheme/theme.css"), P("journalList/layered-journal.css"),
  `body{margin:0}.demo-foot{padding:48px 20px 120px;text-align:center;font:500 12px/1.6 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;opacity:.55}
   .demo-switch{position:fixed;right:14px;bottom:14px;z-index:140;display:flex;border:1px solid currentColor;background:var(--paper,#fff);color:var(--ink,#111);font:600 12px/1 "JetBrains Mono",monospace}
   html[data-theme=light] .demo-switch{background:#F4F3FB;color:#111}html:not([data-theme=light]) .demo-switch{background:#0B0A18;color:#E3E3E3}
   .demo-switch button{appearance:none;border:0;background:none;color:inherit;font:inherit;letter-spacing:.08em;text-transform:uppercase;padding:10px 14px;cursor:pointer}
   .demo-switch button[aria-pressed=true]{background:#F7D700;color:#111}`,
].join("\n")
const data = JSON.stringify({ posts, tech, art, site: SITE }).replace(/</g, "\\u003c")
const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" }).slice(0, 16)
const html = `<!doctype html>
<html lang="ja" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Layered Journal demo — Noe Shiftica</title>
<!-- Made by Claude (クラやん), ${stamp} JST. Real component (src/plugins/journalList) on the public API data. -->
<style>${css}</style></head><body><div id="root"></div>
<script>window.__LJ__=${data}</script><script>${js}</script></body></html>`
const file = path.join(OUT, "layered-journal-demo-claude.html")
fs.writeFileSync(file, html)
console.log(`demo: ${file} (${(html.length / 1024).toFixed(0)} KB, ${posts.length} posts, ${tech.length} tech-posts)`)
if (flag("--no-shots")) process.exit(0)

// Motion frames: browse top / scrolled, selection 0 / 20 / 70 / 100 %, closing 50 %, closed.
const { chromium, devices } = require("playwright")
const devs = { pc: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }, ipad: devices["iPad Pro 11"], iphone: devices["iPhone 13"] }
const only = opt("--only")
const b = await chromium.launch()
const url = "file://" + file
const errors = []
for (const [dn, dev] of Object.entries(devs)) for (const theme of ["light", "dark"]) {
  if (only && !`${dn}-${theme}`.includes(only)) continue
  const ctx = await b.newContext({ ...dev })
  await ctx.addInitScript((t) => localStorage.setItem("noe-theme", t), theme)
  const p = await ctx.newPage()
  p.on("pageerror", (e) => errors.push(`${dn}-${theme}: ${e.message}`))
  await p.clock.install()
  await p.goto(url, { waitUntil: "load" })
  // Freeze time (clock.install lets it flow): every frame below is an exact point of the timeline.
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 1000))
  await p.clock.runFor(300)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForLoadState("networkidle").catch(() => {})
  const shot = (n) => p.screenshot({ path: path.join(OUT, `${dn}-${theme}-${n}.png`) })
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (ov > 0) errors.push(`${dn}-${theme}: horizontal overflow ${ov}px`)
  await shot("1-browse-top")
  // Scroll: one jump of the input, then the smoothed view catches up.
  const vh = dev.viewport.height
  await p.evaluate((y) => scrollTo(0, y), Math.round(vh * 0.95))
  await p.clock.runFor(120); await shot("2-scroll-easing")
  await p.clock.runFor(1500); await shot("3-scroll-settled")
  // Select the card nearest the reading line.
  const i = await p.evaluate(() => {
    const cards = [...document.querySelectorAll(".lj-slot .lj-card")]
    let best = 0, bd = 1e9
    cards.forEach((c, k) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - innerHeight * 0.45); if (d < bd) { bd = d; best = k } })
    return best
  })
  const box = await p.locator(".lj-slot .lj-card").nth(i).boundingBox()
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2) // a real hit on the projected plane
  await shot("4-select-000")
  await p.clock.runFor(170); await shot("5-select-020")
  await p.clock.runFor(425); await shot("6-select-070")
  await p.clock.runFor(600); await shot("7-select-100")
  const focus = await p.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.className)
  if (focus !== "Close") errors.push(`${dn}-${theme}: focus after open = ${focus}`)
  await p.keyboard.press("Escape")
  await p.clock.runFor(425); await shot("8-close-050")
  await p.clock.runFor(800); await shot("9-closed")
  const after = await p.evaluate(() => ({ dup: document.querySelectorAll(".lj-front .lj-card").length, y: scrollY, mode: document.querySelector(".lj")?.getAttribute("data-lj-mode") }))
  if (after.dup || after.mode) errors.push(`${dn}-${theme}: after close ${JSON.stringify(after)}`)
  await ctx.close()
}
// Real-time motion video (PC light): slow wheel down / up, fast wheel with a reversal, open / close
// (Escape and background click), an interrupted open (close at ~40 %).
if (flag("--video")) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: OUT, size: { width: 1280, height: 800 } } })
  await ctx.addInitScript(() => localStorage.setItem("noe-theme", "light"))
  const p = await ctx.newPage()
  await p.goto(url, { waitUntil: "networkidle" })
  await p.evaluate(() => document.fonts.ready)
  await p.mouse.move(640, 420); await p.waitForTimeout(700)
  for (let k = 0; k < 14; k++) { await p.mouse.wheel(0, 90); await p.waitForTimeout(110) }
  await p.waitForTimeout(900)
  for (let k = 0; k < 6; k++) { await p.mouse.wheel(0, -90); await p.waitForTimeout(110) }
  await p.waitForTimeout(900)
  for (let k = 0; k < 6; k++) { await p.mouse.wheel(0, 400); await p.waitForTimeout(40) }
  await p.mouse.wheel(0, -500); await p.waitForTimeout(1200)
  const pick = async () => {
    const i = await p.evaluate(() => { let best = 0, bd = 1e9; document.querySelectorAll(".lj-slot .lj-card").forEach((c, k) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - innerHeight * 0.45); if (d < bd) { bd = d; best = k } }); return best })
    const box = await p.locator(".lj-slot .lj-card").nth(i).boundingBox()
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  }
  await pick(); await p.waitForTimeout(2200); await p.keyboard.press("Escape"); await p.waitForTimeout(1500)
  for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(110) }
  await p.waitForTimeout(1000)
  await pick(); await p.waitForTimeout(2000); await p.mouse.click(30, 780); await p.waitForTimeout(1500)
  await pick(); await p.waitForTimeout(340); await p.keyboard.press("Escape"); await p.waitForTimeout(1500)
  const v = p.video(); await ctx.close()
  const webm = await v.path(); const dest = path.join(OUT, "layered-journal-motion-claude.webm"); fs.renameSync(webm, dest)
  console.log("video:", dest)
}
await b.close()
console.log(errors.length ? "ISSUES:\n" + errors.join("\n") : "frames: no errors")
