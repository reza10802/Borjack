import { calculateProductPricing } from "@/lib/pricing";

/**
 * Recalculate all non-archived products owned by a supplier when their
 * commission override changes. Historical OrderItem snapshots are untouched.
 */
export async function repriceSupplierProducts(
  tx,
  supplierId,
  commissionPercentOverride
) {
  const products = await tx.product.findMany({
    where: {
      supplierId,
      deletedAt: null,
    },
    select: {
      id: true,
      basePrice: true,
      discount: true,
    },
  });

  let repricedProducts = 0;
  let repricedVariants = 0;

  for (const product of products) {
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
      repricedVariants += 1;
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

      repricedProducts += 1;
      continue;
    }

    if (!Number.isSafeInteger(product.basePrice) || product.basePrice <= 0) {
      continue;
    }

    const pricing = calculateProductPricing({
      basePrice: product.basePrice,
      discount: product.discount ?? 0,
      commissionPercentOverride,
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

    repricedProducts += 1;
  }

  return { repricedProducts, repricedVariants };
}
