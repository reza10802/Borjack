
import Breadcrumb from "@/components/Breadcrumb";
import ProductCard from "@/components/ProductCard";

import { prisma } from "@/lib/db";
import { notFound, permanentRedirect } from "next/navigation";

import { safeJsonLd } from "@/lib/json-ld";
import {
  PUBLIC_CARD_SELECT,
  toPublicCardProduct,
} from "@/lib/public-product";

import { absoluteUrl } from "@/lib/site-config";

const PUBLISHED_PRODUCT_WHERE = {
  isPublished: true,
  deletedAt: null,
};

function decodeSlug(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// دریافت اطلاعات دسته‌بندی، والدها و تمام زیر‌دسته‌ها
async function getCategoryData(slug) {
  const [category, categories] = await Promise.all([
    prisma.category.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        parentId: true,
        isActive: true,
      },
    }),

    prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        title: true,
        slug: true,
        parentId: true,
        sortOrder: true,
      },
    }),
  ]);

  if (!category) {
    const legacyRedirect = await prisma.categoryRedirect.findUnique({
      where: { oldSlug: slug },
      select: {
        targetCategory: {
          select: { slug: true },
        },
      },
    });

    if (legacyRedirect?.targetCategory?.slug) {
      permanentRedirect(
        `/category/${encodeURIComponent(legacyRedirect.targetCategory.slug)}`
      );
    }

    return null;
  }

  if (!category.isActive) {
    return null;
  }

  const categoryMap = new Map(
    categories.map((item) => [item.id, item])
  );

  // دسته فعلی باید در فهرست دسته‌های فعال وجود داشته باشد.
  if (!categoryMap.has(category.id)) {
    return null;
  }

  // ساخت نقشه والد و فرزند
  const childrenMap = new Map();

  categories.forEach((item) => {
    if (item.parentId === null) return;

    if (!childrenMap.has(item.parentId)) {
      childrenMap.set(item.parentId, []);
    }

    childrenMap.get(item.parentId).push(item);
  });

  // مرتب‌سازی زیر‌دسته‌ها
  childrenMap.forEach((children) => {
    children.sort((a, b) => {
      const orderDifference =
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

      if (orderDifference !== 0) {
        return orderDifference;
      }

      return a.title.localeCompare(b.title, "fa");
    });
  });

  // دریافت مسیر والدهای دسته فعلی
  const categoryPath = [];
  const ancestorVisited = new Set();

  let current = category;

  while (current) {
    if (ancestorVisited.has(current.id)) {
      return null;
    }

    ancestorVisited.add(current.id);
    categoryPath.push(current);

    if (current.parentId === null) {
      break;
    }

    current = categoryMap.get(current.parentId);

    // اگر والد غیرفعال یا حذف شده باشد،
    // این دسته نیز در بخش عمومی نمایش داده نمی‌شود.
    if (!current) {
      return null;
    }
  }

  categoryPath.reverse();

  // دریافت تمام شناسه‌های دسته فعلی و زیر‌دسته‌ها
  function collectBranchIds(rootId) {
    const result = [];
    const visited = new Set();
    const stack = [rootId];

    while (stack.length > 0) {
      const id = stack.pop();

      if (visited.has(id)) continue;

      visited.add(id);
      result.push(id);

      const children = childrenMap.get(id) || [];

      children.forEach((child) => {
        stack.push(child.id);
      });
    }

    return result;
  }

  const categoryIds = collectBranchIds(category.id);

  // شمارش محصولات منتشرشده هر دسته
  const productCounts = await prisma.productCategory.groupBy({
    by: ["categoryId"],
    where: {
      categoryId: { in: categoryIds },
      product: { is: PUBLISHED_PRODUCT_WHERE },
    },
    _count: {
      _all: true,
    },
  });

  const productCountMap = new Map(
    productCounts.map((item) => [
      item.categoryId,
      item._count._all,
    ])
  );

  const getBranchProductCount = (rootId) => {
    const branchIds = collectBranchIds(rootId);

    return branchIds.reduce(
      (total, id) =>
        total + (productCountMap.get(id) || 0),
      0
    );
  };

  // تمام زیر‌دسته‌های فعال نمایش داده می‌شوند؛ حتی اگر فعلاً محصولی نداشته باشند.
  const childCategories = (
    childrenMap.get(category.id) || []
  ).map((child) => ({
    ...child,
    productCount: getBranchProductCount(child.id),
  }));

  const productCount = getBranchProductCount(category.id);

  return {
    category,
    categoryPath,
    categoryIds,
    childCategories,
    productCount,
  };
}

// توضیحات پیش‌فرض دسته
function getCategoryDescription(title) {
  return (
    `مشاهده و بررسی محصولات ${title} در فروشگاه اینترنتی برجک. ` +
    "مشخصات، قیمت و وضعیت موجودی کالاها را در صفحه هر محصول بررسی کنید."
  );
}

