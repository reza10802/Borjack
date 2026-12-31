
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DynamicIcon, iconNames } from "lucide-react/dynamic";
import { Search, X, Check, Trash2, Shapes } from "lucide-react";

// مترادف‌های فارسی برای جست‌وجوی آسان‌تر
const PERSIAN_SEARCH_ALIASES = {
  "پوشاک": ["shirt", "hanger", "footprints", "shopping-bag"],
  "لباس": ["shirt", "hanger", "clothes"],
  "پیراهن": ["shirt"],
  "کفش": ["footprints", "shoe", "boot"],
  "لوازم خانگی": [
    "refrigerator",
    "washing-machine",
    "microwave",
    "cooking-pot",
    "sofa",
    "armchair",
    "lamp",
    "fan",
    "house",
    "air-vent",
  ],
  "خانه": ["house", "home", "building", "sofa"],
  "آشپزخانه": [
    "cooking-pot",
    "utensils",
    "microwave",
    "refrigerator",
    "coffee",
    "blender",
  ],
  "بهداشتی": [
    "soap",
    "toothbrush",
    "bath",
    "shower",
    "heart-pulse",
    "droplet",
  ],
  "آرایشی": [
    "sparkles",
    "brush",
    "spray-can",
    "palette",
    "droplet",
  ],
  "مراقبت پوست": ["droplet", "hand", "sparkles", "spray-can"],
  "موبایل": ["smartphone", "tablet", "phone"],
  "لپ تاپ": ["laptop", "monitor", "keyboard", "mouse"],
  "لوازم دیجیتال": [
    "smartphone",
    "laptop",
    "monitor",
    "camera",
    "headphones",
    "tablet",
    "cpu",
  ],
  "لوازم برقی": [
    "plug",
    "battery",
    "refrigerator",
    "washing-machine",
    "microwave",
    "fan",
  ],
  "ساعت": ["watch", "clock", "alarm-clock"],
  "زیورآلات": ["gem", "diamond", "crown"],
  "عینک": ["glasses", "eye"],
  "ورزشی": ["dumbbell", "volleyball", "trophy", "bicycle"],
  "بدنسازی": ["dumbbell", "biceps-flexed", "weight"],
  "خودرو": ["car", "truck", "wrench", "fuel", "motorbike"],
  "ماشین": ["car", "truck", "wrench"],
  "کودک": ["baby", "toy", "teddy-bear"],
  "نوزاد": ["baby", "milk", "heart"],
  "حیوانات": ["cat", "dog", "fish", "bird", "paw-print"],
  "حیوان": ["cat", "dog", "fish", "bird"],
  "کتاب": ["book", "book-open", "library"],
  "تحریر": ["pen", "pencil", "notebook", "book"],
  "خوراکی": ["apple", "carrot", "cake", "pizza", "salad"],
  "مواد غذایی": ["apple", "carrot", "milk", "beef", "salad"],
  "نوشیدنی": ["coffee", "cup-soda", "milk", "glass-water"],
  "مبلمان": ["sofa", "armchair", "bed-double", "chair"],
  "نور و روشنایی": ["lamp", "lightbulb", "sun", "flashlight"],
  "باغبانی": ["flower", "leaf", "trees", "sprout"],
  "سفر": ["plane", "car", "train-front", "ship", "luggage"],
  "موسیقی": ["music", "headphones", "speaker", "piano"],
  "بازی": ["gamepad", "joystick", "puzzle"],
  "جکت": ["jacket", "shirt", "coat"],
  "ژاکت": ["jacket", "shirt", "coat"],
  "کاپشن": ["jacket", "coat", "shirt"],
  "کت": ["jacket", "coat", "shirt"],
};

function normalizeSearch(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\u200c\u200f]/g, " ")
    .replace(/[\s_-]+/g, " ");
}

