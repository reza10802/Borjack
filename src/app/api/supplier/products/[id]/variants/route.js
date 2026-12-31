import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSupplier, logAction } from "@/lib/auth";
import { getCategoryVariantAttributes } from "@/lib/category-variant-attributes";
import { getCommissionTiers } from "@/lib/commission-settings";
import {
  normalizeVariantPayload,
  syncProductVariants,
  ProductVariantInputError,
} from "@/lib/product-variants";

export async function POST(req, { params }) {
  const auth = await requireSupplier();
  if (auth.error) return auth.error;

  try {
    const { id: rawId } = await params;
    const productId = Number(rawId);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return NextResponse.json({ error: "شناسه محصول معتبر نیست" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "اطلاعات تنوع‌ها معتبر نیست" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`
        SELECT "id" FROM "Product"
        WHERE "id" = ${productId} AND "supplierId" = ${auth.user.id}
        FOR UPDATE
      `;
      if (!locked.length) return { type: "NOT_FOUND" };

      const product = await tx.product.findFirst({
        where: {
          id: productId,
          supplierId: auth.user.id,
          deletedAt: null,
        },
        select: {
          id: true, title: true, categoryId: true, basePrice: true, commissionPercent: true,
          price: true, originalPrice: true, discount: true, stock: true,
          reservedStock: true,
          variants: {
            select: {
              optionKey: true,
              options: true,
              basePrice: true,
              commissionPercent: true,
              price: true,
              originalPrice: true,
              discount: true,
            },
          },
        },
      });
      if (!product) return { type: "NOT_FOUND" };

      const allowedAttributes = await getCategoryVariantAttributes(
        tx,
        product.categoryId
      );
      const supplierSettings = await tx.user.findUnique({
        where: { id: auth.user.id },
        select: { commissionPercentOverride: true },
      });
      const commissionPercentOverride =
        supplierSettings?.commissionPercentOverride ?? null;
      const commissionTiers = await getCommissionTiers(tx);
      const normalized = normalizeVariantPayload(
        body,
        product,
        allowedAttributes,
        commissionPercentOverride,
        commissionTiers
      );
      const variants = await syncProductVariants(tx, productId, normalized);
      return { type: "UPDATED", product, variants };
    });

    if (result.type === "NOT_FOUND") {
      return NextResponse.json({ error: "محصول پیدا نشد یا متعلق به شما نیست" }, { status: 404 });
    }

    await logAction({
      userId: auth.user.id,
      action: "UPDATE_PRODUCT",
      entityType: "Product",
      entityId: String(productId),
      description: `تنوع‌های محصول «${result.product.title}» ویرایش شد`,
      newValue: {
        variants: result.variants.map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          options: variant.options,
          stock: variant.stock,
          price: variant.price,
        })),
      },
    });

    const safeVariants = result.variants.map(({ commissionPercent, ...variant }) => variant);

    return NextResponse.json({
      success: true,
      variants: safeVariants,
      message: "تنوع‌های محصول ذخیره شدند و برای بررسی مدیر ارسال می‌شوند.",
    });
  } catch (error) {
    if (error instanceof ProductVariantInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("SUPPLIER PRODUCT VARIANTS ERROR:", {
      message: error?.message,
      code: error?.code,
    });
    return NextResponse.json({ error: "ذخیره تنوع‌های محصول انجام نشد." }, { status: 500 });
  }
}
