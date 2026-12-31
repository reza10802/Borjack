import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, logAction } from "@/lib/auth";

const AUDIENCES = new Set(["MEN", "WOMEN", "SHARED"]);

function normalizeGenderTitle(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[\s\u200c_-]+/g, "")
    .toLowerCase();
}

function getGenderAudience(title) {
  const value = normalizeGenderTitle(title);
  if (["مردانه", "پسرانه", "آقایان", "اقایان", "مردها"].some((part) => value.includes(part))) {
    return "MEN";
  }
  if (["زنانه", "دخترانه", "بانوان", "خانمها", "زنها"].some((part) => value.includes(part))) {
    return "WOMEN";
  }
  return null;
}

function mergeAudiences(values) {
  const unique = new Set(values.filter(Boolean));
  if (unique.has("SHARED") || (unique.has("MEN") && unique.has("WOMEN"))) {
    return "SHARED";
  }
  return unique.values().next().value ?? null;
}

function getCategoryDepth(category, categoryMap) {
  let current = category;
  let depth = 0;
  const visited = new Set();

  while (current?.parentId != null) {
    if (visited.has(current.id)) {
      throw new Error("ساختار دسته‌بندی‌ها دارای چرخه است.");
    }
    visited.add(current.id);
    current = categoryMap.get(current.parentId);
    if (!current) break;
    depth += 1;
  }

  return depth;
}

