
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  requireAdmin,
  requireRoles,
  ROLES,
} from "@/lib/auth";
import { parseCategoryVariantAttributes } from "@/lib/category-variant-attributes";

// ساخت slug از عنوان فارسی یا انگلیسی
function slugify(value) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

// تولید slug یکتا
async function generateUniqueSlug(title, excludeId = null) {
  const baseSlug = slugify(title);

  if (!baseSlug) {
    throw new Error("INVALID_CATEGORY_SLUG");
  }

  let slug = baseSlug;
  let suffix = 1;

  while (
    await prisma.category.findFirst({
      where: {
        slug,
        ...(excludeId !== null
          ? { id: { not: excludeId } }
          : {}),
      },
      select: { id: true },
    })
  ) {
    slug = `${baseSlug}-${suffix++}`;
  }

  return slug;
}

// بررسی و تبدیل متن اختیاری
function parseOptionalText(value, maxLength) {
  if (value === null || value === undefined) {
    return { valid: true, value: null };
  }

  if (typeof value !== "string") {
    return { valid: false };
  }

  const text = value.trim();

  if (text.length > maxLength) {
    return { valid: false };
  }

  return {
    valid: true,
    value: text || null,
  };
}

// تبدیل شناسه والد
function parseParentId(value) {
  if (value === undefined || value === null || value === "") {
    return { valid: true, value: null };
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return { valid: false };
  }

  const parentId = Number(value);

  if (!Number.isSafeInteger(parentId) || parentId <= 0) {
    return { valid: false };
  }

  return { valid: true, value: parentId };
}

// تبدیل عدد صحیح غیرمنفی
function parseSortOrder(value) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return { valid: false };
  }

  const sortOrder = Number(value);

  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) {
    return { valid: false };
  }

  return { valid: true, value: sortOrder };
}

// بررسی معتبر بودن والد و جلوگیری از ایجاد چرخه
async function validateParent(parentId, categoryId = null) {
  if (parentId === null) {
    return { valid: true };
  }

  const parent = await prisma.category.findUnique({
    where: { id: parentId },
    select: { id: true },
  });

  if (!parent) {
    return {
      valid: false,
      error: "دسته‌بندی والد موردنظر پیدا نشد.",
    };
  }

  if (categoryId !== null) {
    const categories = await prisma.category.findMany({
      select: {
        id: true,
        parentId: true,
      },
    });

    const parentMap = new Map(
      categories.map((category) => [
        category.id,
        category.parentId,
      ])
    );

    let currentId = parentId;
    const visited = new Set();

    while (currentId !== null) {
      if (currentId === categoryId) {
        return {
          valid: false,
          error: "امکان انتخاب یکی از زیر‌دسته‌های این دسته به‌عنوان والد وجود ندارد.",
        };
      }

      if (visited.has(currentId)) {
        return {
          valid: false,
          error: "ساختار دسته‌بندی‌ها معتبر نیست.",
        };
      }

      visited.add(currentId);
      currentId = parentMap.get(currentId) ?? null;
    }
  }

  return { valid: true };
}

// دریافت و اعتبارسنجی بدنه درخواست
async function readBody(req) {
  try {
    const body = await req.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return {
        valid: false,
        error: "اطلاعات ارسالی معتبر نیست.",
      };
    }

    return { valid: true, body };
  } catch {
    return {
      valid: false,
      error: "ساختار اطلاعات ارسالی معتبر نیست.",
    };
  }
}

// اعتبارسنجی عنوان
function validateTitle(value) {
  if (typeof value !== "string") {
    return { valid: false };
  }

  const title = value.trim();

  if (!title || title.length > 100) {
    return { valid: false };
  }

  return { valid: true, value: title };
}

// GET: مشاهده دسته‌بندی‌ها برای ادمین و تأمین‌کننده
export async function GET() {
  const check = await requireRoles([
    ROLES.ADMIN,
    ROLES.SUPPLIER,
  ]);

  if (check.error) return check.error;

  try {
    const categories = await prisma.category.findMany({
      orderBy: [
        { parentId: "asc" },
        { sortOrder: "asc" },
        { title: "asc" },
      ],
    });

    return NextResponse.json({ categories });
  } catch (error) {
    console.error("GET CATEGORIES ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    return NextResponse.json(
      { error: "خطا در دریافت دسته‌بندی‌ها" },
      { status: 500 }
    );
  }
}

