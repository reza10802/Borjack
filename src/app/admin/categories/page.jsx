
"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { DynamicIcon, iconNames } from "lucide-react/dynamic";
import { ChevronDown, ChevronLeft, Shapes } from "lucide-react";

import { useUI } from "@/context/UIContext";
import CategoryIconPicker from "@/components/admin/CategoryIconPicker";

const EMPTY_FORM = {
  title: "",
  description: "",
  icon: "",
  parentId: "",
  sortOrder: "0",
  isActive: true,
  variantAttributes: [],
  inheritVariantAttributes: true,
};

// تبدیل فهرست تخت دسته‌بندی‌ها به ساختار درختی
function buildCategoryTree(categories) {
  const nodes = new Map(
    categories.map((category) => [
      category.id,
      {
        ...category,
        children: [],
      },
    ])
  );

  const roots = [];

  nodes.forEach((node) => {
    const parent = nodes.get(node.parentId);

    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const sortNodes = (items) => {
    items.sort((a, b) => {
      const orderDifference =
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

      if (orderDifference !== 0) {
        return orderDifference;
      }

      return a.title.localeCompare(b.title, "fa");
    });

    items.forEach((item) => {
      sortNodes(item.children);
    });
  };

  sortNodes(roots);

  return roots;
}

// تبدیل ساختار درختی به فهرست مناسب نمایش در انتخاب والد
function flattenCategoryTree(tree) {
  const result = [];
  const visited = new Set();

  const walk = (nodes, depth = 0) => {
    nodes.forEach((node) => {
      if (visited.has(node.id)) return;

      visited.add(node.id);

      result.push({
        ...node,
        depth,
      });

      walk(node.children, depth + 1);
    });
  };

  walk(tree);

  return result;
}

// دریافت تمام زیر‌دسته‌های یک دسته
function getDescendantIds(categories, categoryId) {
  const descendants = new Set();
  const childrenMap = new Map();

  categories.forEach((category) => {
    const parentId = category.parentId;

    if (!childrenMap.has(parentId)) {
      childrenMap.set(parentId, []);
    }

    childrenMap.get(parentId).push(category.id);
  });

  const stack = [...(childrenMap.get(categoryId) || [])];

  while (stack.length > 0) {
    const currentId = stack.pop();

    if (descendants.has(currentId)) continue;

    descendants.add(currentId);

    stack.push(
      ...(childrenMap.get(currentId) || [])
    );
  }

  return descendants;
}

// نمایش بازگشتی ردیف‌های درخت دسته‌بندی
function CategoryTreeRows({
  nodes,
  depth = 0,
  categories,
  expandedCategoryIds,
  onToggle,
  onEdit,
  onDelete,
  saving,
  deletingId,
}) {
  return nodes.map((category) => {
    const hasChildren = category.children.length > 0;
    const isExpanded = expandedCategoryIds.has(category.id);

    const parent = categories.find(
      (item) => item.id === category.parentId
    );

    const hasValidIcon =
      category.icon && iconNames.includes(category.icon);

    return (
      <Fragment key={category.id}>
        <tr
          className="
            transition
            hover:bg-[var(--color-surface-2)]
          "
        >
          {/* نام دسته، آیکون و کنترل آکاردئون */}
          <td className="px-5 py-4">
            <div
              className="flex items-center gap-2"
              style={{
                paddingRight: `${depth * 24}px`,
              }}
            >
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => onToggle(category.id)}
                  aria-expanded={isExpanded}
                  aria-label={
                    isExpanded
                      ? `بستن زیر‌دسته‌های ${category.title}`
                      : `باز کردن زیر‌دسته‌های ${category.title}`
                  }
                  title={
                    isExpanded
                      ? "بستن زیر‌دسته‌ها"
                      : "نمایش زیر‌دسته‌ها"
                  }
                  className="
                    flex h-7 w-7 shrink-0 items-center
                    justify-center rounded-lg
                    text-[var(--color-text-muted)]
                    transition hover:bg-[var(--color-surface)]
                    hover:text-[var(--color-accent)]
                  "
                >
                  {isExpanded ? (
                    <ChevronDown size={18} />
                  ) : (
                    <ChevronLeft size={18} />
                  )}
                </button>
              ) : (
                <span
                  className="h-7 w-7 shrink-0"
                  aria-hidden="true"
                />
              )}

              {/* آیکون واقعی دسته */}
              <span className="
                flex h-9 w-9 shrink-0 items-center
                justify-center rounded-lg
                bg-[var(--color-surface-2)]
                text-[var(--color-accent)]
              ">
                {hasValidIcon ? (
                  <DynamicIcon
                    name={category.icon}
                    size={19}
                    strokeWidth={1.8}
                  />
                ) : (
                  <Shapes size={19} />
                )}
              </span>

              <div className="min-w-0">
                <p className="font-semibold text-[var(--color-text)]">
                  {category.title}
                </p>

                <p className="mt-1 truncate text-xs text-[var(--color-text-muted)]">
                  {category.slug || "بدون شناسه"}
                </p>
              </div>
            </div>
          </td>

          {/* والد */}
          <td className="px-5 py-4 text-[var(--color-text-muted)]">
            {parent?.title || "دسته اصلی"}
          </td>

          {/* ترتیب */}
          <td className="px-5 py-4 text-center tabular-nums text-[var(--color-text-muted)]">
            {(category.sortOrder ?? 0).toLocaleString("fa-IR")}
          </td>

          {/* وضعیت */}
          <td className="px-5 py-4 text-center">
            <span
              className={`
                inline-flex rounded-lg px-3 py-1.5
                text-xs font-medium
                ${
                  category.isActive
                    ? "bg-green-500/10 text-green-600"
                    : "bg-red-500/10 text-red-500"
                }
              `}
            >
              {category.isActive ? "فعال" : "غیرفعال"}
            </span>
          </td>

          {/* عملیات */}
          <td className="px-4 py-3 text-left">
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onEdit(category)}
                disabled={saving || deletingId !== null}
                className="
                  h-9 rounded-xl
                  bg-[var(--color-accent)]/10
                  px-3 text-xs font-medium
                  text-[var(--color-accent)]
                  transition hover:bg-[var(--color-accent)]/20
                  disabled:opacity-50
                "
              >
                ویرایش
              </button>

              <button
                type="button"
                onClick={() => onDelete(category)}
                disabled={deletingId !== null || saving}
                className="
                  h-9 rounded-xl bg-red-500/10
                  px-3 text-xs font-medium text-red-500
                  transition hover:bg-red-500/20
                  disabled:opacity-50
                "
              >
                {deletingId === category.id
                  ? "در حال حذف..."
                  : "حذف"}
              </button>
            </div>
          </td>
        </tr>

        {/* نمایش زیر‌دسته‌ها در صورت باز بودن والد */}
        {hasChildren && isExpanded && (
          <CategoryTreeRows
            nodes={category.children}
            depth={depth + 1}
            categories={categories}
            expandedCategoryIds={expandedCategoryIds}
            onToggle={onToggle}
            onEdit={onEdit}
            onDelete={onDelete}
            saving={saving}
            deletingId={deletingId}
          />
        )}
      </Fragment>
    );
  });
}

