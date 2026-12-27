"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/solid";

import "swiper/css";

const banners = [
  {
    id: "discover",
    image: "/images/banners/borjak-discover.svg",
    alt: "تصویر محصولات متنوع در هویت بصری برجک",
    eyebrow: "دنیایی از انتخاب‌ها",
    title: "تنوع کالاها، انتخابی به سادگی",
    description: "محصولات متنوع را از دسته‌بندی‌های برجک پیدا و با هم مقایسه کن.",
    cta: "دیدن محصولات",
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
  {
    id: "home",
    image: "/images/banners/borjak-home-lifestyle.svg",
    alt: "تصویر لوازم خانه و آشپزخانه با سبک بصری برجک",
    eyebrow: "خانه و سبک زندگی",
    title: "برای خانه‌ای دلنشین‌تر",
    description: "از لوازم خانه تا ابزارهای روزمره، محصولات کاربردی را در برجک پیدا کن.",
    cta: "مشاهده محصولات",
    href: "/search",
    theme: "dark",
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

function getNavigationState(swiper) {
  if (!swiper || swiper.destroyed) {
    return {
      isBeginning: true,
      isEnd: true,
      isLocked: true,
    };
  }

  return {
    isBeginning: swiper.isBeginning,
    isEnd: swiper.isEnd,
    isLocked: swiper.isLocked,
  };
}

export default function BrandBanners() {
  const swiperRef = useRef(null);
  const [navigation, setNavigation] = useState({
    isBeginning: true,
    isEnd: false,
    isLocked: true,
  });

  const syncNavigation = (swiper) => {
    setNavigation(getNavigationState(swiper));
  };

  return (
    <section
      dir="rtl"
      aria-label="معرفی بخش‌های فروشگاه برجک"
      className="my-8 sm:my-10"
    >
      <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="h-7 w-1.5 rounded-full bg-[var(--color-accent)]" />
            <h2 className="text-base font-black text-[var(--color-text)] sm:text-lg">
              انتخاب‌های بیشتر در برجک
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-[var(--color-text-muted)] sm:text-sm">
            برای خرید بعدی‌ات ایده بگیر.
          </p>
        </div>

        {!navigation.isLocked && (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => swiperRef.current?.slidePrev()}
              disabled={navigation.isBeginning}
              aria-label="بنر قبلی"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--color-border)] disabled:hover:bg-[var(--color-surface)] disabled:hover:text-[var(--color-text)] sm:h-10 sm:w-10"
            >
              <ChevronRightIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => swiperRef.current?.slideNext()}
              disabled={navigation.isEnd}
              aria-label="بنر بعدی"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--color-border)] disabled:hover:bg-[var(--color-surface)] disabled:hover:text-[var(--color-text)] sm:h-10 sm:w-10"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      <Swiper
        dir="rtl"
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
          syncNavigation(swiper);
        }}
        onSlideChange={syncNavigation}
        onResize={syncNavigation}
        slidesPerView={1.08}
        slidesPerGroup={1}
        spaceBetween={12}
        watchOverflow
        grabCursor
        breakpoints={{
          640: {
            slidesPerView: 1.35,
            spaceBetween: 16,
          },
          1024: {
            slidesPerView: 2,
            spaceBetween: 18,
          },
        }}
        className="!overflow-visible"
      >
        {banners.map((banner, index) => (
          <SwiperSlide key={banner.id} className="h-auto">
            <article
              className={[
                "group relative isolate min-h-[218px] overflow-hidden",
                "rounded-[26px] border border-[var(--color-border)]",
                "bg-[var(--color-surface-2)] shadow-sm",
                "transition duration-300 hover:-translate-y-0.5",
                "hover:shadow-lg sm:min-h-[250px] lg:min-h-[270px]",
              ].join(" ")}
            >
              <Image
                src={banner.image}
                alt={banner.alt}
                fill
                unoptimized
                priority={index === 0}
                sizes="(min-width: 1024px) 50vw, 92vw"
                className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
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
                    ? "flex min-h-[218px] w-full items-center justify-start px-4 py-5 text-right text-white sm:min-h-[250px] sm:px-6 lg:min-h-[270px] lg:px-7"
                    : "flex min-h-[218px] w-full items-center justify-start px-4 py-5 text-right text-[#17233d] sm:min-h-[250px] sm:px-6 lg:min-h-[270px] lg:px-7"
                }
              >
                <div className="ml-auto w-[64%] max-w-[410px]">
                  <span
                    className={
                      banner.theme === "dark"
                        ? "inline-flex rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold text-orange-200 backdrop-blur-sm sm:px-3 sm:text-xs"
                        : "inline-flex rounded-full border border-orange-500/20 bg-orange-500/10 px-2.5 py-1 text-[10px] font-bold text-orange-700 sm:px-3 sm:text-xs"
                    }
                  >
                    {banner.eyebrow}
                  </span>

                  <h3 className="mt-2 text-base font-black leading-7 sm:mt-3 sm:text-xl sm:leading-8 lg:text-2xl">
                    {banner.title}
                  </h3>

                  <p
                    className={
                      banner.theme === "dark"
                        ? "mt-1.5 line-clamp-2 text-[11px] leading-5 text-white/75 sm:mt-2 sm:text-sm sm:leading-6"
                        : "mt-1.5 line-clamp-2 text-[11px] leading-5 text-slate-600 sm:mt-2 sm:text-sm sm:leading-6"
                    }
                  >
                    {banner.description}
                  </p>

                  <Link
                    href={banner.href}
                    className={
                      banner.theme === "dark"
                        ? "mt-3 inline-flex min-h-9 items-center justify-center rounded-full bg-[var(--color-accent)] px-3.5 py-2 text-[11px] font-bold text-white shadow-lg shadow-black/15 transition hover:brightness-110 sm:mt-4 sm:min-h-10 sm:px-4 sm:text-xs"
                        : "mt-3 inline-flex min-h-9 items-center justify-center rounded-full border border-orange-500/35 bg-white/90 px-3.5 py-2 text-[11px] font-bold text-orange-700 shadow-sm transition hover:bg-orange-500 hover:text-white sm:mt-4 sm:min-h-10 sm:px-4 sm:text-xs"
                    }
                  >
                    {banner.cta}
                    <span className="mr-2" aria-hidden="true">←</span>
                  </Link>
                </div>
              </div>
            </article>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