// POST: ایجاد دسته‌بندی فقط توسط ادمین
export async function POST(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const parsedBody = await readBody(req);

    if (!parsedBody.valid) {
      return NextResponse.json(
        { error: parsedBody.error },
        { status: 400 }
      );
    }

    const body = parsedBody.body;

    const titleResult = validateTitle(body.title);

    if (!titleResult.valid) {
      return NextResponse.json(
        { error: "عنوان دسته‌بندی الزامی است و باید حداکثر ۱۰۰ کاراکتر باشد." },
        { status: 400 }
      );
    }

    const title = titleResult.value;

    const descriptionResult = parseOptionalText(
      body.description,
      2000
    );

    const iconResult = parseOptionalText(
      body.icon,
      80
    );

    const variantAttributesResult = parseCategoryVariantAttributes(
      body.variantAttributes ?? []
    );

    const inheritVariantAttributes =
      body.inheritVariantAttributes === undefined
        ? true
        : body.inheritVariantAttributes;

    const parentResult = parseParentId(body.parentId);

    const sortResult =
      body.sortOrder === undefined
        ? { valid: true, value: 0 }
        : parseSortOrder(body.sortOrder);

    const isActive =
      body.isActive === undefined
        ? true
        : body.isActive;

    if (
      !descriptionResult.valid ||
      !iconResult.valid ||
      !variantAttributesResult.valid ||
      !parentResult.valid ||
      !sortResult.valid ||
      typeof inheritVariantAttributes !== "boolean" ||
      typeof isActive !== "boolean"
    ) {
      return NextResponse.json(
        { error: "اطلاعات دسته‌بندی معتبر نیست." },
        { status: 400 }
      );
    }

    if (parentResult.value === null && !iconResult.value) {
      return NextResponse.json(
        { error: "برای دسته‌بندی‌های اصلی انتخاب آیکون الزامی است." },
        { status: 400 }
      );
    }

    // جلوگیری از ثبت عنوان تکراری
    const existing = await prisma.category.findUnique({
      where: { title },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "این دسته‌بندی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    // بررسی والد
    const parentValidation = await validateParent(
      parentResult.value
    );

    if (!parentValidation.valid) {
      return NextResponse.json(
        { error: parentValidation.error },
        { status: 400 }
      );
    }

    const slug = await generateUniqueSlug(title);

    const category = await prisma.category.create({
      data: {
        title,
        slug,
        description: descriptionResult.value,
        icon: iconResult.value,
        parentId: parentResult.value,
        sortOrder: sortResult.value,
        isActive,
        variantAttributes: variantAttributesResult.value,
        inheritVariantAttributes,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "دسته‌بندی با موفقیت ایجاد شد.",
        category,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("CREATE CATEGORY ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    if (error?.message === "INVALID_CATEGORY_SLUG") {
      return NextResponse.json(
        { error: "عنوان دسته‌بندی برای ساخت آدرس معتبر نیست." },
        { status: 400 }
      );
    }

    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "این عنوان یا آدرس دسته‌بندی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در ایجاد دسته‌بندی" },
      { status: 500 }
    );
  }
}

// PUT: ویرایش دسته‌بندی فقط توسط ادمین
// آدرس: /api/admin/categories?id=ID
export async function PUT(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه دسته‌بندی معتبر نیست." },
        { status: 400 }
      );
    }

    const parsedBody = await readBody(req);

    if (!parsedBody.valid) {
      return NextResponse.json(
        { error: parsedBody.error },
        { status: 400 }
      );
    }

    const body = parsedBody.body;

    const current = await prisma.category.findUnique({
      where: { id },
    });

    if (!current) {
      return NextResponse.json(
        { error: "دسته‌بندی موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    const data = {};

    // عنوان
    let title = current.title;

    if (Object.hasOwn(body, "title")) {
      const result = validateTitle(body.title);

      if (!result.valid) {
        return NextResponse.json(
          { error: "عنوان دسته‌بندی معتبر نیست." },
          { status: 400 }
        );
      }

      title = result.value;

      if (title !== current.title) {
        const duplicate = await prisma.category.findUnique({
          where: { title },
          select: { id: true },
        });

        if (duplicate && duplicate.id !== id) {
          return NextResponse.json(
            { error: "این عنوان قبلاً ثبت شده است." },
            { status: 409 }
          );
        }

        data.title = title;
        data.slug = await generateUniqueSlug(title, id);
      }
    }

    // توضیحات
    if (Object.hasOwn(body, "description")) {
      const result = parseOptionalText(
        body.description,
        2000
      );

      if (!result.valid) {
        return NextResponse.json(
          { error: "توضیحات دسته‌بندی معتبر نیست." },
          { status: 400 }
        );
      }

      data.description = result.value;
    }

    // آیکون
    if (Object.hasOwn(body, "icon")) {
      const result = parseOptionalText(body.icon, 80);

      if (!result.valid) {
        return NextResponse.json(
          { error: "آیکون دسته‌بندی معتبر نیست." },
          { status: 400 }
        );
      }

      data.icon = result.value;
    }

    // ویژگی‌های قابل انتخاب در محصولات این دسته
    if (Object.hasOwn(body, "variantAttributes")) {
      const result = parseCategoryVariantAttributes(body.variantAttributes);

      if (!result.valid) {
        return NextResponse.json(
          { error: result.error },
          { status: 400 }
        );
      }

      data.variantAttributes = result.value;
    }

    // نحوه به ارث بردن ویژگی‌های دسته والد
    if (Object.hasOwn(body, "inheritVariantAttributes")) {
      if (typeof body.inheritVariantAttributes !== "boolean") {
        return NextResponse.json(
          { error: "وضعیت به ارث بردن ویژگی‌های دسته والد معتبر نیست." },
          { status: 400 }
        );
      }

      data.inheritVariantAttributes = body.inheritVariantAttributes;
    }

    // دسته‌بندی والد
    if (Object.hasOwn(body, "parentId")) {
      const result = parseParentId(body.parentId);

      if (!result.valid) {
        return NextResponse.json(
          { error: "شناسه دسته‌بندی والد معتبر نیست." },
          { status: 400 }
        );
      }

      const parentValidation = await validateParent(
        result.value,
        id
      );

      if (!parentValidation.valid) {
        return NextResponse.json(
          { error: parentValidation.error },
          { status: 400 }
        );
      }

      data.parentId = result.value;
    }

    // ترتیب نمایش
    if (Object.hasOwn(body, "sortOrder")) {
      const result = parseSortOrder(body.sortOrder);

      if (!result.valid) {
        return NextResponse.json(
          { error: "ترتیب نمایش معتبر نیست." },
          { status: 400 }
        );
      }

      data.sortOrder = result.value;
    }

    // وضعیت فعال بودن
    if (Object.hasOwn(body, "isActive")) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          { error: "وضعیت دسته‌بندی معتبر نیست." },
          { status: 400 }
        );
      }

      data.isActive = body.isActive;
    }

    const resultingParentId = Object.hasOwn(data, "parentId")
      ? data.parentId
      : current.parentId;
    const resultingIcon = Object.hasOwn(data, "icon")
      ? data.icon
      : current.icon;

    if (resultingParentId === null && !resultingIcon) {
      return NextResponse.json(
        { error: "برای دسته‌بندی‌های اصلی انتخاب آیکون الزامی است." },
        { status: 400 }
      );
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "هیچ تغییری برای ذخیره ارسال نشده است." },
        { status: 400 }
      );
    }

    const category = await prisma.category.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      success: true,
      message: "دسته‌بندی با موفقیت ویرایش شد.",
      category,
    });
  } catch (error) {
    console.error("UPDATE CATEGORY ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "این عنوان یا آدرس دسته‌بندی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    if (error?.code === "P2025") {
      return NextResponse.json(
        { error: "دسته‌بندی موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "ویرایش دسته‌بندی انجام نشد." },
      { status: 500 }
    );
  }
}

// DELETE: حذف دسته‌بندی فقط توسط ادمین
export async function DELETE(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه دسته‌بندی معتبر نیست." },
        { status: 400 }
      );
    }

    const category = await prisma.category.findUnique({
      where: { id },
      select: {
        id: true,
        _count: {
          select: {
            products: true,
            productCategories: true,
            children: true,
          },
        },
      },
    });

    if (!category) {
      return NextResponse.json(
        { error: "دسته‌بندی موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    if (category._count.products > 0 || category._count.productCategories > 0) {
      return NextResponse.json(
        {
          error: "این دسته‌بندی دارای محصول است. ابتدا محصولات آن را به دسته دیگری منتقل کنید.",
        },
        { status: 409 }
      );
    }

    if (category._count.children > 0) {
      return NextResponse.json(
        {
          error: "این دسته‌بندی دارای زیر‌دسته است. ابتدا زیر‌دسته‌ها را منتقل یا حذف کنید.",
        },
        { status: 409 }
      );
    }

    await prisma.category.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "دسته‌بندی با موفقیت حذف شد.",
    });
  } catch (error) {
    console.error("DELETE CATEGORY ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    if (error?.code === "P2025") {
      return NextResponse.json(
        { error: "دسته‌بندی موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    if (error?.code === "P2003") {
      return NextResponse.json(
        { error: "این دسته‌بندی به محصولات یا دسته‌بندی‌های دیگری متصل است و قابل حذف نیست." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "حذف دسته‌بندی انجام نشد." },
      { status: 500 }
    );
  }
}
