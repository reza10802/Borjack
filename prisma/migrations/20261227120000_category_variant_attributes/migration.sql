ALTER TABLE "Category"
ADD COLUMN "variantAttributes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "inheritVariantAttributes" BOOLEAN NOT NULL DEFAULT true;
