"use client"

import React, { useEffect, useRef } from "react"

export type CoachDevice = "mouse" | "touch"

// "How to turn pages" card. Animated inline SVG (CSS keyframes in reader.css):
// mouse = the right button pulses ("next") then the left ("previous");
// touch = a finger swipes left across a phone and the page slides.

const MouseArt = () => (
    <svg className="cr-coach-art" viewBox="0 0 220 150" role="img" aria-label="マウスの右ボタンで次へ、左ボタンで前へ">
        <g className="cr-mouse">
            <rect x="80" y="16" width="60" height="96" rx="30" className="cr-art-line" />
            <path d="M110 16v38M80 54h60" className="cr-art-line" />
            <path d="M110 16a30 30 0 0 0-30 30v8h30z" className="cr-btn-l" />
            <path d="M110 16a30 30 0 0 1 30 30v8h-30z" className="cr-btn-r" />
        </g>
        <g className="cr-lab-l">
            <path d="M66 38H30m0 0 8-7m-8 7 8 7" className="cr-art-arrow" />
            <text x="48" y="64" textAnchor="middle">前へ</text>
        </g>
        <g className="cr-lab-r">
            <path d="M154 38h36m0 0-8-7m8 7-8 7" className="cr-art-arrow" />
            <text x="172" y="64" textAnchor="middle">次へ</text>
        </g>
        <text x="110" y="138" textAnchor="middle" className="cr-art-cap">左クリック ・ 右クリック</text>
    </svg>
)

const TouchArt = () => (
    <svg className="cr-coach-art" viewBox="0 0 220 166" role="img" aria-label="左にスワイプで次へ、右にスワイプで前へ">
        <defs>
            <clipPath id="cr-phone-clip">
                <rect x="72" y="14" width="76" height="122" rx="10" />
            </clipPath>
        </defs>
        <rect x="66" y="6" width="88" height="138" rx="16" className="cr-art-line" />
        <g clipPath="url(#cr-phone-clip)">
            <g className="cr-sheet">
                <rect x="72" y="14" width="76" height="122" className="cr-art-page" />
                <path d="M82 34h44M82 46h56M82 58h50M82 70h56M82 82h36" className="cr-art-text" />
                <rect x="148" y="14" width="76" height="122" className="cr-art-page cr-art-next" />
                <path d="M158 34h44M158 46h56M158 58h50" className="cr-art-text" />
            </g>
        </g>
        <g className="cr-finger">
            <circle cx="132" cy="104" r="11" className="cr-art-finger" />
            <circle cx="132" cy="104" r="18" className="cr-art-ripple" />
        </g>
        <path d="M44 75H18m0 0 7-6m-7 6 7 6" className="cr-art-arrow cr-art-hint" />
        <text x="110" y="161" textAnchor="middle" className="cr-art-cap">左へスワイプで次へ</text>
    </svg>
)

const MOUSE_ROWS: [string, string][] = [
    ["右クリック", "次のページ"],
    ["左クリック", "前のページ"],
    ["Ctrl＋右クリック", "いつものメニュー"],
    ["← → キー", "めくる"],
]
const TOUCH_ROWS: [string, string][] = [
    ["左へスワイプ", "次のページ"],
    ["右へスワイプ", "前のページ"],
    ["表や横に流れる所", "その中は横にスクロール"],
]

export function ReaderCoach({
    device,
    onSwitch,
    onClose,
}: {
    device: CoachDevice
    onSwitch: (d: CoachDevice) => void
    onClose: () => void
}) {
    const okRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        okRef.current?.focus({ preventScroll: true })
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault()
                onClose()
            }
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [onClose])

    const rows = device === "mouse" ? MOUSE_ROWS : TOUCH_ROWS
    return (
        <div className="cr-coach" role="dialog" aria-modal="true" aria-labelledby="cr-coach-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="cr-coach-card">
                <p id="cr-coach-title" className="cr-coach-title">本みたいに、章ごとにめくれます</p>
                <div className="cr-coach-switch" role="tablist" aria-label="使っている端末">
                    <button type="button" role="tab" aria-selected={device === "touch"} onClick={() => onSwitch("touch")}>
                        スマホ・タブレット
                    </button>
                    <button type="button" role="tab" aria-selected={device === "mouse"} onClick={() => onSwitch("mouse")}>
                        パソコン
                    </button>
                </div>
                {device === "mouse" ? <MouseArt /> : <TouchArt />}
                <dl className="cr-coach-rows">
                    {rows.map(([k, v]) => (
                        <div key={k}>
                            <dt>{k}</dt>
                            <dd>{v}</dd>
                        </div>
                    ))}
                </dl>
                <p className="cr-coach-note">上の「目次」から章に飛べます。「すべて」で最初から通して読めます。</p>
                <button ref={okRef} type="button" className="cr-coach-ok" onClick={onClose}>
                    はじめる
                </button>
            </div>
        </div>
    )
}
