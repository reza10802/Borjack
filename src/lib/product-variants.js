import { calculateProductPricing, PricingError } from "@/lib/pricing";

const MAX_VARIANTS = 300;
const MAX_OPTIONS = 5;
const MAX_VALUES_PER_OPTION = 40;
const MAX_STOCK = 1_000_000;
const MAX_DB_INT = 2_147_483_647;

export class ProductVariantInputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "ProductVariantInputError";
    this.status = status;
  }
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}
function calculateVariantPricing(
  basePrice,
  discount,
  label = "این تنوع",
  commissionPercentOverride = null,
  commissionTiers = undefined
) {
  try {
    return calculateProductPricing({
      basePrice,
      discount,
      commissionPercentOverride,
      commissionTiers,
    });
  } catch (error) {
    if (error instanceof PricingError) {
      throw new ProductVariantInputError(label + ": " + error.message);
    }
    throw error;
  }
}

function makeOptionKey(options) {
  const entries = Object.entries(options).sort(([a], [b]) =>
    a.localeCompare(b, "en")
  );
  return entries.length
    ? JSON.stringify(entries)
    : "__DEFAULT__";
}

/**
 * Validate the complete variant editor payload and calculate every price on the server.
 * Shape:
 * { enabled, options:[{name,values:[]}], items:[{options,sku,basePrice,discount,stock,image}] }
 */
