// Offline visual fixture. Pass source and destination HTML captures as arguments.
// node scripts/design-shots/liquid-demo.mjs from.html to.html /tmp/liquid
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
const require = createRequire(import.meta.url)
const { chromium } = require("playwright")
const [from, to, out] = process.argv.slice(2)
const esbuild = require(
    path.resolve(
        "node_modules/.pnpm",
        fs.readdirSync("node_modules/.pnpm").find((x) => /^esbuild@\d/.test(x)),
        "node_modules/esbuild",
    ),
)
const code = esbuild.buildSync({
    entryPoints: ["src/plugins/journalWave/liquid.ts"],
    bundle: true,
    loader: { ".webp": "dataurl" },
    globalName: "preview",
    write: false,
}).outputFiles[0].text
const css = ["chapterReader/reader", "chapterReader/editorial", "siteTheme/theme", "journalWave/wave"]
    .map((f) => fs.readFileSync("src/plugins/" + f + ".css", "utf8"))
    .join("\n")
const html = (f) =>
    fs
        .readFileSync(f, "utf8")
        .match(/<main[^>]*id="article-page"[\s\S]*?<\/main>/)[0]
        .replace(/<script[\s\S]*?<\/script>/g, "")
const b = await chromium.launch({ executablePath: process.env.CHROME })
for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [820, 1180],
    [1180, 820],
    [844, 390],
    [900, 1440],
])
    for (const theme of ["light", "dark"]) {
        const dir = path.join(out, width + "-" + theme)
        fs.mkdirSync(dir, { recursive: true })
        const p = await b.newPage({
            viewport: { width, height },
            recordVideo: process.env.VIDEO ? { dir, size: { width, height } } : undefined,
        })
        await p.setContent(
            `<html lang="ja" data-theme="${theme}"><style>body{margin:0;background:${theme === "light" ? "white" : "black"};font-family:sans-serif} ${css}</style><body>${html(from)}</body></html>`,
        )
        await p.addScriptTag({ content: code })
        await p.evaluate(async () => {
            await document.fonts.ready
            scrollTo(0, document.body.scrollHeight)
        })
        const shot = (n) => p.screenshot({ path: dir + "/" + n + ".png" })
        await shot("01")
        await p.evaluate((dest) => {
            const main = document.querySelector("main"),
                r = main.querySelector(".cr-more-next").getBoundingClientRect()
            window.lens = preview.liquid(main, "027", r.left + r.width / 2, r.top, "026")
            main.outerHTML = dest
            const cover = document.querySelector(".cr-cover")
            if (!cover.querySelector(".cr-hg")) {
                const [k, h, l] = [".cr-kicker", ".cr-title", ".cr-lead"].map((s) => cover.querySelector(s))
                cover.innerHTML = '<div class="cr-wrap cr-g12"></div>'
                const hg = document.createElement("hgroup")
                hg.className = "cr-hg"
                hg.append(h, l)
                cover.firstChild.append(k, hg)
            }
            scrollTo(0, 0)
            const box = document.createElement("div")
            box.className = "jw-overlay"
            box.append(lens.still, lens.canvas, lens.caption)
            document.body.append(box)
            lens.destination(document.querySelector("main"))
        }, html(to))
        for (const [i, t] of [480, 1120, 1650, 2120, 2450, 2700, 3040, 3380, 3760, 4140, 4500].entries()) {
            await p.evaluate((t) => lens.draw(t), t)
            await shot(String(i + 2).padStart(2, "0"))
        }
        if (process.env.VIDEO) {
            const intervals = await p.evaluate(
                () =>
                    new Promise((resolve) => {
                        let start = performance.now(),
                            last = start,
                            slow = 0
                        const frames = []
                        function tick(now) {
                            frames.push(now - last)
                            if (now - last > 34) {
                                slow++
                                if (slow === 2 || slow === 5) lens.reduce(slow === 5)
                            }
                            last = now
                            lens.draw(Math.min(4500, now - start))
                            if (now - start < 4500) requestAnimationFrame(tick)
                            else resolve(frames)
                        }
                        requestAnimationFrame(tick)
                    }),
            )
            console.log(dir, intervals.length, Math.round(Math.max(...intervals)))
        }
        console.log(dir)
        await p.close()
        if (p.video()) fs.renameSync(await p.video().path(), path.join(dir, "capture.webm"))
        if (process.env.ONE) {
            await b.close()
            process.exit()
        }
    }
await b.close()
