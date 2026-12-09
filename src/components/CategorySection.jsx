
import Link from "next/link";
import { prisma } from "@/lib/db";
import {
  DynamicIcon,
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

// ساخت درخت دسته‌بندی‌ها و حذف شاخه‌های بدون محصول
function buildCategoryTree(categories, productCategoryIds) {
  const categoryMap = new Map(
    categories.map((category) => [
      category.id,
      {
        ...category,
        children: [],
      },
    ])
  );

  const visibleIds = new Set();

  // دسته‌هایی که محصول منتشرشده دارند و تمام والدهای آن‌ها فعال‌اند
  for (const categoryId of productCategoryIds) {
    let current = categoryMap.get(categoryId);

    if (!current) continue;

    const path = [];
    const visited = new Set();
    let validPath = true;

    while (current) {
      if (visited.has(current.id)) {
        validPath = false;
        break;
      }

      visited.add(current.id);
      path.push(current);

      if (current.parentId === null) {
        break;
      }

      current = categoryMap.get(current.parentId);

      if (!current) {
        validPath = false;
        break;
      }
    }

    if (validPath) {
      path.forEach((category) => {
        visibleIds.add(category.id);
      });
    }
  }

  const roots = [];

  // اتصال والدها و فرز دسته‌ها
  for (const category of categories) {
    if (!visibleIds.has(category.id)) continue;

    const node = categoryMap.get(category.id);

    if (
      node.parentId !== null &&
      categoryMap.has(node.parentId) &&
      visibleIds.has(node.parentId)
    ) {
      categoryMap
        .get(node.parentId)
        .children.push(node);
    } else {
      roots.push(node);
    }
  }

  function sortTree(nodes) {
    nodes.sort(
      (a, b) =>
        a.sortOrder - b.sortOrder ||
        a.title.localeCompare(b.title, "fa")
    );

    nodes.forEach((node) => {
      sortTree(node.children);
    });
  }

  sortTree(roots);

  return roots;
}

// نمایش بازگشتی زیر‌دسته‌ها
function CategoryChildren({ categories, depth = 0 }) {
  if (!categories?.length) return null;

  return (
    <ul
      className={
        depth === 0
          ? "mt-4 space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800"
          : "mr-3 mt-2 space-y-2 border-r border-zinc-200 pr-3 dark:border-zinc-700"
      }
    >
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={`/category/${encodeURIComponent(category.slug)}`}
            className="
              group/link flex items-center justify-between
              rounded-lg px-2 py-1.5
              text-sm text-zinc-600
              transition-colors
              hover:bg-zinc-100
              hover:text-[var(--color-accent)]
              dark:text-zinc-400
              dark:hover:bg-zinc-800
            "
          >
            <span>{category.title}</span>
            <span
              aria-hidden="true"
              className="
                text-xs opacity-0 transition-opacity
                group-hover/link:opacity-100
              "
            >
              ←
            </span>
          </Link>

          {category.children.length > 0 && (
            <CategoryChildren
              categories={category.children}
              depth={depth + 1}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export default async function CategorySection() {
  const [categories, productGroups] = await Promise.all([
    prisma.category.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        icon: true,
        parentId: true,
        sortOrder: true,
      },
      orderBy: [
        { sortOrder: "asc" },
        { title: "asc" },
      ],
    }),

    prisma.product.groupBy({
      by: ["categoryId"],
      where: {
        isPublished: true,
        deletedAt: null,
      },
    }),
  ]);

  if (categories.length === 0 || productGroups.length === 0) {
    return null;
  }

  const productCategoryIds = productGroups.map(
    (item) => item.categoryId
  );

  const categoryTree = buildCategoryTree(
    categories,
    productCategoryIds
  );

  if (categoryTree.length === 0) return null;

  return (
    <section className="py-10">
      <div className="mb-8">
        <h2 className="section-title">
          دسته‌بندی‌ها
        </h2>

        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          سریع‌تر محصول مورد نظر خودت را پیدا کن
        </p>
      </div>

      <div
        className="
          grid grid-cols-1 gap-5
          sm:grid-cols-2
          lg:grid-cols-3
          xl:grid-cols-4
        "
      >
        {categoryTree.map((category) => {
          const iconName = normalizeIconName(
            category.icon
          );

          return (
            <article
              key={category.id}
              className="
                card flex h-full flex-col p-5
                transition-all duration-300
                hover:-translate-y-1
                hover:border-[var(--color-accent)]
                hover:shadow-lg
                hover:shadow-[var(--color-accent)]/10
              "
            >
              <Link
                href={`/category/${encodeURIComponent(category.slug)}`}
                className="group flex items-center gap-4"
              >
                <span
                  className="
                    flex h-14 w-14 shrink-0
                    items-center justify-center
                    rounded-2xl bg-zinc-100
                    transition-all duration-300
                    group-hover:bg-[var(--color-accent)]
                    dark:bg-[var(--color-accent)]/10
                  "
                >
                  <DynamicIcon
                    name={iconName}
                    size={30}
                    strokeWidth={1.8}
                    aria-hidden="true"
                    className="
                      text-zinc-700
                      transition-colors duration-300
                      group-hover:text-white
                      dark:text-[var(--color-accent)]
                    "
                  />
                </span>

                <span className="min-w-0">
                  <span
                    className="
                      block font-bold
                      text-zinc-800
                      transition-colors
                      group-hover:text-[var(--color-accent)]
                      dark:text-zinc-100
                    "
                  >
                    {category.title}
                  </span>

                  <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
                    مشاهده محصولات
                  </span>
                </span>
              </Link>

              {category.description && (
                <p className="mt-3 text-xs leading-6 text-zinc-500 dark:text-zinc-400">
                  {category.description}
                </p>
              )}

              {category.children.length > 0 && (
                <div className="mt-auto">
                  <CategoryChildren
                    categories={category.children}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