export function normalizeVariantPayload(
  input,
  fallback = {},
  allowedAttributes = null,
  commissionPercentOverride = null,
  commissionTiers = undefined
) {
  if (input === undefined) return null;

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ProductVariantInputError("ساختار تنوع‌های محصول معتبر نیست.");
  }

  if (input.enabled !== true) {
    const basePrice =
      Number.isSafeInteger(fallback.basePrice) && fallback.basePrice > 0
        ? fallback.basePrice
        : null;
    const discount = Number.isSafeInteger(fallback.discount)
      ? fallback.discount
      : 0;

    if (basePrice !== null) {
      const pricing = calculateVariantPricing(
        basePrice,
        discount,
        "قیمت محصول",
        commissionPercentOverride,
        commissionTiers
      );
      return [{
        optionKey: "__DEFAULT__",
        options: {},
        sku: null,
        image: null,
        basePrice: pricing.basePrice,
        commissionPercent: pricing.commissionPercent,
        price: pricing.price,
        originalPrice: pricing.originalPrice,
        discount: pricing.discount,
        stock: Number.isSafeInteger(fallback.stock) ? fallback.stock : 0,
        isDefault: true,
      }];
    }

    const price = Number(fallback.price);
    const originalPrice = Number(fallback.originalPrice);
    const stock = Number(fallback.stock ?? 0);
    if (
      !Number.isSafeInteger(price) || price <= 0 ||
      !Number.isSafeInteger(originalPrice) || originalPrice <= 0 || originalPrice > MAX_DB_INT ||
      !Number.isSafeInteger(stock) || stock < 0 || stock > MAX_STOCK ||
      !Number.isSafeInteger(discount) || discount < 0 || discount > 99
    ) {
      throw new ProductVariantInputError(
        "برای محصول قدیمی، قیمت و موجودی معتبر لازم است."
      );
    }

    return [{
      optionKey: "__DEFAULT__",
      options: {},
      sku: null,
      image: null,
      basePrice: null,
      commissionPercent: Number.isSafeInteger(fallback.commissionPercent)
        ? fallback.commissionPercent
        : null,
      price,
      originalPrice,
      discount,
      stock,
      isDefault: true,
    }];
  }

  if (!Array.isArray(input.options) || input.options.length < 1 ||
      input.options.length > MAX_OPTIONS) {
    throw new ProductVariantInputError("حداقل یک و حداکثر پنج ویژگی انتخابی تعریف کنید.");
  }

  const existingVariants = Array.isArray(fallback.variants)
    ? fallback.variants
    : [];
  const existingOptionNames = existingVariants.flatMap((variant) =>
    variant?.options && typeof variant.options === "object" && !Array.isArray(variant.options)
      ? Object.keys(variant.options)
      : []
  );
  const allowedOptionNames = Array.isArray(allowedAttributes)
    ? new Set(
        [...allowedAttributes, ...existingOptionNames]
          .map((name) => cleanText(name, 60).toLocaleLowerCase("fa"))
          .filter(Boolean)
      )
    : null;

  const options = [];
  const optionNames = new Set();

  for (const raw of input.options) {
    const name = cleanText(raw?.name, 60);
    if (!name) {
      throw new ProductVariantInputError("نام هر ویژگی انتخابی الزامی است.");
    }
    const normalizedName = name.toLocaleLowerCase("fa");
    if (allowedOptionNames && !allowedOptionNames.has(normalizedName)) {
      throw new ProductVariantInputError(
        `ویژگی «${name}» در تنظیمات دسته‌بندی این کالا مجاز نیست.`
      );
    }
    if (optionNames.has(normalizedName)) {
      throw new ProductVariantInputError("نام ویژگی‌های انتخابی نباید تکراری باشد.");
    }
    optionNames.add(normalizedName);

    if (!Array.isArray(raw.values) || raw.values.length < 1 ||
        raw.values.length > MAX_VALUES_PER_OPTION) {
      throw new ProductVariantInputError(`برای ویژگی «${name}» مقدار معتبر تعریف کنید.`);
    }

    const values = [];
    const seenValues = new Set();
    for (const rawValue of raw.values) {
      const value = cleanText(rawValue, 80);
      if (!value) continue;
      const key = value.toLocaleLowerCase("fa");
      if (!seenValues.has(key)) {
        seenValues.add(key);
        values.push(value);
      }
    }
    if (!values.length) {
      throw new ProductVariantInputError(`برای ویژگی «${name}» حداقل یک مقدار لازم است.`);
    }
    options.push({ name, values });
  }

  if (!Array.isArray(input.items) || input.items.length < 1 ||
      input.items.length > MAX_VARIANTS) {
    throw new ProductVariantInputError("حداقل یک ترکیب قابل فروش تعریف کنید.");
  }

  const allowedValues = new Map(
    options.map((option) => [
      option.name,
      new Set(option.values.map((value) => value.toLocaleLowerCase("fa"))),
    ])
  );

  const seenCombinations = new Set();
  const seenSkus = new Set();
  const existingByKey = new Map(
    existingVariants.map((variant) => [variant.optionKey, variant])
  );

  return input.items.map((raw, index) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new ProductVariantInputError("اطلاعات یکی از ترکیب‌ها معتبر نیست.");
    }

    const selected = {};
    for (const option of options) {
      const value = cleanText(raw.options?.[option.name], 80);
      if (!value || !allowedValues.get(option.name).has(value.toLocaleLowerCase("fa"))) {
        throw new ProductVariantInputError(
          `مقدار ویژگی «${option.name}» در ترکیب شماره ${index + 1} معتبر نیست.`
        );
      }
      selected[option.name] = value;
    }

    if (Object.keys(raw.options || {}).length !== options.length) {
      throw new ProductVariantInputError("هر ترکیب باید تمام ویژگی‌های الزامی را داشته باشد.");
    }

    const optionKey = makeOptionKey(selected);
    if (seenCombinations.has(optionKey)) {
      throw new ProductVariantInputError("ترکیب تکراری در تنوع‌های محصول وجود دارد.");
    }
    seenCombinations.add(optionKey);
    const previous = existingByKey.get(optionKey) || null;

    const sku = cleanText(raw.sku, 80) || null;
    if (sku) {
      const skuKey = sku.toLocaleUpperCase("en");
      if (seenSkus.has(skuKey)) {
        throw new ProductVariantInputError("کد SKU هر تنوع باید یکتا باشد.");
      }
      seenSkus.add(skuKey);
    }

    const rawBasePrice = raw.basePrice == null ? "" : String(raw.basePrice).trim();
    const inheritedBasePrice = previous?.basePrice ?? fallback.basePrice;
    const basePrice = rawBasePrice
      ? Number(rawBasePrice)
      : inheritedBasePrice == null || inheritedBasePrice === ""
        ? null
        : Number(inheritedBasePrice);
    const rawDiscountProvided =
      raw.discount !== undefined &&
      raw.discount !== null &&
      String(raw.discount).trim() !== "";
    const discount = Number(
      rawDiscountProvided
        ? raw.discount
        : previous?.discount ?? fallback.discount ?? 0
    );
    const stock = Number(raw.stock);
    const image = cleanText(raw.image, 1000) || null;

    if (!Number.isSafeInteger(discount) || discount < 0 || discount > 99) {
      throw new ProductVariantInputError(
        `درصد تخفیف ترکیب شماره ${index + 1} باید بین صفر تا ۹۹ باشد.`
      );
    }
    if (!Number.isSafeInteger(stock) || stock < 0 || stock > MAX_STOCK) {
      throw new ProductVariantInputError(
        `موجودی ترکیب شماره ${index + 1} معتبر نیست.`
      );
    }

    if (
      !Number.isSafeInteger(basePrice) ||
      basePrice <= 0 ||
      basePrice > MAX_DB_INT
    ) {
      const previousPrice = Number(previous?.price);
      const previousOriginalPrice = Number(previous?.originalPrice);
      const previousDiscount = Number(previous?.discount ?? 0);

      // Preserve historical customer-facing prices when an existing variant
      // predates the supplier-base-price model. New combinations still need
      // an explicit base price before they can be sold.
      if (
        previous &&
        previous.basePrice == null &&
        Number.isSafeInteger(previousPrice) &&
        previousPrice > 0 &&
        Number.isSafeInteger(previousOriginalPrice) &&
        previousOriginalPrice >= previousPrice &&
        previousOriginalPrice <= MAX_DB_INT
      ) {
        if (discount !== previousDiscount) {
          throw new ProductVariantInputError(
            `برای تغییر تخفیف ترکیب شماره ${index + 1}، ابتدا قیمت پایه آن را وارد کنید.`
          );
        }

        return {
          optionKey,
          options: selected,
          sku,
          image,
          basePrice: null,
          commissionPercent: previous.commissionPercent ?? null,
          price: previousPrice,
          originalPrice: previousOriginalPrice,
          discount: previousDiscount,
          stock,
          isDefault: false,
          isActive: raw.isActive !== false,
        };
      }

      throw new ProductVariantInputError(
        `قیمت پایه ترکیب شماره ${index + 1} معتبر نیست.`
      );
    }

    const pricing = calculateVariantPricing(
      basePrice,
      discount,
      "قیمت ترکیب شماره " + (index + 1),
      commissionPercentOverride,
      commissionTiers
    );

    return {
      optionKey,
      options: selected,
      sku,
      image,
      basePrice: pricing.basePrice,
      commissionPercent: pricing.commissionPercent,
      price: pricing.price,
      originalPrice: pricing.originalPrice,
      discount: pricing.discount,
      stock,
      isDefault: false,
      isActive: raw.isActive !== false,
    };
  });
}

