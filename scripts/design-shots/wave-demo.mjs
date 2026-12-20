// Journal wave (noe-shiftica #005) on the real production articles, with this branch's code.
// Usage (from the noe-shiftica root): node scripts/design-shots/wave-demo.mjs [outDir] [--video] [--only <filter>]
// Frames: rest · pull · dim · peak · handoff · settled, per size × theme, with the clock frozen
// (Playwright clock) so each frame is an exact point of the timeline. Checks run on every pass and
// failures are printed as "FAIL …". Not the real Next build: the route change is imitated (wave-entry.tsx).
import { createRequire } from "module"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "../..")
const args = process.argv.slice(2)
const OUT = path.resolve(args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--only") || "/tmp/wave-demo")
const VIDEO = args.includes("--video")
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null
fs.mkdirSync(OUT, { recursive: true })

const pnpm = path.join(ROOT, "node_modules/.pnpm")
const esbuildDir = fs.readdirSync(pnpm).filter((d) => /^esbuild@\d/.test(d)).sort().pop()
const esbuild = require(path.join(pnpm, esbuildDir, "node_modules/esbuild"))
const { chromium } = require("playwright")

const stub = (p) => path.join(HERE, "stubs", p)
const stubs = { "next/link": stub("link.tsx"), "next/navigation": stub("router.ts"), "@/plugins/chapterReader/fonts": stub("fonts.ts") }
await esbuild.build({
  entryPoints: [path.join(HERE, "wave-entry.tsx")], bundle: true, jsx: "automatic", platform: "browser", outfile: path.join(OUT, "wave.js"),
  loader: { ".css": "empty" }, nodePaths: [path.join(ROOT, "node_modules")], logLevel: "error", define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "stub", setup(b) { b.onResolve({ filter: /^(next\/link|next\/navigation|@\/plugins\/chapterReader\/fonts)$/ }, (a) => ({ path: stubs[a.path] })) } }],
})
const bundle = fs.readFileSync(path.join(OUT, "wave.js"), "utf8")
const P = (f) => fs.readFileSync(path.join(ROOT, "src/plugins", f), "utf8")
const font = fs.readFileSync(path.join(ROOT, "src/plugins/chapterReader/fonts/inter-tight-latin-variable.woff2")).toString("base64")
const css = [P("chapterReader/reader.css"), P("chapterReader/editorial.css"), P("siteTheme/theme.css"), P("journalWave/wave.css"),
  `@font-face{font-family:"Inter Tight";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:block}`].join("\n")

const SITE = "https://noe-shiftica.com"
const FROM = "/blog/failed-sage-never-gave-up" // 026
const TO = "/blog/fully-remote-not-cutting-corners" // 027 (newest)
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
const SIZES = { "390": { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, "820": { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
  "1180": { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true }, "1440": { viewport: { width: 1440, height: 900 } } }

// The journey plays at 1/PACE of the design timeline (wave.ts PACE): frame times below are real time.
const PACE = Number(fs.readFileSync(path.join(ROOT, "src/plugins/journalWave/wave.ts"), "utf8").match(/export const PACE = (\d+(?:\.\d+)?)/)[1])

let fails = 0
const check = (ok, what) => { if (!ok) { fails++; console.log("FAIL", what) } else console.log("ok  ", what) }

async function open(b, size, theme, { clock = true, video = false } = {}) {
  const ctx = await b.newContext({ ...SIZES[size], userAgent: UA, colorScheme: theme, ...(video ? { recordVideo: { dir: OUT, size: SIZES[size].viewport } } : {}) })
  await ctx.addInitScript((t) => { localStorage.setItem("cr-coach-seen-v1", "1"); localStorage.setItem("noe.navCoach", "done"); localStorage.setItem("noe-theme", t) }, theme)
  await ctx.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort())
  const p = await ctx.newPage()
  p.on("pageerror", (e) => console.log("pageerror", e.message))
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) console.log("console", m.text()) })
  if (clock) await p.clock.install()
  await p.goto(SITE + FROM, { waitUntil: "load" })
  // Freeze time: every frame below is an exact point of the timeline (runFor moves it).
  if (clock) await p.clock.pauseAt(await p.evaluate(() => Date.now() + 1000))
  await p.evaluate((t) => { document.documentElement.dataset.theme = t; const w = document.querySelector("#article-page").closest(".min-h-screen"); w.classList.add("nt-scope") }, theme)
  await p.addStyleTag({ content: css })
  await p.addScriptTag({ content: bundle })
  await p.evaluate((to) => window.__router.prefetch(to), TO)
  if (clock) { await p.clock.runFor(1500) } else await p.waitForTimeout(1500)
  await p.waitForTimeout(1500) // real time for the prefetch
  await p.evaluate(() => document.fonts.ready)
  return { ctx, p, cdp: SIZES[size].hasTouch ? await ctx.newCDPSession(p) : null }
}

