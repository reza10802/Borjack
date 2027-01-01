import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";

export default function useAdminOrders() {
  const [orders, setOrders] = useState([]);
  const [page, setPageState] = useState(1);
  const [pagination, setPagination] = useState(null);

  const [statusFilter, setStatusFilterState] = useState("");
  const [paymentFilter, setPaymentFilterState] = useState("");

  const [search, setSearchState] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [error, setError] = useState("");

  const controllerRef = useRef(null);

  // Debounce search input.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search === debouncedSearch) return;

      setLoading(true);
      setError("");
      setPageState(1);
      setDebouncedSearch(search);
    }, 500);

    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const load = useCallback(async () => {
    controllerRef.current?.abort();

    const currentController = new AbortController();

    controllerRef.current = currentController;

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
      });

      if (statusFilter) {
        params.append("status", statusFilter);
      }

      if (paymentFilter) {
        params.append("paymentStatus", paymentFilter);
      }

      if (debouncedSearch) {
        params.append("search", debouncedSearch);
      }

      const res = await fetch(
        `/api/admin/orders?${params}`,
        {
          signal: currentController.signal,
          cache: "no-store",
        }
      );

      const data = await res.json();

      if (currentController.signal.aborted) return;

      setError("");

      if (!res.ok) {
        setError(
          data.error || "خطا در دریافت سفارشات"
        );

        setOrders([]);
        setPagination(null);
        return;
      }

      setOrders(
        Array.isArray(data.orders)
          ? data.orders
          : []
      );

      setPagination(data.pagination ?? null);
    } catch (err) {
      if (
        err.name === "AbortError" ||
        currentController.signal.aborted
      ) {
        return;
      }

      setError("خطا در ارتباط با سرور");
      setOrders([]);
      setPagination(null);
    } finally {
      if (!currentController.signal.aborted) {
        setLoading(false);
      }
    }
  }, [
    page,
    statusFilter,
    paymentFilter,
    debouncedSearch,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controllerRef.current?.abort();
    };
  }, [load]);

  // Public setters also update the loading state from user interactions.
  const setPage = (nextPage) => {
    setLoading(true);
    setError("");

    setPageState(nextPage);
  };

  const setStatusFilter = (value) => {
    setLoading(true);
    setError("");
    setPageState(1);

    setStatusFilterState(value);
  };

  const setPaymentFilter = (value) => {
    setLoading(true);
    setError("");
    setPageState(1);

    setPaymentFilterState(value);
  };

  const setSearch = (value) => {
    setSearchState(value);
  };

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    await load();
  }, [load]);

  const updateStatus = async (orderId, status) => {
    setUpdating(orderId);
    setError("");

    try {
      const res = await fetch(
        `/api/admin/orders/${orderId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(
          data.error || "خطا در تغییر وضعیت سفارش"
        );
        return;
      }

      setLoading(true);
      await load();
    } catch (err) {
      console.error("Update Order Error:", err);
      setError("خطا در ارتباط با سرور");
    } finally {
      setUpdating(null);
    }
  };

  return {
    orders,
    loading,
    error,

    page,
    setPage,
    pagination,

    search,
    setSearch,

    statusFilter,
    setStatusFilter,

    paymentFilter,
    setPaymentFilter,

    updating,
    updateStatus,
    refresh,
  };
}