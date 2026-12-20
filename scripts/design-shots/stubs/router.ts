// next/navigation for the Journal wave demo (wave-demo.mjs): the router lives on window (wave-entry.tsx).
type R = { push: (href: string, o?: unknown) => void; replace: (href: string, o?: unknown) => void; prefetch: (href: string) => void }
export function useRouter(): R {
    return (window as unknown as { __router: R }).__router
}
export function usePathname() {
    return location.pathname
}
