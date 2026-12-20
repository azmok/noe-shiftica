// Browser entry of the runnable Layered Journal demo: the real component on the public API data.
import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { THEME_KEY } from "../../src/plugins/siteTheme"
import { JournalList, fromPayloadDoc, tagCountsOf } from "../../src/plugins/journalList"
import { SiteNav } from "../../src/plugins/siteNav"

type Data = { posts: any[]; tech: any[]; art: Record<string, string>; site: string }
const D = (window as any).__LJ__ as Data

try { document.documentElement.dataset.theme = localStorage.getItem(THEME_KEY) || "light" } catch { document.documentElement.dataset.theme = "light" }

// The General ⇄ Developer switch in the breadcrumb links to "#blog" / "#dev": follow the hash (production links to /blog and /dev).
const kOf = () => (location.hash === "#dev" ? "dev" : "blog")
function App() {
    const [k, setK] = useState<"blog" | "dev">(kOf)
    useEffect(() => {
        const on = () => setK(kOf())
        window.addEventListener("hashchange", on)
        return () => window.removeEventListener("hashchange", on)
    }, [])
    useEffect(() => { window.scrollTo(0, 0) }, [k])
    const docs = k === "dev" ? D.tech : D.posts
    const base = `${D.site}/${k}`
    return (
        <>
        <SiteNav />
        <JournalList key={k} section={k === "dev" ? "Developer" : "General"} switchTo={k === "dev" ? { label: "General", href: "#blog" } : { label: "Developer", href: "#dev" }}
            title={k === "dev" ? "Dev Journal" : "Journal"} basePath={base} blogHref={`${D.site}/blog`}
            posts={docs.map(fromPayloadDoc)} tags={tagCountsOf(docs)} fallbackArt={D.art}>
            <footer className="demo-foot">Noe Shiftica — Layered Journal demo (real data, {new Date().getFullYear()})</footer>
        </JournalList>
        </>
    )
}
createRoot(document.getElementById("root")!).render(<App />)