export default function CategoryIconPicker({
  value = "",
  onChange,
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const searchInputRef = useRef(null);
  const totalIcons = iconNames.length;
  const pageSize = 60;

  const updateQuery = (nextQuery) => {
    setQuery(nextQuery);
    setPage(1);
  };

  const normalizedQuery = normalizeSearch(query);

  // در حالت جست‌وجوی خالی، کل کاتالوگ به ترتیب الفبا نمایش داده می‌شود.
  // با وارد کردن عبارت، جست‌وجو در نام تمام آیکون‌های نسخه نصب‌شده انجام می‌شود.
  const matchingIcons = useMemo(() => {
    const allIcons = [...iconNames].sort((a, b) => a.localeCompare(b));

    if (!normalizedQuery) {
      return allIcons;
    }

    if (normalizedQuery.length < 2) {
      return [];
    }

    const aliases = Object.entries(PERSIAN_SEARCH_ALIASES)
      .filter(([persian]) =>
        normalizedQuery.includes(normalizeSearch(persian))
      )
      .flatMap(([, terms]) => terms);

    const searchTerms = [...new Set([normalizedQuery, ...aliases])]
      .map(normalizeSearch)
      .filter(Boolean);

    return allIcons.filter((iconName) => {
      const normalizedName = normalizeSearch(iconName);
      return searchTerms.some((term) => normalizedName.includes(term));
    });
  }, [normalizedQuery]);

  const totalPages = Math.max(1, Math.ceil(matchingIcons.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const visibleIcons = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return matchingIcons.slice(start, start + pageSize);
  }, [matchingIcons, currentPage]);

  // تمرکز روی جست‌وجو هنگام باز شدن پنجره
  useEffect(() => {
    if (!isOpen) return;

    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  // بستن پنجره با Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        updateQuery("");
        setPage(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // انتخاب آیکون
  const handleSelect = (iconName) => {
    if (disabled) return;

    onChange?.(iconName);
    setIsOpen(false);
    updateQuery("");
  };

  // پاک کردن انتخاب
  const handleClear = (event) => {
    event.stopPropagation();

    if (disabled) return;

    onChange?.("");
  };

  const selectedIconExists =
    Boolean(value) && iconNames.includes(value);

  return (
    <>
      {/* انتخابگر اصلی */}
      <div className="w-full space-y-2">
        <label className="block text-sm font-medium text-[var(--color-text)]">
          آیکون دسته‌بندی
        </label>

        <div className="flex w-full items-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsOpen(true)}
            className="
              flex h-11 min-h-11 min-w-0 flex-1 items-center gap-3
              rounded-xl border border-[var(--color-border)]
              bg-[var(--color-surface)]
              px-3 text-right transition
              hover:border-[var(--color-accent)]
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            <span className="
              flex h-8 w-8 shrink-0 items-center justify-center
              rounded-lg bg-[var(--color-surface-2)]
              text-[var(--color-accent)]
            ">
              {selectedIconExists ? (
                <DynamicIcon name={value} size={21} />
              ) : (
                <Shapes size={21} />
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium leading-4 text-[var(--color-text)]">
                {selectedIconExists
                  ? value
                  : "انتخاب آیکون"}
              </span>

              <span className="mt-0.5 block truncate text-[11px] leading-4 text-[var(--color-text-muted)]">
                جست‌وجو در کتابخانه Lucide
              </span>
            </span>

            <Search
              size={17}
              className="shrink-0 text-[var(--color-text-muted)]"
            />
          </button>

          {value && (
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled}
              title="حذف آیکون"
              aria-label="حذف آیکون انتخاب‌شده"
              className="
                flex h-11 w-11 shrink-0 items-center
                justify-center rounded-xl
                bg-red-500/10 text-red-500
                transition hover:bg-red-500/20
                disabled:opacity-50
              "
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      </div>

      {/* پنجره جست‌وجو و انتخاب */}
      {isOpen && (
        <div
          className="
            fixed inset-0 z-[100]
            flex items-center justify-center overflow-y-auto
            bg-black/65 p-2 backdrop-blur-sm
            sm:p-4
          "
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsOpen(false);
              updateQuery("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-icon-dialog-title"
            dir="rtl"
            className="
              my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-4xl
              min-h-0 flex-col overflow-hidden rounded-2xl
              border border-[var(--color-border)]
              bg-[var(--color-surface)]
              shadow-2xl
              sm:max-h-[min(88dvh,820px)] sm:rounded-3xl
            "
          >
            {/* سربرگ */}
            <div className="
              flex shrink-0 items-center justify-between gap-3
              border-b border-[var(--color-border)]
              p-3 sm:p-5
            ">
              <div>
                <h3
                  id="category-icon-dialog-title"
                  className="text-base font-bold text-[var(--color-text)]"
                >
                  انتخاب آیکون دسته‌بندی
                </h3>

                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  جست‌وجو میان{" "}
                  {totalIcons.toLocaleString("fa-IR")} آیکون Lucide
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  updateQuery("");
                }}
                aria-label="بستن پنجره"
                className="
                  flex h-9 w-9 items-center justify-center
                  rounded-lg text-[var(--color-text-muted)]
                  transition hover:bg-[var(--color-surface-2)]
                "
              >
                <X size={20} />
              </button>
            </div>

            {/* جست‌وجو */}
            <div className="shrink-0 border-b border-[var(--color-border)] p-3 sm:p-4">
              <div className="relative">
                <Search
                  size={19}
                  className="
                    pointer-events-none absolute
                    right-4 top-1/2 -translate-y-1/2
                    text-[var(--color-text-muted)]
                  "
                />

                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(event) => updateQuery(event.target.value)}
                  placeholder="مثلاً shirt، home، پوشاک، لوازم خانگی..."
                  dir="auto"
                  className="
                    h-12 w-full rounded-xl
                    border border-[var(--color-border)]
                    bg-[var(--color-surface-2)]
                    py-3 pe-11 ps-4 text-sm
                    text-[var(--color-text)]
                    outline-none transition
                    focus:border-[var(--color-accent)]
                  "
                />
              </div>

              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                نام آیکون را به انگلیسی یا یکی از عبارت‌های رایج فارسی جست‌وجو کن.
              </p>
            </div>

            {/* نتایج */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
              {normalizedQuery.length === 1 ? (
                <div className="
                  flex min-h-48 flex-col items-center
                  justify-center gap-3 text-center
                ">
                  <Search size={34} className="text-[var(--color-text-muted)]" />
                  <p className="text-sm font-medium text-[var(--color-text)]">
                    برای جست‌وجو حداقل دو حرف وارد کن.
                  </p>
                </div>
              ) : matchingIcons.length === 0 ? (
                <div className="
                  flex min-h-48 flex-col items-center
                  justify-center gap-3 text-center
                ">
                  <Shapes size={34} className="text-[var(--color-text-muted)]" />
                  <p className="text-sm text-[var(--color-text)]">
                    آیکونی با این عبارت پیدا نشد.
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    نام انگلیسی آیکون یا عبارت دیگری را امتحان کن.
                  </p>
                </div>
              ) : (
                <>
                  <div className="
                    mb-4 flex flex-wrap items-center justify-between gap-2
                    text-xs text-[var(--color-text-muted)]
                  ">
                    <span>
                      {matchingIcons.length.toLocaleString("fa-IR")} آیکون
                      {normalizedQuery ? " پیدا شده" : " در کتابخانه"}
                    </span>
                    <span>
                      نمایش {(Math.min((currentPage - 1) * pageSize + 1, matchingIcons.length)).toLocaleString("fa-IR")}
                      {" تا "}
                      {Math.min(currentPage * pageSize, matchingIcons.length).toLocaleString("fa-IR")}
                    </span>
                  </div>

                  <div className="
                    grid grid-cols-3 gap-2
                    sm:grid-cols-4 sm:gap-3
                    md:grid-cols-6
                    xl:grid-cols-8
                  ">
                    {visibleIcons.map((iconName) => {
                      const selected = value === iconName;

                      return (
                        <button
                          type="button"
                          key={iconName}
                          onClick={() => handleSelect(iconName)}
                          title={iconName}
                          aria-label={`انتخاب آیکون ${iconName}`}
                          aria-pressed={selected}
                          className={`
                            relative flex min-h-[76px] min-w-0 flex-col
                            items-center justify-center gap-2
                            rounded-xl border p-2 transition
                            sm:min-h-[88px] sm:gap-3 sm:rounded-2xl
                            ${
                              selected
                                ? "border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]"
                                : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-accent)] hover:bg-[var(--color-surface-2)]"
                            }
                          `}
                        >
                          <DynamicIcon
                            name={iconName}
                            size={25}
                            strokeWidth={1.8}
                          />
                          <span
                            dir="ltr"
                            className="w-full break-all text-center text-[9px] leading-4 sm:text-[10px]"
                          >
                            {iconName}
                          </span>
                          {selected && (
                            <span className="
                              absolute left-1 top-1
                              flex h-5 w-5 items-center
                              justify-center rounded-full
                              bg-[var(--color-accent)]
                              text-white
                            ">
                              <Check size={12} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {totalPages > 1 && (
                    <div className="
                      mt-5 flex flex-wrap items-center justify-between
                      gap-3 border-t border-[var(--color-border)] pt-4
                    ">
                      <span className="text-xs text-[var(--color-text-muted)]">
                        صفحه {currentPage.toLocaleString("fa-IR")} از {totalPages.toLocaleString("fa-IR")}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                          disabled={currentPage <= 1}
                          className="
                            rounded-xl border border-[var(--color-border)]
                            px-3 py-2 text-xs text-[var(--color-text)]
                            transition hover:bg-[var(--color-surface-2)]
                            disabled:cursor-not-allowed disabled:opacity-40
                          "
                        >
                          قبلی
                        </button>
                        <button
                          type="button"
                          onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}
                          disabled={currentPage >= totalPages}
                          className="
                            rounded-xl border border-[var(--color-border)]
                            px-3 py-2 text-xs text-[var(--color-text)]
                            transition hover:bg-[var(--color-surface-2)]
                            disabled:cursor-not-allowed disabled:opacity-40
                          "
                        >
                          بعدی
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* پایین پنجره */}
            <div className="
              flex shrink-0 flex-col items-stretch gap-3
              border-t border-[var(--color-border)] p-3
              sm:flex-row sm:items-center sm:justify-between sm:p-4
            ">
              <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                {selectedIconExists ? (
                  <>
                    <DynamicIcon name={value} size={18} />
                    <span dir="ltr">{value}</span>
                  </>
                ) : (
                  "هنوز آیکونی انتخاب نشده است."
                )}
              </div>

              <div className="flex items-center gap-2">
                {value && (
                  <button
                    type="button"
                    onClick={() => {
                      if (disabled) return;

                      onChange?.("");
                      setIsOpen(false);
                      updateQuery("");
                    }}
                    disabled={disabled}
                    className="
                      rounded-lg px-3 py-2 text-xs
                      text-red-500 transition hover:bg-red-500/10
                      disabled:opacity-50
                    "
                  >
                    حذف انتخاب
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    updateQuery("");
                  }}
                  className="
                    rounded-lg border border-[var(--color-border)]
                    px-4 py-2 text-xs
                    text-[var(--color-text-muted)]
                    transition hover:bg-[var(--color-surface-2)]
                  "
                >
                  بستن
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
