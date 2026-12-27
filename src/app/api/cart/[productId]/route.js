import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { PUBLIC_PRODUCT_SCALARS } from "@/lib/public-product";

const MAX_QUANTITY_PER_ITEM = 20;

// The URL segment is the CartItem's variantId (route name retained for URL compatibility).
export async function PATCH(req, { params }) {
  const check = await requireAuth();
  if (check.error) return check.error;

  try {
    const { productId: rawVariantId } = await params;
    const variantId = Number(rawVariantId);
    if (!Number.isSafeInteger(variantId) || variantId <= 0) {
      return NextResponse.json({ error: "شناسه تنوع نامعتبر است" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const quantity = Number(body?.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return NextResponse.json({ error: "تعداد نامعتبر است" }, { status: 400 });
    }
    if (quantity > MAX_QUANTITY_PER_ITEM) {
      return NextResponse.json({
        error: `حداکثر ${MAX_QUANTITY_PER_ITEM} عدد از هر تنوع مجاز است`,
      }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.cartItem.findUnique({
        where: {
          userId_variantId: { userId: check.user.id, variantId },
        },
        include: {
          product: {
            select: {
              id: true,
              title: true,
              stock: true,
              reservedStock: true,
              isPublished: true,
              deletedAt: true,
            },
          },
        },
      });

      if (!existing) return { type: "CART_ITEM_NOT_FOUND" };

      // Lock rows in a deterministic order before checking live inventory.
      await tx.$queryRaw`
        SELECT "id" FROM "Product"
        WHERE "id" = ${existing.productId}
        FOR UPDATE
      `;
      const lockedVariant = await tx.$queryRaw`
        SELECT "id" FROM "ProductVariant"
        WHERE "id" = ${variantId}
        FOR UPDATE
      `;
      if (!lockedVariant.length) return { type: "VARIANT_NOT_FOUND" };

      const fresh = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { stock: true, reservedStock: true, isActive: true },
      });
      const product = await tx.product.findUnique({
        where: { id: existing.productId },
        select: { isPublished: true, deletedAt: true },
      });
      if (!fresh || !product) return { type: "VARIANT_NOT_FOUND" };

      if (quantity > existing.quantity) {
        if (!product.isPublished || product.deletedAt || !fresh.isActive) {
          return { type: "PRODUCT_UNAVAILABLE" };
        }
        const availableStock = Math.max(
          0,
          Number(fresh.stock) - Number(fresh.reservedStock)
        );
        if (quantity > availableStock) {
          return { type: "INSUFFICIENT_STOCK", availableStock };
        }
      }

      const updated = await tx.cartItem.update({
        where: {
          userId_variantId: { userId: check.user.id, variantId },
        },
        data: { quantity },
        include: {
          product: {
            select: {
              ...PUBLIC_PRODUCT_SCALARS,
              images: true,
            },
          },
          variant: {
            select: {
              id: true,
              sku: true,
              options: true,
              image: true,
              price: true,
              originalPrice: true,
              discount: true,
              stock: true,
              reservedStock: true,
              isActive: true,
              isDefault: true,
            },
          },
        },
      });

      const { reservedStock: productReserved, ...publicProduct } = updated.product;
      const { reservedStock: variantReserved, ...publicVariant } = updated.variant;
      return {
        type: "SUCCESS",
        data: {
          ...updated,
          product: {
            ...publicProduct,
            availableStock: Math.max(0, Number(publicProduct.stock) - Number(productReserved)),
          },
          variant: {
            ...publicVariant,
            availableStock: Math.max(0, Number(publicVariant.stock) - Number(variantReserved)),
          },
        },
      };
    });

    if (result.type === "CART_ITEM_NOT_FOUND" || result.type === "VARIANT_NOT_FOUND") {
      return NextResponse.json({ error: "تنوع موردنظر در سبد خرید پیدا نشد" }, { status: 404 });
    }
    if (result.type === "PRODUCT_UNAVAILABLE") {
      return NextResponse.json({ error: "این تنوع دیگر قابل خرید نیست" }, { status: 409 });
    }
    if (result.type === "INSUFFICIENT_STOCK") {
      return NextResponse.json({
        error: `فقط ${result.availableStock} عدد از این تنوع قابل خرید است`,
        availableStock: result.availableStock,
      }, { status: 409 });
    }
    return NextResponse.json(result.data);
  } catch (error) {
    console.error("PATCH /api/cart/[variantId] ERROR:", {
      message: error?.message,
      code: error?.code,
    });
    return NextResponse.json({ error: "خطا در به‌روزرسانی سبد خرید" }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  const check = await requireAuth();
  if (check.error) return check.error;

  try {
    const { productId: rawVariantId } = await params;
    const variantId = Number(rawVariantId);
    if (!Number.isSafeInteger(variantId) || variantId <= 0) {
      return NextResponse.json({ error: "شناسه تنوع نامعتبر است" }, { status: 400 });
    }

    const result = await prisma.cartItem.deleteMany({
      where: { userId: check.user.id, variantId },
    });
    if (result.count === 0) {
      return NextResponse.json({ error: "آیتمی در سبد خرید پیدا نشد" }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: "آیتم حذف شد" });
  } catch (error) {
    console.error("DELETE /api/cart/[variantId] ERROR:", {
      message: error?.message,
      code: error?.code,
    });
    return NextResponse.json({ error: "خطا در حذف آیتم" }, { status: 500 });
  }
}
