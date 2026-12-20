// Light / dark theme for the blog pages (ai-brains common/ui-standards.md「2. ライト／ダークの切り替え」).
// First visit follows the OS (prefers-color-scheme); a choice made with the toggle is kept in
// localStorage and wins from then on. The theme lives on <html data-theme="light|dark">; only
// CSS scoped to the pages that support it (.nt-scope, #article-page .cr) reacts to it, so the
// rest of the site stays dark.

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'noe-theme'

export const isTheme = (v: unknown): v is Theme => v === 'light' || v === 'dark'

/** The theme to use: the stored choice, else the OS setting. */
export function resolveTheme(stored: string | null, systemDark: boolean): Theme {
    return isTheme(stored) ? stored : systemDark ? 'dark' : 'light'
}

export const nextTheme = (t: Theme): Theme => (t === 'dark' ? 'light' : 'dark')

/**
 * Inline script for <head>: sets data-theme before the first paint so a light page never
 * flashes dark (or the other way round). Kept tiny and dependency-free.
 */
export function themeInitScript(key: string = THEME_KEY): string {
    const k = JSON.stringify(key)
    return `(function(){try{var t=localStorage.getItem(${k});if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="dark"}})();`
}
