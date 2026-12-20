import React from "react"
// next/link in the offline demo: a plain link (prefetch / scroll are Next-only props, dropped).
type Props = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean | null; scroll?: boolean }
export default function Link({ href, children, prefetch, scroll, ...p }: Props) {
    void prefetch; void scroll
    return <a href={href} {...p}>{children}</a>
}
