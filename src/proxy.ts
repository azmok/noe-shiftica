import { NextResponse, type NextRequest } from 'next/server'
import { safeReturnPath } from '@/plugins/draftPreviewGuard/returnPath'
import { isBlockedBot, isGuardedPath } from '@/plugins/botGuard/policy'

/**
 * 1. Bots that are not search engines (src/plugins/botGuard) get 403 before any page is rendered.
 * 2. Sends the native Payload admin login (`/admin/login`) to our custom 2-step
 * login (`/2fa-login`, password + passkey).
 *
 * Break-glass: setting the `DISABLE_2FA` env var leaves the native login intact
 * so an admin can always get back in if the 2FA flow ever breaks.
 *
 * (Next.js 16 renamed the `middleware` convention to `proxy`.)
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname !== '/admin/login') {
    if (isGuardedPath(pathname) && isBlockedBot(request.headers.get('user-agent'))) {
      return new NextResponse('Forbidden', {
        status: 403,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
      })
    }
    return NextResponse.next()
  }

  if (process.env.DISABLE_2FA === 'true') return NextResponse.next()

  const url = request.nextUrl.clone()
  url.pathname = '/2fa-login'
  // Keep only the return path (e.g. a draft preview sends ?redirect=/dev/<slug>/preview);
  // it is validated again on the login page before it is used.
  const returnTo = request.nextUrl.searchParams.get('redirect')
  url.search = ''
  if (returnTo) url.searchParams.set('redirect', safeReturnPath(returnTo))
  return NextResponse.redirect(url)
}

export const config = {
  // '/admin/login' for the 2FA redirect; every page for the bot guard
  // (not APIs, the admin, Next.js files or robots.txt — isGuardedPath says the same).
  matcher: ['/admin/login', '/((?!api|admin|_payload|next-api|_next|robots\\.txt).*)'],
}
