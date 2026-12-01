import 'dotenv/config'

/**
 * Payload Admin Password Reset Script (Local API)
 *
 * Usage (values come from the environment so nothing secret is ever committed):
 *   RESET_EMAIL=you@example.com RESET_PASSWORD='<new strong password>' pnpm tsx src/scripts/reset-admin-password.ts
 *
 * The new password is never printed. It also clears the login lockout.
 */

async function main() {
  const TARGET_EMAIL = process.env.RESET_EMAIL?.trim()
  const NEW_PASSWORD = process.env.RESET_PASSWORD

  if (!TARGET_EMAIL || !NEW_PASSWORD) {
    console.error('❌ Set RESET_EMAIL and RESET_PASSWORD in the environment.')
    process.exit(1)
  }
  if (NEW_PASSWORD.length < 12) {
    console.error('❌ RESET_PASSWORD must be at least 12 characters.')
    process.exit(1)
  }

  // Payloadを環境変数込みで動かすための動的インポート
  const { getPayload } = await import('payload')
  const { default: configPromise } = await import('../payload.config')

  console.log('🚀 Initializing Payload...')
  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'users',
    where: {
      email: { equals: TARGET_EMAIL },
    },
    overrideAccess: true,
  })

  if (result.docs.length === 0) {
    console.error('❌ User not found for RESET_EMAIL.')
    process.exit(1)
  }

  const user = result.docs[0]

  try {
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        password: NEW_PASSWORD,
        // Ensure account is not locked
        loginAttempts: 0,
        lockUntil: null,
      } as any,
      overrideAccess: true,
    })

    console.log(`✅ Password updated for user ID ${user.id}.`)
    process.exit(0)
  } catch (error) {
    console.error('❌ Failed to update password:', error)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('❌ Script failed:', err)
  process.exit(1)
})
