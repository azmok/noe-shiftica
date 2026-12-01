import { describe, it, expect } from 'vitest'
import crypto from 'crypto'
import { getHashParameters, isLocked, verifyPayloadPassword } from '@/lib/passwordAuth'

const salt = crypto.randomBytes(32).toString('hex')
const legacyHash = (pw: string) => crypto.pbkdf2Sync(pw, salt, 25_000, 512, 'sha256').toString('hex')
const v1Hash = (pw: string, iterations = 600_000, prefix = 'pbkdf2-sha256-v1:') =>
  prefix + crypto.pbkdf2Sync(pw, salt, iterations, 32, 'sha256').toString('hex')

describe('verifyPayloadPassword', () => {
  it('accepts the legacy (Payload < 3.90) hash format', async () => {
    expect(await verifyPayloadPassword('correct horse', legacyHash('correct horse'), salt)).toBe(true)
    expect(await verifyPayloadPassword('wrong', legacyHash('correct horse'), salt)).toBe(false)
  })

  it('accepts the pbkdf2-sha256-v1 format written by Payload >= 3.90', async () => {
    const hash = v1Hash('correct horse')
    expect(await verifyPayloadPassword('correct horse', hash, salt)).toBe(true)
    expect(await verifyPayloadPassword('wrong', hash, salt)).toBe(false)
  })

  it('accepts the 100k-iteration format', async () => {
    const hash = v1Hash('pw', 100_000, 'pbkdf2-sha256-100k-v1:')
    expect(await verifyPayloadPassword('pw', hash, salt)).toBe(true)
  })

  it('fails closed on unknown formats and missing values', async () => {
    expect(getHashParameters('argon2id-v9:abcd')).toBeNull()
    expect(await verifyPayloadPassword('pw', 'argon2id-v9:abcd', salt)).toBe(false)
    expect(await verifyPayloadPassword('pw', undefined, salt)).toBe(false)
    expect(await verifyPayloadPassword('pw', legacyHash('pw'), undefined)).toBe(false)
  })
})

describe('isLocked', () => {
  it('is locked only while lockUntil is in the future', () => {
    const now = Date.now()
    expect(isLocked(null, now)).toBe(false)
    expect(isLocked(new Date(now + 60_000).toISOString(), now)).toBe(true)
    expect(isLocked(new Date(now - 60_000).toISOString(), now)).toBe(false)
  })
})
