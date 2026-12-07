import ProductCard from "@/components/ProductCard";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Breadcrumb from "@/components/Breadcrumb";
import { safeJsonLd } from "@/lib/json-ld";
import { PUBLIC_CARD_SELECT, toPublicCardProduct } from "@/lib/public-product";

const BASE_URL = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://borjak.site"
).replace(/\/+$/, "");

async function getBrand(slug) {
    return prisma.brand.findUnique({
        where: {
            slug,
        },
    });
}

async function getProducts(brandId) {
    const products = await prisma.product.findMany({
        where: {
            isPublished: true,
            deletedAt: null,
            brandId,
        },
        select: PUBLIC_CARD_SELECT,
        orderBy: {
            createdAt: "desc",
        },
    });

    return products.map(toPublicCardProduct);
}

export async function generateMetadata({ params }) {
    const { slug } = await params;

    const brand = await getBrand(slug);

    if (!brand) {
        return {
            title: "برند پیدا نشد",
            robots: {
                index: false,
                follow: true,
            },
        };
    }

    const brandUrl = `${BASE_URL}/brand/${encodeURIComponent(
        brand.slug
    )}`;

    return {
        title: `خرید محصولات ${brand.title}`,

        description: `خرید محصولات برند ${brand.title} با مشاهده قیمت و مشخصات در برجک.`,

        alternates: {
            canonical: brandUrl,
        },

        openGraph: {
            type: "website",
            title: `خرید محصولات ${brand.title}`,
            description: `خرید محصولات برند ${brand.title} با مشاهده قیمت و مشخصات در برجک.`,
            url: brandUrl,
        },
    };
}

export default async function BrandPage({ params }) {
    const { slug } = await params;

    const brand = await getBrand(slug);

    if (!brand) {
        notFound();
    }

    const products = await getProducts(brand.id);

    const brandUrl = `${BASE_URL}/brand/${encodeURIComponent(
        brand.slug
    )}`;

    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "برندها",
                item: `${BASE_URL}/brands`,
            },
            {
                "@type": "ListItem",
                position: 2,
                name: brand.title,
                item: brandUrl,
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
                            label: "برندها",
                            href: "/brands",
                        },
                        {
                            label: brand.title,
                        },
                    ]}
                />

                <div className="mb-10">
                    <h1 className="section-title">
                        محصولات برند {brand.title}
                    </h1>

                    <p className="muted mt-2">
                        {products.length} محصول
                    </p>
                </div>

                {products.length === 0 ? (
                    <div className="card py-16 text-center text-zinc-500">
                        محصولی برای این برند وجود ندارد.
                    </div>
                ) : (
                    <div className="grid gap-7 grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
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
