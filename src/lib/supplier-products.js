// Explicit allowlist for supplier product views.
// Ownership and supplier-only settings are hidden; the effective product commission is visible.
export const PRODUCT_LIST_SELECT = {
  id: true,
  title: true,
  slug: true,
  image: true,

  // Supplier's own base price and customer-facing prices
  basePrice: true,
  commissionPercent: true,
  price: true,
  originalPrice: true,
  discount: true,

  stock: true,
  reservedStock: true,
  isPublished: true,

  // Product review information visible to its owner.
  reviewStatus: true,
  reviewNote: true,

  deletedAt: true,
  createdAt: true,
  updatedAt: true,

  variants: {
    where: { isActive: true, isDefault: false },
    select: { id: true },
  },

  category: {
    select: {
      id: true,
      title: true,
    },
  },

  brand: {
    select: {
      id: true,
      title: true,
    },
  },
};