// Screenshots of the Swiss redesign (lists + article) on iPhone / iPad / PC × light / dark.
// Usage (from the noe-shiftica root): node scripts/design-shots/shoot.mjs [outDir] [filter]
//   outDir defaults to /tmp/design-shots; filter e.g. "pc" or "iphone-dark".
// No Next server is needed: lists are rendered from the public API data, the article is the production
// page with the branch's CSS and ChapterReader injected (production JS chunks blocked).
import { createRequire } from "module"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { execFileSync } from "child_process"

const require = createRequire(import.meta.url)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, "../..")
const OUT = path.resolve(process.argv[2] || "/tmp/design-shots")
const only = process.argv[3]
fs.mkdirSync(OUT, { recursive: true })

const pnpm = path.join(ROOT, "node_modules/.pnpm")
const esbuildDir = fs.readdirSync(pnpm).filter((d) => /^esbuild@\d/.test(d)).sort().pop()
const esbuild = require(path.join(pnpm, esbuildDir, "node_modules/esbuild"))
const { chromium, devices } = require("playwright")

const API = "https://noe-shiftica.com/api"
const SEL = ["title", "slug", "publishedAt", "description", "heroImage", "coverImage", "customMetaData"].map((k) => `select%5B${k}%5D=true`).join("&")
for (const c of ["posts", "tech-posts"]) {
  const r = await fetch(`${API}/${c}?where%5B_status%5D%5Bequals%5D=published&depth=1&limit=100&sort=-publishedAt&${SEL}`)
  fs.writeFileSync(path.join(OUT, `data-${c}.json`), await r.text())
}

const stub = (p) => path.join(HERE, "stubs", p)
const stubs = { "next/link": stub("link.tsx"), "next/script": stub("script.tsx"), "@/lib/GcsImage": stub("gcs.tsx"), "@/plugins/chapterReader/fonts": stub("fonts.ts") }
const common = { bundle: true, jsx: "automatic", loader: { ".css": "empty" }, nodePaths: [path.join(ROOT, "node_modules")], logLevel: "error",
  plugins: [{ name: "stub", setup(b) {
    b.onResolve({ filter: /^(next\/link|next\/script|@\/lib\/GcsImage|@\/plugins\/chapterReader\/fonts)$/ }, (a) => ({ path: stubs[a.path] }))
    b.onResolve({ filter: /^\.\/fonts$/ }, (a) => a.importer.includes("journalList") ? { path: stub("jb-font.ts") } : undefined)
  } }] }
await esbuild.build({ ...common, entryPoints: [path.join(HERE, "list-entry.tsx")], platform: "node", outfile: path.join(OUT, "list-render.cjs") })
execFileSync(process.execPath, [path.join(OUT, "list-render.cjs"), OUT])
await esbuild.build({ ...common, entryPoints: [path.join(HERE, "article-entry.tsx")], platform: "browser", outfile: path.join(OUT, "article.js"), define: { "process.env.NODE_ENV": '"production"' } })

const html = JSON.parse(fs.readFileSync(path.join(OUT, "list-html.json"), "utf8"))
const bundle = fs.readFileSync(path.join(OUT, "article.js"), "utf8")
const font = fs.readFileSync(path.join(ROOT, "src/plugins/chapterReader/fonts/inter-tight-latin-variable.woff2")).toString("base64")
const P = (f) => fs.readFileSync(path.join(ROOT, "src/plugins", f), "utf8")
const fontCss = `@font-face{font-family:"Inter Tight";src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:block}`
const listCss = [P("siteTheme/theme.css"), P("journalList/layered-journal.css"), fontCss, "body{margin:0}.fake-footer{height:120px;display:grid;place-items:center;border-top:1px solid #444;opacity:.4}"].join("\n")
const artCss = [P("chapterReader/reader.css"), P("chapterReader/editorial.css"), P("siteTheme/theme.css"), fontCss].join("\n")
const ART = "https://noe-shiftica.com/blog/from-a-09-gpa-to-a-harvard-professor-todd-rhodes-has-proven-the-destructive-power-of-want-to"
const devs = { iphone: devices["iPhone 13"], ipad: devices["iPad Pro 11"], pc: { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 } }

const b = await chromium.launch()
for (const [dn, dev] of Object.entries(devs)) for (const theme of ["light", "dark"]) {
  if (only && !`${dn}-${theme}`.includes(only)) continue
  // Lists
  for (const pg of ["blog", "dev", "tag"]) {
    const ctx = await b.newContext({ ...dev }); const p = await ctx.newPage()
    await p.setContent(`<!doctype html><html data-theme="${theme}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${listCss}</style></head><body>${html[pg]}</body></html>`, { waitUntil: "networkidle" })
    await p.evaluate(() => document.fonts.ready)
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (ov > 0) console.log("OVERFLOW", dn, theme, pg, ov)
    await p.screenshot({ path: path.join(OUT, `list-${dn}-${theme}-${pg}-top.png`) })
    if (pg !== "dev") { await p.evaluate(() => { const e = document.querySelector(".jl-index"); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - 20) }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(OUT, `list-${dn}-${theme}-${pg}-index.png`) }) }
    await ctx.close()
  }
  // Article
  const ctx = await b.newContext({ ...dev, colorScheme: theme })
  await ctx.addInitScript(() => localStorage.setItem("cr-coach-seen-v1", "1"))
  await ctx.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort())
  const p = await ctx.newPage()
  p.on("pageerror", (e) => console.log("pageerror", e.message))
  await p.goto(ART, { waitUntil: "load" })
  await p.evaluate((t) => { document.documentElement.dataset.theme = t; const w = document.querySelector("#article-page").closest(".min-h-screen"); w.classList.add("nt-scope"); w.querySelector(":scope > .fixed.inset-0")?.classList.add("nt-glow") }, theme)
  await p.addStyleTag({ content: artCss }); await p.addScriptTag({ content: bundle })
  await p.waitForTimeout(1500); await p.evaluate(() => document.fonts.ready)
  const s = (n) => p.screenshot({ path: path.join(OUT, `article-${dn}-${theme}-${n}.png`) })
  await s("cover")
  await p.evaluate(() => scrollTo(0, innerHeight * 0.9)); await p.waitForTimeout(400); await s("cover-toc")
  await p.locator(".cr-tab").nth(3).click(); await p.waitForTimeout(700); await s("page")
  await p.locator(".cr-view").click(); await p.waitForTimeout(800)
  await p.evaluate(() => scrollTo(0, innerHeight * 2.2)); await p.waitForTimeout(600); await s("all-body")
  await ctx.close()
}
await b.close()
console.log("shots:", OUT)