// دریافت توضیحات مناسب برای سئو
function getDescription(category) {
  return (
    category.description?.trim() ||
    getCategoryDescription(category.title)
  );
}

// دریافت محصولات دسته فعلی و تمام زیر‌دسته‌های آن
async function getProducts(categoryIds) {
  const products = await prisma.product.findMany({
    where: {
      ...PUBLISHED_PRODUCT_WHERE,
      OR: [
        { categoryId: { in: categoryIds } },
        { categoryAssignments: { some: { categoryId: { in: categoryIds } } } },
      ],
    },
    select: PUBLIC_CARD_SELECT,
    orderBy: {
      createdAt: "desc",
    },
  });

  return products.map(toPublicCardProduct);
}

// متادیتای صفحه دسته‌بندی
export async function generateMetadata({ params }) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  const data = await getCategoryData(slug);

  if (!data) {
    return {
      title: "دسته‌بندی پیدا نشد",
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const {
    category,
    productCount,
    childCategories,
  } = data;

  const description = getDescription(category);

  if (productCount === 0) {
    return {
      title: category.title,
      description,
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const categoryUrl = absoluteUrl(
    `/category/${encodeURIComponent(category.slug)}`
  );

  return {
    title: `خرید ${category.title}`,

    description,

    alternates: {
      canonical: categoryUrl,
    },

    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: "برجک",
      title: `خرید ${category.title} از برجک`,
      description,
      url: categoryUrl,
    },

    twitter: {
      card: "summary",
      title: `خرید ${category.title} از برجک`,
      description,
    },
  };
}

// صفحه دسته‌بندی
export default async function CategoryPage({ params }) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  const data = await getCategoryData(slug);

  if (!data) {
    notFound();
  }

  const {
    category,
    categoryPath,
    categoryIds,
    childCategories,
    productCount,
  } = data;

  const products = await getProducts(categoryIds);

  const categoryUrl = absoluteUrl(
    `/category/${encodeURIComponent(category.slug)}`
  );

  // ساخت Breadcrumb برای سئو
  const breadcrumbItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: "خانه",
      item: absoluteUrl("/"),
    },
    ...categoryPath.map((item, index) => ({
      "@type": "ListItem",
      position: index + 2,
      name: item.title,
      item: absoluteUrl(
        `/category/${encodeURIComponent(item.slug)}`
      ),
    })),
  ];

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  // مسیر قابل نمایش در Breadcrumb
  const breadcrumbUiItems = [
    ...categoryPath.map((item) => ({
      label: item.title,
      href: `/category/${encodeURIComponent(item.slug)}`,
    })),
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(breadcrumbJsonLd),
        }}
      />

      <div className="container-page py-10">

        {/* مسیر دسته‌بندی */}
        <Breadcrumb items={breadcrumbUiItems} />

        {/* عنوان و توضیحات */}
        <div className="mb-10">
          <h1 className="section-title">
            خرید {category.title}
          </h1>

          <p className="muted mt-3 max-w-3xl text-sm leading-8">
            {getDescription(category)}
          </p>

          <p className="muted mt-3 text-sm">
            {productCount.toLocaleString("fa-IR")} محصول
          </p>
        </div>

        {/* زیر‌دسته‌ها */}
        {childCategories.length > 0 && (
          <section className="mb-12">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-[var(--color-text)]">
                زیر‌دسته‌های {category.title}
              </h2>

              <p className="muted mt-2 text-sm">
                برای مشاهده محصولات هر بخش، وارد زیر‌دسته موردنظر شو.
              </p>
            </div>

            <div className="
              grid grid-cols-2 gap-4
              sm:grid-cols-3 md:grid-cols-4
              lg:grid-cols-5 xl:grid-cols-6
            ">
              {childCategories.map((child) => (
                <a
                  key={child.id}
                  href={`/category/${encodeURIComponent(child.slug)}`}
                  className="
                    card flex flex-col justify-center
                    p-4 transition-all duration-300
                    hover:-translate-y-1
                    hover:border-[var(--color-accent)]
                    hover:shadow-lg
                  "
                >
                  <span className="
                    text-sm font-semibold
                    text-[var(--color-text)]
                  ">
                    {child.title}
                  </span>

                  <span className="muted mt-2 text-xs">
                    {child.productCount.toLocaleString("fa-IR")} محصول
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* محصولات */}
        {products.length === 0 ? (
          <div className="card py-16 text-center text-zinc-500">
            محصولی در این دسته وجود ندارد.
          </div>
        ) : (
          <section>
            <div className="mb-6">
              <h2 className="text-lg font-bold text-[var(--color-text)]">
                محصولات {category.title}
              </h2>
            </div>

            <div className="
              grid grid-cols-2 gap-7
              sm:grid-cols-2 md:grid-cols-3
              lg:grid-cols-3 xl:grid-cols-4
              2xl:grid-cols-5
            ">
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  eager={index === 0}
                />
              ))}
            </div>
          </section>
        )}

      </div>
    </>
  );
}
