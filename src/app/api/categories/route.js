
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const PUBLISHED_PRODUCT_WHERE = {
  isPublished: true,
  deletedAt: null,
};

// مرتب‌سازی دسته‌بندی‌ها
function sortCategories(categories) {
  return categories.sort((a, b) => {
    const orderDifference =
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

    if (orderDifference !== 0) {
      return orderDifference;
    }

    return a.title.localeCompare(b.title, "fa");
  });
}

export async function GET() {
  try {
    const [categories, productCounts] = await Promise.all([
      prisma.category.findMany({
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          icon: true,
          parentId: true,
          sortOrder: true,
          isActive: true,
        },
      }),

      prisma.product.groupBy({
        by: ["categoryId"],
        where: PUBLISHED_PRODUCT_WHERE,
        _count: {
          _all: true,
        },
      }),
    ]);

    // تعداد محصولات هر دسته‌بندی
    const productCountMap = new Map(
      productCounts.map((item) => [
        item.categoryId,
        item._count._all,
      ])
    );

    const categoryMap = new Map(
      categories.map((category) => [
        category.id,
        category,
      ])
    );

    // دسته‌هایی که باید در بخش عمومی نمایش داده شوند
    const visibleIds = new Set();

    for (const category of categories) {
      if (
        !category.isActive ||
        (productCountMap.get(category.id) ?? 0) === 0
      ) {
        continue;
      }

      // بررسی تمام والدها
      const path = [];
      const visited = new Set();

      let current = category;
      let validPath = true;

      while (current) {
        if (
          visited.has(current.id) ||
          !current.isActive
        ) {
          validPath = false;
          break;
        }

        visited.add(current.id);
        path.push(current.id);

        if (current.parentId === null) {
          break;
        }

        current = categoryMap.get(current.parentId);

        if (!current) {
          validPath = false;
          break;
        }
      }

      // فقط شاخه‌هایی که تمام والدهایشان فعال هستند
      // در خروجی عمومی قرار می‌گیرند.
      if (validPath) {
        path.forEach((id) => visibleIds.add(id));
      }
    }

    const visibleCategories = categories.filter(
      (category) => visibleIds.has(category.id)
    );

    // ساخت ساختار درختی برای مرتب‌سازی خروجی
    const childrenMap = new Map();

    visibleCategories.forEach((category) => {
      const parentId = category.parentId;

      if (!childrenMap.has(parentId)) {
        childrenMap.set(parentId, []);
      }

      childrenMap.get(parentId).push(category);
    });

    // مرتب‌سازی دسته‌های هر سطح
    childrenMap.forEach((children) => {
      sortCategories(children);
    });

    // خروجی تخت با ترتیب درختی
    const orderedCategories = [];
    const visited = new Set();

    const addChildren = (items) => {
      for (const category of items) {
        if (visited.has(category.id)) continue;

        visited.add(category.id);

        orderedCategories.push(category);

        addChildren(
          childrenMap.get(category.id) || []
        );
      }
    };

    // شروع از دسته‌های اصلی
    addChildren(childrenMap.get(null) || []);

    // جلوگیری از حذف ناخواسته اطلاعات در صورت وجود
    // داده‌های قدیمی یا ساختار غیرمنتظره
    visibleCategories.forEach((category) => {
      if (!visited.has(category.id)) {
        orderedCategories.push(category);
      }
    });

    // شناسایی دسته‌هایی که زیر‌دسته دارند
    const parentIds = new Set(
      visibleCategories
        .map((category) => category.parentId)
        .filter((id) => id !== null)
    );

    // ساخت خروجی عمومی
    const result = orderedCategories.map(
      (category) => ({
        id: category.id,
        title: category.title,
        slug: category.slug,

        description: category.description,
        icon: category.icon,

        parentId: category.parentId,
        sortOrder: category.sortOrder,

        productCount:
          productCountMap.get(category.id) ?? 0,

        hasChildren: parentIds.has(category.id),
      })
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to load public categories:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در دریافت دسته‌بندی‌ها" },
      { status: 500 }
    );
  }
}
