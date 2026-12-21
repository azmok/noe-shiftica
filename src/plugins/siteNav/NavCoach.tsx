"use client"

import React, { useEffect, useRef } from "react"

// First-visit guide for the hidden nav (Azuma 2026-12-20): an SVG animation of the gesture for this
// device only (finger on touch screens, cursor with a mouse). It stays until the visitor really
// double taps and the nav comes out; then it is never shown again in this browser. The footer's
// "How to use this website" shows it again.
// The whole guide counts as empty page (data-dbltap-blank): a double tap anywhere on it works.

export const COACH_KEY = "noe.navCoach"
export const COACH_EVENT = "noe:nav-coach"

type Props = { touch: boolean; done: boolean; onKeyboard: () => void }

export function NavCoach({ touch, done, onKeyboard }: Props) {
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
    const verb = touch ? "ダブルタップ" : "ダブルクリック"
    return (
        <div
            ref={ref}
            className="sn-coach"
            data-dbltap-blank
            data-done={done || undefined}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sn-coach-title"
            aria-describedby="sn-coach-desc"
            tabIndex={-1}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onKeyboard() }
            }}
        >
            <GuidePanel
                label={done ? "OK" : "MENU GUIDE"}
                visual={<CoachArt touch={touch} />}
                title={done ? "メニュー" : `余白を${verb}`}
                description={done ? "もう一度で閉じます。" : "メニューが開きます。もう一度で閉じます。"}
            />
        </div>
    )
}

type PanelProps = { label: string; visual: React.ReactNode; title: string; description: string }

export function GuidePanel({ label, visual, title, description }: PanelProps) {
    return (
        <div className="sn-coach-card">
            <p className="sn-coach-kicker">{label}</p>
            {visual}
            <h2 className="sn-coach-title" id="sn-coach-title">{title}</h2>
            <p className="sn-coach-text" id="sn-coach-desc">
                {description}
                <span className="sn-sr">キーボードでは Enter で開き、Esc で閉じます。フッターの Support → How to use this website から再表示できます。</span>
            </p>
        </div>
    )
}

function CoachArt({ touch }: { touch: boolean }) {
    const ink = React.useId()
    return (
        <div className="sn-coach-art" aria-hidden="true">
            <span className="sn-wave" />
            <span className="sn-wave" />
            <span className="sn-press" />
            <svg className={touch ? "sn-hand" : "sn-pointer"} viewBox={touch ? "0 0 48 58" : "0 0 26 31"}>
                <defs>
                    <linearGradient id={ink} x1="1" x2="0" y2="1">
                        <stop stopColor={touch ? "#858998" : "#808494"} />
                        <stop offset="1" stopColor={touch ? "#292d39" : "#262a38"} />
                    </linearGradient>
                </defs>
                <path fill={`url(#${ink})`} d={touch
                    ? "M13 30V6a4 4 0 0 1 8 0v16h1.6v-3a3.8 3.8 0 0 1 7.6 0v5h1.5v-3a3.6 3.6 0 0 1 7.2 0v6h1.4v-2a3.3 3.3 0 0 1 6.6 0v12c0 6-5 11-5 16q0 3-3 3H22q-3 0-4-3c-2-6-9-12-16-23-2-4 2-8 6-5Z"
                    : "M1 3Q.7 .4 3 1.7L23.4 15.1Q25.5 16.7 22.8 17.3L15.8 18.4L20.1 26.2Q20.8 27.6 19.5 28.2L17.3 29.4Q16 30 15.3 28.6L11.1 20.8L5.8 26.3Q4.1 28 3.8 25.5Z"} />
            </svg>
        </div>
    )
}
