-- AlterTable
ALTER TABLE "outlets" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'active';

-- Backfill existing inactive outlets
UPDATE "outlets" SET "status" = 'inactive' WHERE "is_active" = false AND "status" = 'active';

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_outlets_status" ON "outlets"("status");
