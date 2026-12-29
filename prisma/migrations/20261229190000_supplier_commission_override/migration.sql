ALTER TABLE "User"
ADD COLUMN "commissionPercentOverride" INTEGER;

ALTER TABLE "User"
ADD CONSTRAINT "User_commissionPercentOverride_check"
CHECK (
  "commissionPercentOverride" IS NULL
  OR "commissionPercentOverride" BETWEEN 0 AND 100
);
