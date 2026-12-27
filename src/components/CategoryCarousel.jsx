"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { DynamicIcon } from "lucide-react/dynamic";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/solid";

import "swiper/css";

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

export default function CategoryCarousel({ categories = [] }) {
  const swiperRef = useRef(null);
  const [navigation, setNavigation] = useState({
    isBeginning: true,
    isEnd: false,
    isLocked: true,
  });

  if (!categories.length) return null;

  const syncNavigation = (swiper) => {
    setNavigation(getNavigationState(swiper));
  };

  return (
    <section
      dir="rtl"
      aria-label="دسته‌بندی‌های فروشگاه برجک"
      className="relative my-8 overflow-hidden rounded-[28px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-5 shadow-sm sm:my-10 sm:px-6 sm:py-6"
    >
      <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-orange-500/5 blur-3xl" />
      <div className="relative mb-5 flex items-center justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-1.5 rounded-full bg-[var(--color-accent)]" />
            <h2 className="section-title">دسته‌بندی‌های برجک</h2>
            <span className="hidden rounded-full bg-[var(--color-surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-text-muted)] sm:inline-flex">
              {categories.length.toLocaleString("fa-IR")} دسته
            </span>
          </div>
          <p className="mt-2 text-xs leading-6 text-[var(--color-text-muted)] sm:text-sm">
            از میان دسته‌بندی‌ها، مسیر خریدت را پیدا کن.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!navigation.isLocked && (
            <>
              <button
                type="button"
                onClick={() => swiperRef.current?.slidePrev()}
                disabled={navigation.isBeginning}
                aria-label="دسته‌بندی‌های قبلی"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--color-border)] disabled:hover:bg-[var(--color-surface)] disabled:hover:text-[var(--color-text)] sm:h-10 sm:w-10"
              >
                <ChevronRightIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => swiperRef.current?.slideNext()}
                disabled={navigation.isEnd}
                aria-label="دسته‌بندی‌های بعدی"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-sm transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)] hover:text-white disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--color-border)] disabled:hover:bg-[var(--color-surface)] disabled:hover:text-[var(--color-text)] sm:h-10 sm:w-10"
              >
                <ChevronLeftIcon className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>

      <Swiper
        dir="rtl"
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
          syncNavigation(swiper);
        }}
        onSlideChange={syncNavigation}
        onResize={syncNavigation}
        onBreakpoint={syncNavigation}
        slidesPerView={2.15}
        slidesPerGroup={1}
        spaceBetween={12}
        watchOverflow
        grabCursor
        breakpoints={{
          480: {
            slidesPerView: 2.5,
            spaceBetween: 14,
          },
          640: {
            slidesPerView: 3,
            spaceBetween: 16,
          },
          1024: {
            slidesPerView: 4,
            spaceBetween: 16,
          },
          1280: {
            slidesPerView: 5,
            spaceBetween: 18,
          },
        }}
        className="!overflow-visible"
      >
        {categories.map((category) => (
          <SwiperSlide key={category.id} className="h-auto">
            <Link
              href={"/category/" + encodeURIComponent(category.slug)}
              title={category.title}
              className="
                group relative flex h-[168px] min-w-0 flex-col items-center
                justify-between overflow-hidden rounded-2xl border
                border-[var(--color-border)] bg-[var(--color-surface-2)]
                px-3 py-4 text-center shadow-sm transition duration-300
                hover:-translate-y-1 hover:border-orange-400/60
                hover:shadow-lg hover:shadow-orange-950/5
                focus-visible:outline-none focus-visible:ring-2
                focus-visible:ring-[var(--color-accent)]
                sm:h-[184px] sm:rounded-3xl sm:px-4 sm:py-5
              "
            >
              <span className="pointer-events-none absolute -right-7 -top-8 h-24 w-24 rounded-full bg-orange-500/10 transition-transform duration-300 group-hover:scale-125" />
              <span className="pointer-events-none absolute -bottom-10 -left-8 h-24 w-24 rounded-full bg-slate-400/10" />

              <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] border border-white/60 bg-white text-orange-600 shadow-sm transition duration-300 group-hover:rotate-[-5deg] group-hover:scale-105 dark:border-white/10 dark:bg-slate-800 dark:text-orange-400 sm:h-[76px] sm:w-[76px] sm:rounded-[25px]">
                <DynamicIcon
                  name={category.icon || "shapes"}
                  size={32}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className="sm:!h-9 sm:!w-9"
                />
              </span>

              <span className="relative flex w-full flex-col items-center">
                <span className="line-clamp-2 min-h-10 text-xs font-extrabold leading-5 text-[var(--color-text)] sm:text-sm sm:leading-6">
                  {category.title}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-text-muted)] transition-colors group-hover:text-[var(--color-accent)] sm:text-[11px]">
                  مشاهده کالاها
                  <ChevronLeftIcon className="h-3 w-3" />
                </span>
              </span>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>

      <div className="mt-4 flex items-center justify-center gap-1.5 sm:hidden">
        <span className="h-1.5 w-8 rounded-full bg-orange-500/80" />
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-border)]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-border)]" />
      </div>
    </section>
  );
}
