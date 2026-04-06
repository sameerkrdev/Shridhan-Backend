-- Add nullable first for existing rows, backfill, then enforce NOT NULL.
ALTER TABLE "FixDeposit" ADD COLUMN "originalMaturityAmount" DECIMAL(14,2);

UPDATE "FixDeposit"
SET "originalMaturityAmount" = "maturityAmount"
WHERE "originalMaturityAmount" IS NULL;

ALTER TABLE "FixDeposit" ALTER COLUMN "originalMaturityAmount" SET NOT NULL;
