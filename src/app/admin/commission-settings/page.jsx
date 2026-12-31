"use client";

import { useCallback, useEffect, useState } from "react";
import { useUI } from "@/context/UIContext";

const DEFAULT_TIERS = [
  { maxPrice: 1_000_000, percent: 15 },
  { maxPrice: 3_000_000, percent: 14 },
  { maxPrice: 10_000_000, percent: 13 },
  { maxPrice: 30_000_000, percent: 12 },
  { maxPrice: 100_000_000, percent: 11 },
  { maxPrice: null, percent: 10 },
];

const formatNumber = (value) => Number(value || 0).toLocaleString("fa-IR");

async function fetchCommissionSettingsData() {
  const response = await fetch("/api/admin/commission-settings", { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "تنظیمات کمیسیون دریافت نشد.");
  return data;
}

export default function AdminCommissionSettingsPage() {
  const { showToast, showConfirm } = useUI();
  const [tiers, setTiers] = useState(DEFAULT_TIERS);
  const [productCount, setProductCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await fetchCommissionSettingsData();
      setTiers(Array.isArray(data.tiers) && data.tiers.length ? data.tiers : DEFAULT_TIERS);
      setProductCount(Number(data.productCount || 0));
    } catch (e) {
      setError(e.message || "خطا در دریافت تنظیمات.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchCommissionSettingsData()
      .then((data) => {
        if (cancelled) return;
        setTiers(Array.isArray(data.tiers) && data.tiers.length ? data.tiers : DEFAULT_TIERS);
        setProductCount(Number(data.productCount || 0));
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || "خطا در دریافت تنظیمات.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const updateTier = (index, field, value) => {
    setTiers((current) => current.map((tier, i) => i === index ? { ...tier, [field]: value } : tier));
  };

  const addTier = () => {
    if (tiers.length >= 20) return;
    const next = [...tiers];
    const last = next.pop();
    const previousLimit = Number(next[next.length - 1]?.maxPrice || 0);
    setTiers([
      ...next,
      { maxPrice: Math.min(2_147_483_647, previousLimit + 1_000_000), percent: last?.percent ?? 10 },
      last || { maxPrice: null, percent: 10 },
    ]);
  };

  const removeTier = (index) => {
    if (tiers.length <= 1 || index === tiers.length - 1) return;
    setTiers((current) => current.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (saving || loading) return;
    const confirmed = await showConfirm({
      title: "ذخیره پلکان کمیسیون",
      description: `با ذخیره این تنظیم، قیمت ${formatNumber(productCount)} محصول فعال باز‌محاسبه می‌شود. کمیسیون اختصاصی تأمین‌کننده‌ها در اولویت می‌ماند و سفارش‌های قبلی تغییر نمی‌کنند.`,
      confirmText: "ذخیره و باز‌محاسبه قیمت‌ها",
      cancelText: "انصراف",
      danger: false,
    });
    if (!confirmed) return;

    const payloadTiers = tiers.map((tier, i) => ({
      maxPrice: i === tiers.length - 1 ? null : Number(tier.maxPrice),
      percent: Number(tier.percent),
    }));

    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/commission-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiers: payloadTiers }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "ذخیره تنظیمات انجام نشد.");
      setTiers(data.tiers || payloadTiers);
      showToast(data.message || "تنظیمات کمیسیون ذخیره شد.", { type: "success" });
    } catch (e) {
      setError(e.message || "خطا در ذخیره تنظیمات.");
      showToast(e.message || "خطا در ذخیره تنظیمات.", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-extrabold text-[var(--color-text)]">تنظیم کمیسیون برجک</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--color-text-muted)]">
          درصد کمیسیون بر اساس قیمت پایه تأمین‌کننده محاسبه می‌شود. سقف بازه‌ها باید صعودی باشند و آخرین ردیف تمام قیمت‌های بالاتر را پوشش می‌دهد.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-[var(--color-text)]">پلکان نرخ کمیسیون</h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">مبالغ به تومان و درصدها عدد صحیح هستند.</p>
          </div>
          <div className="rounded-xl bg-[var(--color-surface-2)] px-3 py-2 text-xs">
            <span className="text-[var(--color-text-muted)]">محصولات فعال: </span>
            <strong className="tabular-nums">{formatNumber(productCount)}</strong>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-[var(--color-surface-2)]" />)}</div>
        ) : (
          <div className="space-y-3">
            {tiers.map((tier, index) => {
              const isLast = index === tiers.length - 1;
              return (
                <div key={index} className="grid gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
                  <label className="min-w-0 text-xs">
                    <span className="mb-1.5 block text-[var(--color-text-muted)]">{isLast ? "سقف قیمت" : `حد بالای بازه ${index + 1}`}</span>
                    {isLast ? (
                      <div className="flex h-11 items-center rounded-lg bg-[var(--color-surface-2)] px-3 text-sm text-[var(--color-text-muted)]">نامحدود (باقی قیمت‌ها)</div>
                    ) : (
                      <input type="number" min="1" max="2147483647" step="1" value={tier.maxPrice ?? ""} onChange={(e) => updateTier(index, "maxPrice", e.target.value)} className="h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]" placeholder="مثلاً ۱۰۰۰۰۰۰" />
                    )}
                  </label>
                  <label className="text-xs">
                    <span className="mb-1.5 block text-[var(--color-text-muted)]">درصد کمیسیون</span>
                    <div className="relative">
                      <input type="number" min="0" max="100" step="1" value={tier.percent} onChange={(e) => updateTier(index, "percent", e.target.value)} className="h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 pl-9 text-sm text-[var(--color-text)]" />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]">٪</span>
                    </div>
                  </label>
                  <div className="flex h-11 items-center justify-end">
                    {isLast ? <span className="px-3 text-xs text-[var(--color-text-muted)]">بازه نهایی</span> : (
                      <button type="button" onClick={() => removeTier(index)} className="rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-500/10">حذف بازه</button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!loading && (
          <button type="button" onClick={addTier} disabled={tiers.length >= 20} className="mt-4 rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-accent)] disabled:opacity-40">
            + افزودن بازه قیمت
          </button>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 text-sm leading-7 text-[var(--color-text-muted)]">
        <p className="font-bold text-[var(--color-text)]">اولویت کمیسیون</p>
        <p>۱. درصد اختصاصی تأمین‌کننده، در صورت وجود، اولویت دارد.</p>
        <p>۲. در غیر این صورت، پلکان عمومی بالا بر اساس قیمت پایه اعمال می‌شود.</p>
        <p>۳. قیمت محصولات و تنوع‌های فعال باز‌محاسبه می‌شوند؛ سوابق مالی سفارش‌های قبلی تغییر نمی‌کنند.</p>
      </section>

      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm leading-6 text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={handleSave} disabled={loading || saving} className="rounded-xl bg-[var(--color-accent)] px-5 py-3 text-sm font-bold text-white transition hover:bg-[var(--color-accent-hover)] disabled:opacity-50">
          {saving ? "در حال ذخیره و باز‌محاسبه..." : "ذخیره تنظیمات"}
        </button>
        <button type="button" onClick={() => {
            setLoading(true);
            setError("");
            void load();
          }} disabled={loading || saving} className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-accent)] disabled:opacity-50">
          بارگذاری مجدد
        </button>
      </div>
    </div>
  );
}
