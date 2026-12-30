import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/db";

const footerLinkClass =
  "text-zinc-500 transition-colors hover:text-[var(--color-accent)] dark:text-zinc-400";

const quickLinks = [
  { label: "خانه", href: "/" },
  { label: "درباره ما", href: "/about" },
  { label: "محصولات", href: "/search" },
  { label: "تماس با ما", href: "/contact" },
  { label: "قوانین و مقررات", href: "/rules" },
  { label: "نصب اپلیکیشن برجک", href: "/install" },
  { label: "سبد خرید", href: "/cart" },
  { label: "پروفایل", href: "/profile" },
];

const socialLinks = [
  {
    label: "اخبار و بروزرسانی",
    href: "https://t.me/borjakhq",
    icon: "telegram",
    iconClass: "text-[#229ED9]",
  },
  {
    label: "تبلیغات فروشندگان",
    href: "https://t.me/borjakshop",
    icon: "telegram",
    iconClass: "text-[#229ED9]",
  },
  {
    label: "اینستاگرام",
    href: "https://www.instagram.com/borjaklab/",
    icon: "instagram",
    iconClass: "text-[#E4405F]",
  },
  {
    label: "فیسبوک",
    href: "https://www.facebook.com/borjaklab",
    icon: "facebook",
    iconClass: "text-[#1877F2]",
  },
  {
    label: "واتساپ",
    href: "https://wa.me/BorjakSupport",
    icon: "whatsapp",
    iconClass: "text-[#25D366]",
  },
  {
    label: "بله",
    href: "https://ble.ir/BorjakSupport",
    icon: "bale",
    iconClass: "text-[#00B894]",
  },
];

const phoneContacts = [
  {
    label: "تلفن اصلی",
    number: "۰۹۱۱۶۰۰۱۲۶۰",
    href: "tel:+989116001260",
  },
  {
    label: "تلفن دوم",
    number: "۰۹۰۳۸۷۷۵۶۱۶",
    href: "tel:+989038775616",
  },
];

function SocialIcon({ type }) {
  const sharedProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true,
    className: "h-[18px] w-[18px] shrink-0",
  };

  switch (type) {
    case "instagram":
      return (
        <svg {...sharedProps}>
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="5"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="12"
            cy="12"
            r="4"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
        </svg>
      );

    case "facebook":
      return (
        <svg {...sharedProps} fill="currentColor">
          <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.4-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.4v3h2.8v8h3.3Z" />
        </svg>
      );

    case "telegram":
      return (
        <svg {...sharedProps} fill="currentColor">
          <path d="M21.7 4.2 18.6 19c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.3L6.1 12.4 1.2 10.9c-1.1-.3-1.1-1.1.2-1.6L20.5 2c.9-.3 1.6.2 1.2 2.2Z" />
        </svg>
      );

    case "whatsapp":
      return (
        <svg {...sharedProps}>
          <path
            d="M20.1 11.8a8.1 8.1 0 0 1-12 7.1L3 20l1.2-4.9a8.1 8.1 0 1 1 15.9-3.3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M9 8.2c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4 0 .6l-.6.7c-.2.2-.2.4-.1.6.5.9 1.2 1.6 2.1 2.1.2.1.4.1.6-.1l.8-.9c.2-.2.4-.2.6-.1l1.7.8c.3.1.4.3.4.5 0 .4-.2 1.2-.7 1.6-.5.4-1.1.6-1.8.5-1.1-.2-2.5-.8-3.9-2.1-1.2-1.1-2.1-2.5-2.3-3.6-.2-.9.2-1.8.7-2.4Z"
            fill="currentColor"
          />
        </svg>
      );

    case "bale":
      return (
        <svg {...sharedProps}>
          <path
            d="M4.2 4.2h15.6v12.1h-8l-4.8 3.5v-3.5H4.2V4.2Z"
            fill="currentColor"
            opacity=".18"
          />
          <path
            d="m7.4 11.8 2.8 2.8 6.5-6.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    default:
      return null;
  }
}

async function getFooterCategories() {
  try {
    const categories = await prisma.category.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        parentId: true,
        sortOrder: true,
      },
      orderBy: [
        { sortOrder: "asc" },
        { title: "asc" },
      ],
    });

    const categoryMap = new Map(
      categories.map((category) => [category.id, category])
    );

    // Do not link an active child whose parent chain is inactive or broken.
    return categories.filter((category) => {
      const visited = new Set();
      let current = category;

      while (current) {
        if (visited.has(current.id)) return false;
        visited.add(current.id);

        if (current.parentId == null) return true;

        current = categoryMap.get(current.parentId);
      }

      return false;
    });
  } catch (error) {
    console.error("Failed to load footer categories:", error);
    return [];
  }
}

