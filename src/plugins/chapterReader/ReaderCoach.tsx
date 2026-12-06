"use client"

import React, { useEffect, useRef } from "react"

export type CoachDevice = "phone" | "tablet" | "pc"

// "How to turn pages" card. It works out the device by itself (phone / tablet / PC) and shows
// one animation for it, no text to read: a page with chapter tabs on top; a swipe (or a click /
// arrow key on PC) turns to the next chapter, then back. Keyframes live in reader.css (.cr-art-*).
// The animation keeps running with "reduce motion" on: the motion is the explanation.

/** Works out the device. A fine pointer that can hover is a PC. iPad (which claims to be a Mac) and
 *  screens whose short side is 600px or more are tablets. Everything else is a phone. */
export function detectDevice(): CoachDevice {
    const ua = navigator.userAgent || ""
    const ipadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1
    const fine = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches
    if (fine && !ipadOS) return "pc"
    const short = Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight)
    if (ipadOS || /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || short >= 600) return "tablet"
    return "phone"
}

type V = React.CSSProperties & Record<`--${string}`, string>

/** The screen: three chapter tabs on top (the lit one moves), two pages of text below (they slide). */
function Screen({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
    const pad = Math.round(w * 0.08)
    const chipW = (w - pad * 2) / 3.5
    const gap = chipW * 0.25
    const chipH = Math.max(9, Math.round(h * 0.075))
    const top = y + pad
    const body = top + chipH + pad * 0.8
    const lines = (ox: number) =>
        [0.82, 0.95, 0.7, 0.9, 0.6, 0.85, 0.75].map((k, i) => {
            const ly = body + i * Math.max(9, h * 0.09)
            return ly < y + h - pad * 0.6 ? (
                <rect key={i} x={ox + pad} y={ly} width={(w - pad * 2) * k} height={Math.max(3, h * 0.03)} rx="1.5" className="cr-art-text" />
            ) : null
        })
    const clip = `cr-clip-${x}-${y}-${w}`
    return (
        <g>
            <defs>
                <clipPath id={clip}>
                    <rect x={x} y={y} width={w} height={h} rx="4" />
                </clipPath>
            </defs>
            <g clipPath={`url(#${clip})`}>
                <rect x={x} y={y} width={w} height={h} className="cr-art-page" />
                {[0, 1, 2].map((i) => (
                    <rect key={i} x={x + pad + i * (chipW + gap)} y={top} width={chipW} height={chipH} rx={chipH / 2} className="cr-art-chip" />
                ))}
                <rect x={x + pad} y={top} width={chipW} height={chipH} rx={chipH / 2} className="cr-art-on" style={{ "--step": `${chipW + gap}px` } as V} />
                <g className="cr-art-sheet" style={{ "--w": `${-w}px` } as V}>
                    {lines(x)}
                    <rect x={x + w + pad} y={body} width={(w - pad * 2) * 0.55} height={Math.max(5, h * 0.06)} rx="2" className="cr-art-head" />
                    {lines(x + w).slice(1)}
                </g>
            </g>
        </g>
    )
}

/** A finger: right to left (next), then left to right (back). dx is how far it travels. */
function Finger({ cx, cy, dx }: { cx: number; cy: number; dx: number }) {
    return (
        <>
            <g className="cr-art-finger cr-art-f1" style={{ "--dx": `${-dx}px` } as V}>
                <circle cx={cx + dx / 2} cy={cy} r="11" className="cr-art-tip" />
                <circle cx={cx + dx / 2} cy={cy} r="18" className="cr-art-ring" />
            </g>
            <g className="cr-art-finger cr-art-f2" style={{ "--dx": `${dx}px` } as V}>
                <circle cx={cx - dx / 2} cy={cy} r="11" className="cr-art-tip" />
                <circle cx={cx - dx / 2} cy={cy} r="18" className="cr-art-ring" />
            </g>
        </>
    )
}

const PhoneArt = () => (
    <svg className="cr-coach-art" viewBox="0 0 240 190" role="img" aria-label="左へスワイプで次の章、右へスワイプで前の章">
        <rect x="72" y="6" width="96" height="178" rx="18" className="cr-art-line" />
        <rect x="108" y="12" width="24" height="5" rx="2.5" className="cr-art-fill" />
        <Screen x={79} y={22} w={82} h={150} />
        <Finger cx={120} cy={120} dx={60} />
        <path d="M52 95H22m0 0 8-7m-8 7 8 7" className="cr-art-arrow cr-art-a1" />
        <path d="M188 95h30m0 0-8-7m8 7-8 7" className="cr-art-arrow cr-art-a2" />
    </svg>
)

const TabletArt = () => (
    <svg className="cr-coach-art" viewBox="0 0 240 190" role="img" aria-label="左へスワイプで次の章、右へスワイプで前の章">
        <rect x="22" y="22" width="196" height="146" rx="14" className="cr-art-line" />
        <circle cx="120" cy="30" r="2" className="cr-art-fill" />
        <Screen x={32} y={38} w={176} h={120} />
        <Finger cx={120} cy={122} dx={110} />
        <path d="M104 182H74m0 0 6-5m-6 5 6 5" className="cr-art-arrow cr-art-a1" />
        <path d="M136 182h30m0 0-6-5m6 5-6 5" className="cr-art-arrow cr-art-a2" />
    </svg>
)

const PcArt = () => (
    <svg className="cr-coach-art" viewBox="0 0 240 190" role="img" aria-label="右クリックで次の章、左クリックで前の章。矢印キーでもめくれる">
        <rect x="10" y="10" width="160" height="112" rx="8" className="cr-art-line" />
        <path d="M78 122l-6 22h36l-6-22M64 146h52" className="cr-art-line" />
        <Screen x={16} y={16} w={148} h={100} />
        <g transform="translate(180 64)">
            <rect x="0" y="0" width="46" height="74" rx="23" className="cr-art-line" />
            <path d="M23 0v28M0 28h46" className="cr-art-line" />
            <path d="M23 0a23 23 0 0 0-23 23v5h23z" className="cr-art-btn cr-art-b2" />
            <path d="M23 0a23 23 0 0 1 23 23v5h-23z" className="cr-art-btn cr-art-b1" />
        </g>
        <g transform="translate(58 158)">
            <rect x="0" y="0" width="28" height="24" rx="5" className="cr-art-key cr-art-b2" />
            <path d="M19 12h-10m0 0 4-4m-4 4 4 4" className="cr-art-keyg" />
            <rect x="36" y="0" width="28" height="24" rx="5" className="cr-art-key cr-art-b1" />
            <path d="M45 12h10m0 0-4-4m4 4-4 4" className="cr-art-keyg" />
        </g>
    </svg>
)

export function ReaderCoach({ device, onClose }: { device: CoachDevice; onClose: () => void }) {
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

    return (
        <div className="cr-coach" role="dialog" aria-modal="true" aria-labelledby="cr-coach-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="cr-coach-card">
                <p id="cr-coach-title" className="cr-coach-title">本みたいに、章ごとにめくれます</p>
                {device === "pc" ? <PcArt /> : device === "tablet" ? <TabletArt /> : <PhoneArt />}
                <button ref={okRef} type="button" className="cr-coach-ok" onClick={onClose}>
                    はじめる
                </button>
            </div>
        </div>
    )
}
