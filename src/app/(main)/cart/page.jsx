
"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

import BackButton from "@/components/BackButton";
import { useCart } from "@/context/CartContext";
import { safeImageSrc } from "@/lib/utils";

export default function CartPage() {
  const {
    cartItems,
    updateQuantity,
    removeItem,
    clearCart,
    loading: cartLoading,
  } = useCart();

  const { user, loading } = useAuth();
  const router = useRouter();

  const [placingOrder, setPlacingOrder] = useState(false);

  const handleCheckout = () => {
    if (placingOrder) return;

    setPlacingOrder(true);

    if (!user) {
      router.push("/login?redirect=/checkout");
      return;
    }

    router.push("/checkout");
  };

  const total = cartItems.reduce(
    (sum, item) =>
      sum + Number(item.variant?.price ?? item.product.price) * item.quantity,
    0
  );

  const totalItems = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  if (loading || cartLoading) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[60vh] items-center justify-center bg-[var(--background-app)] px-4"
      >
        <div className="flex items-center gap-3 text-sm text-[var(--color-text-muted)]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-accent)]" />
          در حال بارگذاری سبد خرید...
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div
        dir="rtl"
        className="min-h-[65vh] bg-[var(--background-app)] px-4 py-8 sm:py-12"
      >
        <div className="mx-auto max-w-5xl">
          <div className="mb-6">
            <BackButton />
          </div>

          <div className="card mx-auto max-w-lg p-7 text-center sm:p-12">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-5xl">
              🛒
            </div>

            <h1 className="text-xl font-black text-[var(--color-primary)] dark:text-white sm:text-2xl">
              سبد خریدت خالیه!
            </h1>

            <p className="mt-3 text-sm leading-7 text-[var(--color-text-muted)]">
              هنوز محصولی به سبد خریدت اضافه نکردی.
              محصولات برجک رو ببین و خریدت رو شروع کن.
            </p>

            <Link
              href="/"
              className="btn-primary mt-7 inline-flex h-12 items-center justify-center rounded-2xl px-8 text-sm font-bold transition hover:opacity-90"
            >
              مشاهده محصولات
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[var(--background-app)]"
    >
      <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">

        {/* Back */}
        <div className="mb-5">
          <BackButton />
        </div>

        {/* Page Header */}
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black text-[var(--color-primary)] dark:text-white sm:text-3xl">
              سبد خرید
            </h1>

            <p className="mt-2 text-sm text-[var(--color-text-muted)]">
              محصولات انتخاب‌شده برای خرید
            </p>
          </div>

          <button
            type="button"
            onClick={clearCart}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-500 transition hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" />
              <path d="M10 11v5m4-5v5" />
            </svg>
            پاک کردن همه محصولات
          </button>
        </header>

        {/* Main Layout */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">

          {/* Cart Products */}
          <section className="min-w-0 space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between px-1 pb-1">
              <h2 className="text-sm font-bold text-[var(--color-text)]">
                محصولات سبد خرید
              </h2>

              <span className="text-xs text-[var(--color-text-muted)]">
                {totalItems.toLocaleString("fa-IR")} عدد
              </span>
            </div>

            {cartItems.map((item) => {
              const product = item.product;

              const productHref = `/products/${encodeURIComponent(
                product.slug || item.productId
              )}`;

              const productImage = safeImageSrc(
                item.variant?.image || product.images?.[0]?.url || product.image
              );

              return (
                <article
                  key={item.id}
                  className="card group flex min-w-0 gap-3 p-3 transition-all duration-200 hover:border-[var(--color-accent)]/40 sm:gap-4 sm:p-4"
                >
                  {/* Product Image */}
                  <Link
                    href={productHref}
                    aria-label={`مشاهده محصول ${product.title}`}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] bg-white sm:h-28 sm:w-28 sm:rounded-2xl"
                  >
                    {productImage ? (
                      <Image
                        src={productImage}
                        alt={product.title || "محصول برجک"}
                        fill
                        sizes="(max-width: 640px) 80px, 112px"
                        className="object-contain p-1.5 transition-transform duration-300 group-hover:scale-105 sm:p-2"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-[10px] text-zinc-400">
                        بدون تصویر
                      </span>
                    )}
                  </Link>

                  {/* Product Information */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">

                    {/* Title and Remove */}
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={productHref}
                        className="line-clamp-2 min-w-0 text-sm font-bold leading-6 text-[var(--color-primary)] transition hover:text-[var(--color-accent)] dark:text-white sm:text-base"
                      >
                        {product.title}
                      </Link>
                      {item.variant?.options && Object.keys(item.variant.options).length > 0 && (
                        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                          {Object.entries(item.variant.options).map(([name, value]) => name + ": " + value).join(" / ")}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId ?? item.productId)}
                        aria-label={`حذف ${product.title} از سبد خرید`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--color-text-muted)] transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {/* Quantity and Price */}
                    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">

                      {/* Quantity */}
                      <div className="flex items-center overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-2)]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.variantId ?? item.productId,
                              item.quantity - 1
                            )
                          }
                          aria-label="کاهش تعداد"
                          className="flex h-9 w-9 items-center justify-center text-lg text-[var(--color-text)] transition hover:bg-[var(--color-border)]"
                        >
                          −
                        </button>

                        <span className="min-w-9 text-center text-sm font-bold tabular-nums text-[var(--color-text)]">
                          {item.quantity.toLocaleString("fa-IR")}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.variantId ?? item.productId,
                              item.quantity + 1
                            )
                          }
                          aria-label="افزایش تعداد"
                          className="flex h-9 w-9 items-center justify-center text-lg text-[var(--color-text)] transition hover:bg-[var(--color-border)]"
                        >
                          +
                        </button>
                      </div>

                      {/* Price */}
                      <div className="min-w-0">
                        <p className="whitespace-nowrap text-sm font-black text-[var(--color-primary)] dark:text-[var(--color-accent)] sm:text-base">
                          {(
                            Number(item.variant?.price ?? product.price) * item.quantity
                          ).toLocaleString("fa-IR")}{" "}
                          تومان
                        </p>

                        {item.quantity > 1 && (
                          <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                            هر عدد{" "}
                            {Number(item.variant?.price ?? product.price).toLocaleString("fa-IR")}{" "}
                            تومان
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Order Summary */}
          <aside className="min-w-0 lg:sticky lg:top-24">
            <div className="card p-4 sm:p-6">

              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-black text-[var(--color-primary)] dark:text-white">
                  خلاصه سفارش
                </h2>

                <span className="rounded-full bg-[var(--color-surface-2)] px-3 py-1 text-xs font-medium text-[var(--color-text-muted)]">
                  {totalItems.toLocaleString("fa-IR")} کالا
                </span>
              </div>

              <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-5">

                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-[var(--color-text-muted)]">
                    تعداد کالا
                  </span>

                  <span className="font-semibold text-[var(--color-text)]">
                    {totalItems.toLocaleString("fa-IR")} عدد
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-[var(--color-text-muted)]">
                    هزینه ارسال
                  </span>

                  <span className="text-xs text-[var(--color-text-muted)]">
                    محاسبه در مرحله بعد
                  </span>
                </div>
              </div>

              {/* Total */}
              <div className="mt-5 rounded-2xl bg-[var(--color-surface-2)] p-4">
                <p className="text-xs text-[var(--color-text-muted)]">
                  مجموع قیمت کالاها
                </p>

                <div className="mt-2 flex flex-wrap items-baseline gap-1">
                  <span className="text-xl font-black text-[var(--color-primary)] dark:text-white sm:text-2xl">
                    {total.toLocaleString("fa-IR")}
                  </span>

                  <span className="text-xs font-medium text-[var(--color-text-muted)]">
                    تومان
                  </span>
                </div>
              </div>

              {/* Checkout */}
              <button
                type="button"
                onClick={handleCheckout}
                disabled={placingOrder}
                className="btn-primary mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {placingOrder ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    در حال انتقال...
                  </>
                ) : (
                  <>
                    ادامه و پرداخت
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </>
                )}
              </button>

              <Link
                href="/"
                className="mt-4 flex h-10 items-center justify-center rounded-xl text-sm font-semibold text-[var(--color-accent)] transition hover:bg-[var(--color-surface-2)]"
              >
                ادامه خرید
              </Link>

              <p className="mt-3 text-center text-[11px] leading-6 text-[var(--color-text-muted)]">
                هزینه نهایی ارسال در مرحله انتخاب روش ارسال مشخص می‌شود.
              </p>
            </div>
          </aside>

        </div>
      </div>
    </main>
  );
}