export default async function Footer() {
  await connection();
  const categories = await getFooterCategories();

  return (
    <footer className="mt-20 border-t border-zinc-200/60 bg-white text-zinc-700 dark:border-zinc-700/60 dark:bg-[#1E2640] dark:text-zinc-200">
      <div className="h-1 bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-accent)] to-[var(--color-primary)]" />

      <div className="container-page py-12 sm:py-16">
        <div className="grid items-start gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <Link
              href="/"
              className="mb-5 inline-flex items-center gap-3"
              aria-label="صفحه اصلی برجک"
            >
              <Image
                src="/images/logo.png"
                alt="لوگوی برجک"
                width={48}
                height={48}
                className="rounded-2xl object-contain"
              />

              <span className="text-2xl font-black text-[var(--color-accent)]">
                BORJAK
              </span>
            </Link>

            <p className="mb-5 text-sm leading-7 text-zinc-500 dark:text-zinc-400">
              فروشگاه اینترنتی برجک با هدف ارائه محصولات متنوع از فروشندگان
              مختلف و فراهم‌کردن تجربه خرید آسان فعالیت می‌کند.
            </p>

            <Link
              href="/about"
              className="text-sm font-bold text-[var(--color-accent)] hover:underline"
            >
              بیشتر درباره ما ←
            </Link>

            <div className="mt-7">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                برجک در شبکه‌های اجتماعی
              </h3>

              <div className="mt-3 flex flex-wrap gap-2">
                {socialLinks.map((social) => (
                  <a
                    key={social.href}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-600 transition hover:-translate-y-0.5 hover:border-[var(--color-accent)] hover:bg-white hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <span className={social.iconClass}>
                      <SocialIcon type={social.icon} />
                    </span>
                    <span>{social.label}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Quick links */}
          <nav aria-label="دسترسی سریع">
            <h3 className="mb-5 text-base font-bold text-zinc-900 dark:text-white">
              دسترسی سریع
            </h3>

            <ul className="space-y-3 text-sm">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={footerLinkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Categories */}
          <nav aria-label="دسته‌بندی محصولات">
            <h3 className="mb-5 text-base font-bold text-zinc-900 dark:text-white">
              دسته‌بندی محصولات
            </h3>

            <ul className="space-y-3 text-sm">
              {categories.length > 0 ? (
                categories.map((category) => (
                  <li key={category.id}>
                    <Link
                      href={`/category/${encodeURIComponent(category.slug)}`}
                      className={footerLinkClass}
                    >
                      {category.title}
                    </Link>
                  </li>
                ))
              ) : (
                <li className="text-zinc-500 dark:text-zinc-400">
                  دسته‌بندی‌ای برای نمایش وجود ندارد.
                </li>
              )}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h3 className="mb-5 text-base font-bold text-zinc-900 dark:text-white">
              تماس با ما
            </h3>

            <address className="not-italic">
              <div className="space-y-3 text-sm text-zinc-500 dark:text-zinc-400">
                <p>
                  ایمیل:{" "}
                  <a
                    href="mailto:reza.nedae8080@gmail.com"
                    className="transition-colors hover:text-[var(--color-accent)]"
                  >
                    reza.nedae8080@gmail.com
                  </a>
                </p>

                {phoneContacts.map((phone) => (
                  <p key={phone.href}>
                    {phone.label}:{" "}
                    <a
                      href={phone.href}
                      dir="ltr"
                      className="inline-block transition-colors hover:text-[var(--color-accent)]"
                    >
                      {phone.number}
                    </a>
                  </p>
                ))}

                <p>آدرس: تهران، میدان خراسان</p>
              </div>
            </address>
          </div>
        </div>

        {/* Payment and trust */}
        <div className="mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-700">
          <div className="flex flex-col items-center justify-between gap-8 md:flex-row">
            <div className="space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
              <p>خریدی امن با نماد اعتماد الکترونیکی</p>
              <p>پرداخت از طریق درگاه‌های امن بانکی</p>
            </div>

            <div className="flex items-center gap-4 rounded-3xl border border-zinc-200 bg-white px-6 py-4 shadow-md dark:border-zinc-700 dark:bg-zinc-200">
              {/* Enamad */}
              <a
                referrerPolicy="origin"
                target="_blank"
                rel="noopener noreferrer"
                href="https://trustseal.enamad.ir/?id=769934&Code=feow9op4jNHTPQg6uAEfJy931bamyQw2"
                aria-label="مشاهده نماد اعتماد الکترونیکی برجک"
              >
                <img
                  src="https://trustseal.enamad.ir/logo.aspx?id=769934&Code=feow9op4jNHTPQg6uAEfJy931bamyQw2"
                  alt="نماد اعتماد الکترونیکی"
                  width="100"
                  height="100"
                  loading="lazy"
                  referrerPolicy="origin"
                  className="h-20 w-auto cursor-pointer object-contain"
                />
              </a>

              <Image
                src="/images/zarinpal.svg"
                width={80}
                height={80}
                alt="لوگوی زرین‌پال"
                className="object-contain transition hover:scale-105"
              />
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="mt-12 border-t border-zinc-200 pt-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          © {new Date().getFullYear()} BORJAK — تمامی حقوق محفوظ است.
        </div>
      </div>
    </footer>
  );
}
