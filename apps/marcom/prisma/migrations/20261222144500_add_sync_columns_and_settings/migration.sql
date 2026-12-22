-- Ensure last_synced_at exists on internal_contents and endorsements
-- and marcom_settings table exists for fresh deployments running `prisma migrate deploy`.
ALTER TABLE "internal_contents"
  ADD COLUMN IF NOT EXISTS "last_synced_at" TIMESTAMPTZ;

ALTER TABLE "endorsements"
  ADD COLUMN IF NOT EXISTS "last_synced_at" TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS "marcom_settings" (
  "key" TEXT PRIMARY KEY,
  "value" TEXT NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