/**
 * Upsert by canonical option combination. Removed variants are deactivated, never
 * physically deleted, so historic order references remain valid.
 */
export async function syncProductVariants(tx, productId, normalizedVariants) {
  if (!Array.isArray(normalizedVariants) || normalizedVariants.length === 0) {
    throw new ProductVariantInputError("هیچ تنوع قابل فروشی تعریف نشده است.");
  }

  if (!normalizedVariants.some((variant) => variant.isDefault || variant.isActive !== false)) {
    throw new ProductVariantInputError("حداقل یک ترکیب باید فعال و قابل خرید باشد.");
  }

  const existing = await tx.productVariant.findMany({
    where: { productId },
  });
  const existingByKey = new Map(existing.map((variant) => [variant.optionKey, variant]));
  const incomingKeys = new Set(normalizedVariants.map((variant) => variant.optionKey));
  const incomingByKey = new Map(normalizedVariants.map((variant) => [variant.optionKey, variant]));

  for (const old of existing) {
    if ((!incomingKeys.has(old.optionKey) || incomingByKey.get(old.optionKey)?.isActive === false) && Number(old.reservedStock) > 0) {
      throw new ProductVariantInputError(
        `تنوع «${old.sku || old.optionKey}» دارای سفارش رزروشده است و فعلاً قابل حذف نیست.`,
        409
      );
    }
  }

  // Clear SKUs first so a safe SKU swap between two combinations is possible.
  await tx.productVariant.updateMany({
    where: { productId },
    data: { sku: null },
  });

  for (const variant of normalizedVariants) {
    const old = existingByKey.get(variant.optionKey);
    if (old && Number(variant.stock) < Number(old.reservedStock)) {
      throw new ProductVariantInputError(
        "موجودی هیچ تنوعی نمی‌تواند از موجودی رزروشده آن کمتر شود.",
        409
      );
    }

    const data = {
      options: variant.options,
      sku: variant.sku,
      image: variant.image,
      basePrice: variant.basePrice,
      commissionPercent: variant.commissionPercent,
      price: variant.price,
      originalPrice: variant.originalPrice,
      discount: variant.discount,
      stock: variant.stock,
      isDefault: variant.isDefault,
      isActive: variant.isActive !== false,
    };

    if (old) {
      await tx.productVariant.update({
        where: { id: old.id },
        data,
      });
    } else {
      await tx.productVariant.create({
        data: { productId, optionKey: variant.optionKey, ...data },
      });
    }
  }

  const removedIds = existing
    .filter((variant) => !incomingKeys.has(variant.optionKey) || incomingByKey.get(variant.optionKey)?.isActive === false)
    .map((variant) => variant.id);

  if (removedIds.length) {
    await tx.cartItem.deleteMany({
      where: { variantId: { in: removedIds } },
    });
    await tx.productVariant.updateMany({
      where: { id: { in: removedIds } },
      data: { isActive: false, sku: null },
    });
  }

  const active = await tx.productVariant.findMany({
    where: { productId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });

  const stock = active.reduce((sum, item) => sum + Number(item.stock), 0);
  const reservedStock = active.reduce((sum, item) => sum + Number(item.reservedStock), 0);
  if (!Number.isSafeInteger(stock) || stock > MAX_DB_INT ||
      !Number.isSafeInteger(reservedStock) || reservedStock > stock) {
    throw new ProductVariantInputError("مجموع موجودی تنوع‌ها معتبر نیست.");
  }

  const representative = [...active].sort((a, b) => a.price - b.price)[0];
  await tx.product.update({
    where: { id: productId },
    data: {
      stock,
      reservedStock,
      price: representative.price,
      originalPrice: representative.originalPrice,
      discount: representative.discount,
      basePrice: representative.basePrice,
      commissionPercent: representative.commissionPercent,
    },
  });

  return active;
}
