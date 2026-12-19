import { themeInitScript } from './theme'

/** Put in <head> (root layout): applies the theme before the page is painted. */
export function ThemeScript() {
    return <script id="noe-theme-init" dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
}
