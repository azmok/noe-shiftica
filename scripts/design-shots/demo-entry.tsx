// Browser entry of the runnable Layered Journal demo: the real component on the public API data.
import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { THEME_KEY } from "../../src/plugins/siteTheme"
import { JournalList, fromPayloadDoc, tagCountsOf } from "../../src/plugins/journalList"

type Data = { posts: any[]; tech: any[]; art: Record<string, string>; site: string }
const D = (window as any).__LJ__ as Data

try { document.documentElement.dataset.theme = localStorage.getItem(THEME_KEY) || "light" } catch { document.documentElement.dataset.theme = "light" }

function App() {
    const [k, setK] = useState<"blog" | "dev">(location.hash === "#dev" ? "dev" : "blog")
    useEffect(() => { history.replaceState(null, "", k === "dev" ? "#dev" : "#blog"); window.scrollTo(0, 0) }, [k])
    const docs = k === "dev" ? D.tech : D.posts
    const base = `${D.site}/${k}`
    return (
        <>
            <JournalList key={k} section={k === "dev" ? "Dev" : "Blog"} title={k === "dev" ? "Dev Journal" : "Journal"} basePath={base} archiveHref={`${D.site}/blog`}
                posts={docs.map(fromPayloadDoc)} tags={tagCountsOf(docs)} fallbackArt={D.art}>
                <footer className="demo-foot">Noe Shiftica — Layered Journal demo (real data, {new Date().getFullYear()})</footer>
            </JournalList>
            <nav className="demo-switch" aria-label="Demo">
                <button type="button" aria-pressed={k === "blog"} onClick={() => setK("blog")}>Blog</button>
                <button type="button" aria-pressed={k === "dev"} onClick={() => setK("dev")}>Dev</button>
            </nav>
        </>
    )
}
createRoot(document.getElementById("root")!).render(<App />)
