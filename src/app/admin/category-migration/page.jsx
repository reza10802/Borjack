"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUI } from "@/context/UIContext";

const AUDIENCE_LABELS = {
  MEN: "مردانه",
  WOMEN: "زنانه",
  SHARED: "مشترک",
};

function normalizeCategoryLabel(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/(مردانه|زنانه|پسرانه|دخترانه|آقایان|اقایان|بانوان|خانمها|زنها|مردها)/g, "")
    .replace(/[\s\u200c_-]+/g, "")
    .toLowerCase();
}

function initialMappings(categories, allCategories) {
  const targets = allCategories.filter(
    (item) => item.isActive && item.isActivePath && !item.isGenderBranch
  );

  return Object.fromEntries(categories.map((category) => {
    const normalizedTitle = normalizeCategoryLabel(category.title);
    const matches = normalizedTitle
      ? targets.filter((target) => normalizeCategoryLabel(target.title) === normalizedTitle)
      : [];
    const suggestedTarget = matches.length === 1 ? matches[0] : null;

    return [
      category.id,
      {
        selected: true,
        targetCategoryId: suggestedTarget ? String(suggestedTarget.id) : "",
        audience: category.genderDefault || "SHARED",
      },
    ];
  }));
}

async function fetchCategoryMigrationData() {
  const response = await fetch("/api/admin/category-migration", { cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "فهرست دسته‌بندی‌ها دریافت نشد.");
  return Array.isArray(data.categories) ? data.categories : [];
}

export default function AdminCategoryMigrationPage() {
  const { showToast, showConfirm } = useUI();
  const [categories, setCategories] = useState([]);
  const [mappings, setMappings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    try {
      const allCategories = await fetchCategoryMigrationData();
      const oldCategories = allCategories.filter((item) => item.isGenderBranch);
      setCategories(allCategories);
      setMappings(initialMappings(oldCategories, allCategories));
    } catch (e) {
      setError(e.message || "خطا در دریافت دسته‌بندی‌ها.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchCategoryMigrationData()
      .then((allCategories) => {
        if (cancelled) return;
        const oldCategories = allCategories.filter((item) => item.isGenderBranch);
        setCategories(allCategories);
        setMappings(initialMappings(oldCategories, allCategories));
      })
      .catch((e) => {
        if (!cancelled) setError(e.message || "خطا در دریافت دسته‌بندی‌ها.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const sourceCategories = useMemo(
    () => categories.filter((item) => item.isGenderBranch),
    [categories]
  );
  const targetCategories = useMemo(
    () => categories.filter((item) => item.isActive && item.isActivePath && !item.isGenderBranch),
    [categories]
  );
  const selectedCategories = sourceCategories.filter((category) => mappings[category.id]?.selected);
  const missingMappings = selectedCategories.filter((category) => {
    const mapping = mappings[category.id];
    return !mapping?.targetCategoryId || !mapping?.audience;
  });
  const selectedParentWithUnselectedChildren = selectedCategories.filter((category) =>
    categories.some((child) =>
      child.parentId === category.id && mappings[child.id]?.selected === false
    )
  );

  const updateMapping = (id, patch) => {
    setMappings((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  };

  const handleMigrate = async () => {
    if (saving || loading || !selectedCategories.length || missingMappings.length) return;

    const confirmed = await showConfirm({
      title: "انتقال محصولات و حذف دسته‌های قدیمی",
      description: `برای ${selectedCategories.length} دسته مقصد و مخاطب تعیین شده است. اتصال محصولات به دسته‌های جدید منتقل می‌شود، مخاطب آن‌ها ثبت می‌شود و آدرس‌های قدیمی به مقصد جدید هدایت می‌شوند. ${selectedParentWithUnselectedChildren.length ? "توجه: بعضی والدها زیر‌دسته انتخاب‌نشده دارند و سرور عملیات را متوقف خواهد کرد." : ""} این عملیات در یک تراکنش اجرا می‌شود؛ در صورت وجود محصول یا زیر‌دستهٔ باقی‌مانده، هیچ تغییری ثبت نمی‌شود.`,
      confirmText: "انتقال و حذف دسته‌های انتخاب‌شده",
      cancelText: "بازبینی",
      danger: true,
    });
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    const payloadMappings = selectedCategories.map((category) => ({
      sourceCategoryId: category.id,
      targetCategoryId: Number(mappings[category.id].targetCategoryId),
      audience: mappings[category.id].audience,
    }));

    try {
      const response = await fetch("/api/admin/category-migration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mappings: payloadMappings,
          deleteCategoryIds: payloadMappings.map((item) => item.sourceCategoryId),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "انتقال دسته‌بندی‌ها انجام نشد.");

      const message = `انتقال ${Number(data.migratedProducts || 0).toLocaleString("fa-IR")} محصول و حذف ${Number(data.deletedCategories || 0).toLocaleString("fa-IR")} دسته انجام شد. آدرس‌های قدیمی نیز هدایت می‌شوند.`;
      setSuccess(message);
      showToast(data.message || message, { type: "success" });
      setLoading(true);
      await load();
    } catch (e) {
      setError(e.message || "خطا در انتقال دسته‌بندی‌ها.");
      showToast(e.message || "خطا در انتقال دسته‌بندی‌ها.", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-extrabold text-[var(--color-text)]">
          انتقال دسته‌های مردانه و زنانه
        </h1>
        <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--color-text-muted)]">
          دسته‌بندی باید نوع کالا را مشخص کند؛ مخاطب در خود محصول ثبت می‌شود. در این ابزار، هر دسته قدیمی را به دستهٔ عمومی متناظر نگاشت کن، مخاطب پیش‌فرض را بازبینی کن و سپس انتقال را انجام بده.
        </p>
        <p className="mt-2 max-w-4xl text-xs leading-6 text-[var(--color-text-muted)]">
          اگر نام یک زیر‌دستهٔ قدیمی با یک دستهٔ عمومی هم‌نام باشد، مقصد به‌صورت پیشنهادی پر می‌شود. همهٔ نگاشت‌ها را پیش از انتقال بازبینی کن.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-2)] p-4 text-sm leading-7 text-[var(--color-text-muted)]">
        <p className="font-bold text-[var(--color-text)]">چه اتفاقی می‌افتد؟</p>
        <p>محصولات از دستهٔ قدیمی به مقصد انتخابی منتقل می‌شوند و دسته‌های ثانویه نیز حفظ و منتقل می‌شوند.</p>
        <p>مخاطب پیش‌فرض از شاخهٔ قدیمی تشخیص داده می‌شود؛ محصولی که هم در شاخهٔ مردانه و هم زنانه باشد «مشترک» می‌شود.</p>
        <p>برای هر نشانی دستهٔ حذف‌شده یک هدایت دائمی به دستهٔ مقصد ثبت می‌شود. سفارش‌ها، تصاویر، توضیحات، قیمت‌ها و تنوع‌ها حذف نمی‌شوند.</p>
      </section>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-xl bg-[var(--color-surface-2)]" />
          ))}
        </div>
      ) : sourceCategories.length === 0 ? (
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm leading-7 text-[var(--color-text-muted)]">
          در ساختار فعلی دسته‌ای با عنوان یا مسیر مردانه/زنانه پیدا نشد. هر زمان این دسته‌ها در پایگاه داده موجود باشند، اینجا برای انتقال نمایش داده می‌شوند.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-[var(--color-text-muted)]">
              <strong className="text-[var(--color-text)]">{selectedCategories.length.toLocaleString("fa-IR")}</strong>
              {" "}دسته انتخاب شده از{" "}
              <strong className="text-[var(--color-text)]">{sourceCategories.length.toLocaleString("fa-IR")}</strong>
              {" "}دسته قدیمی
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMappings(initialMappings(sourceCategories, categories))}
                className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-semibold hover:border-[var(--color-accent)]"
              >
                انتخاب همه
              </button>
              <button
                type="button"
                onClick={() => setMappings(Object.fromEntries(sourceCategories.map((item) => [item.id, { selected: false, targetCategoryId: "", audience: item.genderDefault || "SHARED" }])))}
                className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-semibold hover:border-[var(--color-accent)]"
              >
                پاک‌کردن انتخاب‌ها
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {sourceCategories.map((category) => {
              const mapping = mappings[category.id] || {};
              return (
                <article key={category.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <label className="flex min-w-0 items-start gap-3">
                      <input
                        type="checkbox"
                        checked={mapping.selected !== false}
                        onChange={(event) => updateMapping(category.id, { selected: event.target.checked })}
                        className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
                      />
                      <span className="min-w-0">
                        <span className="block font-bold text-[var(--color-text)]">{category.pathLabel}</span>
                        <span className="mt-1 block text-xs text-[var(--color-text-muted)]">
                          {category.directProductCount.toLocaleString("fa-IR")} محصول با این دستهٔ اصلی · {category.assignmentCount.toLocaleString("fa-IR")} اتصال دسته‌ای · {category.childCount.toLocaleString("fa-IR")} زیر‌دسته
                        </span>
                      </span>
                    </label>
                    <span className="rounded-lg bg-[var(--color-surface-2)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]">
                      {category.genderDefault ? AUDIENCE_LABELS[category.genderDefault] : "مخاطب نامشخص"}
                    </span>
                  </div>

                  {mapping.selected !== false && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <label className="text-xs">
                        <span className="mb-1.5 block text-[var(--color-text-muted)]">دستهٔ مقصد</span>
                        <select
                          value={mapping.targetCategoryId || ""}
                          onChange={(event) => updateMapping(category.id, { targetCategoryId: event.target.value })}
                          className="h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
                        >
                          <option value="">انتخاب دستهٔ عمومی</option>
                          {targetCategories.map((target) => (
                            <option key={target.id} value={target.id}>{target.title} · {target.pathLabel}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs">
                        <span className="mb-1.5 block text-[var(--color-text-muted)]">مناسب برای محصولات</span>
                        <select
                          value={mapping.audience || "SHARED"}
                          onChange={(event) => updateMapping(category.id, { audience: event.target.value })}
                          className="h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
                        >
                          <option value="MEN">مردانه</option>
                          <option value="WOMEN">زنانه</option>
                          <option value="SHARED">مشترک</option>
                        </select>
                      </label>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {missingMappings.length > 0 && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-700 dark:text-amber-300">
              برای {missingMappings.length.toLocaleString("fa-IR")} دستهٔ انتخاب‌شده هنوز مقصد تعیین نشده است.
            </p>
          )}
          {selectedParentWithUnselectedChildren.length > 0 && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-6 text-amber-700 dark:text-amber-300">
              بعضی دسته‌های انتخاب‌شده زیر‌دستهٔ انتخاب‌نشده دارند. تا زمانی که زیر‌دسته‌ها منتقل یا حذف نشوند، حذف والد ممکن نیست.
            </p>
          )}
        </>
      )}

      {success && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm leading-6 text-emerald-700 dark:text-emerald-400">{success}</p>}
      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm leading-6 text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleMigrate}
          disabled={loading || saving || !selectedCategories.length || missingMappings.length > 0 || targetCategories.length === 0}
          className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
        >
          {saving ? "در حال انتقال امن..." : "انتقال محصولات و حذف دسته‌های انتخاب‌شده"}
        </button>
        <button
          type="button"
          onClick={load}
          disabled={loading || saving}
          className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-accent)] disabled:opacity-50"
        >
          بارگذاری مجدد گزارش
        </button>
      </div>
    </div>
  );
}
