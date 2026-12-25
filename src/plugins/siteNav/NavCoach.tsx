"use client"

import React, { useEffect, useRef } from "react"
import { GuideHand, GuideInk, GuidePanel } from "../shared/GuidePanel"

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
                titleId="sn-coach-title"
                description={
                    <>
                        {done ? "もう一度で閉じます。" : "メニューが開きます。もう一度で閉じます。"}
                        <span className="sn-sr">キーボードでは Enter で開き、Esc で閉じます。フッターの Support → How to use this website から再表示できます。</span>
                    </>
                }
                descriptionId="sn-coach-desc"
            />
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
            {touch ? (
                <GuideHand className="sn-hand" />
            ) : (
                <svg className="sn-pointer" viewBox="0 0 26 31">
                    <GuideInk id={ink} from="#808494" to="#262a38" />
                    <path fill={`url(#${ink})`} d="M1 3Q.7 .4 3 1.7L23.4 15.1Q25.5 16.7 22.8 17.3L15.8 18.4L20.1 26.2Q20.8 27.6 19.5 28.2L17.3 29.4Q16 30 15.3 28.6L11.1 20.8L5.8 26.3Q4.1 28 3.8 25.5Z" />
                </svg>
            )}
        </div>
    )
}
