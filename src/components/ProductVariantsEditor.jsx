"use client";

import { useMemo } from "react";

const MAX_VARIANTS = 300;

function combinationKey(options) {
  return JSON.stringify(
    Object.entries(options || {}).sort(([a], [b]) => a.localeCompare(b, "en"))
  );
}

function generateItems(options, previousItems, defaults) {
  if (!Array.isArray(options) || !options.length) return [];

  const normalized = options.map((option) => ({
    name: String(option.name || "").trim(),
    values: Array.isArray(option.values)
      ? [...new Set(option.values.map((value) => String(value || "").trim()).filter(Boolean))]
      : [],
  }));

  if (normalized.some((option) => !option.name || !option.values.length)) {
    return [];
  }

  let combinations = [{}];
  for (const option of normalized) {
    const next = [];
    for (const current of combinations) {
      for (const value of option.values) {
        next.push({ ...current, [option.name]: value });
        if (next.length > MAX_VARIANTS) return [];
      }
    }
    combinations = next;
  }

  const previous = new Map(
    (previousItems || []).map((item) => [combinationKey(item.options), item])
  );

  return combinations.map((selected) => {
    const old = previous.get(combinationKey(selected));
    return {
      options: selected,
      sku: old?.sku ?? "",
      basePrice: old?.basePrice ?? String(defaults.basePrice ?? ""),
      discount: old?.discount ?? String(defaults.discount ?? 0),
      stock: old?.stock ?? "0",
      isActive: old?.isActive !== false,
    };
  });
}

