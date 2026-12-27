import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

const MAX_QUANTITY_PER_ITEM = 20;
const MAX_MERGE_ITEMS = 50;
const MAX_BODY_BYTES = 32 * 1024;

export async function POST(req) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "لاگین نشدی" }, { status: 401 });
    }

    if (Number(req.headers.get("content-length") || 0) > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "درخواست بیش از حد بزرگ است" }, { status: 413 });
    }

    const body = await req.json().catch(() => null);
    const rawItems = Array.isArray(body?.items) ? body.items : [];
    if (rawItems.length > MAX_MERGE_ITEMS) {
      return NextResponse.json({ error: "تعداد اقلام سبد بیش از حد مجاز است" }, { status: 400 });
    }

    const quantities = new Map();
    for (const raw of rawItems) {
      if (!raw || typeof raw !== "object") continue;
      const productId = Number(raw.productId);
      const variantId = raw.variantId == null ? null : Number(raw.variantId);
      const quantity = Number(raw.quantity);
      if (!Number.isSafeInteger(productId) || productId <= 0 ||
          (variantId !== null && (!Number.isSafeInteger(variantId) || variantId <= 0)) ||
          !Number.isSafeInteger(quantity) || quantity <= 0) continue;

      const key = variantId === null ? "product:" + productId : "variant:" + variantId;
      const old = quantities.get(key);
      quantities.set(key, {
        productId,
        variantId: variantId ?? old?.variantId ?? null,
        quantity: Math.min((old?.quantity || 0) + quantity, MAX_QUANTITY_PER_ITEM),
      });
    }

    const entries = [...quantities.values()].sort((a, b) =>
      a.productId - b.productId || Number(a.variantId || 0) - Number(b.variantId || 0)
    );

    const result = await prisma.$transaction(async (tx) => {
      await tx.cartItem.deleteMany({
        where: {
          userId: user.id,
          product: { is: { deletedAt: { not: null } } },
        },
      });

      const adjustedItems = [];
      const skippedItems = [];

      for (const entry of entries) {
        const { productId } = entry;

        const productRows = await tx.$queryRaw`
          SELECT "id", "isPublished", "deletedAt"
          FROM "Product" WHERE "id" = ${productId}
          FOR UPDATE
        `;
        const product = productRows[0];

        if (!product || product.deletedAt || !product.isPublished) {
          skippedItems.push({ productId, variantId: entry.variantId, reason: "UNAVAILABLE" });
          continue;
        }

        const variantRows = entry.variantId
          ? await tx.$queryRaw`
              SELECT "id" FROM "ProductVariant"
              WHERE "id" = ${entry.variantId}
                AND "productId" = ${productId}
                AND "isActive" = TRUE
              FOR UPDATE
            `
          : await tx.$queryRaw`
              SELECT "id" FROM "ProductVariant"
              WHERE "productId" = ${productId}
                AND "isDefault" = TRUE
                AND "isActive" = TRUE
              FOR UPDATE
            `;

        const variantId = variantRows[0]?.id;
        if (!variantId) {
          skippedItems.push({ productId, variantId: entry.variantId, reason: "VARIANT_UNAVAILABLE" });
          continue;
        }

        const variant = await tx.productVariant.findUnique({
          where: { id: variantId },
          select: { stock: true, reservedStock: true, isActive: true },
        });
        if (!variant || !variant.isActive) {
          skippedItems.push({ productId, variantId, reason: "VARIANT_UNAVAILABLE" });
          continue;
        }

        const availableStock = Math.max(0, Number(variant.stock) - Number(variant.reservedStock));
        if (availableStock <= 0) {
          skippedItems.push({ productId, variantId, reason: "OUT_OF_STOCK", availableStock: 0 });
          continue;
        }

        const existing = await tx.cartItem.findUnique({
          where: { userId_variantId: { userId: user.id, variantId } },
        });
        const existingQuantity = existing?.quantity || 0;
        const requestedRaw = existingQuantity + entry.quantity;
        const requested = Math.min(requestedRaw, MAX_QUANTITY_PER_ITEM);

        if (requestedRaw > MAX_QUANTITY_PER_ITEM) {
          adjustedItems.push({
            productId,
            variantId,
            requestedQuantity: requestedRaw,
            acceptedQuantity: MAX_QUANTITY_PER_ITEM,
            reason: "MAX_QUANTITY",
          });
        }

        if (requested > availableStock) {
          skippedItems.push({
            productId,
            variantId,
            reason: "INSUFFICIENT_STOCK",
            requestedQuantity: requested,
            existingQuantity,
            availableStock,
          });
          continue;
        }

        if (existing) {
          await tx.cartItem.update({
            where: { userId_variantId: { userId: user.id, variantId } },
            data: { quantity: requested },
          });
        } else {
          await tx.cartItem.create({
            data: { userId: user.id, productId, variantId, quantity: requested },
          });
        }
      }

      return { adjustedItems, skippedItems };
    });

    return NextResponse.json({
      success: true,
      adjustedItems: result.adjustedItems,
      skippedItems: result.skippedItems,
    });
  } catch (error) {
    console.error("CART MERGE ERROR:", {
      message: error?.message,
      code: error?.code,
    });
    return NextResponse.json({ error: "خطا در ادغام سبد خرید" }, { status: 500 });
  }
}
