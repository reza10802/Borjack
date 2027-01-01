
import { memo, useState } from "react";
import {
    ORDER_STATUS_LABELS,
    ORDER_STATUS_COLORS,
    ORDER_STATUSES,
} from "@/lib/orderStatus";

function formatToman(value) {
    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return "—";
    }

    return `${amount.toLocaleString("fa-IR")} تومان`;
}

function formatPercent(value) {
    const percent = Number(value);

    if (!Number.isFinite(percent)) {
        return "—";
    }

    return `${percent.toLocaleString("fa-IR")}%`;
}

function getQuantity(item) {
    const quantity = Number(item.quantity);

    return Number.isSafeInteger(quantity) && quantity > 0
        ? quantity
        : 0;
}

// Shared theme-aware style for interactive actions.
const THEME_BUTTON_CLASS =
    "inline-flex items-center justify-center gap-2 rounded-xl " +
    "border border-[var(--color-border)] " +
    "bg-[var(--color-surface)] " +
    "px-3.5 py-2 text-xs font-medium " +
    "text-[var(--color-text)] " +
    "transition-colors " +
    "hover:border-[var(--color-primary)] " +
    "hover:bg-[var(--color-surface-2)] " +
    "hover:text-[var(--color-primary)] " +
    "focus-visible:outline-none " +
    "focus-visible:ring-2 " +
    "focus-visible:ring-[var(--color-primary)] " +
    "focus-visible:ring-offset-2";

function hasCompleteSupplierSnapshot(item) {
    return (
        item.basePriceAtPurchase != null &&
        item.commissionPercentAtPurchase != null &&
        item.supplierDiscountPercentAtPurchase != null &&
        item.supplierDiscountAmountAtPurchase != null &&
        item.supplierPayoutAtPurchase != null &&
        item.commissionAmountAtPurchase != null
    );
}

const FULFILLMENT_STATUS_LABELS = {
    PREPARING: "در حال آماده‌سازی",
    READY_FOR_HANDOVER: "آماده تحویل",
    HANDED_TO_CARRIER: "تحویل به شرکت حمل",
    SHIPPED: "ارسال‌شده",
    DELIVERED: "تحویل‌شده",
    ISSUE: "دارای مشکل",
};

function FinancialValue({ label, value }) {
    return (
        <div className="rounded-xl border border-[var(--color-border)] p-3">
            <div className="text-xs muted mb-1">
                {label}
            </div>

            <div className="font-medium">
                {value}
            </div>
        </div>
    );
}

function SupplierFinancialDetails({ item, quantity }) {
    if (!item.supplierId) {
        return (
            <div className="mt-3 rounded-xl border border-[var(--color-border)] p-3 text-xs muted">
                این کالا متعلق به برجک است و تسویه تأمین‌کننده ندارد.
            </div>
        );
    }

    if (!hasCompleteSupplierSnapshot(item)) {
        return (
            <div className="mt-3 rounded-xl border border-[var(--color-border)] p-3 text-xs">
                <div className="font-medium mb-1">
                    اطلاعات مالی تأمین‌کننده
                </div>

                <div className="muted">
                    Snapshot مالی کامل برای این کالا در زمان خرید ثبت نشده است.
                    مبلغ تسویه و کمیسیون از قیمت فعلی محصول محاسبه نمی‌شود.
                </div>
            </div>
        );
    }

    const basePrice = Number(item.basePriceAtPurchase);
    const discountAmount = Number(item.supplierDiscountAmountAtPurchase);
    const payout = Number(item.supplierPayoutAtPurchase);
    const commissionAmount = Number(item.commissionAmountAtPurchase);
    const discountPercent = Number(
        item.supplierDiscountPercentAtPurchase
    );
    const commissionPercent = Number(
        item.commissionPercentAtPurchase
    );

    return (
        <div className="mt-3 rounded-xl border border-[var(--color-border)] p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold">
                    جزئیات مالی تأمین‌کننده
                </div>

                <div className="text-xs muted">
                    {item.supplier?.name || "تأمین‌کننده"}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <FinancialValue
                    label="قیمت پایه هر واحد"
                    value={formatToman(basePrice)}
                />

                <FinancialValue
                    label="قیمت پایه کل"
                    value={formatToman(basePrice * quantity)}
                />

                <FinancialValue
                    label="درصد تخفیف تأمین‌کننده"
                    value={formatPercent(discountPercent)}
                />

                <FinancialValue
                    label="مبلغ تخفیف هر واحد"
                    value={formatToman(discountAmount)}
                />

                <FinancialValue
                    label="مبلغ کل تخفیف تأمین‌کننده"
                    value={formatToman(discountAmount * quantity)}
                />

                <FinancialValue
                    label="مبلغ تسویه هر واحد"
                    value={formatToman(payout)}
                />

                <FinancialValue
                    label="مبلغ کل قابل پرداخت به تأمین‌کننده"
                    value={formatToman(payout * quantity)}
                />

                <FinancialValue
                    label="درصد کمیسیون برجک"
                    value={formatPercent(commissionPercent)}
                />

                <FinancialValue
                    label="مبلغ کمیسیون هر واحد"
                    value={formatToman(commissionAmount)}
                />

                <FinancialValue
                    label="مجموع کمیسیون برجک"
                    value={formatToman(commissionAmount * quantity)}
                />
            </div>
        </div>
    );
}