export default function ProductVariantsEditor({
  value,
  onChange,
  defaultBasePrice = "",
  defaultDiscount = "0",
}) {
  const state = value || { enabled: false, options: [], items: [] };
  const enabled = state.enabled === true;
  const options = Array.isArray(state.options) ? state.options : [];
  const items = Array.isArray(state.items) ? state.items : [];

  const totalCombinations = useMemo(() => {
    if (!options.length || options.some((option) => !option.name?.trim() || !option.values?.length)) return 0;
    return options.reduce((total, option) => total * option.values.length, 1);
  }, [options]);

  const updateOptions = (nextOptions) => {
    const nextItems = generateItems(nextOptions, items, {
      basePrice: defaultBasePrice,
      discount: defaultDiscount,
    });
    onChange({
      enabled: true,
      options: nextOptions,
      items: nextItems,
    });
  };

  const addOption = (preset) => {
    const defaults = {
      color: { name: "رنگ", values: ["مشکی", "سفید"] },
      size: { name: "سایز", values: ["S", "M", "L", "XL"] },
      custom: { name: "", values: [] },
    };
    if (options.length >= 5) return;
    updateOptions([...options, defaults[preset]]);
  };

  const updateVariant = (index, field, fieldValue) => {
    onChange({
      ...state,
      items: items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: fieldValue }
          : item
      ),
    });
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[var(--color-text)]">
            تنوع‌های قابل انتخاب
          </h3>
          <p className="mt-1 text-xs leading-6 text-[var(--color-text-muted)]">
            فقط ویژگی‌هایی را فعال کن که مشتری واقعاً باید هنگام خرید انتخاب کند.
            مشخصات فنی معمولی را در بخش مشخصات فنی ثبت کن.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => {
              if (event.target.checked) {
                onChange({ enabled: true, options, items });
              } else {
                onChange({ enabled: false, options: [], items: [] });
              }
            }}
            className="h-4 w-4 accent-[var(--color-accent)]"
          />
          این کالا تنوع دارد
        </label>
      </div>

      {!enabled ? (
        <div className="rounded-xl bg-[var(--color-surface-2)] p-4 text-sm leading-7 text-[var(--color-text-muted)]">
          تنوعی برای این محصول تعریف نشده است. مشتری مستقیماً همین محصول را به سبد خرید اضافه می‌کند.
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => addOption("color")} disabled={options.some((item) => item.name === "رنگ")} className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs hover:border-[var(--color-accent)] disabled:opacity-40">
                + رنگ
              </button>
              <button type="button" onClick={() => addOption("size")} disabled={options.some((item) => item.name === "سایز")} className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs hover:border-[var(--color-accent)] disabled:opacity-40">
                + سایز
              </button>
              <button type="button" onClick={() => addOption("custom")} className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs hover:border-[var(--color-accent)] disabled:opacity-40" disabled={options.length >= 5}>
                + ویژگی دلخواه
              </button>
            </div>

            {options.length === 0 && (
              <p className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs text-[var(--color-text-muted)]">
                برای شروع، رنگ، سایز یا یک ویژگی دلخواه اضافه کن.
              </p>
            )}

            {options.map((option, index) => (
              <div key={index} className="grid gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[minmax(120px,0.8fr)_minmax(180px,2fr)_auto]">
                <label className="block min-w-0">
                  <span className="mb-1 block text-xs text-[var(--color-text-muted)]">نام ویژگی</span>
                  <input
                    value={option.name}
                    onChange={(event) => updateOptions(options.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}
                    maxLength={60}
                    placeholder="مثلاً ظرفیت"
                    className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="mb-1 block text-xs text-[var(--color-text-muted)]">مقادیر (با کاما جدا کن)</span>
                  <input
                    value={(option.values || []).join("، ")}
                    onChange={(event) => {
                      const values = event.target.value.split(/[،,]/).map((part) => part.trim()).filter(Boolean);
                      updateOptions(options.map((item, i) => i === index ? { ...item, values } : item));
                    }}
                    placeholder="مثلاً مشکی، سفید، آبی"
                    className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </label>
                <div className="flex items-end">
                  <button type="button" onClick={() => updateOptions(options.filter((_, i) => i !== index))} className="w-full rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs leading-6 text-[var(--color-text-muted)]">
            {totalCombinations > MAX_VARIANTS
              ? `تعداد ترکیب‌ها بیش از ${MAX_VARIANTS} است. مقادیر را کاهش بده.`
              : items.length
                ? `${items.length.toLocaleString("fa-IR")} ترکیب ساخته شده است. می‌توانی ترکیب‌های ناموجود را از فهرست حذف کنی.`
                : "برای ساخت ترکیب‌ها، نام ویژگی و حداقل یک مقدار برای هر ویژگی وارد کن."}
          </div>

          {items.length > 0 && (
            <div className="space-y-3">
              <div>
                <h4 className="text-sm font-bold">قیمت و موجودی هر ترکیب</h4>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  قیمت پایه و موجودی هر ترکیب جداگانه محاسبه و کنترل می‌شود.
                </p>
              </div>
              {items.map((item, index) => (
                <div key={combinationKey(item.options)} className="rounded-xl border border-[var(--color-border)] p-3">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={item.isActive !== false} onChange={(event) => updateVariant(index, "isActive", event.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
                      قابل خرید
                    </label>
                    <p className="text-sm font-semibold">
                      {Object.entries(item.options || {}).map(([name, val]) => `${name}: ${val}`).join(" / ")}
                    </p>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      تنوع {index + 1}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">قیمت پایه (تومان)</span>
                      <input type="number" min="1" value={item.basePrice} onChange={(event) => updateVariant(index, "basePrice", event.target.value)} className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">تخفیف (%)</span>
                      <input type="number" min="0" max="99" value={item.discount} onChange={(event) => updateVariant(index, "discount", event.target.value)} className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">موجودی</span>
                      <input type="number" min="0" value={item.stock} onChange={(event) => updateVariant(index, "stock", event.target.value)} className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-sm" />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[var(--color-text-muted)]">کد SKU (اختیاری)</span>
                      <input value={item.sku || ""} onChange={(event) => updateVariant(index, "sku", event.target.value)} maxLength={80} className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2 text-sm" dir="ltr" />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