async function toEnd(p, clock = true) {
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => { const m = document.querySelector(".cr-more"); scrollTo({ top: m.getBoundingClientRect().bottom + scrollY - innerHeight + 8, behavior: "instant" }) })
    if (clock) await p.clock.runFor(200); else await p.waitForTimeout(200)
  }
}
const linkBox = (p) => p.evaluate(() => { const r = document.querySelector("a[data-jw-next]")?.getBoundingClientRect(); return r ? { x: r.left + r.width * 0.8, y: r.top + r.height / 2, top: r.top } : null })

async function touchDrag(p, cdp, from, dx, dy, { steps = 8, release = true, clock = true } = {}) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y }] })
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (dx * i) / steps, y: from.y + (dy * i) / steps }] })
    if (clock) await p.clock.runFor(16); else await p.waitForTimeout(16)
  }
  if (release) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
}
async function mouseDrag(p, from, dx, { steps = 8, release = true } = {}) {
  await p.mouse.move(from.x, from.y); await p.mouse.down()
  for (let i = 1; i <= steps; i++) { await p.mouse.move(from.x + (dx * i) / steps, from.y); await p.clock.runFor(16) }
  if (release) await p.mouse.up()
}
const state = (p) => p.evaluate(() => ({
  path: location.pathname, pushes: window.__pushes, y: Math.round(scrollY), overlay: !!document.querySelector(".jw-overlay"),
  focus: document.activeElement?.className ?? "", enter: document.querySelector(".cr")?.getAttribute("data-jw-enter"),
  title: document.querySelector(".cr-title")?.textContent?.slice(0, 20), titleOpacity: getComputedStyle(document.querySelector(".cr-title")).opacity,
  progress: document.querySelector(".cr-progress i")?.style.width ?? "", whiteFlash: false,
}))

const b = await chromium.launch()
for (const size of Object.keys(SIZES)) for (const theme of ["light", "dark"]) {
  const tag = `${size}-${theme}`
  if (only && !tag.includes(only)) continue
  console.log(`--- ${tag}`)
  const { ctx, p, cdp } = await open(b, size, theme)
  const shot = (n) => p.screenshot({ path: path.join(OUT, `wave-${tag}-${n}.png`) })
  await toEnd(p)
  await shot("0-rest")
  const box = await linkBox(p)
  check(!!box, `${tag} next link present`)

  // Cancel: a short pull settles back, nothing changes.
  const before = await state(p)
  if (cdp) await touchDrag(p, cdp, box, -40, 0); else await mouseDrag(p, box, -40)
  await p.clock.runFor(250)
  const afterCancel = await state(p)
  check(afterCancel.path === FROM && afterCancel.pushes === 0 && !afterCancel.overlay && Math.abs(afterCancel.y - before.y) < 2, `${tag} short pull settles back (url/scroll unchanged)`)

  // Vertical move: never claimed.
  if (cdp) {
    await touchDrag(p, cdp, box, -6, -60)
    await p.clock.runFor(250)
    const v = await state(p)
    check(v.pushes === 0 && !v.overlay, `${tag} vertical move is not a pull`)
    // Edge start: the browser's.
    await touchDrag(p, cdp, { x: 12, y: box.y }, 0 + 200, 0)
    await touchDrag(p, cdp, { x: (SIZES[size].viewport.width) - 12, y: box.y }, -200, 0)
    await p.clock.runFor(250)
    check((await state(p)).pushes === 0, `${tag} edge starts are ignored`)
    await toEnd(p)
  }

  // The journey.
  const leftAt = (await state(p)).y
  const b2 = await linkBox(p)
  if (cdp) await touchDrag(p, cdp, b2, -70, 4, { release: false }); else await mouseDrag(p, b2, -70, { release: false })
  await p.clock.runFor(32); await shot("1-pull")
  if (cdp) { for (let i = 1; i <= 4; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: b2.x - 70 - i * 20, y: b2.y + 4 }] }); await p.clock.runFor(16) } await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }) }
  else { for (let i = 1; i <= 4; i++) { await p.mouse.move(b2.x - 70 - i * 20, b2.y); await p.clock.runFor(16) } await p.mouse.up() }
  await p.clock.runFor(190 * PACE); await shot("2-dim")
  // the imitated route needs real time to swap the page (it was prefetched)
  await p.waitForTimeout(400)
  await p.clock.runFor(230 * PACE); await shot("3-peak") // ≈ 420ms of the design timeline
  await p.clock.runFor(230 * PACE); await shot("4-handoff") // ≈ 650ms
  await p.clock.runFor(120 * PACE); await shot("5-reveal") // ≈ 770ms
  await p.clock.runFor(400 * PACE); await p.waitForTimeout(100); await shot("6-settled")
  const s = await state(p)
  check(s.path === TO, `${tag} arrived at the published next article (${s.path})`)
  check(s.pushes === 1, `${tag} exactly one history push (${s.pushes})`)
  check(s.y === 0, `${tag} new article starts at the top (${s.y})`)
  check(!s.overlay && !s.enter, `${tag} overlay and listeners removed`)
  check(/cr-title/.test(s.focus), `${tag} focus on the new H1 (${s.focus})`)
  check(s.titleOpacity === "1", `${tag} headline visible`)
  check(!/^100/.test(s.progress), `${tag} progress not at 100% (${s.progress})`)
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  check(ov <= 0, `${tag} no sideways overflow (${ov})`)

  // Newest article: no gesture, list link kept.
  await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }))
  await toEnd(p)
  const newest = await p.evaluate(() => ({ jw: !!document.querySelector("a[data-jw-next]"), list: document.querySelector(".cr-more-next")?.getAttribute("href") }))
  check(!newest.jw && newest.list === "/blog", `${tag} newest article keeps the list link, no gesture`)
  await shot("7-newest-end")
  if (cdp) { const nb = await p.evaluate(() => { const r = document.querySelector(".cr-more-next").getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height / 2 } }); await touchDrag(p, cdp, nb, -150, 0); await p.clock.runFor(300); check((await state(p)).path === TO, `${tag} no wrap from the newest`) }

  // Back: the article we left, where we left it.
  if ((await state(p)).pushes !== 1) { await ctx.close(); continue }
  await p.evaluate(() => history.back())
  await p.waitForTimeout(800)
  // The restore keeps trying for up to 1.2s of page time while pictures load (frozen clock: run it).
  for (let i = 0; i < 6; i++) { await p.clock.runFor(200); await p.waitForTimeout(100) }
  const back = await state(p)
  // Pictures above can still load after the restore (the browser's scroll anchoring then keeps the same
  // content in view, so the number moves): check what is on screen, the end of the article.
  const seen = await p.evaluate(() => { const r = document.querySelector("a[data-jw-next]")?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight })
  check(back.path === FROM && seen, `${tag} Back restores the article where it was left (next link on screen; y ${back.y} vs ${leftAt})`)
  await ctx.close()
}

