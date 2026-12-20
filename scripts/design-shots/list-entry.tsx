// Renders the list pages (journalList) to static HTML from the public API data (the no-JS / first paint).
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import fs from "fs"
import { JournalList, fromPayloadDoc, tagCountsOf } from "../../src/plugins/journalList"
const dir = process.argv[2]
const out: Record<string, string> = {}
for (const [name, file, section, title, base, other] of [
  ["blog", "data-posts.json", "General", "Journal", "/blog", { label: "Developer", href: "/dev" }],
  ["dev", "data-tech-posts.json", "Developer", "Dev Journal", "/dev", { label: "General", href: "/blog" }],
] as const) {
  const docs = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")).docs
  out[name] = renderToStaticMarkup(<JournalList section={section} switchTo={other} title={title} basePath={base} posts={docs.map(fromPayloadDoc)} tags={tagCountsOf(docs)}><footer className="fake-footer">FOOTER</footer></JournalList>)
  if (name === "blog") {
    const t = tagCountsOf(docs)[0]?.name
    const tagged = docs.filter((d: { customMetaData?: { tags?: string[] } }) => (d.customMetaData?.tags || []).includes(t))
    out.tag = renderToStaticMarkup(<JournalList section="General" switchTo={{ label: "Developer", href: "/dev" }} title="Journal" basePath="/blog" posts={tagged.map(fromPayloadDoc)} tags={tagCountsOf(docs)} activeTag={t} />)
  }
}
fs.writeFileSync(`${dir}/list-html.json`, JSON.stringify(out))
