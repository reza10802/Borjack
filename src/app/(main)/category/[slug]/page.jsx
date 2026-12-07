import Breadcrumb from "@/components/Breadcrumb";
import ProductCard from "@/components/ProductCard";

import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";

import { safeJsonLd } from "@/lib/json-ld";
import {
  PUBLIC_CARD_SELECT,
  toPublicCardProduct,
} from "@/lib/public-product";

import {
  absoluteUrl,
} from "@/lib/site-config";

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

async function getCategory(slug) {
  return prisma.category.findUnique({
    where: {
      slug,
    },
  });
}

async function getPublishedProductCount(categoryId) {
  return prisma.product.count({
    where: {
      ...PUBLISHED_PRODUCT_WHERE,
      categoryId,
    },
  });
}

async function getProducts(categoryId) {
  const products = await prisma.product.findMany({
    where: {
      ...PUBLISHED_PRODUCT_WHERE,
      categoryId,
    },
    select: PUBLIC_CARD_SELECT,
    orderBy: {
      createdAt: "desc",
    },
  });

  return products.map(toPublicCardProduct);
}

function getCategoryDescription(title) {
  return (
    `مشاهده و بررسی محصولات ${title} در فروشگاه اینترنتی برجک. ` +
    "مشخصات، قیمت و وضعیت موجودی کالاها را در صفحه هر محصول بررسی کنید."
  );
}

export async function generateMetadata({ params }) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  const category = await getCategory(slug);

  if (!category) {
    return {
      title: "دسته‌بندی پیدا نشد",
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const productCount = await getPublishedProductCount(category.id);

  if (productCount === 0) {
    return {
      title: category.title,
      description: `در حال حاضر محصول منتشرشده‌ای در دسته ${category.title} وجود ندارد.`,
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const categoryUrl = absoluteUrl(
    `/category/${encodeURIComponent(category.slug)}`
  );

  const description = getCategoryDescription(category.title);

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

export default async function CategoryPage({ params }) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  const category = await getCategory(slug);

  if (!category) {
    notFound();
  }

  const products = await getProducts(category.id);

  const categoryUrl = absoluteUrl(
    `/category/${encodeURIComponent(category.slug)}`
  );

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",

    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "خانه",
        item: absoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: category.title,
        item: categoryUrl,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(breadcrumbJsonLd),
        }}
      />

      <div className="container-page py-10">
        <Breadcrumb
          items={[
            {
              label: category.title,
            },
          ]}
        />

        <div className="mb-10">
          <h1 className="section-title">
            خرید {category.title}
          </h1>

          <p className="muted mt-3 max-w-3xl text-sm leading-8">
            {getCategoryDescription(category.title)}
          </p>

          <p className="muted mt-3 text-sm">
            {products.length} محصول
          </p>
        </div>

        {products.length === 0 ? (
          <div className="card py-16 text-center text-zinc-500">
            محصولی برای این دسته وجود ندارد.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-7 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                eager={index === 0}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}