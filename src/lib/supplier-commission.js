import { calculateProductPricing } from "@/lib/pricing";
import { getCommissionTiers } from "@/lib/commission-settings";

/**
 * Recalculate one non-archived product and its active variants using the
 * supplier's effective commission. Historical order snapshots are untouched.
 */
export async function repriceProductWithCommission(
  tx,
  productId,
  commissionPercentOverride = null,
  commissionTiers = null
) {
  const effectiveCommissionTiers =
    commissionTiers ?? await getCommissionTiers(tx);

  const product = await tx.product.findFirst({
    where: {
      id: productId,
      deletedAt: null,
    },
    select: {
      id: true,
      basePrice: true,
      discount: true,
    },
  });

  if (!product) {
    return { repriced: false, repricedVariants: 0 };
  }

  const variants = await tx.productVariant.findMany({
    where: {
      productId: product.id,
      isActive: true,
    },
    select: {
      id: true,
      basePrice: true,
      discount: true,
    },
  });

  const calculatedVariants = [];

  for (const variant of variants) {
    const basePrice = variant.basePrice ?? product.basePrice;
    if (!Number.isSafeInteger(basePrice) || basePrice <= 0) continue;

    const pricing = calculateProductPricing({
      basePrice,
      discount: variant.discount ?? product.discount ?? 0,
      commissionPercentOverride,
      commissionTiers: effectiveCommissionTiers,
    });

    await tx.productVariant.update({
      where: { id: variant.id },
      data: {
        basePrice: pricing.basePrice,
        commissionPercent: pricing.commissionPercent,
        price: pricing.price,
        originalPrice: pricing.originalPrice,
        discount: pricing.discount,
      },
    });

    calculatedVariants.push(pricing);
  }

  if (calculatedVariants.length > 0) {
    const representative = calculatedVariants.reduce((lowest, current) =>
      current.price < lowest.price ? current : lowest
    );

    await tx.product.update({
      where: { id: product.id },
      data: {
        basePrice: representative.basePrice,
        commissionPercent: representative.commissionPercent,
        price: representative.price,
        originalPrice: representative.originalPrice,
        discount: representative.discount,
      },
    });

    return {
      repriced: true,
      repricedVariants: calculatedVariants.length,
    };
  }

  if (!Number.isSafeInteger(product.basePrice) || product.basePrice <= 0) {
    return { repriced: false, repricedVariants: 0 };
  }

  const pricing = calculateProductPricing({
    basePrice: product.basePrice,
    discount: product.discount ?? 0,
    commissionPercentOverride,
    commissionTiers: effectiveCommissionTiers,
  });

  await tx.product.update({
    where: { id: product.id },
    data: {
      basePrice: pricing.basePrice,
      commissionPercent: pricing.commissionPercent,
      price: pricing.price,
      originalPrice: pricing.originalPrice,
      discount: pricing.discount,
    },
  });

  return { repriced: true, repricedVariants: 0 };
}

/**
 * Recalculate all non-archived products owned by one supplier when their
 * commission override changes.
 */
export async function repriceSupplierProducts(
  tx,
  supplierId,
  commissionPercentOverride
) {
  const commissionTiers = await getCommissionTiers(tx);
  const products = await tx.product.findMany({
    where: {
      supplierId,
      deletedAt: null,
    },
    select: { id: true },
  });

  let repricedProducts = 0;
  let repricedVariants = 0;

  for (const product of products) {
    const result = await repriceProductWithCommission(
      tx,
      product.id,
      commissionPercentOverride,
      commissionTiers
    );

    if (result.repriced) repricedProducts += 1;
    repricedVariants += result.repricedVariants;
  }

  return { repricedProducts, repricedVariants };
}
