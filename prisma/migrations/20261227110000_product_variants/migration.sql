CREATE TABLE "ProductVariant" (
  "id" SERIAL NOT NULL,
  "productId" INTEGER NOT NULL,
  "optionKey" TEXT NOT NULL,
  "options" JSONB NOT NULL,
  "sku" TEXT,
  "image" TEXT,
  "basePrice" INTEGER,
  "commissionPercent" INTEGER,
  "price" INTEGER NOT NULL,
  "originalPrice" INTEGER NOT NULL,
  "discount" INTEGER NOT NULL DEFAULT 0,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "reservedStock" INTEGER NOT NULL DEFAULT 0,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

INSERT INTO "ProductVariant" (
  "productId", "optionKey", "options", "price", "originalPrice", "discount",
  "basePrice", "commissionPercent", "stock", "reservedStock", "isDefault",
  "isActive", "updatedAt"
)
SELECT "id", '__DEFAULT__', '{}'::jsonb, "price", "originalPrice", "discount",
  "basePrice", "commissionPercent", "stock", "reservedStock", true, true, CURRENT_TIMESTAMP
FROM "Product";

ALTER TABLE "CartItem" ADD COLUMN "variantId" INTEGER;
UPDATE "CartItem" c SET "variantId" = v."id"
FROM "ProductVariant" v
WHERE v."productId" = c."productId" AND v."isDefault" = true;
ALTER TABLE "CartItem" ALTER COLUMN "variantId" SET NOT NULL;
ALTER TABLE "CartItem" DROP CONSTRAINT "CartItem_userId_productId_key";
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
CREATE UNIQUE INDEX "CartItem_userId_variantId_key" ON "CartItem"("userId", "variantId");
CREATE INDEX "CartItem_productId_idx" ON "CartItem"("productId");

ALTER TABLE "OrderItem"
  ADD COLUMN "variantId" INTEGER,
  ADD COLUMN "variantSkuAtPurchase" TEXT,
  ADD COLUMN "variantOptionsAtPurchase" JSONB;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill historical order lines as the default variant so outstanding
-- reservations/payments continue to consume and release the same inventory.
UPDATE "OrderItem" oi
SET
  "variantId" = v."id",
  "variantOptionsAtPurchase" = '{}'::jsonb
FROM "ProductVariant" v
WHERE v."productId" = oi."productId"
  AND v."isDefault" = true
  AND oi."variantId" IS NULL;

CREATE UNIQUE INDEX "ProductVariant_productId_optionKey_key" ON "ProductVariant"("productId", "optionKey");
CREATE UNIQUE INDEX "ProductVariant_productId_sku_key" ON "ProductVariant"("productId", "sku");
CREATE INDEX "ProductVariant_productId_isActive_idx" ON "ProductVariant"("productId", "isActive");
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem"("variantId");

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_stock_nonnegative_check"
  CHECK ("stock" >= 0),
  ADD CONSTRAINT "ProductVariant_reserved_nonnegative_check"
  CHECK ("reservedStock" >= 0 AND "reservedStock" <= "stock");
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;


-- Ensure newly created products always have a safe default variant.
CREATE OR REPLACE FUNCTION "create_default_product_variant"()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO "ProductVariant" (
    "productId", "optionKey", "options", "price", "originalPrice",
    "discount", "basePrice", "commissionPercent", "stock",
    "reservedStock", "isDefault", "isActive", "updatedAt"
  ) VALUES (
    NEW."id", '__DEFAULT__', '{}'::jsonb, NEW."price",
    NEW."originalPrice", NEW."discount", NEW."basePrice",
    NEW."commissionPercent", NEW."stock", NEW."reservedStock",
    true, true, CURRENT_TIMESTAMP
  )
  ON CONFLICT ("productId", "optionKey") DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Product_create_default_variant"
AFTER INSERT ON "Product"
FOR EACH ROW
EXECUTE FUNCTION "create_default_product_variant"();
