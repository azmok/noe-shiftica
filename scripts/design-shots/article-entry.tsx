import React from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { ChapterReader } from "../../src/plugins/chapterReader/ChapterReader"
import { HeroDuotoneFilters } from "../../src/plugins/chapterReader/HeroDuotone"

// Reshape the production DOM into the new PostArticle structure (cover band + rail/prose grid).
const root = document.querySelector<HTMLElement>(".cr")!
const cover = root.querySelector<HTMLElement>(".cr-cover")!
// Production already serves the editorial markup (2026-12-20 #113): then only mount the reader.
const isNew = !!cover.querySelector(".cr-hg")
if (!isNew) {
const title = cover.querySelector(".cr-title")!.textContent
const lead = cover.querySelector(".cr-lead")?.textContent ?? ""
const heroInner = cover.querySelector(".cr-hero")!.innerHTML
const metas = Array.from(cover.querySelectorAll(".cr-meta span")).map((s) => s.textContent ?? "")
const date = (metas.find((m) => /年/.test(m) && !m.startsWith("最終更新")) ?? "").replace(/\s*\d+:\d+$/, "")
const mins = (metas.find((m) => m.startsWith("読了目安")) ?? "").replace("読了目安 ", "")
const section = location.pathname.startsWith("/dev") ? "Dev" : "Blog"
const dl = [["公開", date], ["著者", "Noe Shiftica"], ["読了", "約" + mins], ["分類", section]].map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join("")
const art = (window as unknown as { __posterArt?: string }).__posterArt
const hasImg = !!cover.querySelector(".cr-hero img")
const fig = hasImg
  ? `<figure class="article-hero cr-hero cr-poster">${heroInner}</figure>`
  : art ? `<figure class="article-hero cr-hero cr-poster cr-poster-art"><img src="${art}" alt=""></figure>` : ""
const start = cover.querySelector(".cr-start a")!.getAttribute("href")
cover.innerHTML = `<div class="cr-wrap cr-g12"><p class="cr-kicker"><a href="/${section.toLowerCase()}">Noe Shiftica <span>${section === "Dev" ? "Dev" : "Journal"}</span></a></p><hgroup class="cr-hg"><h1 class="article-title cr-title">${title}</h1><p class="cr-lead">${lead}</p></hgroup>
<dl class="article-meta cr-meta">${dl}</dl>${fig}
<div class="cr-start"><a class="cr-btn" href="${start}" data-cr-go="next">ページごとに読む →</a><a class="cr-btn cr-ghost" href="#all" data-cr-go="all">全文を表示</a></div></div>`
// the real page sets the ratio from the media's width/height; here from the loaded picture
const heroImg = cover.querySelector<HTMLImageElement>(".cr-hero img")
const fit = () => { if (heroImg?.naturalWidth) (heroImg.closest("figure") as HTMLElement).style.aspectRatio = `${heroImg.naturalWidth} / ${heroImg.naturalHeight}` }
if (heroImg) { if (heroImg.complete) fit(); else heroImg.addEventListener("load", fit) }
cover.insertAdjacentHTML("beforebegin", renderToStaticMarkup(<HeroDuotoneFilters />))
}
const main = root.querySelector<HTMLElement>(".cr-main")!
if (!isNew) {
main.className = "cr-main cr-wrap cr-g12"
const prose = document.createElement("div"); prose.className = "cr-prose"
while (main.firstChild) prose.appendChild(main.firstChild)
const rail = document.createElement("div"); rail.className = "cr-rail"
rail.innerHTML = `<div data-cr-rail-slot></div><p class="cr-byline"><b>編集部</b><span>Noe Shiftica Journal</span></p>`
main.append(rail, prose)
}
const body = root.querySelector("[data-cr-body]")!
const headings = Array.from(body.querySelectorAll<HTMLElement>("h2, h3")).map((el) => ({ id: el.dataset.headingId || el.id || "", text: (el.textContent ?? "").trim(), level: el.tagName === "H2" ? 2 : 3 }))
root.querySelectorAll(".cr-anchor, .cr-bar").forEach((e) => e.remove())
const host = document.createElement("div"); host.style.display = "contents"
main.before(host)
createRoot(host).render(<ChapterReader headings={headings as Parameters<typeof ChapterReader>[0]["headings"]} hasIntro={true} />)
