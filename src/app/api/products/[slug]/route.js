
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { PUBLIC_PRODUCT_SCALARS } from "@/lib/public-product";

function getAvailableStock(product) {
  const stock = Number(product?.stock ?? 0);
  const reservedStock = Number(product?.reservedStock ?? 0);

  if (
    !Number.isSafeInteger(stock) ||
    !Number.isSafeInteger(reservedStock)
  ) {
    return 0;
  }

  return Math.max(0, stock - reservedStock);
}

// دریافت مسیر دسته‌بندی از ریشه تا دسته فعلی
function getCategoryPath(categoryId, categoryMap, requireActive = true) {
  const path = [];
  const visited = new Set();

  let current = categoryMap.get(categoryId);

  while (current) {
    if (visited.has(current.id) || (requireActive && !current.isActive)) {
      return null;
    }

    visited.add(current.id);

    path.push({
      id: current.id,
      title: current.title,
      slug: current.slug,
      icon: current.icon,
      parentId: current.parentId,
    });

    if (current.parentId === null) {
      break;
    }

    current = categoryMap.get(current.parentId);

    if (!current) {
      return null;
    }
  }

  return path.reverse();
}

// ساخت مجموعه دسته‌بندی‌های فعال با مسیر والد معتبر
function getValidCategoryIds(categories, categoryMap) {
  const validIds = new Set();

  for (const category of categories) {
    const path = getCategoryPath(category.id, categoryMap);

    if (path) {
      validIds.add(category.id);
    }
  }

  return validIds;
}

// ساخت نقشه زیر‌دسته‌ها
function createChildrenMap(categories, validIds) {
  const childrenMap = new Map();

  for (const category of categories) {
    if (!validIds.has(category.id)) continue;

    if (category.parentId === null) continue;

    if (!childrenMap.has(category.parentId)) {
      childrenMap.set(category.parentId, []);
    }

    childrenMap.get(category.parentId).push(category.id);
  }

  return childrenMap;
}

// دریافت تمام زیر‌دسته‌های یک دسته
function collectCategoryBranch(rootId, childrenMap, validIds) {
  const result = [];
  const visited = new Set();
  const stack = [rootId];

  while (stack.length > 0) {
    const currentId = stack.pop();

    if (
      visited.has(currentId) ||
      !validIds.has(currentId)
    ) {
      continue;
    }

    visited.add(currentId);
    result.push(currentId);

    const children = childrenMap.get(currentId) || [];

    stack.push(...children);
  }

  return result;
}

function calculateRelatedScore(
  item,
  product,
  tagIds,
  currentCategory,
  categoryMap,
  relatedCategoryIds
) {
  let score = 0;

  const itemCategory = categoryMap.get(item.categoryId);

  // تطابق دسته‌بندی مستقیم
  if (item.categoryId === product.categoryId) {
    score += 14;
  } else if (
    itemCategory &&
    itemCategory.parentId === currentCategory.parentId
  ) {
    // دسته‌های هم‌سطح و خواهر و برادر
    score += 8;
  } else if (relatedCategoryIds.has(item.categoryId)) {
    // سایر دسته‌های داخل شاخه مرتبط
    score += 5;
  }

  // تطابق برند
  if (
    product.brandId &&
    item.brandId === product.brandId
  ) {
    score += 6;
  }

  // تگ‌های مشترک
  const commonTags = item.tags.filter((tag) =>
    tagIds.includes(tag.tagId)
  ).length;

  score += commonTags * 3;

  // امتیاز و تعداد نظرات
  score += Number(item.rating || 0) * 2;
  score += Number(item.reviewCount || 0) / 20;

  // موجودی قابل خرید
  if (getAvailableStock(item) > 0) {
    score += 5;
  }

  // تخفیف
  if (item.discount > 0) {
    score += 2;
  }

  return score;
}

