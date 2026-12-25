// Journal wave (noe-shiftica #005) inside the list's in-page reader (cardTransition #122): the article
// opened from the list is shown in a frame, and the swipe at its end must move on to the next article
// there, with one history entry at the list and Back / Forward between the two, then Back to the list.
// Usage (from the noe-shiftica root): node scripts/design-shots/reader-wave-demo.mjs [outDir]
// The list is a stand-in page (reader-entry.ts); the frame is the real production article with this
// branch's reader and JournalWave (wave-entry.tsx). Checks print as "ok" / "FAIL".
import { createRequire } from "module"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "../..")
const OUT = path.resolve(process.argv[2] || "/tmp/reader-wave-demo")
fs.mkdirSync(OUT, { recursive: true })

const pnpm = path.join(ROOT, "node_modules/.pnpm")
const esbuildDir = fs.readdirSync(pnpm).filter((d) => /^esbuild@\d/.test(d)).sort().pop()
const esbuild = require(path.join(pnpm, esbuildDir, "node_modules/esbuild"))
const { chromium } = require("playwright")

const stub = (p) => path.join(HERE, "stubs", p)
const stubs = { "next/link": stub("link.tsx"), "next/navigation": stub("router.ts"), "@/plugins/chapterReader/fonts": stub("fonts.ts") }
const common = { bundle: true, jsx: "automatic", platform: "browser", loader: { ".css": "empty", ".webp": "dataurl" }, nodePaths: [path.join(ROOT, "node_modules")], logLevel: "error", define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "stub", setup(b) { b.onResolve({ filter: /^(next\/link|next\/navigation|@\/plugins\/chapterReader\/fonts)$/ }, (a) => ({ path: stubs[a.path] })) } }] }
await esbuild.build({ ...common, entryPoints: [path.join(HERE, "wave-entry.tsx")], outfile: path.join(OUT, "wave.js") })
await esbuild.build({ ...common, entryPoints: [path.join(HERE, "reader-entry.ts")], outfile: path.join(OUT, "reader.js") })
const waveJs = fs.readFileSync(path.join(OUT, "wave.js"), "utf8")
const readerJs = fs.readFileSync(path.join(OUT, "reader.js"), "utf8")
const P = (f) => fs.readFileSync(path.join(ROOT, "src/plugins", f), "utf8")
const css = [P("chapterReader/reader.css"), P("chapterReader/editorial.css"), P("siteTheme/theme.css"), P("journalWave/wave.css")].join("\n")

const SITE = "https://noe-shiftica.com"
const LIST = "/blog" // stand-in list at the real list path (the article links back to it)
const FROM = "/blog/failed-sage-never-gave-up" // 026
const TO = "/blog/fully-remote-not-cutting-corners" // 027 (newest)
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

// The journey plays at 1/PACE of the design timeline (wave.ts PACE).
const PACE = Number(fs.readFileSync(path.join(ROOT, "src/plugins/journalWave/wave.ts"), "utf8").match(/export const PACE = (\d+(?:\.\d+)?)/)[1])

let fails = 0
// The end of a journey (4.5 s on a real GPU, longer on a software one).
const landed = (fr) => fr.waitForFunction((to) => location.pathname === to && !document.querySelector(".jw-overlay"), TO, { timeout: 45000 })
const check = (ok, what) => { if (!ok) { fails++; console.log("FAIL", what) } else console.log("ok  ", what) }

