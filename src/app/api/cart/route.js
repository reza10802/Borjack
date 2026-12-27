
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { addToCartSchema } from "@/lib/validations/cart";
import { PUBLIC_PRODUCT_SCALARS } from "@/lib/public-product";

const MAX_QUANTITY_PER_ITEM = 20;

const CART_PRODUCT_SELECT = {
  ...PUBLIC_PRODUCT_SCALARS,
  images: true,
  supplier: {
    select: {
      id: true,
    },
  },
};

const CART_VARIANT_SELECT = {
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
};

function getSellerIdentity(item) {
  return item?.product?.supplier?.id ?? "BORJAK";
}

function withAvailableStock(item, sellerKey) {
  if (!item?.product) return item;

  const {
    reservedStock,
    supplier,
    ...publicProduct
  } = item.product;

  const stock = Number(publicProduct.stock);
  const reserved = Number(reservedStock);

  const availableStock =
    publicProduct.isPublished &&
    !publicProduct.deletedAt &&
    Number.isFinite(stock) &&
    Number.isFinite(reserved)
      ? Math.max(0, stock - reserved)
      : 0;

  const variant = item.variant
    ? (() => {
        const {
          reservedStock: variantReservedStock,
          basePrice: _basePrice,
          commissionPercent: _commissionPercent,
          ...publicVariant
        } = item.variant;

        return {
          ...publicVariant,
          availableStock:
            item.variant.isActive &&
            Number.isSafeInteger(Number(item.variant.stock)) &&
            Number.isSafeInteger(Number(variantReservedStock))
              ? Math.max(0, Number(item.variant.stock) - Number(variantReservedStock))
              : 0,
        };
      })()
    : null;

  return {
    ...item,
    variant,

    // مشتری همیشه برجک را به‌عنوان فروشنده می‌بیند.
    // شناسه واقعی تأمین‌کننده فقط برای گروه‌بندی داخلی استفاده می‌شود.
    seller: {
      key: sellerKey,
      name: "فروشگاه برجک",
    },

    product: {
      ...publicProduct,
      availableStock,
    },
  };
}

// تولید کلید پایدار گروه‌بندی بر اساس کوچک‌ترین شناسه محصول آن فروشنده
function withSellerGroups(cartItems) {
  const groupRepresentatives = new Map();

  for (const item of cartItems) {
    if (!item?.product) continue;

    const identity = getSellerIdentity(item);
    const productId = Number(item.productId);

    if (!Number.isSafeInteger(productId) || productId <= 0) {
      continue;
    }

    const currentRepresentative = groupRepresentatives.get(identity);

    if (
      currentRepresentative == null ||
      productId < currentRepresentative
    ) {
      groupRepresentatives.set(identity, productId);
    }
  }

  return cartItems.map((item) => {
    if (!item?.product) return item;

    const identity = getSellerIdentity(item);
    const representativeId =
      groupRepresentatives.get(identity) ?? Number(item.productId);

    return withAvailableStock(
      item,
      `seller-${representativeId}`,
    );
  });
}

async function getCartItems(userId) {
  return prisma.cartItem.findMany({
    where: {
      userId,
      product: {
        is: {
          deletedAt: null,
        },
      },
    },
    include: {
      product: {
        select: CART_PRODUCT_SELECT,
      },
      variant: { select: CART_VARIANT_SELECT },
    },
    orderBy: {
      id: "desc",
    },
  });
}

// دریافت سبد خرید
export async function GET() {
  try {
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json(
        { error: "لاگین نشدی" },
        { status: 401 },
      );
    }

    // حذف محصولات آرشیوشده از سبد خرید
    await prisma.cartItem.deleteMany({
      where: {
        userId: user.id,
        product: {
          is: {
            deletedAt: {
              not: null,
            },
          },
        },
      },
    });

    const cartItems = await getCartItems(user.id);

    return NextResponse.json(
      withSellerGroups(cartItems),
    );
  } catch (error) {
    console.error("CART GET ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در دریافت سبد خرید" },
      { status: 500 },
    );
  }
}

