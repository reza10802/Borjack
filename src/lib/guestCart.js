"use client";

const STORAGE_KEY = "guest_cart";

export function getGuestCart() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function getVariantIdentity(productId, variantId) {
  return String(variantId ?? "product-" + productId);
}

export function addToGuestCart(product, variant, quantity = 1, maxQuantity = 20) {
  const items = getGuestCart();
  const variantId =
    variant?.id ?? product.variants?.find((item) => item.isDefault)?.id ?? null;
  const identity = getVariantIdentity(product.id, variantId);
  const existingIndex = items.findIndex((item) =>
    getVariantIdentity(item.productId, item.variantId) === identity ||
    (item.variantId == null && variant?.isDefault && item.productId === product.id)
  );

  const variantSnapshot = variant
    ? {
        id: variant.id,
        sku: variant.sku || null,
        options: variant.options || {},
        image: variant.image || null,
        price: Number(variant.price),
        originalPrice: Number(variant.originalPrice),
        discount: Number(variant.discount || 0),
        stock: Number(variant.stock || 0),
        availableStock: Number(variant.availableStock || 0),
        isDefault: Boolean(variant.isDefault),
      }
    : null;

  if (existingIndex > -1) {
    items[existingIndex] = {
      ...items[existingIndex],
      variantId,
      variant: variantSnapshot || items[existingIndex].variant || null,
      quantity: Math.min(
        Number(items[existingIndex].quantity || 0) + quantity,
        maxQuantity
      ),
    };
  } else {
    items.push({
      productId: product.id,
      variantId,
      quantity: Math.min(quantity, maxQuantity),
      variant: variantSnapshot,
      product: {
        id: product.id,
        slug: product.slug,
        title: product.title,
        price: product.price,
        image: product.image,
        images: product.image ? [{ url: product.image }] : [],
      },
    });
  }

  saveGuestCart(items);
  return items;
}

function matchesCartIdentity(item, identity) {
  return (item.variantId ?? item.productId) === identity;
}

export function updateGuestCartQuantity(variantId, quantity, maxQuantity = 20) {
  let items = getGuestCart();

  if (quantity < 1) {
    items = items.filter((item) => !matchesCartIdentity(item, variantId));
  } else {
    items = items.map((item) =>
      matchesCartIdentity(item, variantId)
        ? { ...item, quantity: Math.min(quantity, maxQuantity) }
        : item
    );
  }

  saveGuestCart(items);
  return items;
}

export function removeFromGuestCart(variantId) {
  const items = getGuestCart().filter((item) => !matchesCartIdentity(item, variantId));
  saveGuestCart(items);
  return items;
}

export function clearGuestCart() {
  saveGuestCart([]);
  return [];
}
