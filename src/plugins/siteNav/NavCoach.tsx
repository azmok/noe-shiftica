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
            <div className="sn-coach-card">
                <CoachArt touch={touch} />
                <p className="sn-coach-kicker">{done ? "OK" : "How to use"}</p>
                <h2 className="sn-coach-title" id="sn-coach-title">{done ? "メニューが出ました" : "メニューの出し方"}</h2>
                <div id="sn-coach-desc">
                    {done ? (
                        <p className="sn-coach-text">もう一度、何もない所を{verb}すると、しまえます。</p>
                    ) : (
                        <>
                            <p className="sn-coach-text">ページの<b>何もない所</b>を{verb}すると、メニューが出ます。もう一度{verb}すると、しまえます。</p>
                            <p className="sn-coach-try">やってみてください：この画面のどこでも{verb}</p>
                            <p className="sn-coach-note">この説明は、ページ下のフッターの「Support → How to use this website」から、いつでもまた見られます。</p>
                            <p className="sn-sr">キーボードでは Enter でメニューが出ます。</p>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

/** The gesture, looped: two taps (or clicks) on the empty part of a page, a sphere grows there
 *  and flows into the menu bar. SMIL, so it runs the same in Safari and Chrome. */
function CoachArt({ touch }: { touch: boolean }) {
    const T = "4.2s"
    // keyTimes (0..1 of 4.2s): taps at .14 and .24, sphere .28 → bar .52, items .52-.6, hold, fade .9
    const spline = "0.62 0 0.22 1"
    return (
        <svg className="sn-coach-art" viewBox="0 0 240 160" aria-hidden="true" focusable="false">
            <rect x="8" y="8" width="224" height="144" rx="14" className="sn-ca-screen" />
            <g className="sn-ca-lines">
                <rect x="26" y="28" width="96" height="7" rx="3.5" />
                <rect x="26" y="42" width="128" height="5" rx="2.5" />
                <rect x="26" y="52" width="112" height="5" rx="2.5" />
                <rect x="26" y="62" width="70" height="5" rx="2.5" />
            </g>
            {/* ripples of the two taps */}
            {[0.14, 0.24].map((k, i) => (
                <circle key={i} cx="168" cy="88" r="4" className="sn-ca-ripple" opacity="0">
                    <animate attributeName="r" dur={T} repeatCount="indefinite" values="4;4;20;20" keyTimes={`0;${k};${k + 0.08};1`} />
                    <animate attributeName="opacity" dur={T} repeatCount="indefinite" values="0;0.9;0;0" keyTimes={`0;${k};${k + 0.08};1`} />
                </circle>
            ))}
            {/* the sphere that becomes the bar */}
            <rect className="sn-ca-orb" x="160" y="80" width="16" height="16" rx="8" opacity="0">
                <animate attributeName="x" dur={T} repeatCount="indefinite" values="168;160;139;62;62" keyTimes="0;0.28;0.42;0.54;1" calcMode="spline" keySplines={`${spline};${spline};${spline};0 0 1 1`} />
                <animate attributeName="y" dur={T} repeatCount="indefinite" values="88;80;98;120;120" keyTimes="0;0.28;0.42;0.54;1" calcMode="spline" keySplines={`${spline};${spline};${spline};0 0 1 1`} />
                <animate attributeName="width" dur={T} repeatCount="indefinite" values="0;16;20;116;116" keyTimes="0;0.28;0.42;0.54;1" calcMode="spline" keySplines={`${spline};${spline};${spline};0 0 1 1`} />
                <animate attributeName="height" dur={T} repeatCount="indefinite" values="0;16;18;22;22" keyTimes="0;0.28;0.42;0.54;1" calcMode="spline" keySplines={`${spline};${spline};${spline};0 0 1 1`} />
                <animate attributeName="rx" dur={T} repeatCount="indefinite" values="0;8;9;11;11" keyTimes="0;0.28;0.42;0.54;1" />
                <animate attributeName="opacity" dur={T} repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.26;0.29;0.88;0.95;1" />
            </rect>
            {/* the menu items appearing in the bar */}
            <g className="sn-ca-items" opacity="0">
                {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={76 + i * 22} cy="131" r="3.4" />)}
                <animate attributeName="opacity" dur={T} repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes="0;0.53;0.6;0.88;0.95;1" />
            </g>
            {/* the finger (touch) or the pointer (mouse) */}
            <g className="sn-ca-hand">
                <animateTransform attributeName="transform" type="translate" dur={T} repeatCount="indefinite"
                    values="34 30;0 0;0 0;0 -5;0 0;0 -5;0 0;34 30;34 30" keyTimes="0;0.1;0.12;0.16;0.19;0.22;0.25;0.38;1" />
                <animate attributeName="opacity" dur={T} repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;0.08;0.3;0.38;1" />
                {touch ? (
                    <g transform="translate(168 88)">
                        <circle r="9" className="sn-ca-tip" />
                        <path d="M-6 6 L-12 40 L14 40 L9 6 Z" className="sn-ca-finger" />
                    </g>
                ) : (
                    <path transform="translate(168 88)" d="M0 0 L0 20 L5 15 L9 24 L13 22 L9 13 L16 13 Z" className="sn-ca-cursor" />
                )}
            </g>
        </svg>
    )
}
