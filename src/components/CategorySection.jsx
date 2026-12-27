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

function compareCategories(a, b) {
  const orderDifference =
    (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

  if (orderDifference !== 0) {
    return orderDifference;
  }

  return a.title.localeCompare(b.title, "fa");
}

// Return every active category in parent-first order.
// Empty categories are intentionally included so the homepage reflects
// the category structure configured by the administrator, not the current
// number of published products.
function buildCategoryList(categories) {
  const activeCategoryMap = new Map(
    categories.map((category) => [category.id, category])
  );

  // A public subcategory must have an active parent chain.
  // This keeps homepage links consistent with the public category page.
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

  // Defensive fallback for legacy records with broken/cyclic parent links.
  // Admin validation prevents creating new cycles, but old records should
  // still remain visible rather than silently disappearing.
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

  return (
    <section className="py-8 sm:py-10">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6">
        <div>
          <h2 className="section-title">
            دسته‌بندی‌ها
          </h2>

          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            دسته‌بندی مورد نظرت را برای مشاهده کالاها انتخاب کن
          </p>
        </div>

        <span className="rounded-full bg-[var(--color-surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
          {categoryList.length.toLocaleString("fa-IR")} دسته‌بندی فعال
        </span>
      </div>

      <div
        className="
          grid grid-cols-[repeat(auto-fit,minmax(min(100%,160px),1fr))] gap-3
          sm:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] sm:gap-4
          2xl:grid-cols-[repeat(auto-fit,minmax(210px,1fr))]
        "
      >
        {categoryList.map((category) => {
          const iconName = normalizeIconName(category.icon);

          return (
            <Link
              key={category.id}
              href={`/category/${encodeURIComponent(category.slug)}`}
              title={category.title}
              className="
                group flex h-[108px] min-w-0 items-center gap-3 sm:h-28 2xl:h-[116px]
                rounded-2xl border border-[var(--color-border)]
                bg-[var(--color-surface)] p-3
                transition-colors duration-200
                hover:border-[var(--color-accent)]
                hover:bg-[var(--color-surface-2)]
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-[var(--color-accent)]
                sm:gap-3.5 sm:p-4
              "
            >
              <span
                className="
                  flex h-11 w-11 shrink-0 items-center justify-center
                  rounded-xl bg-zinc-100
                  transition-colors duration-200
                  group-hover:bg-[var(--color-accent)]
                  dark:bg-[var(--color-accent)]/10
                  sm:h-12 sm:w-12
                "
              >
                <DynamicIcon
                  name={iconName}
                  size={25}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="
                    text-zinc-700
                    transition-colors duration-200
                    group-hover:text-white
                    dark:text-[var(--color-accent)]
                  "
                />
              </span>

              <span className="flex min-w-0 flex-1 flex-col justify-center">
                <span
                  className="
                    line-clamp-2 min-h-10
                    text-sm font-bold leading-5
                    text-zinc-800
                    transition-colors
                    group-hover:text-[var(--color-accent)]
                    dark:text-zinc-100
                  "
                >
                  {category.title}
                </span>

                <span className="mt-1 block truncate text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
                  {category.parentTitle
                    ? `زیر‌دسته ${category.parentTitle}`
                    : "دسته اصلی"}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
