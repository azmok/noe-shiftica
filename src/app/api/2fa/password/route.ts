import { NextResponse, type NextRequest } from 'next/server'
import { getPayload, incrementLoginAttempts } from 'payload'
import config from '@payload-config'
import { isLocked, verifyPayloadPassword } from '@/lib/passwordAuth'
import {
  PENDING_2FA_COOKIE,
  pending2faCookieOptions,
  signPending2fa,
  mintPayloadSessionCookie,
} from '@/lib/webauthn'

/**
 * First factor of true 2FA: verify email + password.
 *
 * Outcomes:
 * - `logged-in`    → full session minted immediately. Happens when the user has
 *                    no passkey yet (bootstrap: they must log in to enroll one)
 *                    or when the `DISABLE_2FA` break-glass env is set.
 * - `need-passkey` → password is correct but the user has a passkey, so a second
 *                    factor is required. We hand back a short-lived `pending-2fa`
 *                    cookie that the passkey verify endpoint will demand.
 *
 * No session is ever granted on password alone when 2FA is active.
 */
export async function POST(request: NextRequest) {
  const payload = await getPayload({ config })
  const body = await request.json().catch(() => null)
  const email = body?.email
  const password = body?.password

  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return NextResponse.json({ error: 'メールとパスワードを入力してください' }, { status: 400 })
  }
  if (email.length > 320 || password.length > 1024) {
    return NextResponse.json({ error: 'メールアドレスまたはパスワードが違います' }, { status: 401 })
  }

  const usersConfig = payload.collections['users'].config
  const maxLoginAttemptsEnabled = (usersConfig.auth?.maxLoginAttempts ?? 0) > 0

  // db.findOne returns the raw row including the hidden hash/salt and lockout columns.
  const user = await payload.db.findOne<{
    id: string | number
    hash?: string
    salt?: string
    loginAttempts?: number | null
    lockUntil?: string | null
  }>({
    collection: 'users',
    where: { email: { equals: email.toLowerCase().trim() } },
  })

  const invalid = () => NextResponse.json({ error: 'メールアドレスまたはパスワードが違います' }, { status: 401 })
  const locked = () =>
    NextResponse.json(
      { error: 'ログインの失敗が続いたため、しばらくロックしています。時間をおいて再度お試しください' },
      { status: 429 },
    )
  if (!user || typeof user.hash !== 'string' || typeof user.salt !== 'string') {
    return invalid()
  }

  // Honour Payload's brute-force lockout (maxLoginAttempts / lockTime). This route reads
  // the row itself, so without these checks it would allow unlimited password guessing.
  if (maxLoginAttemptsEnabled && isLocked(user.lockUntil)) return locked()

  // Supports both the legacy hash and the `pbkdf2-sha256-v1:` format Payload >= 3.90 writes.
  const ok = await verifyPayloadPassword(password, user.hash, user.salt)
  if (!ok) {
    if (maxLoginAttemptsEnabled) {
      await incrementLoginAttempts({
        collection: usersConfig,
        payload,
        user: { ...user, collection: 'users' } as never,
      })
    }
    return invalid()
  }

  if (maxLoginAttemptsEnabled) {
    // Re-check: parallel bad attempts may have locked the account meanwhile (same as Payload's login).
    const fresh = await payload.db.findOne<{ id: string | number; loginAttempts?: number | null; lockUntil?: string | null }>({
      collection: 'users',
      where: { id: { equals: user.id } },
    })
    if (isLocked(fresh?.lockUntil)) return locked()
    if (fresh && (fresh.lockUntil || (fresh.loginAttempts ?? 0) > 0)) {
      await payload.db.updateOne({
        collection: 'users',
        id: user.id,
        data: { loginAttempts: 0, lockUntil: null },
        returning: false,
      })
    }
  }

  const disable2fa = process.env.DISABLE_2FA === 'true'
  const passkeys = await payload.count({
    collection: 'passkeys',
    where: { user: { equals: user.id } },
  })
  const hasPasskey = passkeys.totalDocs > 0

  // Bootstrap (no passkey yet) or break-glass → log in with password alone.
  if (disable2fa || !hasPasskey) {
    const fullUser = await payload.findByID({ collection: 'users', id: user.id, depth: 0 })
    const cookie = await mintPayloadSessionCookie(payload, fullUser)
    const res = NextResponse.json({ status: 'logged-in' })
    res.cookies.set(cookie.name, cookie.value, cookie.options)
    return res
  }

  // Password OK + passkey on file → demand the second factor.
  const pending = signPending2fa(payload.secret, user.id)
  const res = NextResponse.json({ status: 'need-passkey' })
  res.cookies.set(PENDING_2FA_COOKIE, pending, pending2faCookieOptions)
  return res
}
