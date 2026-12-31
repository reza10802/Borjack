const ALLOWED_AUDIENCES = new Set(["MEN", "WOMEN", "SHARED"]);
const MAX_CATEGORY_ASSIGNMENTS = 20;

export class ProductCategoryInputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "ProductCategoryInputError";
    this.status = status;
  }
}

export function normalizeProductAudience(value) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !ALLOWED_AUDIENCES.has(value)) {
    throw new ProductCategoryInputError("مخاطب محصول معتبر نیست.");
  }
  return value;
}

/**
 * Returns null when categoryIds was omitted (keep current assignments on PATCH).
 * Otherwise always includes the primary category and removes duplicate IDs.
 */
export function normalizeProductCategoryIds(value, primaryCategoryId) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || value.length > MAX_CATEGORY_ASSIGNMENTS) {
    throw new ProductCategoryInputError("حداکثر ۲۰ دسته‌بندی برای هر محصول مجاز است.");
  }

  const primaryId = Number(primaryCategoryId);
  if (!Number.isSafeInteger(primaryId) || primaryId <= 0) {
    throw new ProductCategoryInputError("دسته‌بندی اصلی محصول معتبر نیست.");
  }

  const ids = new Set([primaryId]);
  for (const raw of value) {
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new ProductCategoryInputError("یکی از دسته‌بندی‌های انتخاب‌شده معتبر نیست.");
    }
    ids.add(id);
  }

  if (ids.size === 0 || ids.size > MAX_CATEGORY_ASSIGNMENTS) {
    throw new ProductCategoryInputError("تعداد دسته‌بندی‌های محصول معتبر نیست.");
  }

  return [...ids];
}

export async function validateProductCategoryIds(tx, categoryIds) {
  const categories = await tx.category.findMany({
    where: { id: { in: categoryIds } },
    select: { id: true },
  });
  if (categories.length !== categoryIds.length) {
    throw new ProductCategoryInputError("یکی از دسته‌بندی‌های انتخاب‌شده پیدا نشد.", 404);
  }
}

export async function resolveProductCategoryIds(tx, productId, requestedIds, primaryCategoryId) {
  let ids = requestedIds;
  if (ids === undefined) {
    const current = await tx.productCategory.findMany({
      where: { productId },
      select: { categoryId: true },
    });
    ids = current.map((item) => item.categoryId);
  }
  return normalizeProductCategoryIds(ids, primaryCategoryId) ??
    normalizeProductCategoryIds([primaryCategoryId], primaryCategoryId);
}

export async function syncProductCategoryAssignments(tx, productId, categoryIds) {
  if (!Array.isArray(categoryIds) || categoryIds.length === 0) {
    throw new ProductCategoryInputError("حداقل یک دسته‌بندی برای محصول لازم است.");
  }

  await tx.productCategory.createMany({
    data: categoryIds.map((categoryId) => ({ productId, categoryId })),
    skipDuplicates: true,
  });

  await tx.productCategory.deleteMany({
    where: {
      productId,
      categoryId: { notIn: categoryIds },
    },
  });
}