// افزودن به سبد خرید
export async function POST(req) {
  try {
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json(
        { error: "لاگین نشدی" },
        { status: 401 },
      );
    }

    const body = await req.json().catch(() => null);

    const parsed = addToCartSchema.safeParse({
      productId: Number(body?.productId),
      variantId: body?.variantId == null ? undefined : Number(body.variantId),
      quantity: Number(body?.quantity),
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "اطلاعات نامعتبر است",
        },
        { status: 400 },
      );
    }

    const { productId, variantId: requestedVariantId, quantity } = parsed.data;

    if (quantity > MAX_QUANTITY_PER_ITEM) {
      return NextResponse.json(
        {
          error: `حداکثر ${MAX_QUANTITY_PER_ITEM} عدد از هر کالا مجاز است`,
        },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // قفل محصول برای خواندن موجودی به‌روز
      const rows = await tx.$queryRaw`
        SELECT
          "id",
          "stock",
          "reservedStock",
          "isPublished",
          "deletedAt"
        FROM "Product"
        WHERE "id" = ${productId}
        FOR UPDATE
      `;

      const product = rows[0];

      if (!product || product.deletedAt) {
        await tx.cartItem.deleteMany({
          where: {
            userId: user.id,
            productId,
          },
        });

        return { type: "UNAVAILABLE" };
      }

      if (!product.isPublished) {
        return { type: "UNPUBLISHED" };
      }

      // Lock and validate the chosen variant independently from the product row.
      const variantRows = requestedVariantId
        ? await tx.$queryRaw`
            SELECT "id" FROM "ProductVariant"
            WHERE "id" = ${requestedVariantId}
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
      if (!variantId) return { type: "INVALID_VARIANT" };

      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: {
          id: true,
          stock: true,
          reservedStock: true,
          isActive: true,
        },
      });

      if (!variant || !variant.isActive) return { type: "INVALID_VARIANT" };

      const availableStock = Math.max(
        0,
        Number(variant.stock) - Number(variant.reservedStock),
      );

      if (availableStock <= 0) {
        return {
          type: "OUT_OF_STOCK",
          availableStock,
        };
      }

      const existingItem = await tx.cartItem.findUnique({
        where: {
          userId_variantId: {
            userId: user.id,
            variantId,
          },
        },
      });

      const newQuantity =
        (existingItem?.quantity || 0) + quantity;

      if (newQuantity > MAX_QUANTITY_PER_ITEM) {
        return { type: "MAX_QUANTITY" };
      }

      if (newQuantity > availableStock) {
        return {
          type: "INSUFFICIENT_STOCK",
          availableStock,
        };
      }

      const cartItem = existingItem
        ? await tx.cartItem.update({
            where: {
              userId_variantId: {
                userId: user.id,
                variantId,
              },
            },
            data: {
              quantity: newQuantity,
            },
          })
        : await tx.cartItem.create({
            data: {
              userId: user.id,
              productId,
              variantId,
              quantity,
            },
          });

      return {
        type: "SUCCESS",
        cartItem,
      };
    });

    if (result.type === "UNAVAILABLE") {
      return NextResponse.json(
        { error: "این محصول دیگر در دسترس نیست" },
        { status: 404 },
      );
    }

    if (result.type === "UNPUBLISHED") {
      return NextResponse.json(
        { error: "این محصول در حال حاضر قابل خرید نیست" },
        { status: 409 },
      );
    }

    if (result.type === "INVALID_VARIANT") {
      return NextResponse.json(
        { error: "تنوع انتخاب‌شده برای این محصول معتبر یا قابل فروش نیست." },
        { status: 409 },
      );
    }

    if (result.type === "OUT_OF_STOCK") {
      return NextResponse.json(
        { error: "موجودی این محصول به پایان رسیده است" },
        { status: 409 },
      );
    }

    if (result.type === "MAX_QUANTITY") {
      return NextResponse.json(
        {
          error: `حداکثر ${MAX_QUANTITY_PER_ITEM} عدد از هر کالا مجاز است`,
        },
        { status: 400 },
      );
    }

    if (result.type === "INSUFFICIENT_STOCK") {
      return NextResponse.json(
        {
          error: `فقط ${result.availableStock} عدد از این محصول قابل خرید است`,
          availableStock: result.availableStock,
        },
        { status: 409 },
      );
    }

    // دریافت مجدد تمام اقلام برای تولید کلید گروه‌بندی یکسان با GET
    const cartItems = await getCartItems(user.id);
    const enrichedItems = withSellerGroups(cartItems);

    const updatedItem = enrichedItems.find(
      (item) => item.id === result.cartItem.id,
    );

    if (!updatedItem) {
      throw new Error("Updated cart item could not be retrieved");
    }

    return NextResponse.json(
      updatedItem,
      { status: 201 },
    );
  } catch (error) {
    console.error("CART POST ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در افزودن به سبد خرید" },
      { status: 500 },
    );
  }
}

// حذف کل سبد یا یک آیتم مشخص
export async function DELETE(req) {
  try {
    const user = await getSessionUser();

    if (!user) {
      return NextResponse.json(
        { error: "لاگین نشدی" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(req.url);
    const variantIdParam = searchParams.get("variantId");
    const productIdParam = searchParams.get("productId");

    if (!variantIdParam && !productIdParam) {
      await prisma.cartItem.deleteMany({ where: { userId: user.id } });
      return NextResponse.json({ success: true });
    }

    if (variantIdParam) {
      const variantId = Number(variantIdParam);
      if (!Number.isSafeInteger(variantId) || variantId <= 0) {
        return NextResponse.json({ error: "شناسه تنوع نامعتبر است" }, { status: 400 });
      }
      await prisma.cartItem.deleteMany({
        where: { userId: user.id, variantId },
      });
    } else {
      const productId = Number(productIdParam);
      if (!Number.isSafeInteger(productId) || productId <= 0) {
        return NextResponse.json({ error: "شناسه محصول نامعتبر است" }, { status: 400 });
      }
      await prisma.cartItem.deleteMany({
        where: { userId: user.id, productId },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("CART DELETE ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در حذف از سبد خرید" },
      { status: 500 },
    );
  }
}
