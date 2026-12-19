import localFont from "next/font/local"

// Inter Tight (latin only, variable 100–900, OFL-1.1, from @fontsource-variable/inter-tight 5.3.1):
// the Editorial Studio label face — kicker, meta, table heads, TOC numbers. Self-hosted for the same
// reason as homeFonts.ts. Japanese text stays on the device's own font (no Noto Sans JP web font:
// see the note in app/(frontend)/layout.tsx).
export const interTight = localFont({
    src: "./fonts/inter-tight-latin-variable.woff2",
    variable: "--font-inter-tight",
    display: "swap",
    weight: "100 900",
    preload: false,
})
