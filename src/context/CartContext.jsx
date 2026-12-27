"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";

import { useAuth } from "@/context/AuthContext";

import {
  getGuestCart,
  addToGuestCart,
  updateGuestCartQuantity,
  removeFromGuestCart,
  clearGuestCart,
} from "@/lib/guestCart";

const CartContext = createContext();
const MAX_QUANTITY_PER_ITEM = 20;

function normalizeGuestItems(items) {
  if (!Array.isArray(items)) return [];

  return items.map((item) => ({
    id: "guest-" + (item.variantId ?? item.productId),
    productId: item.productId,
    variantId: item.variantId ?? null,
    quantity: item.quantity,
    product: item.product,
    variant: item.variant || null,
  }));
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const hasMerged = useRef(false);

  const refreshCart = useCallback(async () => {
    if (user) {
      try {
        const res = await fetch("/api/cart", {
          cache: "no-store",
        });

        if (!res.ok) {
          setCartItems([]);
          return;
        }

        const data = await res.json();

        setCartItems(
          Array.isArray(data) ? data : []
        );
      } catch {
        setCartItems([]);
      } finally {
        setLoading(false);
      }

      return;
    }

    try {
      // Read guest storage asynchronously so the effect does not
      // synchronously trigger a cascading React render.
      const guestItems = await Promise.resolve().then(
        () => getGuestCart()
      );

      setCartItems(normalizeGuestItems(guestItems));
    } catch (error) {
      console.error("Guest cart read error:", error);
      setCartItems([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const mergeGuestCart = useCallback(async () => {
    const guestItems = getGuestCart();

    if (!Array.isArray(guestItems) || guestItems.length === 0) {
      return true;
    }

    try {
      const res = await fetch("/api/cart/merge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: guestItems.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
            quantity: item.quantity,
          })),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        throw new Error(
          data.error || "Guest cart merge failed"
        );
      }

      clearGuestCart();
      return true;
    } catch (error) {
      console.error("Cart merge error:", error);
      return false;
    }
  }, []);

  // Initial cart synchronization after authentication is resolved.
  useEffect(() => {
    if (authLoading) return;

    let active = true;

    const synchronizeCart = async () => {
      if (user) {
        if (!hasMerged.current) {
          hasMerged.current = true;
          await mergeGuestCart();
        }
      } else {
        hasMerged.current = false;
      }

      if (active) {
        await refreshCart();
      }
    };

    void synchronizeCart();

    return () => {
      active = false;
    };
  }, [
    authLoading,
    user,
    mergeGuestCart,
    refreshCart,
  ]);

  // Listen for cart changes made by other components.
  useEffect(() => {
    const handleCartUpdated = () => {
      void refreshCart();
    };

    window.addEventListener(
      "cart-updated",
      handleCartUpdated
    );

    return () => {
      window.removeEventListener(
        "cart-updated",
        handleCartUpdated
      );
    };
  }, [refreshCart]);

  const addToCart = async (product, quantity = 1, variant = null) => {
    if (user) {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productId: product.id,
          variantId: variant?.id ?? product.variants?.find((item) => item.isDefault)?.id,
          quantity,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        throw new Error(
          data.error || "خطا در افزودن به سبد"
        );
      }

      await refreshCart();
    } else {
      const items = addToGuestCart(
        product,
        variant,
        quantity,
        MAX_QUANTITY_PER_ITEM
      );

      setCartItems(normalizeGuestItems(items));
    }

    window.dispatchEvent(new Event("cart-updated"));
  };

  const updateQuantity = async (variantId, quantity) => {
    if (quantity < 1) {
      return removeItem(variantId);
    }

    if (user) {
      const res = await fetch("/api/cart/" + variantId, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ quantity }),
      });

      if (!res.ok) return;

      await refreshCart();
    } else {
      const items = updateGuestCartQuantity(
        variantId,
        quantity,
        MAX_QUANTITY_PER_ITEM
      );

      setCartItems(normalizeGuestItems(items));
    }
  };

  const removeItem = async (variantId) => {
    if (user) {
      const res = await fetch("/api/cart/" + variantId, {
        method: "DELETE",
      });

      if (!res.ok) return;

      await refreshCart();
    } else {
      const items = removeFromGuestCart(variantId);

      setCartItems(normalizeGuestItems(items));
    }
  };

  const clearCart = async () => {
    if (user) {
      const res = await fetch("/api/cart", {
        method: "DELETE",
      });

      if (!res.ok) return;

      await refreshCart();
    } else {
      clearGuestCart();
      setCartItems([]);
    }
  };

  const cartCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        loading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error(
      "useCart must be used inside CartProvider"
    );
  }

  return context;
}