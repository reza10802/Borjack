
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSupplier, logAction } from "@/lib/auth";
import { PRODUCT_LIST_SELECT } from "@/lib/supplier-products";
import {
  calculateProductPricing,
  PricingError,
} from "@/lib/pricing";
import { getCommissionTiers } from "@/lib/commission-settings";
import { getCategoryVariantAttributes } from "@/lib/category-variant-attributes";
import {
  normalizeVariantPayload,
  syncProductVariants,
  ProductVariantInputError,
} from "@/lib/product-variants";
import {
  normalizeProductAudience,
  normalizeProductCategoryIds,
  validateProductCategoryIds,
  syncProductCategoryAssignments,
  ProductCategoryInputError,
} from "@/lib/product-categories";

function toInt(value, fallback, min, max) {
  const normalized = String(value ?? "").trim();

  if (!normalized) return fallback;

  const number = Number(normalized);

  return Number.isSafeInteger(number)
    ? Math.min(max, Math.max(min, number))
    : fallback;
}

const STATUS_FILTERS = {
  all: {},
  published: { isPublished: true, deletedAt: null },
  unpublished: { isPublished: false, deletedAt: null },
  archived: { deletedAt: { not: null } },
};

function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// GET: دریافت صفحه‌ای محصولات تأمین‌کننده جاری
export async function GET(req) {
  const auth = await requireSupplier();
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);

    const page = toInt(searchParams.get("page"), 1, 1, 100000);
    const limit = toInt(searchParams.get("limit"), 12, 1, 50);
    const search = (searchParams.get("search") ?? "").trim().slice(0, 100);

    const requestedStatus = searchParams.get("status");
    const status = Object.hasOwn(
      STATUS_FILTERS,
      requestedStatus ?? ""
    )
      ? requestedStatus
      : "all";

    // مالکیت همیشه از نشست معتبر تعیین می‌شود؛ پارامتر ارسالی کاربر دخیل نیست.
    const mine = { supplierId: auth.user.id };
    const where = {
      ...mine,
      ...STATUS_FILTERS[status],
      ...(search
        ? {
            title: {
              contains: search,
              mode: "insensitive",
            },
          }
        : {}),
    };

    const total = await prisma.product.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const currentPage = Math.min(page, totalPages);

    const [
      items,
      all,
      published,
      unpublished,
      archived,
      outOfStock,
    ] = await Promise.all([
      prisma.product.findMany({
        where,
        select: PRODUCT_LIST_SELECT,
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip: (currentPage - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where: mine }),
      prisma.product.count({
        where: { ...mine, ...STATUS_FILTERS.published },
      }),
      prisma.product.count({
        where: { ...mine, ...STATUS_FILTERS.unpublished },
      }),
      prisma.product.count({
        where: { ...mine, ...STATUS_FILTERS.archived },
      }),
      prisma.product.count({
        where: {
          ...mine,
          ...STATUS_FILTERS.published,
          stock: 0,
        },
      }),
    ]);

    const supplierSettings = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { commissionPercentOverride: true },
    });

    return NextResponse.json({
      items,
      commissionPercentOverride:
        supplierSettings?.commissionPercentOverride ?? null,
      pagination: {
        page: currentPage,
        limit,
        total,
        totalPages,
      },
      counts: {
        all,
        published,
        unpublished,
        archived,
        outOfStock,
      },
    });
  } catch (error) {
    console.error("SUPPLIER_PRODUCTS_ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در دریافت محصولات" },
      { status: 500 }
    );
  }
}

