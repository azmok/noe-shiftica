// Renders the list pages (journalList) to static HTML from the public API data, for screenshots.
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import fs from "fs"
import { JournalList, fromPayloadDoc, tagsOf } from "../../src/plugins/journalList"
const dir = process.argv[2]
const out: Record<string, string> = {}
for (const [name, file, title, lead, base] of [
  ["blog", "data-posts.json", "General", "読みもの・お知らせ", "/blog"],
  ["dev", "data-tech-posts.json", "Dev", "技術の記事", "/dev"],
] as const) {
  const docs = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")).docs
  out[name] = renderToStaticMarkup(<JournalList kicker="Blog" kickerHref="/blog" title={title} lead={lead} basePath={base} posts={docs.map(fromPayloadDoc)} tags={tagsOf(docs)}><footer className="fake-footer">FOOTER</footer></JournalList>)
  if (name === "blog") {
    const t = tagsOf(docs)[0]
    const tagged = docs.filter((d: any) => (d.customMetaData?.tags || []).includes(t))
    out.tag = renderToStaticMarkup(<JournalList kicker="General" title={`#${t}`} basePath="/blog" posts={tagged.map(fromPayloadDoc)} tags={tagsOf(docs)} activeTag={t} featured={false} />)
  }
}
fs.writeFileSync(`${dir}/list-html.json`, JSON.stringify(out))