export default function AdminCategories() {
  const { showToast, showConfirm } = useUI();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [newVariantAttribute, setNewVariantAttribute] = useState("");

  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");

  // دسته‌هایی که زیر‌دسته‌هایشان باز هستند
  const [expandedCategoryIds, setExpandedCategoryIds] = useState(
    () => new Set()
  );

  // ساخت درخت و فهرست دسته‌بندی‌ها
  const categoryTree = useMemo(
    () => buildCategoryTree(categories),
    [categories]
  );

  const flatCategories = useMemo(
    () => flattenCategoryTree(categoryTree),
    [categoryTree]
  );

  // دسته‌های غیرمجاز برای انتخاب به عنوان والد
  const excludedParentIds = useMemo(() => {
    if (editingId === null) {
      return new Set();
    }

    return getDescendantIds(categories, editingId);
  }, [categories, editingId]);

  // دریافت دسته‌بندی‌ها از سرور
  const fetchCategories = useCallback(async () => {
    const res = await fetch("/api/admin/categories", {
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data.error || "خطا در دریافت دسته‌بندی‌ها"
      );
    }

    return Array.isArray(data.categories)
      ? data.categories
      : [];
  }, []);

  // بارگذاری مجدد دسته‌بندی‌ها بعد از عملیات کاربر
  const load = useCallback(
    async ({ showLoading = false } = {}) => {
      if (showLoading) {
        setLoading(true);
      }

      try {
        const updatedCategories = await fetchCategories();

        setCategories(updatedCategories);
        setLoadError("");
      } catch (error) {
        console.error("LOAD CATEGORIES ERROR:", error);

        setLoadError(
          error.message || "خطا در ارتباط با سرور"
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchCategories]
  );

  // بارگذاری اولیه دسته‌بندی‌ها
  useEffect(() => {
    let cancelled = false;

    fetchCategories()
      .then((updatedCategories) => {
        if (cancelled) return;

        setCategories(updatedCategories);
        setLoadError("");

        // در ابتدا دسته‌های اصلی باز باشند.
        const rootIds = updatedCategories
          .filter(
            (category) =>
              category.parentId === null ||
              category.parentId === undefined
          )
          .map((category) => category.id);

        setExpandedCategoryIds(new Set(rootIds));
      })
      .catch((error) => {
        if (cancelled) return;

        console.error("LOAD CATEGORIES ERROR:", error);

        setLoadError(
          error.message || "خطا در ارتباط با سرور"
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetchCategories]);

  // باز و بسته کردن زیر‌دسته‌ها
  const toggleCategory = (categoryId) => {
    setExpandedCategoryIds((previous) => {
      const updated = new Set(previous);

      if (updated.has(categoryId)) {
        updated.delete(categoryId);
      } else {
        updated.add(categoryId);
      }

      return updated;
    });
  };

  // تغییر اطلاعات فرم
  const updateForm = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setError("");
  };

  // پاک کردن فرم
  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setNewVariantAttribute("");
    setError("");
  };

  // انتخاب دسته برای ویرایش
  const handleEdit = (category) => {
    setEditingId(category.id);

    setForm({
      title: category.title || "",
      description: category.description || "",
      icon: category.icon || "",
      parentId: category.parentId
        ? String(category.parentId)
        : "",
      sortOrder: String(category.sortOrder ?? 0),
      isActive: category.isActive ?? true,
      variantAttributes: Array.isArray(category.variantAttributes)
        ? category.variantAttributes
        : [],
      inheritVariantAttributes: category.inheritVariantAttributes !== false,
    });

    setNewVariantAttribute("");
    setError("");
  };

  // ذخیره دسته‌بندی جدید یا ویرایش دسته
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (saving) return;

    const trimmedTitle = form.title.trim();

    if (!trimmedTitle) {
      setError("عنوان دسته‌بندی را وارد کن.");
      return;
    }

    if (trimmedTitle.length > 100) {
      setError("عنوان دسته‌بندی نباید بیشتر از ۱۰۰ کاراکتر باشد.");
      return;
    }

    if (
      form.description.length > 2000 ||
      String(form.icon ?? "").length > 80
    ) {
      setError("طول توضیحات یا آیکون معتبر نیست.");
      return;
    }

    if (!form.parentId && !String(form.icon ?? "").trim()) {
      setError("برای دسته‌بندی‌های اصلی انتخاب آیکون الزامی است.");
      return;
    }

    const variantAttributes = (form.variantAttributes || [])
      .map((item) => String(item || "").trim().replace(/\s+/g, " "))
      .filter(Boolean);

    const normalizedVariantAttributes = variantAttributes.map((item) =>
      item.toLocaleLowerCase("fa")
    );

    if (
      variantAttributes.length > 20 ||
      variantAttributes.some((item) => item.length > 60) ||
      new Set(normalizedVariantAttributes).size !== variantAttributes.length
    ) {
      setError("حداکثر ۲۰ ویژگی یکتا با طول حداکثر ۶۰ نویسه مجاز است.");
      return;
    }

    const sortOrder = Number(form.sortOrder);

    if (
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0
    ) {
      setError("ترتیب نمایش باید یک عدد صحیح و غیرمنفی باشد.");
      return;
    }

    if (
      form.parentId &&
      (
        Number(form.parentId) === editingId ||
        excludedParentIds.has(Number(form.parentId))
      )
    ) {
      setError("انتخاب این دسته به عنوان والد مجاز نیست.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        title: trimmedTitle,
        description: form.description.trim(),
        icon: String(form.icon ?? "").trim() || null,
        parentId: form.parentId
          ? Number(form.parentId)
          : null,
        sortOrder,
        isActive: form.isActive,
        variantAttributes,
        inheritVariantAttributes: form.inheritVariantAttributes !== false,
      };

      const isEditing = editingId !== null;

      const url = isEditing
        ? `/api/admin/categories?id=${encodeURIComponent(editingId)}`
        : "/api/admin/categories";

      const res = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.error ||
          (isEditing
            ? "ویرایش دسته‌بندی انجام نشد."
            : "ایجاد دسته‌بندی انجام نشد.")
        );
      }

      showToast(
        data.message ||
        (isEditing
          ? "دسته‌بندی ویرایش شد."
          : "دسته‌بندی ایجاد شد."),
        { type: "success" }
      );

      resetForm();

      await load();
    } catch (error) {
      console.error("SAVE CATEGORY ERROR:", error);

      setError(
        error.message || "خطا در ذخیره دسته‌بندی"
      );
    } finally {
      setSaving(false);
    }
  };

  // حذف دسته‌بندی
  const handleDelete = async (category) => {
    if (deletingId !== null || saving) return;

    const confirmed = await showConfirm({
      title: "حذف دسته‌بندی",
      description: `آیا از حذف دسته‌بندی «${category.title}» مطمئن هستی؟ این عملیات فقط زمانی انجام می‌شود که دسته محصول یا زیر‌دسته نداشته باشد.`,
      confirmText: "حذف دسته‌بندی",
      cancelText: "انصراف",
      danger: true,
    });

    if (!confirmed) return;

    setDeletingId(category.id);

    try {
      const res = await fetch(
        `/api/admin/categories?id=${encodeURIComponent(category.id)}`,
        {
          method: "DELETE",
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.error || "حذف دسته‌بندی انجام نشد."
        );
      }

      if (editingId === category.id) {
        resetForm();
      }

      showToast(
        data.message || "دسته‌بندی حذف شد.",
        { type: "success" }
      );

      await load();
    } catch (error) {
      console.error("DELETE CATEGORY ERROR:", error);

      showToast(
        error.message || "خطا در حذف دسته‌بندی",
        { type: "error" }
      );
    } finally {
      setDeletingId(null);
    }
  };

  // تلاش مجدد برای دریافت اطلاعات
  const handleRetry = () => {
    if (loading) return;

    setLoadError("");
    void load({ showLoading: true });
  };

  const inputClass = `
    h-11 w-full rounded-xl
    border border-[var(--color-border)]
    bg-[var(--color-surface)]
    px-4 text-sm text-[var(--color-text)]
    placeholder:text-[var(--color-text-muted)]
    outline-none transition
    focus:border-[var(--color-accent)]
    disabled:cursor-not-allowed
    disabled:opacity-50
  `;

  return (
    <div dir="rtl" className="space-y-6">

      {/* عنوان صفحه */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text)]">
          مدیریت دسته‌بندی‌ها
        </h1>

        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          مدیریت ساختار اصلی و زیر‌دسته‌های فروشگاه برجک
        </p>

        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <span className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-[var(--color-text-muted)]">
            مجموع دسته‌ها:{" "}
            {categories.length.toLocaleString("fa-IR")}
          </span>

          <span className="rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-[var(--color-text-muted)]">
            دسته‌های اصلی:{" "}
            {categoryTree.length.toLocaleString("fa-IR")}
          </span>
        </div>
      </div>

      {/* فرم ایجاد و ویرایش */}
      <div className="card p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--color-text)]">
              {editingId !== null
                ? "ویرایش دسته‌بندی"
                : "ایجاد دسته‌بندی جدید"}
            </h2>

            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {editingId !== null
                ? "اطلاعات دسته‌بندی انتخاب‌شده را تغییر بده."
                : "می‌توانی دسته اصلی یا زیر‌دسته جدید ایجاد کنی."}
            </p>
          </div>

          {editingId !== null && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="
                rounded-lg border border-[var(--color-border)]
                px-3 py-2 text-xs text-[var(--color-text-muted)]
                transition hover:bg-[var(--color-surface-2)]
                disabled:opacity-50
              "
            >
              انصراف از ویرایش
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

            {/* عنوان */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--color-text)]">
                عنوان دسته‌بندی *
              </label>

              <input
                type="text"
                value={form.title}
                onChange={(event) =>
                  updateForm("title", event.target.value)
                }
                placeholder="مثلاً: موبایل و تبلت"
                maxLength={100}
                disabled={saving}
                className={inputClass}
              />
            </div>

            {/* دسته والد */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--color-text)]">
                دسته‌بندی والد
              </label>

              <select
                value={form.parentId}
                onChange={(event) =>
                  updateForm("parentId", event.target.value)
                }
                disabled={saving}
                className={inputClass}
              >
                <option value="">
                  بدون والد (دسته اصلی)
                </option>

                {flatCategories
                  .filter(
                    (category) =>
                      category.id !== editingId &&
                      !excludedParentIds.has(category.id)
                  )
                  .map((category) => (
                    <option
                      key={category.id}
                      value={category.id}
                    >
                      {"— ".repeat(category.depth)}
                      {category.title}
                    </option>
                  ))}
              </select>
            </div>

            {/* انتخاب آیکون */}
            <div>
              <CategoryIconPicker
                value={form.icon}
                onChange={(iconName) =>
                  updateForm("icon", iconName)
                }
                disabled={saving}
              />

              <p className="mt-2 text-xs leading-6 text-[var(--color-text-muted)]">
                برای دسته‌های اصلی انتخاب آیکون الزامی است؛ برای زیر‌دسته‌ها اختیاری است.
                در صورت نیاز می‌توانی آیکون زیر‌دسته را حذف کنی.
              </p>

              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                آیکون انتخاب‌شده در صفحه اصلی برای این دسته استفاده می‌شود.
              </p>
            </div>

            {/* ترتیب نمایش */}
            <div>
              <label className="mb-2 block text-sm font-medium text-[var(--color-text)]">
                ترتیب نمایش
              </label>

              <input
                type="number"
                min="0"
                step="1"
                value={form.sortOrder}
                onChange={(event) =>
                  updateForm("sortOrder", event.target.value)
                }
                disabled={saving}
                className={inputClass}
              />
            </div>

          </div>

          {/* توضیحات */}
          <div>
            <label className="mb-2 block text-sm font-medium text-[var(--color-text)]">
              توضیحات دسته‌بندی
            </label>

            <textarea
              value={form.description}
              onChange={(event) =>
                updateForm("description", event.target.value)
              }
              placeholder="توضیح کوتاهی درباره این دسته‌بندی..."
              maxLength={2000}
              rows={3}
              disabled={saving}
              className="
                w-full rounded-xl
                border border-[var(--color-border)]
                bg-[var(--color-surface)]
                p-4 text-sm text-[var(--color-text)]
                placeholder:text-[var(--color-text-muted)]
                outline-none transition
                focus:border-[var(--color-accent)]
                disabled:opacity-50
              "
            />
          </div>

          {/* ویژگی‌های قابل انتخاب برای محصولات این دسته */}
          <section className="space-y-4 rounded-xl border border-[var(--color-border)] p-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text)]">
                ویژگی‌های قابل انتخاب در خرید
              </h3>
              <p className="mt-1 text-xs leading-6 text-[var(--color-text-muted)]">
                این ویژگی‌ها در فرم ثبت کالا به‌عنوان گزینه‌های تنوع نمایش داده می‌شوند؛
                مقادیر هر ویژگی را فروشنده برای همان کالا تعریف می‌کند.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-[var(--color-surface-2)] p-3">
              <input
                type="checkbox"
                checked={form.inheritVariantAttributes !== false}
                onChange={(event) =>
                  updateForm("inheritVariantAttributes", event.target.checked)
                }
                disabled={saving || !form.parentId}
                className="mt-1 h-4 w-4 accent-[var(--color-accent)]"
              />
              <span>
                <span className="block text-sm font-medium text-[var(--color-text)]">
                  ویژگی‌های دسته والد به ارث برسد
                </span>
                <span className="mt-1 block text-xs leading-5 text-[var(--color-text-muted)]">
                  در صورت فعال بودن، ویژگی‌های این دسته به ویژگی‌های والد اضافه می‌شود.
                  با غیرفعال کردن، فقط ویژگی‌هایی که در همین دسته تعریف می‌کنی قابل استفاده خواهند بود.
                </span>
              </span>
            </label>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newVariantAttribute}
                onChange={(event) => setNewVariantAttribute(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
                maxLength={60}
                placeholder="مثلاً رنگ، سایز، ظرفیت یا جنس"
                disabled={saving || (form.variantAttributes || []).length >= 20}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => {
                  const name = newVariantAttribute.trim().replace(/\s+/g, " ");
                  if (!name) return;
                  const current = form.variantAttributes || [];
                  if (current.some((item) => item.toLocaleLowerCase("fa") === name.toLocaleLowerCase("fa"))) {
                    setError("این ویژگی قبلاً برای دسته ثبت شده است.");
                    return;
                  }
                  if (current.length >= 20) {
                    setError("حداکثر ۲۰ ویژگی برای هر دسته مجاز است.");
                    return;
                  }
                  updateForm("variantAttributes", [...current, name]);
                  setNewVariantAttribute("");
                }}
                disabled={saving || !newVariantAttribute.trim() || (form.variantAttributes || []).length >= 20}
                className="shrink-0 rounded-xl bg-[var(--color-accent)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                افزودن ویژگی
              </button>
            </div>

            {(form.variantAttributes || []).length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {form.variantAttributes.map((attribute, index) => (
                  <span
                    key={`${attribute}-${index}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-2)] px-3 py-2 text-xs text-[var(--color-text)]"
                  >
                    {attribute}
                    <button
                      type="button"
                      onClick={() =>
                        updateForm(
                          "variantAttributes",
                          form.variantAttributes.filter((_, itemIndex) => itemIndex !== index)
                        )
                      }
                      disabled={saving}
                      aria-label={`حذف ویژگی ${attribute}`}
                      className="font-bold text-red-500"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-[var(--color-surface-2)] p-3 text-xs leading-6 text-[var(--color-text-muted)]">
                هنوز ویژگی‌ای تعریف نشده است. در این دسته، کالاها به‌صورت پیش‌فرض تنوع قابل انتخاب ندارند.
              </p>
            )}
          </section>

          {/* فعال بودن */}
          <label className="
            flex cursor-pointer items-center gap-3
            rounded-xl border border-[var(--color-border)]
            p-4 transition hover:bg-[var(--color-surface-2)]
          ">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                updateForm("isActive", event.target.checked)
              }
              disabled={saving}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />

            <span>
              <span className="block text-sm font-medium text-[var(--color-text)]">
                دسته‌بندی فعال باشد
              </span>

              <span className="mt-1 block text-xs text-[var(--color-text-muted)]">
                وضعیت انتشار و نمایش عمومی این دسته‌بندی
              </span>
            </span>
          </label>

          {/* خطای فرم */}
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-500/10 p-3 text-sm leading-6 text-red-500"
            >
              {error}
            </p>
          )}

          {/* دکمه ذخیره */}
          <button
            type="submit"
            disabled={saving}
            className="
              h-11 w-full rounded-xl
              bg-[var(--color-accent)]
              px-5 text-sm font-semibold text-white
              transition hover:opacity-90
              disabled:cursor-not-allowed
              disabled:opacity-50
              sm:w-auto
            "
          >
            {saving
              ? "در حال ذخیره..."
              : editingId !== null
                ? "ذخیره تغییرات"
                : "+ ایجاد دسته‌بندی"}
          </button>

        </form>
      </div>

      {/* خطای دریافت دسته‌بندی‌ها */}
      {loadError && (
        <div
          role="alert"
          className="
            flex flex-wrap items-center justify-between
            gap-3 rounded-xl border border-red-500/20
            bg-red-500/10 p-4 text-sm text-red-500
          "
        >
          <span>{loadError}</span>

          <button
            type="button"
            onClick={handleRetry}
            disabled={loading}
            className="
              rounded-lg border border-red-500/30
              px-3 py-2 transition hover:bg-red-500/10
              disabled:opacity-50
            "
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {/* فهرست دسته‌بندی‌ها */}
      <div className="card overflow-hidden">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] p-5">
          <div>
            <h2 className="font-bold text-[var(--color-text)]">
              ساختار دسته‌بندی‌ها
            </h2>

            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              برای مشاهده یا مخفی کردن زیر‌دسته‌ها از فلش کنار دسته استفاده کن.
            </p>
          </div>

          <button
            type="button"
            onClick={() => load({ showLoading: true })}
            disabled={loading}
            className="
              rounded-lg border border-[var(--color-border)]
              px-3 py-2 text-xs text-[var(--color-text-muted)]
              transition hover:bg-[var(--color-surface-2)]
              disabled:opacity-50
            "
          >
            {loading ? "در حال دریافت..." : "بروزرسانی"}
          </button>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[...Array(5)].map((_, index) => (
              <div
                key={index}
                className="
                  h-16 rounded-xl
                  bg-[var(--color-surface-2)]
                  animate-pulse
                "
              />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="py-16 text-center text-sm text-[var(--color-text-muted)]">
            {loadError
              ? "دریافت دسته‌بندی‌ها ناموفق بود."
              : "هنوز دسته‌بندی‌ای ثبت نشده است."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-[var(--color-surface-2)] text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-5 py-4 text-right font-semibold">
                    دسته‌بندی
                  </th>

                  <th className="px-5 py-4 text-right font-semibold">
                    والد
                  </th>

                  <th className="px-5 py-4 text-center font-semibold">
                    ترتیب
                  </th>

                  <th className="px-5 py-4 text-center font-semibold">
                    وضعیت
                  </th>

                  <th className="px-5 py-4 text-left font-semibold">
                    عملیات
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--color-border)]">
                <CategoryTreeRows
                  nodes={categoryTree}
                  categories={categories}
                  expandedCategoryIds={expandedCategoryIds}
                  onToggle={toggleCategory}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  saving={saving}
                  deletingId={deletingId}
                />
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
