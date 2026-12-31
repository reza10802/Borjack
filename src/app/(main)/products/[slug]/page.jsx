
import { cache } from "react";
import { notFound } from "next/navigation";

import ProductClient from "./ProductClient";
import { safeJsonLd } from "@/lib/json-ld";

import {
  absoluteUrl,
} from "@/lib/site-config";

const PRICE_CURRENCY = "IRR";

// مهم:
// IRR باید با واحد واقعی قیمت ذخیره‌شده در دیتابیس مطابقت داشته باشد.
// تا زمان بررسی toPersianPrice و API، این مقدار را تغییر نده.

function decodeRouteParam(value) {
  if (typeof value !== "string") {
    return "";
  }

  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

const getProduct = cache(async (slug) => {
  const normalizedSlug = decodeRouteParam(slug);

  const response = await fetch(
    absoluteUrl(`/api/products/${encodeURIComponent(normalizedSlug)}`),
    {
      cache: "no-store",
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      `Product request failed: ${response.status}`
    );
  }

  return response.json();
});

function getAvailableStock(value) {
  const stock = Number(value);

  if (!Number.isSafeInteger(stock) || stock < 0) {
    return 0;
  }

  return stock;
}

function getValidPrice(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const price = Number(value);

  if (!Number.isFinite(price) || price < 0) {
    return null;
  }

  return price;
}

function getProductImages(product) {
  // Product.image is the primary image. ProductImage records are additional images.
  const imageList = [
    product?.image,
    ...(Array.isArray(product?.images)
      ? product.images.map((image) =>
          typeof image === "string" ? image : image?.url
        )
      : []),
  ].filter(
    (url) => typeof url === "string" && url.trim()
  );

  return [
    ...new Set(
      imageList.map((url) => absoluteUrl(url))
    ),
  ];
}

function createProductJsonLd(product, productUrl) {
  const availableStock = getAvailableStock(
    product.availableStock
  );

  const price = getValidPrice(product.price);

  const productImages = getProductImages(product);

  const rating = Number(product.rating);
  const reviewCount = Number(product.reviewCount);

  // امتیاز باید واقعی و در صفحه محصول برای مشتری قابل مشاهده باشد.
  const hasValidRating =
    Number.isFinite(rating) &&
    rating >= 1 &&
    rating <= 5 &&
    Number.isSafeInteger(reviewCount) &&
    reviewCount > 0;

  const productData = {
    "@context": "https://schema.org",
    "@type": "Product",

    name: product.title,
    url: productUrl,

    ...(productImages.length > 0 && {
      image: productImages,
    }),

    ...(product.description && {
      description: product.description,
    }),

    ...(product.sku && {
      sku: String(product.sku),
    }),

    ...(product.brand?.title && {
      brand: {
        "@type": "Brand",
        name: product.brand.title,
      },
    }),

    ...(product.category?.title && {
      category: product.category.title,
    }),

    ...(hasValidRating && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: rating,
        reviewCount,
        bestRating: 5,
        worstRating: 1,
      },
    }),
  };

  if (price !== null) {
    productData.offers = {
      "@type": "Offer",

      url: productUrl,

      priceCurrency: PRICE_CURRENCY,
      price,

      availability:
        availableStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    };
  }

  return productData;
}

// ساخت Breadcrumb کامل محصول
function createBreadcrumbJsonLd(product, productUrl) {
  const breadcrumbItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: "خانه",
      item: absoluteUrl("/"),
    },
  ];

  // مسیر دسته‌بندی از API دریافت می‌شود.
  // ترتیب آن باید از دسته اصلی به زیر‌دسته باشد.
  const categoryPath = Array.isArray(product.categoryPath)
    ? product.categoryPath.filter(
        (category) =>
          category &&
          typeof category.title === "string" &&
          typeof category.slug === "string"
      )
    : [];

  // سازگاری با پاسخ‌های قدیمی API
  const categories =
    categoryPath.length > 0
      ? categoryPath
      : product.category?.title && product.category?.slug
        ? [product.category]
        : [];

  categories.forEach((category) => {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: breadcrumbItems.length + 1,
      name: category.title,
      item: absoluteUrl(
        `/category/${encodeURIComponent(category.slug)}`
      ),
    });
  });

  // محصول آخرین مرحله مسیر است.
  breadcrumbItems.push({
    "@type": "ListItem",
    position: breadcrumbItems.length + 1,
    name: product.title,
    item: productUrl,
  });

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;

  const product = await getProduct(slug);

  if (!product) {
    return {
      title: "محصول پیدا نشد",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const productUrl = absoluteUrl(
    `/products/${encodeURIComponent(product.slug)}`
  );

  const description =
    product.description ||
    `مشاهده مشخصات و قیمت ${product.title} در فروشگاه برجک.`;

  const productImages = getProductImages(product);

  return {
    title: product.title,

    description,

    alternates: {
      canonical: productUrl,
    },

    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: "برجک",

      title: `${product.title} | برجک`,
      description,
      url: productUrl,

      ...(productImages.length > 0 && {
        images: [
          {
            url: productImages[0],
            alt: product.title,
          },
        ],
      }),
    },

    twitter: {
      card: "summary_large_image",
      title: product.title,
      description,

      ...(productImages.length > 0 && {
        images: [productImages[0]],
      }),
    },
  };
}

export default async function Page({ params }) {
  const { slug } = await params;

  const product = await getProduct(slug);

  if (!product) {
    notFound();
  }

  const productUrl = absoluteUrl(
    `/products/${encodeURIComponent(product.slug)}`
  );

  const productJsonLd = createProductJsonLd(
    product,
    productUrl
  );

  const breadcrumbJsonLd = createBreadcrumbJsonLd(
    product,
    productUrl
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(productJsonLd),
        }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(breadcrumbJsonLd),
        }}
      />

      <ProductClient key={product.id} product={product} />
    </>
  );
}
