"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";

import "swiper/css";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/solid";

const slides = [
  {
    badge: "فروشگاه اینترنتی برجک",
    title: "خرید آنلاین کالاهای متنوع از برجک",
    desc:
      "محصولات مختلف را مشاهده کنید، مشخصات و قیمت آن‌ها را بررسی کنید و سفارش خود را آنلاین ثبت کنید.",
    cta: "مشاهده محصولات",
    href: "/search",
    bg: "linear-gradient(135deg,#1E2640 0%,#2B365A 50%,#384876 100%)",
    badgeStyle: {
      background: "rgba(180,120,255,0.25)",
      color: "#d4a8ff",
      border: "1px solid rgba(180,120,255,0.4)",
    },
  },
  {
    badge: "انتخاب آگاهانه",
    title: "مشخصات و قیمت محصولات را بررسی کنید",
    desc:
      "پیش از ثبت سفارش، اطلاعات هر محصول و شرایط خرید آن را در صفحه اختصاصی محصول مشاهده کنید.",
    cta: "جست‌وجوی محصولات",
    href: "/search",
    bg: "linear-gradient(135deg,#25304E 0%,#36466E 50%,#465B90 100%)",
    badgeStyle: {
      background: "rgba(80,180,255,0.2)",
      color: "#7acfff",
      border: "1px solid rgba(80,180,255,0.35)",
    },
  },
  {
    badge: "دسته‌بندی محصولات",
    title: "محصول موردنظرتان را آسان‌تر پیدا کنید",
    desc:
      "از میان دسته‌بندی‌های فروشگاه برجک، محصولات موردعلاقه خود را پیدا و بررسی کنید.",
    cta: "مشاهده دسته‌بندی‌ها",
    href: "/search",
    bg: "linear-gradient(135deg,#1E2640 0%,#35436B 50%,#4B5C8F 100%)",
    badgeStyle: {
      background: "rgba(255,120,50,0.2)",
      color: "#ffaa77",
      border: "1px solid rgba(255,120,50,0.35)",
    },
  },
  {
    badge: "Borjak",
    title: "برجک کالا؛ بستری برای مشاهده و سفارش محصولات",
    desc:
      "در فروشگاه اینترنتی برجک، کالاهای عرضه‌شده توسط تأمین‌کنندگان همکار را مشاهده و بررسی کنید.",
    cta: "آشنایی با برجک",
    href: "/about",
    bg: "linear-gradient(135deg,#22314C 0%,#314769 50%,#435E89 100%)",
    badgeStyle: {
      background: "rgba(60,220,120,0.2)",
      color: "#7fffa0",
      border: "1px solid rgba(60,220,120,0.35)",
    },
  },
];

export default function HeroSlider() {
  const swiperRef = useRef(null);

  const [activeSlide, setActiveSlide] = useState(0);

  return (
    <section
      aria-label="معرفی فروشگاه اینترنتی برجک"
      className="relative my-8 h-[320px] overflow-hidden rounded-3xl border border-zinc-200/50 bg-white shadow-xl shadow-black/5 dark:border-zinc-700/50 dark:bg-[#1E2640] dark:shadow-black/30 sm:h-[420px] lg:my-10 lg:h-[520px]"
    >
      <h1 className="absolute right-6 top-5 z-20 rounded-full border border-white/20 bg-black/15 px-3 py-1.5 text-xs font-bold text-white/95 backdrop-blur-sm sm:right-10 sm:top-6 sm:text-sm lg:right-20">
        فروشگاه اینترنتی برجک (Borjak)
      </h1>

      <Swiper
        modules={[Autoplay]}
        autoplay={{
          delay: 5000,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }}
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => {
          setActiveSlide(swiper.realIndex);
        }}
        className="h-full"
      >
        {slides.map((slide) => (
          <SwiperSlide key={slide.title} className="h-full">
            <div
              className="relative h-full overflow-hidden"
              style={{ background: slide.bg }}
            >
              <div className="absolute inset-0 bg-black/20" />

              <div className="relative z-10 flex h-full items-center px-6 py-12 sm:px-10 lg:px-20">
                <div className="max-w-2xl">
                  <span
                    style={slide.badgeStyle}
                    className="inline-flex items-center rounded-full px-4 py-1 text-xs font-semibold shadow-lg backdrop-blur-md"
                  >
                    {slide.badge}
                  </span>

                  <h2 className="mt-4 text-xl font-black leading-snug text-white sm:text-4xl lg:text-5xl">
                    {slide.title}
                  </h2>

                  <p className="mb-6 mt-4 max-w-xl text-sm leading-7 text-white/85 sm:text-base lg:text-lg">
                    {slide.desc}
                  </p>

                  <Link
                    href={slide.href}
                    className="btn-primary inline-flex w-fit items-center justify-center px-5 py-2.5 transition-transform duration-300 hover:scale-105 sm:px-6 sm:py-3"
                  >
                    {slide.cta}
                  </Link>
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      {/* Previous */}
      <button
        type="button"
        onClick={() => swiperRef.current?.slidePrev()}
        aria-label="اسلاید قبلی"
        className="absolute right-5 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-xl transition-all duration-300 hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] lg:flex"
      >
        <ChevronRightIcon className="h-6 w-6" />
      </button>

      {/* Next */}
      <button
        type="button"
        onClick={() => swiperRef.current?.slideNext()}
        aria-label="اسلاید بعدی"
        className="absolute left-5 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-xl transition-all duration-300 hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] lg:flex"
      >
        <ChevronLeftIcon className="h-6 w-6" />
      </button>

      {/* Progress */}
      <div className="absolute bottom-0 left-0 z-30 h-1 w-full overflow-hidden bg-white/10">
        <div
          key={activeSlide}
          className="hero-progress h-full bg-gradient-to-r from-orange-500 to-orange-300"
        />
      </div>
    </section>
  );
}