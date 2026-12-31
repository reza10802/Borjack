"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";

import ProductCard from "@/components/ProductCard";
import BackButton from "@/components/BackButton";
import Select from "@/components/ui/Select";
import Pagination from "@/components/pagination";

const sortOptions = [
    { value: "default", label: "پیش‌فرض" },
    { value: "price-asc", label: "ارزان‌ترین" },
    { value: "price-desc", label: "گران‌ترین" },
    { value: "rating", label: "بهترین امتیاز" },
    { value: "discount", label: "بیشترین تخفیف" },
];

const priceOptions = [
    { value: "all", label: "همه قیمت‌ها" },
    { value: "0-5000000", label: "زیر ۵ میلیون" },
    { value: "5000000-20000000", label: "۵ تا ۲۰ میلیون" },
    { value: "20000000-50000000", label: "۲۰ تا ۵۰ میلیون" },
    { value: "50000000-150000000", label: "بالای ۵۰ میلیون" },
];

const initialPagination = {
    total: 0,
    currentPage: 1,
    totalPages: 1,
    limit: 20,
};

// تبدیل آرایه تخت دسته‌بندی‌ها به گزینه‌های مرتب و سلسله‌مراتبی.
// مقدار هر گزینه همچنان title است تا با قرارداد فعلی /api/products سازگار بماند.
function buildCategoryOptions(categories) {
    if (!Array.isArray(categories) || categories.length === 0) {
        return [{ value: "همه", label: "همه" }];
    }

    const nodes = new Map(
        categories.map((category) => [
            category.id,
            { ...category, children: [] },
        ])
    );

    const roots = [];

    for (const category of categories) {
        const node = nodes.get(category.id);
        const parent = category.parentId
            ? nodes.get(category.parentId)
            : null;

        if (parent && parent.id !== node.id) {
            parent.children.push(node);
        } else {
            roots.push(node);
        }
    }

    const sortTree = (items) => {
        items.sort((a, b) => {
            const orderDifference =
                (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

            return orderDifference || a.title.localeCompare(b.title, "fa");
        });

        for (const item of items) {
            sortTree(item.children);
        }
    };

    sortTree(roots);

    const options = [{ value: "همه", label: "همه" }];
    const visited = new Set();

    const addOptions = (items, depth = 0, parentPath = []) => {
        for (const category of items) {
            // محافظت در برابر داده‌های دارای چرخه یا رابطه تکراری
            if (visited.has(category.id)) continue;
            visited.add(category.id);

            const currentPath = [...parentPath, category.title];
            const indentation = depth > 0 ? `${"　".repeat(depth)}↳ ` : "";

            options.push({
                value: category.title,
                label: `${indentation}${category.title}`,
                // برای استفاده‌های بعدی و جست‌وجوی راحت‌تر مسیر والد نیز نگه داشته می‌شود.
                searchLabel: currentPath.join(" / "),
            });

            addOptions(category.children, depth + 1, currentPath);
        }
    };

    addOptions(roots);

    // دسته‌های یتیم یا داده‌های غیرمنتظره را نیز از دست نده.
    for (const category of categories) {
        if (!visited.has(category.id)) {
            const node = nodes.get(category.id);
            visited.add(category.id);
            options.push({
                value: node.title,
                label: node.title,
                searchLabel: node.title,
            });
        }
    }

    return options;
}

function SearchContentState({
    initialQuery,
    initialCategory,
    initialBrand,
    initialTag,
    initialAudience,
}) {
    // Search and filters
    const [query, setQuery] = useState(initialQuery);

    const [selectedCategory, setSelectedCategory] = useState(
        initialCategory || "همه"
    );

    const [selectedBrand, setSelectedBrand] = useState(
        initialBrand || "همه"
    );

    const [selectedTag, setSelectedTag] = useState(
        initialTag || "همه"
    );

    const [selectedAudience, setSelectedAudience] = useState(
        initialAudience || "همه"
    );

    // Filter options
    const [tags, setTags] = useState([]);
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);

    // Additional filters
    const [sort, setSort] = useState("default");
    const [priceFilter, setPriceFilter] = useState("all");
    const [onlyDiscount, setOnlyDiscount] = useState(false);
    const [onlyInStock, setOnlyInStock] = useState(false);
    const [showFilters, setShowFilters] = useState(false);

    // Pagination
    const [page, setPage] = useState(1);

    // Product request result
    const [result, setResult] = useState({
        requestKey: null,
        products: [],
        pagination: initialPagination,
    });

    const fromCategory = Boolean(initialCategory);

    // Build hierarchical category select options.
    const categoryOptions = useMemo(
        () => buildCategoryOptions(categories),
        [categories]
    );

    // Load filter options
    useEffect(() => {
        const controller = new AbortController();

        async function loadFilters() {
            try {
                const [categoryResponse, brandResponse, tagResponse] =
                    await Promise.all([
                        fetch("/api/categories", {
                            signal: controller.signal,
                        }),
                        fetch("/api/brands", {
                            signal: controller.signal,
                        }),
                        fetch("/api/tags", {
                            signal: controller.signal,
                        }),
                    ]);

                const [categoryData, brandData, tagData] =
                    await Promise.all([
                        categoryResponse.ok
                            ? categoryResponse.json()
                            : Promise.resolve([]),
                        brandResponse.ok
                            ? brandResponse.json()
                            : Promise.resolve({ brands: [] }),
                        tagResponse.ok
                            ? tagResponse.json()
                            : Promise.resolve({ tags: [] }),
                    ]);

                if (controller.signal.aborted) return;

                // API دسته‌بندی، آرایه تخت شامل parentId و sortOrder برمی‌گرداند.
                setCategories(
                    Array.isArray(categoryData) ? categoryData : []
                );

                setBrands(
                    Array.isArray(brandData?.brands)
                        ? brandData.brands.map((item) => item.title)
                        : []
                );

                setTags(
                    Array.isArray(tagData?.tags)
                        ? tagData.tags.map((item) => item.title)
                        : []
                );
            } catch (error) {
                if (error.name === "AbortError") return;

                console.error("Could not load search filters:", error);

                setCategories([]);
                setBrands([]);
                setTags([]);
            }
        }

        loadFilters();

        return () => controller.abort();
    }, []);

    // Build API query
    const apiQuery = useMemo(() => {
        const params = new URLSearchParams();

        if (query.trim()) {
            params.set("search", query.trim());
        }

        if (selectedCategory !== "همه") {
            // فعلاً عنوان دسته حفظ شده تا با API فعلی محصولات سازگار باشد.
            params.set("category", selectedCategory);
        }

        if (selectedBrand !== "همه") {
            params.set("brand", selectedBrand);
        }

        if (selectedTag !== "همه") {
            params.set("tag", selectedTag);
        }

        if (selectedAudience !== "همه") {
            params.set("audience", selectedAudience);
        }

        if (sort !== "default") {
            params.set("sort", sort);
        }

        if (priceFilter !== "all") {
            const [min, max] = priceFilter.split("-");
            params.set("minPrice", min);
            params.set("maxPrice", max);
        }

        if (onlyDiscount) {
            params.set("discount", "true");
        }

        if (onlyInStock) {
            params.set("inStock", "true");
        }

        params.set("page", String(page));
        params.set("limit", "20");

        return params.toString();
    }, [
        query,
        selectedCategory,
        selectedBrand,
        selectedTag,
        selectedAudience,
        sort,
        priceFilter,
        onlyDiscount,
        onlyInStock,
        page,
    ]);

    // Derive loading and results from the current request
    const isCurrentResult = result.requestKey === apiQuery;

    const products = isCurrentResult ? result.products : [];

    const pagination = isCurrentResult
        ? result.pagination
        : {
              ...initialPagination,
              currentPage: page,
          };

    const loading = !isCurrentResult;

    // Fetch matching products
    useEffect(() => {
        let active = true;
        const controller = new AbortController();
        const delay = query.trim() ? 350 : 0;

        const timer = setTimeout(async () => {
            try {
                const response = await fetch(`/api/products?${apiQuery}`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(
                        `Product request failed: ${response.status}`
                    );
                }

                const data = await response.json();
                if (!active) return;

                setResult({
                    requestKey: apiQuery,
                    products: Array.isArray(data.products)
                        ? data.products
                        : [],
                    pagination: data.pagination || initialPagination,
                });
            } catch (error) {
                if (!active || error.name === "AbortError") return;

                console.error("Could not load products:", error);

                setResult({
                    requestKey: apiQuery,
                    products: [],
                    pagination: initialPagination,
                });
            }
        }, delay);

        return () => {
            active = false;
            clearTimeout(timer);
            controller.abort();
        };
    }, [apiQuery, query]);

    // Reset filters
    const resetFilters = () => {
        setSelectedCategory("همه");
        setSelectedBrand("همه");
        setSelectedTag("همه");
        setSelectedAudience("همه");
        setPriceFilter("all");
        setOnlyDiscount(false);
        setOnlyInStock(false);
        setSort("default");
        setPage(1);
    };

    // Update a filter and return to the first page
    const updateFilter = (setter) => (value) => {
        setter(value);
        setPage(1);
    };

    // Filter panel
    const renderFilterPanel = (scope) => (
        <div className="flex flex-col gap-5">
            <div>
                <label className="mb-2 block text-xs font-bold text-[var(--color-text-muted)]">
                    دسته‌بندی
                </label>

                <Select
                    value={selectedCategory}
                    instanceId={`${scope}-category-select`}
                    onChange={updateFilter(setSelectedCategory)}
                    options={categoryOptions}
                />
            </div>

            <div>
                <label className="mb-2 block text-xs font-bold text-[var(--color-text-muted)]">
                    مناسب برای
                </label>
                <Select
                    value={selectedAudience}
                    instanceId={`${scope}-audience-select`}
                    onChange={updateFilter(setSelectedAudience)}
                    options={[
                        { value: "همه", label: "همه" },
                        { value: "MEN", label: "مردانه" },
                        { value: "WOMEN", label: "زنانه" },
                        { value: "SHARED", label: "مشترک" },
                    ]}
                />
            </div>

            <div>
                <label className="mb-2 block text-xs font-bold text-[var(--color-text-muted)]">
                    برند
                </label>

                <Select
                    value={selectedBrand}
                    instanceId={`${scope}-brand-select`}
                    onChange={updateFilter(setSelectedBrand)}
                    options={[
                        { value: "همه", label: "همه" },
                        ...brands.map((brand) => ({
                            value: brand,
                            label: brand,
                        })),
                    ]}
                />
            </div>

            <div>
                <label className="mb-2 block text-xs font-bold text-[var(--color-text-muted)]">
                    تگ
                </label>

                <Select
                    value={selectedTag}
                    instanceId={`${scope}-tag-select`}
                    onChange={updateFilter(setSelectedTag)}
                    options={[
                        { value: "همه", label: "همه" },
                        ...tags.map((tag) => ({
                            value: tag,
                            label: tag,
                        })),
                    ]}
                />
            </div>

            <div>
                <label className="mb-2 block text-xs font-bold text-[var(--color-text-muted)]">
                    محدوده قیمت
                </label>

                <Select
                    value={priceFilter}
                    instanceId={`${scope}-price-select`}
                    onChange={updateFilter(setPriceFilter)}
                    options={priceOptions}
                />
            </div>

            <div className="flex flex-col gap-3">
                <button
                    type="button"
                    onClick={() => {
                        setOnlyDiscount((current) => !current);
                        setPage(1);
                    }}
                    aria-pressed={onlyDiscount}
                    className="flex items-center gap-2.5 text-right text-sm text-[var(--color-text)]"
                >
                    <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            onlyDiscount
                                ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
                                : "border-[var(--color-border)] bg-[var(--color-surface)]"
                        }`}
                    >
                        {onlyDiscount && (
                            <svg
                                className="h-3 w-3 text-white"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={3}
                                    d="m5 13 4 4L19 7"
                                />
                            </svg>
                        )}
                    </span>
                    فقط تخفیف‌دار
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setOnlyInStock((current) => !current);
                        setPage(1);
                    }}
                    aria-pressed={onlyInStock}
                    className="flex items-center gap-2.5 text-right text-sm text-[var(--color-text)]"
                >
                    <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            onlyInStock
                                ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
                                : "border-[var(--color-border)] bg-[var(--color-surface)]"
                        }`}
                    >
                        {onlyInStock && (
                            <svg
                                className="h-3 w-3 text-white"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={3}
                                    d="m5 13 4 4L19 7"
                                />
                            </svg>
                        )}
                    </span>
                    فقط موجود
                </button>
            </div>

            <button
                type="button"
                onClick={resetFilters}
                className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-2 text-sm text-[var(--color-text)] transition hover:border-[var(--color-accent)]"
            >
                پاک کردن فیلترها
            </button>
        </div>
    );

    const activeFilters = [
        selectedCategory !== "همه" ? selectedCategory : null,
        selectedBrand !== "همه" ? selectedBrand : null,
        selectedTag !== "همه" ? selectedTag : null,
        selectedAudience !== "همه"
            ? ({ MEN: "مردانه", WOMEN: "زنانه", SHARED: "مشترک" }[selectedAudience] || selectedAudience)
            : null,
        priceFilter !== "all"
            ? priceOptions.find((option) => option.value === priceFilter)?.label
            : null,
        onlyDiscount ? "تخفیف‌دار" : null,
        onlyInStock ? "موجود" : null,
    ].filter(Boolean);

    return (
        <div className="container-page py-6 sm:py-10" dir="rtl">
            {fromCategory && <BackButton />}

            <div className="mb-6 sm:mb-8">
                <h1 className="section-title">جستجوی محصولات</h1>
                <p className="muted mt-2 text-sm">
                    محصول مورد نظر خود را پیدا کنید
                </p>
            </div>

            {/* Search field */}
            <div className="relative mb-6">
                <label htmlFor="product-search" className="sr-only">
                    جستجو در محصولات
                </label>

                <input
                    id="product-search"
                    type="search"
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setPage(1);
                    }}
                    placeholder="جستجو در محصولات..."
                    className="search-input-custom-clear w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] py-3.5 pr-12 pl-10 text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] sm:py-4"
                />

                <svg
                    className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-text-muted)]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M21 21l-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0z"
                    />
                </svg>

                {query && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery("");
                            setPage(1);
                        }}
                        aria-label="پاک کردن عبارت جستجو"
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] transition hover:text-[var(--color-text)]"
                    >
                        ✕
                    </button>
                )}
            </div>

            <div className="flex min-w-0 flex-col gap-6 lg:flex-row">
                {/* Desktop filter sidebar */}
                <aside className="hidden w-56 shrink-0 lg:block">
                    <div className="card sticky top-24 p-5 xl:p-6">
                        {renderFilterPanel("desktop")}
                    </div>
                </aside>

                <div className="min-w-0 flex-1">
                    {/* Results count and controls */}
                    <div className="mb-5 space-y-3">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <span className="muted shrink-0 text-sm">
                                {loading
                                    ? "در حال جستجو..."
                                    : `${pagination.total ?? products.length} محصول`}
                            </span>

                            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowFilters((current) => !current)
                                    }
                                    aria-expanded={showFilters}
                                    className="flex min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] transition hover:border-[var(--color-accent)] lg:hidden"
                                >
                                    <svg
                                        className="h-4 w-4 shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        aria-hidden="true"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M3 4h18M7 8h10M11 12h4"
                                        />
                                    </svg>
                                    {showFilters ? "بستن فیلتر" : "فیلتر"}
                                </button>

                                <div className="min-w-0 w-full sm:w-44">
                                    <Select
                                        value={sort}
                                        instanceId="sort-select"
                                        onChange={(value) => {
                                            setSort(value);
                                            setPage(1);
                                        }}
                                        options={sortOptions}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Mobile filter panel */}
                        {showFilters && (
                            <div className="card p-4 sm:p-6 lg:hidden">
                                {renderFilterPanel("mobile")}
                            </div>
                        )}

                        {/* Active filter chips */}
                        {activeFilters.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {activeFilters.map((filter, index) => (
                                    <span
                                        key={`${filter}-${index}`}
                                        className="rounded-full bg-[var(--color-surface-2)] px-3 py-1.5 text-xs text-[var(--color-text)]"
                                    >
                                        {filter}
                                    </span>
                                ))}

                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="px-1 py-1.5 text-xs text-[var(--color-text-muted)] underline underline-offset-2 transition hover:text-[var(--color-accent)]"
                                >
                                    پاک کردن فیلترها
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Product results */}
                    {loading ? (
                        <div className="py-20 text-center text-sm text-[var(--color-text-muted)]">
                            در حال بارگذاری...
                        </div>
                    ) : products.length === 0 ? (
                        <div className="card px-4 py-16 text-center sm:py-20">
                            <p className="mb-3 text-4xl" aria-hidden="true">
                                🔍
                            </p>
                            <p className="muted text-sm">
                                محصولی با این مشخصات پیدا نشد
                            </p>
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="mt-5 text-sm font-medium text-[var(--color-accent)] transition hover:opacity-80"
                            >
                                پاک کردن فیلترها
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:gap-6 xl:grid-cols-4 2xl:grid-cols-5">
                            {products.map((product, index) => (
                                <ProductCard
                                    key={product.id}
                                    product={product}
                                    variant="search"
                                    eager={index === 0}
                                />
                            ))}
                        </div>
                    )}

                    <Pagination
                        currentPage={pagination.currentPage || page}
                        totalPages={pagination.totalPages || 1}
                        onPageChange={setPage}
                    />
                </div>
            </div>
        </div>
    );
}

// Read URL parameters outside the stateful search component.
// A changed query string remounts the component with the new initial values.
function SearchContent() {
    const searchParams = useSearchParams();
    const paramsKey = searchParams.toString();

    return (
        <SearchContentState
            key={paramsKey}
            initialQuery={searchParams.get("q") || ""}
            initialCategory={searchParams.get("category") || ""}
            initialBrand={searchParams.get("brand") || ""}
            initialTag={searchParams.get("tag") || ""}
            initialAudience={searchParams.get("audience") || ""}
        />
    );
}

export default function SearchPage() {
    return (
        <Suspense fallback={null}>
            <SearchContent />
        </Suspense>
    );
}