function AdminOrderFulfillments({ order, onUpdated }) {
    const fulfillments = Array.isArray(order.fulfillments) ? order.fulfillments : [];
    const [drafts, setDrafts] = useState({});
    const [savingId, setSavingId] = useState(null);
    const [feedback, setFeedback] = useState({});

    if (fulfillments.length === 0) return null;

    const getDraft = (fulfillment) =>
        drafts[fulfillment.id] || {
            status: fulfillment.status,
            trackingCode: fulfillment.trackingCode || "",
            reason: "",
            issueNote: fulfillment.issueNote || "",
        };

    const updateDraft = (fulfillment, patch) => {
        setDrafts((previous) => ({
            ...previous,
            [fulfillment.id]: {
                ...(previous[fulfillment.id] || {
                    status: fulfillment.status,
                    trackingCode: fulfillment.trackingCode || "",
                    reason: "",
                    issueNote: fulfillment.issueNote || "",
                }),
                ...patch,
            },
        }));
        setFeedback((previous) => ({ ...previous, [fulfillment.id]: null }));
    };

    const saveFulfillment = async (fulfillment) => {
        if (savingId) return;

        const draft = getDraft(fulfillment);
        const reason = draft.reason.trim();
        const trackingCode = draft.trackingCode.trim();
        const previousTrackingCode = fulfillment.trackingCode || "";
        const statusChanged = draft.status !== fulfillment.status;
        const trackingChanged = trackingCode !== previousTrackingCode;
        const issueNoteChanged =
            draft.status === "ISSUE" &&
            draft.issueNote.trim() !== (fulfillment.issueNote || "").trim();

        const showError = (message) => {
            setFeedback((previous) => ({
                ...previous,
                [fulfillment.id]: { type: "error", message },
            }));
        };

        if (order.paymentStatus !== "PAID") {
            showError("فقط مرسوله‌های سفارش پرداخت‌شده قابل ویرایش هستند.");
            return;
        }
        if (!reason) {
            showError("برای تغییر مدیریتی، ثبت دلیل الزامی است.");
            return;
        }
        if (!statusChanged && !trackingChanged && !issueNoteChanged) {
            showError("وضعیت، کد رهگیری یا توضیح مشکل را تغییر بده.");
            return;
        }
        if (draft.status === "SHIPPED" && !trackingCode) {
            showError("برای وضعیت ارسال‌شده، کد رهگیری الزامی است.");
            return;
        }
        if (trackingChanged && !trackingCode) {
            showError("کد رهگیری خالی قابل ثبت نیست.");
            return;
        }
        if (
            draft.status === "ISSUE" &&
            (statusChanged || issueNoteChanged) &&
            !draft.issueNote.trim()
        ) {
            showError("برای ثبت وضعیت دارای مشکل، توضیح مشکل الزامی است.");
            return;
        }

        const payload = { reason };
        if (statusChanged) payload.status = draft.status;
        if (trackingChanged) payload.trackingCode = trackingCode;
        if (draft.status === "ISSUE" && (statusChanged || issueNoteChanged)) {
            payload.issueNote = draft.issueNote.trim();
        }

        setSavingId(fulfillment.id);
        setFeedback((previous) => ({ ...previous, [fulfillment.id]: null }));

        try {
            const response = await fetch(
                `/api/admin/fulfillments/${encodeURIComponent(fulfillment.id)}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                }
            );
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                showError(data.error || "تغییر مرسوله ثبت نشد.");
                return;
            }

            setDrafts((previous) => {
                const next = { ...previous };
                delete next[fulfillment.id];
                return next;
            });
            setFeedback((previous) => ({
                ...previous,
                [fulfillment.id]: {
                    type: "success",
                    message: "تغییرات مرسوله ثبت شد.",
                },
            }));
            await onUpdated?.();
        } catch (error) {
            console.error("ADMIN FULFILLMENT UPDATE ERROR:", error);
            showError("خطا در ارتباط با سرور؛ تغییر مرسوله ثبت نشد.");
        } finally {
            setSavingId(null);
        }
    };

    return (
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="font-bold">مرسوله‌های سفارش</h3>
                    <p className="mt-1 text-xs leading-6 text-[var(--color-text-muted)]">
                        وضعیت کلی سفارش به‌صورت خودکار از وضعیت تمام مرسوله‌ها محاسبه می‌شود.
                        تغییرات مدیریتی مرسوله نیازمند ثبت دلیل است.
                    </p>
                </div>
                <span className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {order.paymentStatus === "PAID" ? "پرداخت تأیید شده" : "در انتظار پرداخت"}
                </span>
            </div>

            <div className="space-y-3">
                {fulfillments.map((fulfillment, index) => {
                    const draft = getDraft(fulfillment);
                    const message = feedback[fulfillment.id];
                    const disabled = order.paymentStatus !== "PAID" || savingId !== null;

                    return (
                        <div key={fulfillment.id} className="rounded-xl border border-[var(--color-border)] p-3 sm:p-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <div className="font-medium text-sm">
                                        مرسوله {(index + 1).toLocaleString("fa-IR")} — {fulfillment.supplier?.name || "فروشگاه برجک"}
                                    </div>
                                    <div className="mt-1 text-xs muted">
                                        وضعیت فعلی: {FULFILLMENT_STATUS_LABELS[fulfillment.status] || fulfillment.status}
                                    </div>
                                    {fulfillment.trackingCode && (
                                        <div className="mt-1 text-xs muted" dir="ltr">{fulfillment.trackingCode}</div>
                                    )}
                                </div>
                                {order.requiresPrintedInvoice && order.paymentStatus === "PAID" && (
                                    <a
                                        href={`/fulfillments/${encodeURIComponent(fulfillment.id)}/invoice`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={THEME_BUTTON_CLASS}
                                    >
                                        <span aria-hidden="true">▤</span>
                                        مشاهده و چاپ فاکتور
                                    </a>
                                )}
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                                        وضعیت مرسوله
                                    </label>
                                    <select
                                        value={draft.status}
                                        disabled={disabled}
                                        onChange={(event) => updateDraft(fulfillment, { status: event.target.value })}
                                        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {Object.entries(FULFILLMENT_STATUS_LABELS).map(([value, label]) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                                        کد رهگیری
                                    </label>
                                    <input
                                        type="text"
                                        dir="ltr"
                                        value={draft.trackingCode}
                                        disabled={disabled}
                                        onChange={(event) => updateDraft(fulfillment, { trackingCode: event.target.value })}
                                        maxLength={100}
                                        placeholder="کد رهگیری مرسوله"
                                        className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-left text-sm text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                </div>
                                {draft.status === "ISSUE" && (
                                    <div className="sm:col-span-2">
                                        <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                                            توضیح مشکل مرسوله
                                        </label>
                                        <textarea
                                            value={draft.issueNote}
                                            disabled={disabled}
                                            onChange={(event) => updateDraft(fulfillment, { issueNote: event.target.value })}
                                            maxLength={1000}
                                            rows={2}
                                            placeholder="مشکل این مرسوله را توضیح بده"
                                            className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-60"
                                        />
                                    </div>
                                )}
                                <div className="sm:col-span-2">
                                    <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-muted)]">
                                        دلیل تغییر مدیریتی (اجباری)
                                    </label>
                                    <textarea
                                        value={draft.reason}
                                        disabled={disabled}
                                        onChange={(event) => updateDraft(fulfillment, { reason: event.target.value })}
                                        maxLength={500}
                                        rows={2}
                                        placeholder="مثلاً اصلاح کد رهگیری طبق رسید شرکت حمل"
                                        className="w-full resize-y rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-60"
                                    />
                                </div>
                            </div>

                            {message && (
                                <p
                                    role={message.type === "error" ? "alert" : "status"}
                                    className={`mt-3 rounded-lg px-3 py-2 text-xs leading-5 ${
                                        message.type === "error"
                                            ? "bg-red-500/10 text-red-600 dark:text-red-400"
                                            : "bg-green-500/10 text-green-700 dark:text-green-400"
                                    }`}
                                >
                                    {message.message}
                                </p>
                            )}
                            <div className="mt-3 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => saveFulfillment(fulfillment)}
                                    disabled={disabled}
                                    className={`${THEME_BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-50`}
                                >
                                    {savingId === fulfillment.id ? "در حال ثبت..." : "ثبت تغییرات مرسوله"}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function OrderRow({
    order,
    expanded,
    setExpanded,
    updating,
    setConfirmOpen,
    setSelectedOrder,
    setNextStatus,
    onFulfillmentUpdated,
}) {
    return (
        <>
            <tr
                className="transition-colors"
                style={{
                    color: "var(--color-text)",
                }}
                onMouseEnter={(e) => {
                    e.currentTarget.style.background =
                        "var(--color-surface-2)";
                }}
                onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                }}
            >
                <td className="px-5 py-4 muted">
                    #{order.id}
                </td>

                <td className="px-5 py-4 font-medium text-[var(--color-text)]">
                    {order.user?.name || "—"}
                </td>

                <td className="px-4 py-3">
                    {formatToman(order.total || 0)}
                </td>

                <td className="px-5 py-4">
                    {order.paymentStatus === "PENDING" ? (
                        <span className="px-3 py-1 rounded-xl text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-400">
                            در انتظار پرداخت
                        </span>
                    ) : Array.isArray(order.fulfillments) && order.fulfillments.length > 0 ? (
                        <div className="flex flex-col items-start gap-1">
                            <span className={`rounded-xl px-3 py-2 text-xs font-medium ${ORDER_STATUS_COLORS[order.status] ?? "bg-[var(--color-surface)] text-[var(--color-text)]"}`}>
                                {ORDER_STATUS_LABELS[order.status] || order.status}
                            </span>
                            <span className="text-[10px] leading-4 text-[var(--color-text-muted)]">
                                وضعیت از مرسوله‌ها مدیریت می‌شود
                            </span>
                        </div>
                    ) : (
                        <select
                            value={order.status}
                            onChange={(e) => {
                                setSelectedOrder(order.id);
                                setNextStatus(e.target.value);
                                setConfirmOpen(true);
                            }}
                            disabled={updating === order.id}
                            className={`rounded-xl px-3 py-2 text-xs font-medium border border-[var(--color-border)] cursor-pointer transition ${
                                ORDER_STATUS_COLORS[order.status] ??
                                "bg-[var(--color-surface)] text-[var(--color-text)]"
                            }`}
                        >
                            {ORDER_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                    {ORDER_STATUS_LABELS[status]}
                                </option>
                            ))}
                        </select>
                    )}
                </td>

                <td className="px-5 py-4 muted">
                    {new Date(order.createdAt).toLocaleDateString("fa-IR")}
                </td>

                <td className="px-4 py-3">
                    <button
                        type="button"
                        onClick={() =>
                            setExpanded(
                                expanded === order.id ? null : order.id
                            )
                        }
                        aria-expanded={expanded === order.id}
                        className={THEME_BUTTON_CLASS}
                    >
                        {expanded === order.id ? "بستن" : "مشاهده"}
                    </button>
                </td>
            </tr>

            {expanded === order.id && (
                <tr>
                    <td colSpan={6} className="px-5 pb-5">
                        <div
                            className="rounded-2xl p-4 text-sm space-y-4 border"
                            style={{
                                background: "var(--color-surface-2)",
                                borderColor: "var(--color-border)",
                                color: "var(--color-text)",
                            }}
                        >
                            {order.items?.length ? (
                                order.items.map((item) => {
                                    const quantity = getQuantity(item);

                                    const customerTotal =
                                        Number(item.price || 0) * quantity;

                                    return (
                                        <div
                                            key={
                                                item.id ??
                                                `${order.id}-${item.productId}`
                                            }
                                            className="border-b last:border-b-0 border-[var(--color-border)] pb-4 last:pb-0"
                                        >
                                            <div className="flex flex-wrap justify-between gap-3">
                                                <div>
                                                    <div className="font-medium">
                                                        {item.product?.title || "محصول"}
                                                    </div>
                                                    {item.variantOptionsAtPurchase &&
                                                        Object.keys(item.variantOptionsAtPurchase).length > 0 && (
                                                            <div className="mt-1 text-xs muted">
                                                                {Object.entries(item.variantOptionsAtPurchase)
                                                                    .map(([name, value]) => name + ": " + value)
                                                                    .join(" / ")}
                                                            </div>
                                                        )}
                                                    {item.variantSkuAtPurchase && (
                                                        <div className="mt-1 text-[10px] text-[var(--color-text-muted)]" dir="ltr">
                                                            SKU: {item.variantSkuAtPurchase}
                                                        </div>
                                                    )}

                                                    <div className="text-xs muted mt-1">
                                                        تعداد:{" "}
                                                        {quantity.toLocaleString("fa-IR")}
                                                        {" · "}
                                                        قیمت هر واحد:{" "}
                                                        {formatToman(item.price)}
                                                    </div>
                                                </div>

                                                <div className="font-semibold">
                                                    {formatToman(customerTotal)}
                                                </div>
                                            </div>

                                            <SupplierFinancialDetails
                                                item={item}
                                                quantity={quantity}
                                            />
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="muted">
                                    آیتمی برای این سفارش ثبت نشده
                                </div>
                            )}

                            <AdminOrderFulfillments
                                order={order}
                                onUpdated={onFulfillmentUpdated}
                            />
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
}

export default memo(OrderRow);
