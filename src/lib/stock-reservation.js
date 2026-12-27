export class StockUnavailableError extends Error {
  constructor(productId, variantId = null) {
    super(`Insufficient available stock for product ${productId}${variantId ? " variant " + variantId : ""}`);
    this.name = "StockUnavailableError";
    this.code = "STOCK_UNAVAILABLE";
    this.productId = productId;
    this.variantId = variantId;
  }
}

export class StockReservationIntegrityError extends Error {
  constructor(productId, variantId = null) {
    super(`Stock reservation inconsistency for product ${productId}${variantId ? " variant " + variantId : ""}`);
    this.name = "StockReservationIntegrityError";
    this.code = "STOCK_RESERVATION_INTEGRITY";
    this.productId = productId;
    this.variantId = variantId;
  }
}

export function getOrderStockEntries(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Order has no items");
  }

  const quantities = new Map();
  for (const item of items) {
    const productId = Number(item.productId);
    const variantId = item.variantId == null ? null : Number(item.variantId);
    const quantity = Number(item.quantity);

    if (
      !Number.isSafeInteger(productId) || productId <= 0 ||
      (variantId !== null && (!Number.isSafeInteger(variantId) || variantId <= 0)) ||
      !Number.isSafeInteger(quantity) || quantity <= 0
    ) {
      throw new Error("Invalid order item");
    }

    const key = variantId === null ? "product:" + productId : "variant:" + variantId;
    const previous = quantities.get(key);
    const total = (previous?.quantity || 0) + quantity;
    if (!Number.isSafeInteger(total)) {
      throw new Error("Invalid aggregated stock quantity");
    }
    quantities.set(key, { productId, variantId, quantity: total });
  }

  return [...quantities.values()].sort((a, b) =>
    a.productId - b.productId || Number(a.variantId || 0) - Number(b.variantId || 0)
  );
}

async function changeVariantReservation(tx, entry, direction) {
  const amount = entry.quantity;

  // All stock-changing flows lock the aggregate product before a variant.
  const productLock = await tx.$queryRaw`
    SELECT "id" FROM "Product"
    WHERE "id" = ${entry.productId}
    FOR UPDATE
  `;
  if (productLock.length !== 1) {
    throw new StockReservationIntegrityError(entry.productId, entry.variantId);
  }
  if (direction === "reserve") {
    const rows = await tx.$queryRaw`
      UPDATE "ProductVariant" AS v
      SET "reservedStock" = v."reservedStock" + ${amount}
      FROM "Product" AS p
      WHERE v."id" = ${entry.variantId}
        AND v."productId" = ${entry.productId}
        AND v."isActive" = TRUE
        AND p."id" = v."productId"
        AND p."deletedAt" IS NULL
        AND p."isPublished" = TRUE
        AND v."stock" - v."reservedStock" >= ${amount}
      RETURNING v."id"
    `;
    if (rows.length !== 1) throw new StockUnavailableError(entry.productId, entry.variantId);

    const aggregateRows = await tx.$queryRaw`
      UPDATE "Product"
      SET "reservedStock" = "reservedStock" + ${amount}
      WHERE "id" = ${entry.productId}
        AND "stock" - "reservedStock" >= ${amount}
      RETURNING "id"
    `;
    if (aggregateRows.length !== 1) {
      throw new StockReservationIntegrityError(entry.productId, entry.variantId);
    }
    return;
  }

  if (direction === "release") {
    const rows = await tx.$queryRaw`
      UPDATE "ProductVariant"
      SET "reservedStock" = "reservedStock" - ${amount}
      WHERE "id" = ${entry.variantId}
        AND "productId" = ${entry.productId}
        AND "reservedStock" >= ${amount}
      RETURNING "id"
    `;
    if (rows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);

    const aggregateRows = await tx.$queryRaw`
      UPDATE "Product"
      SET "reservedStock" = "reservedStock" - ${amount}
      WHERE "id" = ${entry.productId}
        AND "reservedStock" >= ${amount}
      RETURNING "id"
    `;
    if (aggregateRows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);
    return;
  }

  if (direction === "consume") {
    const rows = await tx.$queryRaw`
      UPDATE "ProductVariant"
      SET
        "stock" = "stock" - ${amount},
        "reservedStock" = "reservedStock" - ${amount}
      WHERE "id" = ${entry.variantId}
        AND "productId" = ${entry.productId}
        AND "stock" >= ${amount}
        AND "reservedStock" >= ${amount}
      RETURNING "id"
    `;
    if (rows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);

    const aggregateRows = await tx.$queryRaw`
      UPDATE "Product"
      SET
        "stock" = "stock" - ${amount},
        "reservedStock" = "reservedStock" - ${amount}
      WHERE "id" = ${entry.productId}
        AND "stock" >= ${amount}
        AND "reservedStock" >= ${amount}
      RETURNING "id"
    `;
    if (aggregateRows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);
  }
}