export async function GET(req, { params }) {
  try {
    const user = await getSessionUser(req);
    const { slug } = await params;

    // دریافت محصول؛ محصولات آرشیوشده قابل مشاهده نیستند.
    const product = await prisma.product.findFirst({
      where: {
        slug,
        deletedAt: null,
        isPublished: true,
      },
      select: {
        ...PUBLIC_PRODUCT_SCALARS,

        category: {
          select: {
            id: true,
            title: true,
            slug: true,
            icon: true,
            parentId: true,
            isActive: true,
          },
        },

        categoryAssignments: {
          include: {
            category: {
              select: {
                id: true,
                title: true,
                slug: true,
                parentId: true,
                isActive: true,
              },
            },
          },
        },

        brand: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },

        images: {
          orderBy: {
            id: "asc",
          },
        },

        specs: true,

        variants: {
          where: { isActive: true },
          orderBy: [{ isDefault: "desc" }, { price: "asc" }, { id: "asc" }],
          select: {
            id: true,
            sku: true,
            image: true,
            options: true,
            price: true,
            originalPrice: true,
            discount: true,
            stock: true,
            reservedStock: true,
            isDefault: true,
            isActive: true,
          },
        },

        tags: {
          include: {
            tag: true,
          },
        },

        reviews: {
          where: {
            approved: true,
          },
          include: {
            author: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },

        ...(user
          ? {
              wishlistItems: {
                where: {
                  userId: user.id,
                },
                select: {
                  id: true,
                },
              },
            }
          : {}),
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: "محصول پیدا نشد" },
        { status: 404 }
      );
    }

    // دریافت ساختار دسته‌بندی‌ها برای تعیین مسیر و شاخه مرتبط
    const categories = await prisma.category.findMany({
      select: {
        id: true,
        title: true,
        slug: true,
        icon: true,
        parentId: true,
        isActive: true,
        sortOrder: true,
      },
    });

    const categoryMap = new Map(
      categories.map((category) => [
        category.id,
        category,
      ])
    );

    const currentCategory = categoryMap.get(
      product.categoryId
    );

    if (!currentCategory) {
      return NextResponse.json(
        { error: "دسته‌بندی محصول پیدا نشد" },
        { status: 404 }
      );
    }

    // مسیر دسته برای نمایش محصول حتی وقتی یکی از دسته‌ها غیرفعال است.
    // مسیر فعال جداگانه فقط برای لینک‌های عمومی و محصولات مرتبط استفاده می‌شود.
    const categoryPath = getCategoryPath(
      product.categoryId,
      categoryMap,
      false
    );

    const activeCategoryPath = getCategoryPath(
      product.categoryId,
      categoryMap,
      true
    );

    // فقط ساختار خراب یا رابطهٔ ناقص دسته مانع نمایش صفحهٔ محصول می‌شود.
    if (!categoryPath) {
      return NextResponse.json(
        { error: "مسیر دسته‌بندی محصول معتبر نیست" },
        { status: 404 }
      );
    }

    // شناسه دسته‌های دارای مسیر معتبر
    const validCategoryIds = getValidCategoryIds(
      categories,
      categoryMap
    );

    // نقشه زیر‌دسته‌های فعال
    const childrenMap = createChildrenMap(
      categories,
      validCategoryIds
    );

    // برای محصول در دسته اصلی، کل شاخه آن بررسی می‌شود.
    // برای محصول در زیر‌دسته، دسته والد و سایر زیرشاخه‌های
    // همان والد نیز برای یافتن محصولات مرتبط بررسی می‌شوند.
    const relatedScopeRootId =
      currentCategory.parentId ?? currentCategory.id;

    const relatedCategoryIdsArray = collectCategoryBranch(
      relatedScopeRootId,
      childrenMap,
      validCategoryIds
    );

    const relatedCategoryIds = new Set(
      relatedCategoryIdsArray
    );

    // تگ‌های محصول فعلی
    const tagIds = product.tags.map((tag) => tag.tagId);

    // محصولات مرتبط
    const relatedProducts = await prisma.product.findMany({
      where: {
        id: {
          not: product.id,
        },

        deletedAt: null,
        isPublished: true,

        // محصولات متعلق به دسته‌های غیرفعال حذف می‌شوند.
        categoryId: {
          in: [...validCategoryIds],
        },

        OR: [
          {
            categoryId: {
              in: relatedCategoryIdsArray,
            },
          },

          ...(product.brandId
            ? [
                {
                  brandId: product.brandId,
                },
              ]
            : []),

          ...(tagIds.length
            ? [
                {
                  tags: {
                    some: {
                      tagId: {
                        in: tagIds,
                      },
                    },
                  },
                },
              ]
            : []),
        ],
      },

      select: {
        ...PUBLIC_PRODUCT_SCALARS,
        images: true,
        tags: true,
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 40,
    });

    // امتیازدهی محصولات مرتبط
    const scoredProducts = relatedProducts.map((item) => {
      const availableStock = getAvailableStock(item);

      const score = calculateRelatedScore(
        item,
        product,
        tagIds,
        currentCategory,
        categoryMap,
        relatedCategoryIds
      );

      return {
        ...item,
        availableStock,
        score,
      };
    });

    // مرتب‌سازی بر اساس میزان ارتباط
    scoredProducts.sort((a, b) => b.score - a.score);

    // چهار محصول مرتبط برتر
    const finalRelated = scoredProducts
      .slice(0, 4)
      .map((item) => ({
        id: item.id,
        title: item.title,
        price: item.price,
        discount: item.discount,
        rating: item.rating,
        reviewCount: item.reviewCount,
        availableStock: item.availableStock,
        image: item.image || item.images?.[0]?.url,
        slug: item.slug,
      }));

    // مقدار reservedStock را در API عمومی افشا نمی‌کنیم.
    const publicProduct = { ...product };

    delete publicProduct.reservedStock;

    const normalized = {
      ...publicProduct,

      // اگر دسته یا یکی از والدها غیرفعال باشد، نام دسته قابل نمایش است
      // اما لینک نامعتبر دسته در مسیر راهنما ساخته نمی‌شود.
      category: activeCategoryPath
        ? product.category
        : { ...product.category, slug: null },

      categoryAssignments: (product.categoryAssignments || []).map((assignment) => (
        getCategoryPath(assignment.categoryId, categoryMap, true)
          ? assignment
          : {
              ...assignment,
              category: { ...assignment.category, slug: null },
            }
      )),

      // Keep the primary image separate from additional gallery images.
      image: product.image || product.images?.[0]?.url,

      availableStock: getAvailableStock(product),

      // Only safe, purchasable variant data is exposed to the storefront.
      variants: (product.variants || []).map((variant) => {
        const { reservedStock, ...publicVariant } = variant;
        return {
          ...publicVariant,
          availableStock: Math.max(0, Number(variant.stock) - Number(reservedStock)),
        };
      }),

      isWishlisted: user
        ? product.wishlistItems.length > 0
        : false,

      // مسیر کامل دسته‌بندی برای Breadcrumb صفحه محصول
      categoryPath: activeCategoryPath || [],

      // محصولات مرتبط
      relatedProducts: finalRelated,

      hasReviews: product.reviewCount > 0,
    };

    return NextResponse.json(normalized);
  } catch (error) {
    console.error("GET PRODUCT BY SLUG ERROR:", error);

    return NextResponse.json(
      { error: "خطا در دریافت محصول" },
      { status: 500 }
    );
  }
}
