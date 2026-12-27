import Image from "next/image";
import Link from "next/link";

const banners = [
  {
    id: "discover",
    image: "/images/banners/borjak-discover.svg",
    alt: "تصویر محصولات متنوع در هویت بصری برجک",
    eyebrow: "دنیایی از انتخاب‌ها",
    title: "تنوع کالاها، انتخابی به سادگی",
    description: "محصولات متنوع را از دسته‌بندی‌های برجک پیدا و با هم مقایسه کن.",
    cta: "دیدن دسته‌بندی‌ها",
    href: "/search",
    theme: "dark",
  },
  {
    id: "secure",
    image: "/images/banners/borjak-secure.svg",
    alt: "تصویر مفهومی ثبت سفارش آنلاین در برجک",
    eyebrow: "تجربه خرید برجک",
    title: "خرید آسان، با خیال آسوده",
    description: "مشخصات و قیمت را بررسی کن و سفارش خودت را آنلاین ثبت کن.",
    cta: "شروع خرید",
    href: "/search",
    theme: "light",
  },
];

export default function BrandBanners() {
  return (
    <section
      aria-label="معرفی خدمات و انتخاب‌های برجک"
      className="my-8 sm:my-10"
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {banners.map((banner) => (
          <article
            key={banner.id}
            className={[
              "group relative isolate min-h-[224px] overflow-hidden",
              "rounded-3xl border border-[var(--color-border)]",
              "shadow-sm",
              banner.theme === "dark" ? "bg-[#14213a]" : "bg-[#fff7ed]",
              "transition duration-300 hover:-translate-y-0.5",
              "hover:shadow-lg sm:min-h-[260px] lg:min-h-[280px]",
            ].join(" ")}
          >
            <Image
              src={banner.image}
              alt={banner.alt}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="absolute inset-0 -z-20 h-full w-full object-contain object-center sm:object-cover"
            />

            <div
              className={
                banner.theme === "dark"
                  ? "absolute inset-0 -z-10 bg-gradient-to-l from-[#14213a]/95 via-[#14213a]/85 to-transparent"
                  : "absolute inset-0 -z-10 bg-gradient-to-l from-[#fff7ed]/95 via-[#fff7ed]/85 to-transparent"
              }
            />

            <div
              className={
                banner.theme === "dark"
                  ? "flex min-h-[224px] w-full items-center justify-start px-5 py-6 text-right text-white sm:min-h-[260px] sm:px-7 lg:min-h-[280px] lg:px-8"
                  : "flex min-h-[224px] w-full items-center justify-start px-5 py-6 text-right text-[#17233d] sm:min-h-[260px] sm:px-7 lg:min-h-[280px] lg:px-8"
              }
            >
              <div className="ml-auto w-[58%] max-w-[390px]">
                <span
                  className={
                    banner.theme === "dark"
                      ? "inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-orange-200 backdrop-blur-sm sm:text-xs"
                      : "inline-flex rounded-full border border-orange-500/20 bg-orange-500/10 px-3 py-1 text-[11px] font-bold text-orange-700 sm:text-xs"
                  }
                >
                  {banner.eyebrow}
                </span>

                <h2 className="mt-3 text-lg font-black leading-8 sm:text-2xl sm:leading-9 lg:text-[1.7rem]">
                  {banner.title}
                </h2>

                <p
                  className={
                    banner.theme === "dark"
                      ? "mt-2 hidden text-xs leading-6 text-white/75 sm:block sm:text-sm sm:leading-7"
                      : "mt-2 hidden text-xs leading-6 text-slate-600 sm:block sm:text-sm sm:leading-7"
                  }
                >
                  {banner.description}
                </p>

                <Link
                  href={banner.href}
                  className={
                    banner.theme === "dark"
                      ? "mt-3 inline-flex min-h-10 sm:mt-4 items-center justify-center rounded-full bg-[var(--color-accent)] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-black/15 transition hover:brightness-110 sm:min-h-11 sm:px-5 sm:text-sm"
                      : "mt-3 inline-flex min-h-10 sm:mt-4 items-center justify-center rounded-full border border-orange-500/35 bg-white/90 px-4 py-2 text-xs font-bold text-orange-700 shadow-sm transition hover:bg-orange-500 hover:text-white sm:min-h-11 sm:px-5 sm:text-sm"
                  }
                >
                  {banner.cta}
                  <span className="mr-2" aria-hidden="true">←</span>
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