export async function GET(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        slug: true,
        parentId: true,
        isActive: true,
        _count: {
          select: {
            products: true,
            productCategories: true,
            children: true,
          },
        },
      },
    });

    const categoryMap = new Map(categories.map((item) => [item.id, item]));

    const result = categories.map((category) => {
      const path = [];
      const visited = new Set();
      let current = category;
      let genderDefault = null;
      let isGenderBranch = false;

      while (current) {
        if (visited.has(current.id)) break;
        visited.add(current.id);
        path.unshift({ id: current.id, title: current.title, isActive: current.isActive });

        const audience = getGenderAudience(current.title);
        if (audience) {
          isGenderBranch = true;
          genderDefault = audience;
        }

        current = current.parentId == null
          ? null
          : categoryMap.get(current.parentId);
      }

      return {
        id: category.id,
        title: category.title,
        slug: category.slug,
        parentId: category.parentId,
        isActive: category.isActive,
        path,
        pathLabel: path.map((item) => item.title).join(" / "),
        isActivePath: path.every((item) => item.isActive),
        isGenderBranch,
        genderDefault,
        directProductCount: category._count.products,
        assignmentCount: category._count.productCategories,
        childCount: category._count.children,
      };
    });

    return NextResponse.json({ categories: result });
  } catch (error) {
    console.error("GET CATEGORY MIGRATION ERROR:", error);
    return NextResponse.json(
      { error: "گزارش دسته‌بندی‌ها دریافت نشد." },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "اطلاعات انتقال معتبر نیست." }, { status: 400 });
    }

    const mappings = body.mappings;
    if (!Array.isArray(mappings) || mappings.length < 1 || mappings.length > 200) {
      return NextResponse.json(
        { error: "برای هر دسته قدیمی، مقصد و مخاطب مشخص کنید." },
        { status: 400 }
      );
    }

    const normalized = [];
    const sourceIds = new Set();

    for (const item of mappings) {
      const sourceCategoryId = Number(item?.sourceCategoryId);
      const targetCategoryId = Number(item?.targetCategoryId);
      const audience = item?.audience;

      if (
        !Number.isSafeInteger(sourceCategoryId) || sourceCategoryId <= 0 ||
        !Number.isSafeInteger(targetCategoryId) || targetCategoryId <= 0 ||
        sourceCategoryId === targetCategoryId ||
        !AUDIENCES.has(audience) ||
        sourceIds.has(sourceCategoryId)
      ) {
        return NextResponse.json(
          { error: "یکی از نگاشت‌های دسته‌بندی معتبر نیست." },
          { status: 400 }
        );
      }

      sourceIds.add(sourceCategoryId);
      normalized.push({ sourceCategoryId, targetCategoryId, audience });
    }

    const deleteCategoryIds = Array.isArray(body.deleteCategoryIds)
      ? [...new Set(body.deleteCategoryIds.map(Number))]
      : [];

    if (
      deleteCategoryIds.length !== normalized.length ||
      deleteCategoryIds.some((id) => !Number.isSafeInteger(id) || id <= 0) ||
      deleteCategoryIds.some((id) => !sourceIds.has(id))
    ) {
      return NextResponse.json(
        { error: "برای حذف امن، باید مقصد و مخاطب تمام دسته‌های انتخاب‌شده مشخص باشد." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const sourceCategories = await tx.category.findMany({
        where: { id: { in: [...sourceIds] } },
        select: { id: true, slug: true, title: true, parentId: true },
      });
      const targets = await tx.category.findMany({
        where: {
          id: { in: normalized.map((item) => item.targetCategoryId) },
          isActive: true,
        },
        select: { id: true, title: true },
      });

      if (sourceCategories.length !== normalized.length) {
        throw new Error("یکی از دسته‌های مبدأ پیدا نشد.");
      }
      if (targets.length !== new Set(normalized.map((item) => item.targetCategoryId)).size) {
        throw new Error("همه دسته‌های مقصد باید وجود داشته و فعال باشند.");
      }
      if (normalized.some((item) => sourceIds.has(item.targetCategoryId))) {
        throw new Error("دسته قدیمی را نمی‌توان مقصد دسته قدیمی دیگری قرار داد.");
      }

      const sourceMap = new Map(sourceCategories.map((item) => [item.id, item]));
      const categoryMapRows = await tx.category.findMany({
        select: { id: true, title: true, parentId: true, isActive: true },
      });
      const categoryMap = new Map(categoryMapRows.map((item) => [item.id, item]));
      const belongsToGenderBranch = (categoryId) => {
        let current = categoryMap.get(categoryId);
        const visited = new Set();
        while (current) {
          if (visited.has(current.id)) return false;
          visited.add(current.id);
          if (getGenderAudience(current.title)) return true;
          current = current.parentId == null ? null : categoryMap.get(current.parentId);
        }
        return false;
      };
      if (normalized.some((item) => !belongsToGenderBranch(item.sourceCategoryId))) {
        throw new Error("فقط دسته‌های واقعاً متعلق به شاخه مردانه یا زنانه قابل انتقال و حذف هستند.");
      }
      if (normalized.some((item) => belongsToGenderBranch(item.targetCategoryId))) {
        throw new Error("دسته مقصد نباید همچنان بخشی از شاخه مردانه یا زنانه باشد.");
      }
      const hasActiveAncestorPath = (categoryId) => {
        let current = categoryMap.get(categoryId);
        const visited = new Set();
        while (current) {
          if (visited.has(current.id) || !current.isActive) return false;
          visited.add(current.id);
          current = current.parentId == null ? null : categoryMap.get(current.parentId);
          if (current === undefined) return false;
        }
        return true;
      };
      if (normalized.some((item) => !hasActiveAncestorPath(item.targetCategoryId))) {
        throw new Error("دسته مقصد یا یکی از والدهای آن غیرفعال است.");
      }

      const productChanges = new Map();
      const assignmentMoves = [];

      for (const mapping of normalized) {
        const source = sourceMap.get(mapping.sourceCategoryId);
        const primaryProducts = await tx.product.findMany({
          where: { categoryId: source.id },
          select: { id: true },
        });
        const secondaryAssignments = await tx.productCategory.findMany({
          where: { categoryId: source.id },
          select: { productId: true },
        });

        const primaryIds = new Set(primaryProducts.map((item) => item.id));
        const affectedIds = new Set([
          ...primaryIds,
          ...secondaryAssignments.map((item) => item.productId),
        ]);

        for (const productId of affectedIds) {
          const previous = productChanges.get(productId) || {
            primaryTargetCategoryId: null,
            audiences: [],
          };

          if (primaryIds.has(productId)) {
            if (
              previous.primaryTargetCategoryId !== null &&
              previous.primaryTargetCategoryId !== mapping.targetCategoryId
            ) {
              throw new Error("یک محصول برای دو دسته اصلی متفاوت نگاشت شده است.");
            }
            previous.primaryTargetCategoryId = mapping.targetCategoryId;
          }

          previous.audiences.push(mapping.audience);
          productChanges.set(productId, previous);
          assignmentMoves.push({
            productId,
            categoryId: mapping.targetCategoryId,
          });
        }
      }

      if (assignmentMoves.length) {
        await tx.productCategory.createMany({
          data: assignmentMoves,
          skipDuplicates: true,
        });
      }

      for (const [productId, change] of productChanges) {
        const data = {
          audience: mergeAudiences(change.audiences),
          ...(change.primaryTargetCategoryId !== null
            ? { categoryId: change.primaryTargetCategoryId }
            : {}),
        };

        await tx.product.update({
          where: { id: productId },
          data,
        });
      }

      await tx.productCategory.deleteMany({
        where: { categoryId: { in: [...sourceIds] } },
      });

      for (const mapping of normalized) {
        const source = sourceMap.get(mapping.sourceCategoryId);
        await tx.categoryRedirect.upsert({
          where: { oldSlug: source.slug },
          create: {
            oldSlug: source.slug,
            targetCategoryId: mapping.targetCategoryId,
          },
          update: {
            targetCategoryId: mapping.targetCategoryId,
          },
        });

        // Older aliases pointing at a category being removed should follow its new destination.
        await tx.categoryRedirect.updateMany({
          where: { targetCategoryId: source.id },
          data: { targetCategoryId: mapping.targetCategoryId },
        });
      }

      const deleteOrder = [...deleteCategoryIds].sort((a, b) =>
        getCategoryDepth(categoryMap.get(b), categoryMap) -
        getCategoryDepth(categoryMap.get(a), categoryMap)
      );

      for (const categoryId of deleteOrder) {
        const category = await tx.category.findUnique({
          where: { id: categoryId },
          select: {
            id: true,
            _count: {
              select: {
                products: true,
                productCategories: true,
                children: true,
              },
            },
          },
        });

        if (!category) continue;
        if (
          category._count.products > 0 ||
          category._count.productCategories > 0 ||
          category._count.children > 0
        ) {
          throw new Error(
            "بعضی دسته‌ها هنوز محصول یا زیر‌دسته دارند؛ عملیات حذف لغو شد و هیچ تغییری ثبت نشد."
          );
        }

        await tx.category.delete({ where: { id: categoryId } });
      }

      return {
        migratedProducts: productChanges.size,
        deletedCategories: deleteOrder.length,
        redirectsCreated: normalized.length,
      };
    }, { maxWait: 10_000, timeout: 120_000 });

    await logAction({
      userId: check.user.id,
      action: "MIGRATE_CATEGORIES",
      entityType: "CategoryMigration",
      entityId: "gender-category-migration",
      description: "دسته‌بندی‌های جنسیتی به دسته‌های عمومی و مخاطب محصول منتقل شدند",
      newValue: result,
    });

    return NextResponse.json({
      success: true,
      ...result,
      message: "انتقال محصولات و حذف دسته‌های قدیمی با موفقیت انجام شد.",
    });
  } catch (error) {
    console.error("POST CATEGORY MIGRATION ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: error?.message || "انتقال دسته‌بندی‌ها انجام نشد." },
      { status: 400 }
    );
  }
}