const b = await chromium.launch({executablePath: process.env.CHROME})
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: UA })
await ctx.addInitScript(() => { localStorage.setItem("cr-coach-seen-v1", "1"); localStorage.setItem("noe.navCoach", "done"); localStorage.setItem("noe-theme", "light") })
await ctx.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort())
await ctx.route((u) => u.pathname === LIST, (r) => r.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>List</title></head><body style="margin:0;background:#ddd"><h1>list</h1><script>${readerJs}</script></body></html>` }))
// The articles: the real page, with this branch's reader + JournalWave in place of the production chunks.
await ctx.route((u) => u.pathname === FROM || u.pathname === TO, async (r) => {
  const res = await r.fetch({ headers: { ...r.request().headers(), "user-agent": UA } })
  let html = await res.text()
  const boot = `<style>${css}</style><script>document.documentElement.dataset.theme="light";document.querySelector("#article-page")?.closest(".min-h-screen")?.classList.add("nt-scope")</script><script>${waveJs}</script>`
  html = html.replace(/<\/body>/i, `${boot}</body>`)
  await r.fulfill({ response: res, body: html, headers: { ...res.headers(), "content-type": "text/html; charset=utf-8", "content-security-policy": "" } })
})
const p = await ctx.newPage()
p.on("pageerror", (e) => console.log("pageerror", e.message))
await p.goto(SITE + LIST, { waitUntil: "load" })
const len0 = await p.evaluate(() => history.length)
await p.evaluate((h) => window.__open(h), SITE + FROM)
await p.waitForTimeout(1500)
const frame = () => p.frames().find((f) => f !== p.mainFrame())
const f = frame()
check(!!f && (await p.evaluate(() => location.pathname)) === FROM, "article opened in the reader frame, address bar = 026")
check(await f.evaluate(() => !!window.frameElement?.hasAttribute("data-jw-follow")), "frame is marked for following")

// To the end of the full text (the default view), the bottom of the Continue Reading block.
// (Page by page is the second run below. Back there starts the article again at its first page,
// as it does outside the reader: the chapter reader keeps no page across a route change.)
for (let i = 0; i < 4; i++) {
  await f.evaluate(() => { const m = document.querySelector(".cr-more"); scrollTo({ top: m.getBoundingClientRect().bottom + scrollY - innerHeight + 8, behavior: "instant" }) })
  await p.waitForTimeout(250)
}
const leftAt = await f.evaluate(() => scrollY)
check(leftAt > 200, `026 scrolled to its end inside the frame (y=${leftAt})`)
await p.screenshot({ path: path.join(OUT, "reader-0-end.png") })
const box = await f.evaluate(() => { const r = document.querySelector("a[data-jw-next]").getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height / 2 } })
const cdp = await ctx.newCDPSession(p)
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x, y: box.y }] })
for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x - 20 * i, y: box.y }] }); await p.waitForTimeout(16) }
await p.screenshot({ path: path.join(OUT, "reader-1-pull.png") })
check(await f.evaluate(() => !!document.querySelector(".jw-overlay")), "pull shows the wave overlay inside the frame")
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
await p.waitForTimeout(420 * PACE)
check(await f.evaluate(() => !!document.querySelector(".jw-overlay canvas")), "reader renders the liquid lens")
await p.screenshot({ path: path.join(OUT, "reader-2-peak.png") })
await landed(f)
await p.screenshot({ path: path.join(OUT, "reader-3-arrived.png") })
const st = await p.evaluate(() => ({ path: location.pathname, len: history.length }))
const fs1 = await f.evaluate(() => ({ path: location.pathname, title: document.querySelector(".cr-title")?.textContent, overlay: !!document.querySelector(".jw-overlay"), y: scrollY }))
check(st.path === TO, `address bar moved to 027 (${st.path})`)
check(st.len === len0 + 2, `one entry for the article + one for the wave (history ${len0}→${st.len})`)
check(fs1.path === TO && !fs1.overlay && fs1.y < 5, `frame shows 027 at the top, overlay gone (${fs1.path}, y=${fs1.y})`)
check(frame() === f, "same frame (no reload of the tab)")

// Back: the frame returns to 026 where the reader was, also when the article takes seconds to come.
await f.evaluate(() => { window.__navDelay = 3000 })
await p.evaluate(() => history.back())
// 026 comes over the network (the stand-in router fetches the real page), then the restore holds up to 1.2 s.
await f.waitForFunction((from) => location.pathname === from, FROM, { timeout: 15000 }).catch(() => {})
await p.waitForTimeout(1500)
await f.evaluate(() => { delete window.__navDelay })
const b1 = await f.evaluate(() => { const r = document.querySelector("a[data-jw-next]")?.getBoundingClientRect(); return { path: location.pathname, y: scrollY, onScreen: !!r && r.top >= 0 && r.bottom <= innerHeight } })
check((await p.evaluate(() => location.pathname)) === FROM && b1.path === FROM, `Back → 026 in the frame (${b1.path})`)
// Pictures above can still be loading, so the same y is not exact: the next link back on screen is.
check(b1.onScreen, `Back puts 026 back at its end, next link on screen (y ${b1.y} vs ${leftAt})`)
await p.screenshot({ path: path.join(OUT, "reader-4-back.png") })

// A right swipe at the top of 027: the same wave, back to 026 where it was left, no new entry.
const swipeRight = async (fr) => {
  await fr.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
  await p.waitForTimeout(300)
  const len = await p.evaluate(() => history.length)
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 120, y: 500 }] })
  for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 120 + 20 * i, y: 500 }] }); await p.waitForTimeout(16) }
  await p.screenshot({ path: path.join(OUT, "reader-5-back-pull.png") })
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
  await p.waitForTimeout(500)
  const lens = await fr.evaluate(() => !!document.querySelector(".jw-lens"))
  for (let i = 0; i < 9; i++) { await p.waitForTimeout(420); await p.screenshot({ path: path.join(OUT, `reader-6-back-${i}.png`) }) }
  await fr.waitForFunction((from) => location.pathname === from && !document.querySelector(".jw-overlay"), FROM, { timeout: 45000 })
  const r = await fr.evaluate(() => { const m = document.querySelector(".cr-more").getBoundingClientRect(), c = document.querySelector(".cr"); return { end: Math.round(m.bottom - innerHeight), mode: c.getAttribute("data-cr-mode"), last: c.hasAttribute("data-cr-last"), y: Math.round(scrollY), hash: location.hash, focus: document.activeElement?.className } })
  return { lens, grew: await p.evaluate(() => history.length) - len, path: await p.evaluate(() => location.pathname), ...r }
}
await p.evaluate(() => history.forward())
await p.waitForTimeout(1500)
const r1 = await swipeRight(f)
check(r1.lens && r1.path === FROM && r1.grew === 0 && Math.abs(r1.end + 8) <= 3, `right swipe at the top of 027 → the end of 026 with the wave (${JSON.stringify(r1)})`)

// Forward: 027 again, then Back twice: 026, then the list.
await p.evaluate(() => history.forward())
await p.waitForTimeout(1200)
check((await f.evaluate(() => location.pathname)) === TO, "Forward → 027 in the frame")
await p.evaluate(() => history.back())
await p.waitForTimeout(1200)
await p.evaluate(() => history.back())
await p.waitForTimeout(1500)
const end = await p.evaluate(() => ({ path: location.pathname, returned: window.__returned, frameVisible: getComputedStyle(document.querySelector("iframe.lj-reader")).visibility }))
check(end.path === LIST && end.returned && end.frameVisible === "hidden", `Back from 026 → the list, reader closed (${JSON.stringify(end)})`)

// The list link inside the article after moving on goes all the way to the list.
await p.evaluate((h) => window.__open(h), SITE + FROM)
await p.waitForTimeout(1500)
const f2 = frame()
// Page by page, on its last page (the way Azuma reached the end).
await f2.evaluate(() => { const tabs = document.querySelectorAll(".cr-tabs button, .cr-tab"); tabs[tabs.length - 1]?.click() })
await p.waitForTimeout(400)
check(await f2.evaluate(() => document.querySelector(".cr")?.getAttribute("data-cr-mode") === "page" && document.querySelector(".cr")?.hasAttribute("data-cr-last")), "second run: page by page, on the last page")
// From the very top of the last page (made long), the finger on a link: the next link is far below.
const box2 = await f2.evaluate(() => {
  document.querySelector(".cr-more").style.marginTop = "150vh"
  scrollTo({ top: 0, behavior: "instant" })
  const a = [...document.querySelectorAll(".cr-body a[href]:not([class])")].find((x) => { const r = x.getBoundingClientRect(); return r.height && r.top > 80 && r.bottom < innerHeight && r.right > 200 })
  const r = a?.getBoundingClientRect()
  return { x: r ? Math.min(r.right - 10, 340) : 320, y: r ? r.top + 12 : 420, link: !!a, next: document.querySelector("a[data-jw-next]").getBoundingClientRect().top / innerHeight }
})
await p.waitForTimeout(300)
check(box2.next > 1, `at the top of the last page, next link below the screen (${JSON.stringify(box2)})`)
// A vertical scroll there stays a scroll.
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 600 }] })
for (let i = 1; i <= 5; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200 - 2 * i, y: 600 - 20 * i }] }); await p.waitForTimeout(16) }
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
await p.waitForTimeout(300)
check(await f2.evaluate(() => !document.querySelector(".jw-overlay") && scrollY > 0), "a vertical swipe on the last page only scrolls")
await f2.evaluate(() => scrollTo({ top: 0, behavior: "instant" }))
await p.waitForTimeout(700)
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box2.x, y: box2.y }] })
for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box2.x - 20 * i, y: box2.y }] }); await p.waitForTimeout(16) }
check(await f2.evaluate(() => { const r = document.querySelector(".jw-drop")?.getBoundingClientRect(); return !!r && r.top > 0 && r.bottom < innerHeight }), "the drop shows on screen")
await p.screenshot({ path: path.join(OUT, "reader-7-top-pull.png") })
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
await landed(f2)
check((await p.evaluate(() => location.pathname)) === TO && (await f2.evaluate(() => location.pathname)) === TO, "left swipe on the last page moves on inside the frame")
const r2 = await swipeRight(f2)
check(r2.lens && r2.path === FROM && r2.grew === 0 && r2.mode === "page" && r2.last && r2.y <= 2, `page by page: right swipe → the last page of 026, at its top, where it was left (${JSON.stringify(r2)})`)
await p.evaluate(() => history.forward())
await p.waitForTimeout(1500)
const listHref = await f2.evaluate(() => [...document.querySelectorAll("#article-page a[href]")].map((a) => a.getAttribute("href")).find((h) => h === "/blog" || h === "/blog/"))
if (listHref) {
  await f2.evaluate((h) => document.querySelector(`#article-page a[href="${h}"]`).click(), listHref)
  await p.waitForTimeout(1800)
  check((await p.evaluate(() => location.pathname)) === LIST, "the article's list link goes all the way back to the list")
} else console.log("skip list-link check (no /blog link on 027)")

