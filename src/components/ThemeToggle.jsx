
"use client";

import { SunIcon, MoonIcon } from "@heroicons/react/24/outline";
import { useTheme } from "next-themes";

export default function ThemeToggle() {
  const { setTheme } = useTheme();

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains("dark");

    setTheme(isDark ? "light" : "dark");
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-200 bg-white transition hover:border-[var(--color-accent)] hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
      aria-label="تغییر حالت نمایش"
      title="تغییر حالت روشن و تاریک"
    >
      <SunIcon className="hidden h-5 w-5 text-yellow-400 dark:block" />

      <MoonIcon className="block h-5 w-5 text-slate-700 dark:hidden" />
    </button>
  );
}
