ALTER TYPE "LogAction" ADD VALUE IF NOT EXISTS 'UPDATE_COMMISSION_SETTINGS';

CREATE TABLE "CommissionSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "tiers" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommissionSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CommissionSettings_singleton_check" CHECK ("id" = 1)
);

INSERT INTO "CommissionSettings" ("id", "tiers", "updatedAt")
VALUES (
    1,
    '[{"maxPrice":1000000,"percent":15},{"maxPrice":3000000,"percent":14},{"maxPrice":10000000,"percent":13},{"maxPrice":30000000,"percent":12},{"maxPrice":100000000,"percent":11},{"maxPrice":null,"percent":10}]'::jsonb,
    CURRENT_TIMESTAMP
);
