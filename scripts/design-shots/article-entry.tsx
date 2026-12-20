import React from "react"
import { createRoot } from "react-dom/client"
import { renderToStaticMarkup } from "react-dom/server"
import { ChapterReader } from "../../src/plugins/chapterReader/ChapterReader"
import { HeroDuotoneFilters } from "../../src/plugins/chapterReader/HeroDuotone"

// Reshape the production DOM into the new PostArticle structure (cover band + rail/prose grid).
const root = document.querySelector<HTMLElement>(".cr")!
const cover = root.querySelector<HTMLElement>(".cr-cover")!
const title = cover.querySelector(".cr-title")!.textContent
const lead = cover.querySelector(".cr-lead")?.textContent ?? ""
const kicker = cover.querySelector(".cr-kicker")!.outerHTML
const heroInner = cover.querySelector(".cr-hero")!.innerHTML
const metas = Array.from(cover.querySelectorAll(".cr-meta span")).map((s) => s.textContent ?? "")
const dl = metas.map((m) => {
  const [dt, dd] = m.startsWith("最終更新") ? ["最終更新", m.replace("最終更新 ", "")] : m.startsWith("読了目安") ? ["読了", "約" + m.replace("読了目安 ", "")] : /章$/.test(m) ? ["章", m] : ["公開", m]
  return `<div><dt>${dt}</dt><dd>${dd}</dd></div>`
}).join("")
const start = cover.querySelector(".cr-start a")!.getAttribute("href")
cover.innerHTML = `<div class="cr-wrap cr-g12">${kicker}<hgroup class="cr-hg"><h1 class="article-title cr-title">${title}</h1><p class="cr-lead">${lead}</p></hgroup>
<figure class="article-hero cr-hero cr-poster">${heroInner}</figure><dl class="article-meta cr-meta">${dl}</dl>
<div class="cr-start"><a class="cr-btn" href="${start}" data-cr-go="next">ページごとに読む →</a><a class="cr-btn cr-ghost" href="#all" data-cr-go="all">全文を表示</a></div></div>`
cover.insertAdjacentHTML("beforebegin", renderToStaticMarkup(<HeroDuotoneFilters />))
const main = root.querySelector<HTMLElement>(".cr-main")!
main.className = "cr-main cr-wrap cr-g12"
const prose = document.createElement("div"); prose.className = "cr-prose"
while (main.firstChild) prose.appendChild(main.firstChild)
const rail = document.createElement("div"); rail.className = "cr-rail"; rail.setAttribute("data-cr-rail-slot", "")
main.append(rail, prose)

const body = root.querySelector("[data-cr-body]")!
const headings = Array.from(body.querySelectorAll<HTMLElement>("h2, h3")).map((el) => ({ id: el.dataset.headingId || el.id || "", text: (el.textContent ?? "").trim(), level: el.tagName === "H2" ? 2 : 3 }))
root.querySelectorAll(".cr-anchor, .cr-bar").forEach((e) => e.remove())
const host = document.createElement("div"); host.style.display = "contents"
main.before(host)
createRoot(host).render(<ChapterReader headings={headings as any} hasIntro={true} />)
