import Image from "next/image";
import Link from "next/link";

const banners = [
  {
    id: "home",
    image: "/images/banners/borjak-home-lifestyle.webp",
    alt: "تصویر لوازم خانه و آشپزخانه با سبک بصری برجک",
    eyebrow: "خانه و سبک زندگی",
    title: "برای خانه‌ای دلنشین‌تر",
    description: "از لوازم خانه تا ابزارهای روزمره، محصولات کاربردی را در برجک پیدا کن.",
    cta: "مشاهده محصولات",
    href: "/search",
    theme: "light",
  },
  {
    id: "digital",
    image: "/images/banners/borjak-digital-essentials.svg",
    alt: "تصویر محصولات دیجیتال و لوازم هوشمند",
    eyebrow: "دنیای دیجیتال",
    title: "تکنولوژی نزدیک‌تر از همیشه",
    description: "مشخصات و قیمت کالاهای دیجیتال را بررسی کن و آگاهانه‌تر انتخاب کن.",
    cta: "جست‌وجوی کالاها",
    href: "/search",
    theme: "light",
  },
];

export default function ExploreMoreBanners() {
  return (
    <section
      aria-label="بخش‌های بیشتر فروشگاه برجک"
      className="my-10 sm:my-12"
    >
      <div className="mb-5 flex items-end justify-between gap-3 sm:mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="h-7 w-1.5 rounded-full bg-[var(--color-accent)]" />
            <h2 className="text-lg font-black text-[var(--color-text)] sm:text-xl">
              بیشتر در برجک کشف کن
            </h2>
          </div>
          <p className="mt-2 text-xs leading-6 text-[var(--color-text-muted)] sm:text-sm">
            از محصولات خانه و سبک زندگی تا دنیای دیجیتال، انتخاب‌های بیشتری پیش روی توست.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {banners.map((banner) => (
          <article
            key={banner.id}
            className={[
              "group relative isolate min-h-[230px] overflow-hidden",
              "rounded-3xl border border-[var(--color-border)]",
              "shadow-sm",
              banner.theme === "dark" ? "bg-[#111b32]" : "bg-[#fff8ef]",
              "transition duration-300 hover:-translate-y-0.5",
              "hover:shadow-lg sm:min-h-[270px] lg:min-h-[292px]",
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
                  ? "absolute inset-0 -z-10 bg-gradient-to-l from-[#111b32]/95 via-[#111b32]/82 to-transparent"
                  : "absolute inset-0 -z-10 bg-gradient-to-l from-[#fff8ef]/96 via-[#fff8ef]/86 to-transparent"
              }
            />

            <div
              className={
                banner.theme === "dark"
                  ? "flex min-h-[230px] w-full items-center justify-start px-5 py-6 text-right text-white sm:min-h-[270px] sm:px-7 lg:min-h-[292px] lg:px-8"
                  : "flex min-h-[230px] w-full items-center justify-start px-5 py-6 text-right text-[#17233d] sm:min-h-[270px] sm:px-7 lg:min-h-[292px] lg:px-8"
              }
            >
              <div className="ml-auto w-[62%] max-w-[420px]">
                <span
                  className={
                    banner.theme === "dark"
                      ? "inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold text-orange-200 backdrop-blur-sm sm:text-xs"
                      : "inline-flex rounded-full border border-orange-500/20 bg-orange-500/10 px-3 py-1 text-[11px] font-bold text-orange-700 sm:text-xs"
                  }
                >
                  {banner.eyebrow}
                </span>

                <h3 className="mt-3 text-xl font-black leading-8 sm:text-2xl sm:leading-9">
                  {banner.title}
                </h3>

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
                      ? "mt-3 inline-flex min-h-10 sm:mt-4 items-center justify-center rounded-full bg-[var(--color-accent)] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-black/15 transition hover:brightness-110 sm:px-5 sm:text-sm"
                      : "mt-3 inline-flex min-h-10 sm:mt-4 items-center justify-center rounded-full border border-orange-500/35 bg-white/90 px-4 py-2 text-xs font-bold text-orange-700 shadow-sm transition hover:bg-orange-500 hover:text-white sm:px-5 sm:text-sm"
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