// Reserve stock before sending the customer to the payment gateway.
export async function reserveOrderStock(tx, order, expiresAt) {
  if (order.stockReservationStatus === "RESERVED") return;
  if (!["NONE", "RELEASED"].includes(order.stockReservationStatus)) {
    throw new Error("Order cannot reserve stock in current state");
  }

  const entries = getOrderStockEntries(order.items);
  for (const entry of entries) {
    if (entry.variantId !== null) {
      await changeVariantReservation(tx, entry, "reserve");
      continue;
    }

    const rows = await tx.$queryRaw`
      UPDATE "Product"
      SET "reservedStock" = "reservedStock" + ${entry.quantity}
      WHERE "id" = ${entry.productId}
        AND "deletedAt" IS NULL
        AND "isPublished" = TRUE
        AND "stock" - "reservedStock" >= ${entry.quantity}
      RETURNING "id"
    `;
    if (rows.length !== 1) throw new StockUnavailableError(entry.productId);
  }

  await tx.order.update({
    where: { id: order.id },
    data: {
      stockReservationStatus: "RESERVED",
      paymentExpiresAt: expiresAt,
    },
  });
}

// Release reserved inventory after a definitive cancellation or payment failure.
export async function releaseOrderStock(tx, order) {
  if (order.stockReservationStatus !== "RESERVED") return false;

  const entries = getOrderStockEntries(order.items);
  for (const entry of entries) {
    if (entry.variantId !== null) {
      await changeVariantReservation(tx, entry, "release");
      continue;
    }

    const rows = await tx.$queryRaw`
      UPDATE "Product"
      SET "reservedStock" = "reservedStock" - ${entry.quantity}
      WHERE "id" = ${entry.productId}
        AND "reservedStock" >= ${entry.quantity}
      RETURNING "id"
    `;
    if (rows.length !== 1) throw new StockReservationIntegrityError(entry.productId);
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockReservationStatus: "RELEASED", paymentExpiresAt: null },
  });
  return true;
}

// Convert a reservation into a completed sale after payment is confirmed.
export async function consumeOrderStock(tx, order) {
  if (order.stockReservationStatus !== "RESERVED") {
    throw new Error("Order does not have an active stock reservation");
  }

  const entries = getOrderStockEntries(order.items);
  for (const entry of entries) {
    if (entry.variantId !== null) {
      await changeVariantReservation(tx, entry, "consume");
      continue;
    }

    const rows = await tx.$queryRaw`
      UPDATE "Product"
      SET
        "stock" = "stock" - ${entry.quantity},
        "reservedStock" = "reservedStock" - ${entry.quantity}
      WHERE "id" = ${entry.productId}
        AND "stock" >= ${entry.quantity}
        AND "reservedStock" >= ${entry.quantity}
      RETURNING "id"
    `;
    if (rows.length !== 1) throw new StockReservationIntegrityError(entry.productId);
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockReservationStatus: "CONSUMED", paymentExpiresAt: null },
  });
}

