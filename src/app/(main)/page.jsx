import Link from "next/link";

import HeroSlider from "@/components/HeroSlider";
import CategorySection from "@/components/CategorySection";
import SpecialOffers from "@/components/SpecialOffers";
import ProductGrid from "@/components/ProductGrid";

import {
  SITE_DESCRIPTION,
} from "@/lib/site-config";

export const dynamic = "force-dynamic";

export const metadata = {
  description: SITE_DESCRIPTION,

  alternates: {
    canonical: "/",
  },
};

export default function Home() {
  return (
    <div className="container-page py-6">
      <HeroSlider />

      <CategorySection />

      <SpecialOffers />

      <ProductGrid />

      {/* Brand introduction */}
      <section
        aria-labelledby="borjak-introduction"
        className="mt-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:mt-14 sm:p-8"
      >
        <div className="max-w-4xl">
          <h2
            id="borjak-introduction"
            className="text-xl font-black leading-9 text-[var(--color-text)] sm:text-2xl"
          >
            برجک کالا؛ فروشگاه اینترنتی Borjak
          </h2>

          <div className="mt-4 space-y-3 text-sm leading-8 text-[var(--color-text-muted)] sm:text-base sm:leading-9">
            <p>
              برجک (Borjak) یک فروشگاه اینترنتی برای مشاهده،
              بررسی و سفارش کالاهای متنوع است. در فروشگاه برجک
              می‌توانید محصولات عرضه‌شده توسط تأمین‌کنندگان
              همکار را مشاهده کنید و مشخصات و قیمت آن‌ها را
              پیش از ثبت سفارش بررسی کنید.
            </p>

            <p>
              هدف برجک فراهم‌کردن بستری ساده برای دسترسی به
              محصولات متنوع و آسان‌تر کردن فرایند انتخاب،
              ثبت سفارش و پیگیری خرید است.
            </p>
          </div>

          <Link
            href="/about"
            className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--color-accent)] transition hover:opacity-75"
          >
            بیشتر درباره فروشگاه برجک
            <span aria-hidden="true">←</span>
          </Link>
        </div>
      </section>
    </div>
  );
}