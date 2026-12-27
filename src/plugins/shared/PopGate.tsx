"use client"
import { useLayoutEffect } from "react"
import { installPopGate } from "./popGate"

/** In the site's layout, so that the listener is there before the router's (popGate.ts). */
export function PopGate() {
    useLayoutEffect(installPopGate, [])
    return null
}
