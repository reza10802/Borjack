import CategoryCarousel from "@/components/CategoryCarousel";
import { prisma } from "@/lib/db";
import {
  dynamicIconImports,
} from "lucide-react/dynamic";

const validIconNames = new Set(
  Object.keys(dynamicIconImports)
);

function normalizeIconName(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "shapes";
  }

  const normalized = value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[_\s]+/g, "-")
    .toLowerCase();

  return validIconNames.has(normalized)
    ? normalized
    : "shapes";
}

function compareCategories(a, b) {
  const orderDifference =
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

  if (orderDifference !== 0) {
    return orderDifference;
  }

  return a.title.localeCompare(b.title, "fa");
}

// تمام دسته‌بندی‌های فعال، حتی دسته‌های بدون محصول، نمایش داده می‌شوند.
function buildCategoryList(categories) {
  const activeCategoryMap = new Map(
    categories.map((category) => [category.id, category])
  );

  // زیر‌دسته فقط زمانی عمومی است که تمام والدهای آن فعال باشند.
  const visibleCategories = categories.filter((category) => {
    const visited = new Set();
    let current = category;

    while (current) {
      if (visited.has(current.id)) return false;
      visited.add(current.id);

      if (current.parentId == null) return true;

      current = activeCategoryMap.get(current.parentId);
    }

    return false;
  });

  const categoryMap = new Map(
    visibleCategories.map((category) => [
      category.id,
      {
        ...category,
        children: [],
      },
    ])
  );

  const roots = [];

  for (const category of visibleCategories) {
    const node = categoryMap.get(category.id);
    const parent = categoryMap.get(category.parentId);

    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortTree = (nodes) => {
    nodes.sort(compareCategories);
    nodes.forEach((node) => sortTree(node.children));
  };

  sortTree(roots);

  const result = [];
  const visited = new Set();

  const append = (node, depth = 0) => {
    if (!node || visited.has(node.id)) return;

    visited.add(node.id);

    result.push({
      ...node,
      depth,
      parentTitle:
        node.parentId != null
          ? categoryMap.get(node.parentId)?.title ?? null
          : null,
    });

    for (const child of node.children) {
      append(child, depth + 1);
    }
  };

  roots.forEach((root) => append(root));

  // رکوردهای قدیمی با والد نامعتبر یا چرخه‌ای نیز بی‌صدا حذف نشوند.
  [...categoryMap.values()]
    .sort(compareCategories)
    .forEach((category) => {
      if (!visited.has(category.id)) {
        append(category);
      }
    });

  return result;
}

export default async function CategorySection() {
  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      icon: true,
      parentId: true,
      sortOrder: true,
    },
    orderBy: [
      { sortOrder: "asc" },
      { title: "asc" },
    ],
  });

  const categoryList = buildCategoryList(categories);

  if (categoryList.length === 0) return null;

  const carouselCategories = categoryList.map((category) => ({
    id: category.id,
    title: category.title,
    slug: category.slug,
    icon: normalizeIconName(category.icon),
    depth: category.depth,
    parentTitle: category.parentTitle,
  }));

  return <CategoryCarousel categories={carouselCategories} />;
}
