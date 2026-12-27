"use client"
import { useEffect, useRef } from "react"

const TERMS = ".term[data-note]"
/** term-note.js listens on the document, for every article after it: one run is enough (two would open two notes). */
let termsRun = false

function run(src: string) {
  const s = document.createElement("script")
  s.src = src
  s.async = false
  document.body.appendChild(s)
  s.onload = s.onerror = () => s.remove()
}

/**
 * The shared article scripts (public/md-assets/md) look for the article once, when they load. Articles
 * now follow one another in the same document (cardTransition, journalWave), and next/script loads a
 * file only once per document: from the second article on there was no copy button, no folding box.
 * So each article body starts them itself.
 */
export function ArticleScripts() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const root = ref.current?.previousElementSibling as HTMLElement | null
    if (!root || root.dataset.mdRun) return
    root.dataset.mdRun = "1"
    const terms = root.querySelectorAll<HTMLElement>(TERMS)
    if (terms.length && !termsRun) {
      termsRun = true
      run("/md-assets/md/term-note.js")
    } else {
      terms.forEach((t) => {
        t.setAttribute("aria-expanded", "false")
        t.setAttribute("aria-controls", "term-pop")
        if (t.tagName !== "BUTTON") { t.setAttribute("role", "button"); t.tabIndex = 0 }
      })
    }
    run("/md-assets/md/md-ui.js")
  }, [])
  return <span ref={ref} hidden />
}
