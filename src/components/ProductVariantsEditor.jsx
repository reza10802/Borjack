"use client";

import { useMemo, useState } from "react";

const MAX_VARIANTS = 300;
const MAX_VALUES_PER_OPTION = 40;

function OptionValuesEditor({ values = [], onChange }) {
  const [draft, setDraft] = useState("");

  const addValue = () => {
    const value = draft.trim();
    if (!value) return;

    const duplicate = values.some(
      (item) => String(item).trim().toLocaleLowerCase("fa") ===
        value.toLocaleLowerCase("fa")
    );

    if (duplicate || values.length >= MAX_VALUES_PER_OPTION) {
      setDraft("");
      return;
    }

    onChange([...values, value]);
    setDraft("");
  };

  const removeValue = (index) => {
    onChange(values.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
        {values.map((value, index) => (
          <span
            key={`${value}-${index}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-text)]"
          >
            {value}
            <button
              type="button"
              onClick={() => removeValue(index)}
              aria-label={`حذف مقدار ${value}`}
              className="rounded-full px-1 text-[var(--color-text-muted)] hover:bg-red-500/10 hover:text-red-600"
            >
              ×
            </button>
          </span>
        ))}

        {values.length === 0 && (
          <span className="px-1 py-1.5 text-xs text-[var(--color-text-muted)]">
            هنوز مقداری اضافه نشده است.
          </span>
        )}
      </div>

      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={draft}
          maxLength={80}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addValue();
            }
          }}
          disabled={values.length >= MAX_VALUES_PER_OPTION}
          placeholder="یک مقدار بنویس؛ مثلاً مشکی"
          className="min-w-0 flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)]"
        />
        <button
          type="button"
          onClick={addValue}
          disabled={!draft.trim() || values.length >= MAX_VALUES_PER_OPTION}
          className="shrink-0 rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-semibold hover:border-[var(--color-accent)] disabled:opacity-40"
        >
          افزودن
        </button>
      </div>

      <p className="mt-1 text-[11px] text-[var(--color-text-muted)]">
        با Enter یا دکمهٔ افزودن، هر مقدار جداگانه ثبت می‌شود. حداکثر ۴۰ مقدار.
      </p>
    </div>
  );
}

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
  availableAttributes = [],
}) {
  const state = value || { enabled: false, options: [], items: [] };
  const enabled = state.enabled === true;
  const options = Array.isArray(state.options) ? state.options : [];
  const items = Array.isArray(state.items) ? state.items : [];
  const normalizedAvailableAttributes = [...new Map(
    (Array.isArray(availableAttributes) ? availableAttributes : [])
      .map((name) => [String(name || "").trim().toLocaleLowerCase("fa"), String(name || "").trim()])
      .filter(([key, name]) => key && name)
  ).values()];
  const availableKeys = new Set(
    normalizedAvailableAttributes.map((name) => name.toLocaleLowerCase("fa"))
  );
  const unsupportedOptions = options.filter(
    (option) => !availableKeys.has(String(option.name || "").trim().toLocaleLowerCase("fa"))
  );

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

  const addOption = (name) => {
    if (
      options.length >= 5 ||
      options.some((item) => item.name.toLocaleLowerCase("fa") === name.toLocaleLowerCase("fa"))
    ) return;

    const normalized = name.toLocaleLowerCase("fa");
    const values = normalized.includes("رنگ")
      ? ["مشکی", "سفید"]
      : normalized.includes("سایز") || normalized.includes("اندازه")
        ? ["S", "M", "L", "XL"]
        : [];

    updateOptions([...options, { name, values }]);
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
            ویژگی‌های قابل استفاده از تنظیمات دسته‌بندی می‌آیند؛ مقادیر هر ویژگی را برای همین کالا تعریف کن.
            مشخصات فنی معمولی را در بخش مشخصات فنی ثبت کن.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={enabled}
            disabled={!enabled && normalizedAvailableAttributes.length === 0}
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
          {normalizedAvailableAttributes.length
            ? "در صورت نیاز، تنوع را فعال کن و از ویژگی‌های تعریف‌شده برای این دسته استفاده کن."
            : "برای این دسته هنوز ویژگی قابل انتخاب تعریف نشده است. مدیر می‌تواند در مدیریت دسته‌بندی‌ها ویژگی‌هایی مثل رنگ، سایز یا ظرفیت اضافه کند."}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-xs text-[var(--color-text-muted)]">
                ویژگی‌های مجاز این دسته
              </p>
              <div className="flex flex-wrap gap-2">
                {normalizedAvailableAttributes.map((name) => {
                  const exists = options.some((item) => item.name.toLocaleLowerCase("fa") === name.toLocaleLowerCase("fa"));
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => addOption(name)}
                      disabled={exists || options.length >= 5}
                      className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs hover:border-[var(--color-accent)] disabled:opacity-40"
                    >
                      {exists ? "✓ " : "+ "}{name}
                    </button>
                  );
                })}
              </div>
            </div>

            {options.length === 0 && (
              <p className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs text-[var(--color-text-muted)]">
                برای شروع، یکی از ویژگی‌های مجاز این دسته را انتخاب کن.
              </p>
            )}

            {options.map((option, index) => (
              <div key={option.name} className="grid gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-[minmax(120px,0.8fr)_minmax(180px,2fr)_auto]">
                <div className="block min-w-0">
                  <span className="mb-1 block text-xs text-[var(--color-text-muted)]">ویژگی انتخاب‌شده</span>
                  <div className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-sm font-medium text-[var(--color-text)]">
                    {option.name}
                  </div>
                </div>
                <div className="block min-w-0">
                  <span className="mb-1 block text-xs text-[var(--color-text-muted)]">
                    مقادیر این ویژگی
                  </span>
                  <OptionValuesEditor
                    values={option.values || []}
                    onChange={(values) =>
                      updateOptions(
                        options.map((item, i) =>
                          i === index ? { ...item, values } : item
                        )
                      )
                    }
                  />
                </div>
                <div className="flex items-end">
                  <button type="button" onClick={() => updateOptions(options.filter((_, i) => i !== index))} className="w-full rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>

          {unsupportedOptions.length > 0 && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-6 text-amber-700 dark:text-amber-300">
              ویژگی {unsupportedOptions.map((item) => "«" + item.name + "»").join("، ")} در تنظیمات فعلی این دسته مجاز نیست؛ تنظیم دسته‌بندی را اصلاح یا ویژگی را حذف کن.
            </p>
          )}

          <div className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs leading-6 text-[var(--color-text-muted)]">
            {totalCombinations > MAX_VARIANTS
              ? `تعداد ترکیب‌ها بیش از ${MAX_VARIANTS} است. مقادیر را کاهش بده.`
              : items.length
                ? `${items.length.toLocaleString("fa-IR")} ترکیب ساخته شده است. می‌توانی ترکیب‌های ناموجود را از فهرست حذف کنی.`
                : "برای ساخت ترکیب‌ها، برای هر ویژگی حداقل یک مقدار وارد کن."}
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
