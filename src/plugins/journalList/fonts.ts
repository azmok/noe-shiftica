import localFont from "next/font/local"

// JetBrains Mono (latin only, variable 100–800, OFL-1.1, from @fontsource-variable/jetbrains-mono 5.3.1):
// the Layered Journal's technical monospaced face — numbers, dates, labels, captions. Self-hosted like
// chapterReader/fonts.ts. Japanese text falls back to the device's own font.
export const jetbrainsMono = localFont({
    src: "./fonts/jetbrains-mono-latin-variable.woff2",
    variable: "--font-jb-mono",
    display: "swap",
    weight: "100 800",
    preload: false,
})
