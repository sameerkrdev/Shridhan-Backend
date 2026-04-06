-- AlterEnum
ALTER TYPE "MaturityCalculationMethod" ADD VALUE 'SIMPLE_INTEREST';
ALTER TYPE "MaturityCalculationMethod" ADD VALUE 'COMPOUNDING_INTEREST';

-- Migrate legacy interest-at-maturity plans to explicit simple interest
UPDATE "FixedDepositProjectType"
SET "maturityCalculationMethod" = 'SIMPLE_INTEREST'
WHERE "maturityCalculationMethod" = 'INTEREST_MATURITY';
