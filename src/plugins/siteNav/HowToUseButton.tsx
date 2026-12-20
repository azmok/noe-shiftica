"use client"

import React from "react"
import { COACH_EVENT } from "./NavCoach"

/** Footer → Support: shows the first-visit guide for the hidden nav again. */
export function HowToUseButton({ className }: { className?: string }) {
    return (
        <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(COACH_EVENT))}>
            How to use this website
        </button>
    )
}
