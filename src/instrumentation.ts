/**
 * Runs once when the Next.js server starts (Next.js instrumentation hook).
 *
 * Fail closed on a missing PAYLOAD_SECRET. payload.config.ts falls back to a placeholder
 * secret so `next build` can run without it — but that placeholder is in this public
 * repository, so a production server running with it would accept admin session tokens
 * (JWTs) that anyone can forge. Refuse to start instead.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NODE_ENV !== 'production') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'PAYLOAD_SECRET is not set. Refusing to start: the build-time fallback secret is public, ' +
        'so admin sessions could be forged. Set PAYLOAD_SECRET (Secret Manager) and redeploy.',
    )
  }
}