// Click / Enter (desktop) and the slow route hold.
if (!only || "1440-click".includes(only) || only === "click") for (const theme of ["light", "dark"]) {
  const { ctx, p } = await open(b, "1440", theme)
  await toEnd(p)
  await p.evaluate((d) => { window.__navDelay = d }, 1800 * PACE)
  await p.locator("a[data-jw-next]").focus()
  await p.keyboard.press("Enter")
  await p.clock.runFor(120 * PACE); await p.screenshot({ path: path.join(OUT, `wave-1440-${theme}-click-autopull.png`) })
  await p.clock.runFor(1200 * PACE); await p.screenshot({ path: path.join(OUT, `wave-1440-${theme}-slow-hold.png`) })
  const hold = await p.evaluate(() => ({ label: getComputedStyle(document.querySelector(".jw-label")).opacity, strands: Array.from(document.querySelectorAll(".jw-strand")).filter((n) => +n.style.opacity > 0.01).length }))
  check(hold.label === "1" && hold.strands === 0, `1440-${theme} slow route holds one line with the next title (no second wave)`)
  await p.clock.runFor(800 * PACE); await p.waitForTimeout(500); await p.clock.runFor(1200 * PACE); await p.waitForTimeout(100)
  const s = await state(p)
  check(s.path === TO && s.pushes === 1 && !s.overlay, `1440-${theme} Enter → one push, arrives after the slow route`)
  // Rapid repeat on the old page is impossible (one journey at a time): checked by pushes === 1 above.
  await ctx.close()
}

// Real-time recordings.
if (VIDEO) for (const [size, theme] of [["1440", "light"], ["1440", "dark"], ["390", "light"], ["390", "dark"]]) {
  const { ctx, p, cdp } = await open(b, size, theme, { clock: false, video: true })
  await toEnd(p, false)
  await p.waitForTimeout(400)
  const bx = await linkBox(p)
  if (cdp) { await touchDrag(p, cdp, bx, -150, 3, { steps: 24, clock: false }) }
  else { await p.mouse.move(bx.x, bx.y); await p.mouse.down(); for (let i = 1; i <= 24; i++) { await p.mouse.move(bx.x - i * 7, bx.y); await p.waitForTimeout(20) } await p.mouse.up() }
  await p.waitForTimeout(1800 * PACE)
  const v = p.video()
  await ctx.close()
  if (v) fs.renameSync(await v.path(), path.join(OUT, `wave-${size}-${theme}-realtime.webm`))
}
await b.close()
console.log(fails ? `${fails} FAILED` : "all checks passed", "→", OUT)
process.exitCode = fails ? 1 : 0
