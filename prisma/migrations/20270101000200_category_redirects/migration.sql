ALTER TYPE "LogAction" ADD VALUE IF NOT EXISTS 'MIGRATE_CATEGORIES';

CREATE TABLE "CategoryRedirect" (
    "id" SERIAL NOT NULL,
    "oldSlug" TEXT NOT NULL,
    "targetCategoryId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CategoryRedirect_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CategoryRedirect_oldSlug_key"
ON "CategoryRedirect"("oldSlug");

CREATE INDEX "CategoryRedirect_targetCategoryId_idx"
ON "CategoryRedirect"("targetCategoryId");

ALTER TABLE "CategoryRedirect"
ADD CONSTRAINT "CategoryRedirect_targetCategoryId_fkey"
FOREIGN KEY ("targetCategoryId") REFERENCES "Category"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
