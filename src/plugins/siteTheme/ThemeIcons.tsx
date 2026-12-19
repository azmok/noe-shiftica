// Theme icons (2026-12-20, drawn for Noe Shiftica — not the ui-kit defaults).
// 24×24 grid, currentColor, 1.75 stroke with round ends, so they sit with the site's other line icons.

/** Light theme: a solid disc with eight short rays. */
export function SunIcon(props: React.SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false" {...props}>
            <circle cx="12" cy="12" r="4.25" fill="currentColor" />
            <g stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M12 2.75v2.5M12 18.75v2.5M2.75 12h2.5M18.75 12h2.5" />
                <path d="M5.46 5.46l1.77 1.77M16.77 16.77l1.77 1.77M5.46 18.54l1.77-1.77M16.77 7.23l1.77-1.77" />
            </g>
        </svg>
    )
}

/** Dark theme: a crescent with two small stars. */
export function MoonIcon(props: React.SVGProps<SVGSVGElement>) {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true" focusable="false" {...props}>
            <path d="M19.9 14.9A8.25 8.25 0 0 1 9.1 4.1a8.25 8.25 0 1 0 10.8 10.8Z" fill="currentColor" />
            <circle cx="17.25" cy="4.75" r="1.1" fill="currentColor" />
            <circle cx="20.5" cy="9" r=".75" fill="currentColor" />
        </svg>
    )
}