// Re-reserve stock for an already verified payment callback that arrived late.
export async function tryReserveOrderStock(tx, order, expiresAt) {
  if (!["NONE", "RELEASED"].includes(order.stockReservationStatus)) return false;

  const entries = getOrderStockEntries(order.items);
  for (const entry of entries) {
    // Keep lock order stable: product first, then its specific variant.
    const products = await tx.$queryRaw`
      SELECT "id", "stock", "reservedStock", "isPublished", "deletedAt"
      FROM "Product" WHERE "id" = ${entry.productId} FOR UPDATE
    `;
    const product = products[0];
    if (!product || product.deletedAt || !product.isPublished) return false;

    if (entry.variantId !== null) {
      const variants = await tx.$queryRaw`
        SELECT "stock", "reservedStock", "isActive"
        FROM "ProductVariant"
        WHERE "id" = ${entry.variantId} AND "productId" = ${entry.productId}
        FOR UPDATE
      `;
      const variant = variants[0];
      if (!variant || !variant.isActive ||
          Number(variant.stock) - Number(variant.reservedStock) < entry.quantity) {
        return false;
      }
    } else if (Number(product.stock) - Number(product.reservedStock) < entry.quantity) {
      return false;
    }
  }

  await reserveOrderStock(tx, order, expiresAt);
  return true;
}

// Restore consumed inventory exactly once after an eligible cancelled order.
export async function restockOrderStock(tx, order) {
  if (order.stockReservationStatus !== "CONSUMED" || order.stockRestockedAt) return false;

  const entries = getOrderStockEntries(order.items);
  for (const entry of entries) {
    if (entry.variantId !== null) {
      const productLock = await tx.$queryRaw`
        SELECT "id" FROM "Product"
        WHERE "id" = ${entry.productId}
        FOR UPDATE
      `;
      if (productLock.length !== 1) {
        throw new StockReservationIntegrityError(entry.productId, entry.variantId);
      }

      const variantRows = await tx.$queryRaw`
        UPDATE "ProductVariant"
        SET "stock" = "stock" + ${entry.quantity}
        WHERE "id" = ${entry.variantId}
          AND "productId" = ${entry.productId}
        RETURNING "id"
      `;
      if (variantRows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);

      const productRows = await tx.$queryRaw`
        UPDATE "Product" SET "stock" = "stock" + ${entry.quantity}
        WHERE "id" = ${entry.productId} RETURNING "id"
      `;
      if (productRows.length !== 1) throw new StockReservationIntegrityError(entry.productId, entry.variantId);
    } else {
      const rows = await tx.$queryRaw`
        UPDATE "Product" SET "stock" = "stock" + ${entry.quantity}
        WHERE "id" = ${entry.productId} RETURNING "id"
      `;
      if (rows.length !== 1) throw new StockReservationIntegrityError(entry.productId);
    }
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockRestockedAt: new Date(), stockReservationStatus: "RELEASED" },
  });
  return true;
}

export async function restoreOrderStockForCancellation(tx, order) {
  if (order.stockReservationStatus === "RESERVED") {
    return {
      restocked: false,
      reservationReleased: await releaseOrderStock(tx, order),
    };
  }
  if (order.stockReservationStatus === "CONSUMED") {
    return {
      restocked: await restockOrderStock(tx, order),
      reservationReleased: false,
    };
  }
  return { restocked: false, reservationReleased: false };
}

// The order price is a snapshot; payment must not continue after a price change.
export async function findPriceMismatches(tx, order) {
  const productIds = [...new Set(order.items.map((item) => item.productId))];
  const variantIds = [...new Set(order.items.map((item) => item.variantId).filter(Boolean))];

  const [products, variants] = await Promise.all([
    tx.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, price: true, title: true },
    }),
    variantIds.length
      ? tx.productVariant.findMany({
          where: { id: { in: variantIds } },
          select: { id: true, price: true, productId: true },
        })
      : Promise.resolve([]),
  ]);

  const productMap = new Map(products.map((product) => [product.id, product]));
  const variantMap = new Map(variants.map((variant) => [variant.id, variant]));

  return order.items
    .filter((item) => {
      const currentPrice = item.variantId
        ? variantMap.get(item.variantId)?.price
        : productMap.get(item.productId)?.price;
      return Number(currentPrice) !== Number(item.price);
    })
    .map((item) => ({
      productId: item.productId,
      variantId: item.variantId ?? null,
      title: productMap.get(item.productId)?.title ?? null,
    }));
}