// A plain tap on the next link: the short automatic pull, also inside the frame.
await p.evaluate((h) => window.__open(h), SITE + FROM)
await p.waitForTimeout(1500)
const f3 = frame()
await f3.evaluate(() => { const m = document.querySelector(".cr-more"); scrollTo({ top: m.getBoundingClientRect().bottom + scrollY - innerHeight + 8, behavior: "instant" }) })
await p.waitForTimeout(300)
await f3.evaluate(() => document.querySelector("a[data-jw-next]").click())
await landed(f3)
check((await p.evaluate(() => location.pathname)) === TO && (await f3.evaluate(() => location.pathname)) === TO && frame() === f3, "tap on the next link moves on inside the frame too")

// On from the newest article: the wave ends on the list, and the frame goes.
await f3.evaluate(() => { const tabs = document.querySelectorAll(".cr-tabs button, .cr-tab"); tabs[tabs.length - 1]?.click() }) // still page by page
await p.waitForTimeout(400)
for (let i = 0; i < 3; i++) { await f3.evaluate(() => { const m = document.querySelector(".cr-more"); scrollTo({ top: m.getBoundingClientRect().bottom + scrollY - innerHeight + 8, behavior: "instant" }) }); await p.waitForTimeout(250) }
const box3 = await f3.evaluate(() => { const r = document.querySelector("a[data-jw-next]").getBoundingClientRect(); return { x: r.left + r.width * 0.8, y: r.top + r.height / 2 } })
await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box3.x, y: box3.y }] })
for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box3.x - 20 * i, y: box3.y }] }); await p.waitForTimeout(16) }
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] })
await p.waitForTimeout(500)
check(await f3.evaluate(() => !!document.querySelector(".jw-lens")), "left swipe at the end of the newest article plays the wave")
await p.waitForFunction((l) => location.pathname === l && !document.querySelector("iframe.lj-reader") && !document.documentElement.hasAttribute("data-lj-reading"), LIST, { timeout: 45000 })
check(true, "it ends on the list, the reader's frame is gone")

await b.close()
console.log(fails ? `${fails} FAILED` : "all ok", "→", OUT)
process.exit(fails ? 1 : 0)
