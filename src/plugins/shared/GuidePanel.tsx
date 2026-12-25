import React from "react"
import "./guidePanel.css"

// The neumorphic panel of the first-visit guides (Azuma 2026-12-20 / 2026-12-25): the menu guide
// (siteNav) and the page-turning guide (chapterReader) look the same. Design: Gyan's menu guide.

type Props = {
    /** Short mono label at the top, e.g. "MENU GUIDE". */
    label: string
    visual: React.ReactNode
    title: string
    titleId: string
    description: React.ReactNode
    descriptionId: string
    /** Below the text: a button, if any. */
    children?: React.ReactNode
}

export function GuidePanel({ label, visual, title, titleId, description, descriptionId, children }: Props) {
    return (
        <div className="gp-card">
            <p className="gp-label">{label}</p>
            {visual}
            <h2 className="gp-title" id={titleId}>{title}</h2>
            <p className="gp-text" id={descriptionId}>{description}</p>
            {children}
        </div>
    )
}

/** A pointing hand. The finger pad is at (17, 6) of its 48 x 58 box. */
export function GuideHand({ className }: { className: string }) {
    const ink = React.useId()
    return (
        <svg className={className} viewBox="0 0 48 58">
            <GuideInk id={ink} from="#858998" to="#292d39" />
            <path fill={`url(#${ink})`} d="M13 30V6a4 4 0 0 1 8 0v16h1.6v-3a3.8 3.8 0 0 1 7.6 0v5h1.5v-3a3.6 3.6 0 0 1 7.2 0v6h1.4v-2a3.3 3.3 0 0 1 6.6 0v12c0 6-5 11-5 16q0 3-3 3H22q-3 0-4-3c-2-6-9-12-16-23-2-4 2-8 6-5Z" />
        </svg>
    )
}

export function GuideInk({ id, from, to }: { id: string; from: string; to: string }) {
    return (
        <defs>
            <linearGradient id={id} x1="1" x2="0" y2="1">
                <stop stopColor={from} />
                <stop offset="1" stopColor={to} />
            </linearGradient>
        </defs>
    )
}
