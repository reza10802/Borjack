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

// صفحه اصلی فقط دسته‌های ریشه را نمایش می‌دهد؛ زیر‌دسته‌ها در منوی هدر باقی می‌مانند.
function buildCategoryList(categories) {
  return categories
    .filter((category) => category.parentId == null)
    .sort(compareCategories);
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
  }));

  return (
    <div id="categories" aria-label="دسته‌بندی‌های محصولات">
      <CategoryCarousel categories={carouselCategories} />
    </div>
  );
}
