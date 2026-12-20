import React from "react"
import { ARTICLE_SCRIPT } from "./articleScript"
import "./transition.css"

/**
 * Put this early in the article page (before the hero). It adds the inline script that names the
 * hero and title for the card ⇄ article morph. Without JS, or in a browser without cross-document
 * View Transitions, the page loads as before.
 */
export function ArticleTransition() {
    return <script dangerouslySetInnerHTML={{ __html: ARTICLE_SCRIPT }} />
}
