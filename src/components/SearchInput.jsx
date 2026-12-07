"use client";

import {
  MagnifyingGlassIcon,
  XMarkIcon,
  ArrowPathIcon,
} from "@heroicons/react/24/outline";

export default function SearchInput({
  value,
  onChange,
  placeholder = "جست‌وجو...",
  ariaLabel = "جست‌وجو",
  isLoading = false,
  disabled = false,
  maxLength = 100,
  className = "",
}) {
  const hasValue = String(value ?? "").length > 0;

  return (
    <div className={`group w-full min-w-0 ${className}`}>
      <div
        className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 shadow-sm transition-all duration-200 hover:border-[var(--color-accent)]/60 hover:shadow-md focus-within:border-[var(--color-accent)] focus-within:ring-4 focus-within:ring-[var(--color-accent)]/10"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)]/10 text-[var(--color-accent)] transition-colors duration-200 group-focus-within:bg-[var(--color-accent)] group-focus-within:text-white">
          <MagnifyingGlassIcon
            aria-hidden="true"
            className="h-5 w-5"
          />
        </span>

        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          dir="rtl"
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-busy={isLoading}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={maxLength}
          disabled={disabled}
          className="h-10 min-w-0 flex-1 border-0 bg-transparent px-1 text-start text-sm leading-6 text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)] focus:border-0 focus:outline-none focus:ring-0 disabled:cursor-not-allowed"
        />

        <div className="flex shrink-0 items-center gap-1">
          {isLoading && (
            <span
              role="status"
              aria-label="در حال جست‌وجو"
              className="flex h-9 w-9 items-center justify-center text-[var(--color-accent)]"
            >
              <ArrowPathIcon
                aria-hidden="true"
                className="h-5 w-5 animate-spin"
              />
            </span>
          )}

          {hasValue && !disabled && (
            <button
              type="button"
              onClick={() => onChange?.("")}
              aria-label="پاک‌کردن جست‌وجو"
              title="پاک‌کردن جست‌وجو"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-accent)]/10 hover:text-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
