// next/navigation in the offline demo: the list's hash (#blog / #dev) stands for the path.
import { useEffect, useState } from "react"
const pathOf = () => (location.hash === "#dev" ? "/dev" : "/blog")
export function usePathname() {
    const [p, setP] = useState(pathOf)
    useEffect(() => {
        const on = () => setP(pathOf())
        window.addEventListener("hashchange", on)
        return () => window.removeEventListener("hashchange", on)
    }, [])
    return p
}
export function useRouter() {
    return { push: (u: string) => { location.href = u }, replace: (u: string) => { location.replace(u) }, prefetch: () => {}, back: () => history.back(), refresh: () => {} }
}
