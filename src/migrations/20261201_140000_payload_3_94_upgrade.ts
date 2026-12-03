import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Columns that Payload 3.94 expects (security upgrade from 3.79.0).
 *   users.reset_password_requested_at  rate-limits "forgot password" requests (added in Payload 3.9x)
 *   media._objectkey / videos._objectkey  storage object key for upload collections
 *
 * Found by diffing `payload generate:db-schema` output of 3.79.0 vs 3.94.2.
 * db.execute(sql`...`) only, so it runs with `pnpm db:migrate:https`. Idempotent (IF NOT EXISTS).
 * It only adds nullable columns; existing columns and data are untouched.
 * Run it on production BEFORE the upgraded code is merged/rolled out, otherwise every query
 * on users / media / videos fails with "column does not exist".
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_password_requested_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "_objectkey" varchar;
  ALTER TABLE "videos" ADD COLUMN IF NOT EXISTS "_objectkey" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "users" DROP COLUMN IF EXISTS "reset_password_requested_at";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "_objectkey";
  ALTER TABLE "videos" DROP COLUMN IF EXISTS "_objectkey";`)
}
