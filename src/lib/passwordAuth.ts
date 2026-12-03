/**
 * Password verification for the custom 2FA login (`/api/2fa/password`).
 *
 * The route reads the raw users row itself (it cannot go through Payload's login
 * operation, which the Users `afterLogin` hook blocks on purpose), so it has to
 * understand Payload's stored hash formats:
 *
 * - legacy (Payload < 3.90):        hex, pbkdf2-sha256, 25 000 iterations, 512-byte key
 * - `pbkdf2-sha256-v1:<hex>`:       600 000 iterations, 32-byte key (Payload >= 3.90 default)
 * - `pbkdf2-sha256-100k-v1:<hex>`:  100 000 iterations, 32-byte key
 *
 * Mirrors `getPasswordHashParameters` / `authenticateLocalStrategy` in
 * node_modules/payload/dist/auth/strategies/local, which are not exported.
 * If Payload adds a new prefix, unknown hashes fail closed (login rejected).
 */
import crypto from 'crypto'

const PREFIXES: ReadonlyArray<{ prefix: string; iterations: number }> = [
  { prefix: 'pbkdf2-sha256-100k-v1:', iterations: 100_000 },
  { prefix: 'pbkdf2-sha256-v1:', iterations: 600_000 },
]
const CURRENT_KEY_LENGTH = 32
const LEGACY_ITERATIONS = 25_000
const LEGACY_KEY_LENGTH = 512

export type HashParameters = { hash: string; iterations: number; keyLength: number }

export function getHashParameters(stored: string): HashParameters | null {
  for (const { prefix, iterations } of PREFIXES) {
    if (stored.startsWith(prefix)) {
      return { hash: stored.slice(prefix.length), iterations, keyLength: CURRENT_KEY_LENGTH }
    }
  }
  // A colon means some other versioned format we do not know: fail closed.
  if (stored.includes(':')) return null
  return { hash: stored, iterations: LEGACY_ITERATIONS, keyLength: LEGACY_KEY_LENGTH }
}

const pbkdf2 = (password: string, salt: string, iterations: number, keyLength: number) =>
  new Promise<Buffer>((resolve, reject) => {
    crypto.pbkdf2(password, salt, iterations, keyLength, 'sha256', (err, derived) =>
      err ? reject(err) : resolve(derived),
    )
  })

/** Constant-time check of a password against Payload's stored `hash` + `salt`. */
export async function verifyPayloadPassword(password: string, hash: unknown, salt: unknown): Promise<boolean> {
  if (typeof password !== 'string' || typeof hash !== 'string' || typeof salt !== 'string') return false
  const params = getHashParameters(hash)
  if (!params) return false
  try {
    const derived = await pbkdf2(password, salt, params.iterations, params.keyLength)
    const stored = Buffer.from(params.hash, 'hex')
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored)
  } catch {
    return false
  }
}

/** True while the account is locked by too many failed attempts (same rule as Payload's isUserLocked). */
export function isLocked(lockUntil: unknown, now = Date.now()): boolean {
  if (!lockUntil) return false
  const until = new Date(lockUntil as string | number | Date).getTime()
  return Number.isFinite(until) && until > now
}
