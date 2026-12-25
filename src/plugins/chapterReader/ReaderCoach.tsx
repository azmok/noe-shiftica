"use client"

import React, { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { GuideHand, GuidePanel } from "../shared/GuidePanel"
import "./coach.css"

export type CoachDevice = "phone" | "tablet" | "pc"

// "How to turn pages" guide. It works out the device by itself (phone / tablet / PC) and shows one
// animation for it: a page turns to the next one, then back, by a swipe (touch) or by the mouse
// buttons and arrow keys (PC). Same neumorphic panel as the menu guide (shared/GuidePanel).
// It is drawn in <body>, not in #article-page: the article's own CSS and page-turning stay out of it.
// The animation keeps running with "reduce motion" on: the motion is the explanation (Azuma 2026-12-06).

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

/** A raised page: the sheet inside slides to the next page and back; the dot below follows. */
const Page = () => (
    <span className="cr-g-screen">
        <span className="cr-g-page">
            <span className="cr-g-sheet">
                <span className="cr-g-side"><i /><i /><i /><i /><i /></span>
                <span className="cr-g-side"><i /><i /><i /><i /><i /></span>
            </span>
        </span>
        <span className="cr-g-dots"><i /><i /><i /><b /></span>
    </span>
)

const TouchArt = () => (
    <div className="cr-g-art" aria-hidden="true">
        <Page />
        <span className="cr-g-swipe cr-g-next"><i /><GuideHand className="cr-g-hand" /></span>
        <span className="cr-g-swipe cr-g-back"><i /><GuideHand className="cr-g-hand" /></span>
    </div>
)

const Arrow = ({ d }: { d: string }) => <svg viewBox="0 0 16 16"><path d={d} /></svg>

const PcArt = () => (
    <div className="cr-g-art" aria-hidden="true">
        <Page />
        <span className="cr-g-tools">
            <span className="cr-g-mouse"><i className="cr-g-p2" /><i className="cr-g-p1" /></span>
            <span className="cr-g-keys">
                <i className="cr-g-p2"><Arrow d="M13 8H3m4-4L3 8l4 4" /></i>
                <i className="cr-g-p1"><Arrow d="M3 8h10M9 4l4 4-4 4" /></i>
            </span>
        </span>
    </div>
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

    const pc = device === "pc"
    return createPortal(
        <div
            className="cr-coach"
            data-device={device}
            data-no-dbltap
            role="dialog"
            aria-modal="true"
            aria-labelledby="cr-coach-title"
            aria-describedby="cr-coach-desc"
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <GuidePanel
                label="PAGE GUIDE"
                visual={pc ? <PcArt /> : <TouchArt />}
                title={pc ? "クリックか矢印キー" : "左右にスワイプ"}
                titleId="cr-coach-title"
                description={pc ? <>右クリック・→ で次のページ<br />左クリック・← で前のページ</> : "左へで次のページ。右へで前のページ。"}
                descriptionId="cr-coach-desc"
            >
                <button ref={okRef} type="button" className="cr-coach-ok" onClick={onClose}>はじめる</button>
            </GuidePanel>
        </div>,
        document.body,
    )
}