// POST: ایجاد محصول جدید برای تأمین‌کننده جاری
export async function POST(req) {
  const auth = await requireSupplier();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "اطلاعات ارسالی معتبر نیست" },
        { status: 400 },
      );
    }

    // مالکیت، انتشار و وضعیت بررسی فقط توسط سرور تعیین می‌شوند.
    const forbiddenFields = [
      "supplierId",
      "isPublished",
      "reviewStatus",
      "reviewNote",
      "deletedAt",
      "reservedStock",
      "slug",
      "price",
      "originalPrice",
      "commissionPercent",
    ];

    if (forbiddenFields.some((field) => Object.hasOwn(body, field))) {
      return NextResponse.json(
        { error: "ارسال فیلدهای مدیریتی، مالکیت یا قیمت محاسبه‌شده مجاز نیست" },
        { status: 400 },
      );
    }

    const {
      title,
      basePrice,
      discount,
      categoryId,
      categoryIds,
      audience,
      image,
      gallery,
      description,
      stock,
      specs,
    } = body;

    const finalBasePrice = Number(basePrice);
    const finalDiscount = Number(discount ?? 0);
    const finalCategoryId = Number(categoryId);
    const finalCategoryIds = normalizeProductCategoryIds(
      categoryIds ?? [finalCategoryId],
      finalCategoryId
    );
    const finalAudience = normalizeProductAudience(audience);
    const finalStock = Number(stock ?? 0);

    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof image !== "string" ||
      !image.trim() ||
      !Number.isSafeInteger(finalBasePrice) ||
      finalBasePrice <= 0 ||
      !Number.isSafeInteger(finalDiscount) ||
      finalDiscount < 0 ||
      finalDiscount > 99 ||
      !Number.isSafeInteger(finalCategoryId) ||
      finalCategoryId <= 0 ||
      !Number.isSafeInteger(finalStock) ||
      finalStock < 0
    ) {
      return NextResponse.json(
        { error: "اطلاعات ضروری محصول را به‌درستی وارد کنید" },
        { status: 400 },
      );
    }

    // محاسبه قیمت نهایی فقط در سمت سرور انجام می‌شود.
    const supplierPricingSettings = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { commissionPercentOverride: true },
    });
    const commissionPercentOverride =
      supplierPricingSettings?.commissionPercentOverride ?? null;

    const commissionTiers = await getCommissionTiers(prisma);
    let pricing;

    try {
      pricing = calculateProductPricing({
        basePrice: finalBasePrice,
        discount: finalDiscount,
        commissionPercentOverride,
        commissionTiers,
      });
    } catch (error) {
      if (error instanceof PricingError) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 },
        );
      }

      throw error;
    }

    // تصویر اصلی جدا از حداکثر ۸ تصویر گالری است.
    if (
      !Array.isArray(gallery) ||
      gallery.length > 8 ||
      gallery.some(
        (url) => typeof url !== "string" || !url.trim(),
      )
    ) {
      return NextResponse.json(
        { error: "حداکثر ۸ تصویر گالری مجاز است" },
        { status: 400 },
      );
    }

    if (!Array.isArray(specs)) {
      return NextResponse.json(
        { error: "فهرست مشخصات فنی معتبر نیست" },
        { status: 400 },
      );
    }

    const normalizedSpecs = specs
      .filter(
        (spec) =>
          spec &&
          typeof spec.key === "string" &&
          spec.key.trim() &&
          spec.value != null &&
          String(spec.value).trim(),
      )
      .map((spec) => ({
        key: spec.key.trim(),
        value: String(spec.value).trim(),
      }));

    const baseSlug = slugify(title);

    if (!baseSlug) {
      return NextResponse.json(
        { error: "عنوان محصول برای ساخت آدرس معتبر نیست" },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      await validateProductCategoryIds(tx, finalCategoryIds);
      const category = await tx.category.findUnique({
        where: { id: finalCategoryId },
        select: { id: true },
      });

      if (!category) {
        return { type: "CATEGORY_NOT_FOUND" };
      }

      let slug = baseSlug;
      let suffix = 1;

      while (
        await tx.product.findUnique({
          where: { slug },
          select: { id: true },
        })
      ) {
        slug = `${baseSlug}-${suffix++}`;
      }

      let product = await tx.product.create({
        data: {
          title: title.trim(),
          slug,

          // تمام مقادیر مالی از موتور قیمت‌گذاری سرور می‌آیند.
          basePrice: pricing.basePrice,
          commissionPercent: pricing.commissionPercent,
          price: pricing.price,
          originalPrice: pricing.originalPrice,
          discount: pricing.discount,

          categoryId: finalCategoryId,
          audience: finalAudience,
          image: image.trim(),
          description: description.trim(),
          stock: finalStock,

          // مالکیت از نشست معتبر گرفته می‌شود.
          supplierId: auth.user.id,

          // محصول تأمین‌کننده بدون تأیید ادمین منتشر نمی‌شود.
          isPublished: false,
          reviewStatus: "PENDING",
          reviewNote: null,

          images: {
            create: gallery.map((url) => ({ url: url.trim() })),
          },

          specs: {
            create: normalizedSpecs,
          },
        },
        select: {
          ...PRODUCT_LIST_SELECT,
          categoryId: true,
          description: true,
          images: true,
          specs: true,
        },
      });

      await syncProductCategoryAssignments(tx, product.id, finalCategoryIds);

      if (Object.hasOwn(body, "variants")) {
        const allowedAttributes = await getCategoryVariantAttributes(
          tx,
          finalCategoryId
        );
        const normalizedVariants = normalizeVariantPayload(
          body.variants,
          product,
          allowedAttributes,
          commissionPercentOverride,
          commissionTiers
        );
        await syncProductVariants(tx, product.id, normalizedVariants);

        product = await tx.product.findUnique({
          where: { id: product.id },
          select: {
            ...PRODUCT_LIST_SELECT,
            categoryId: true,
            description: true,
            images: true,
            specs: true,
            variants: {
              orderBy: [{ isDefault: "desc" }, { id: "asc" }],
              select: {
                id: true,
                optionKey: true,
                options: true,
                sku: true,
                image: true,
                basePrice: true,
                price: true,
                originalPrice: true,
                discount: true,
                stock: true,
                reservedStock: true,
                isDefault: true,
                isActive: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        });
      }

      return {
        type: "CREATED",
        product,
      };
    });

    if (result.type === "CATEGORY_NOT_FOUND") {
      return NextResponse.json(
        { error: "دسته‌بندی انتخاب‌شده پیدا نشد" },
        { status: 404 },
      );
    }

    await logAction({
      userId: auth.user.id,
      action: "CREATE_PRODUCT",
      entityType: "Product",
      entityId: String(result.product.id),
      description: `تأمین‌کننده محصول «${result.product.title}» را برای بررسی ثبت کرد`,
      newValue: {
        title: result.product.title,
        basePrice: pricing.basePrice,
        price: pricing.price,
        originalPrice: pricing.originalPrice,
        discount: pricing.discount,
        stock: result.product.stock,
        reviewStatus: result.product.reviewStatus,
      },
    });

    return NextResponse.json(
      {
        success: true,
        product: result.product,
        message: "محصول برای بررسی و تأیید مدیر ثبت شد.",
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("CREATE SUPPLIER PRODUCT ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    if (error instanceof ProductVariantInputError || error instanceof ProductCategoryInputError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "محصولی با همین آدرس قبلاً ثبت شده است؛ دوباره تلاش کنید." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "خطا در ثبت محصول" },
      { status: 500 },
    );
  }
}
