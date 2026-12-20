"use client"

import { useCallback, useEffect } from "react"
import { MoonIcon, SunIcon } from "./ThemeIcons"
import "./theme.css"
import { THEME_KEY, isTheme, nextTheme, resolveTheme, type Theme } from "./theme"

const readStored = (): string | null => {
    try {
        return window.localStorage.getItem(THEME_KEY)
    } catch {
        return null
    }
}

const current = (): Theme => {
    const t = document.documentElement.dataset.theme
    return isTheme(t) ? t : resolveTheme(readStored(), window.matchMedia("(prefers-color-scheme: dark)").matches)
}

/**
 * Round icon button that flips light / dark. Both icons are rendered and CSS shows the right one
 * (`html[data-theme]`), so the server HTML is correct before hydration and nothing flickers.
 * Dark shows the sun (tap → light), light shows the moon (tap → dark).
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
    // No stored choice yet: keep following the OS when it switches (e.g. auto dark at night).
    useEffect(() => {
        const mq = window.matchMedia("(prefers-color-scheme: dark)")
        const onChange = () => {
            if (!isTheme(readStored())) document.documentElement.dataset.theme = mq.matches ? "dark" : "light"
        }
        mq.addEventListener("change", onChange)
        return () => mq.removeEventListener("change", onChange)
    }, [])

    const toggle = useCallback(() => {
        const t = nextTheme(current())
        document.documentElement.dataset.theme = t
        try {
            window.localStorage.setItem(THEME_KEY, t)
        } catch {
            /* private mode etc.: still switch for this page */
        }
    }, [])

    return (
        <button
            type="button"
            className={`nt-toggle ${className}`.trim()}
            onClick={toggle}
            aria-label="ライト／ダークを切り替える"
            title="ライト／ダーク"
        >
            <SunIcon className="nt-ico nt-ico-sun" />
            <MoonIcon className="nt-ico nt-ico-moon" />
        </button>
    )
}
