const MAX_CATEGORY_VARIANT_ATTRIBUTES = 20;

function normalizeAttributeName(value) {
  return typeof value === "string" ? value.trim().replace(/\\s+/g, " ") : "";
}

function attributeKey(value) {
  return normalizeAttributeName(value).toLocaleLowerCase("fa");
}

export function parseCategoryVariantAttributes(value) {
  if (!Array.isArray(value) || value.length > MAX_CATEGORY_VARIANT_ATTRIBUTES) {
    return {
      valid: false,
      error: `حداکثر ${MAX_CATEGORY_VARIANT_ATTRIBUTES} ویژگی قابل انتخاب برای هر دسته مجاز است.`,
    };
  }

  const result = [];
  const seen = new Set();

  for (const raw of value) {
    const name = normalizeAttributeName(raw);
    if (!name || name.length > 60) {
      return {
        valid: false,
        error: "نام هر ویژگی باید بین ۱ تا ۶۰ نویسه باشد.",
      };
    }

    const key = attributeKey(name);
    if (seen.has(key)) {
      return {
        valid: false,
        error: "نام ویژگی‌های دسته نباید تکراری باشد.",
      };
    }

    seen.add(key);
    result.push(name);
  }

  return { valid: true, value: result };
}

/**
 * Resolve category attributes from root to the selected category.
 * Children inherit parent attributes by default. Setting
 * inheritVariantAttributes=false resets the inherited list at that level.
 */
export function resolveCategoryVariantAttributes(categories, categoryId) {
  const targetId = Number(categoryId);
  if (!Number.isSafeInteger(targetId) || targetId <= 0 || !Array.isArray(categories)) {
    return [];
  }

  const byId = new Map(
    categories.map((category) => [Number(category.id), category])
  );
  const chain = [];
  const visited = new Set();
  let current = byId.get(targetId);

  while (current) {
    const id = Number(current.id);
    if (visited.has(id)) return [];
    visited.add(id);
    chain.push(current);

    if (current.parentId == null) break;
    current = byId.get(Number(current.parentId));
    if (!current) return [];
  }

  const resolved = [];
  const seen = new Set();

  for (const category of chain.reverse()) {
    if (
      category.parentId != null &&
      category.inheritVariantAttributes === false
    ) {
      resolved.length = 0;
      seen.clear();
    }

    const localAttributes = Array.isArray(category.variantAttributes)
      ? category.variantAttributes
      : [];

    for (const raw of localAttributes) {
      const name = normalizeAttributeName(raw);
      if (!name || name.length > 60) continue;
      const key = attributeKey(name);
      if (seen.has(key)) continue;
      seen.add(key);
      resolved.push(name);
    }
  }

  return resolved;
}

export async function getCategoryVariantAttributes(tx, categoryId) {
  const categories = await tx.category.findMany({
    select: {
      id: true,
      parentId: true,
      variantAttributes: true,
      inheritVariantAttributes: true,
    },
  });

  return resolveCategoryVariantAttributes(categories, categoryId);
}
