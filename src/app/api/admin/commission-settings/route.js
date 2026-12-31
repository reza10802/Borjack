import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin, logAction } from "@/lib/auth";
import {
  normalizeCommissionTiers,
  PricingError,
} from "@/lib/pricing";
import {
  getCommissionTiers,
  serializeCommissionTiers,
} from "@/lib/commission-settings";
import { repriceProductWithCommission } from "@/lib/supplier-commission";

export async function GET(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const [tiers, productCount] = await Promise.all([
      getCommissionTiers(prisma),
      prisma.product.count({ where: { deletedAt: null, basePrice: { not: null } } }),
    ]);

    return NextResponse.json({
      tiers: serializeCommissionTiers(tiers),
      productCount,
    });
  } catch (error) {
    console.error("GET COMMISSION SETTINGS ERROR:", error);
    return NextResponse.json(
      { error: "تنظیمات کمیسیون دریافت نشد." },
      { status: 500 }
    );
  }
}

export async function PUT(req) {
  const check = await requireAdmin(req);
  if (check.error) return check.error;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "اطلاعات تنظیمات کمیسیون معتبر نیست." },
        { status: 400 }
      );
    }

    const tiers = normalizeCommissionTiers(body.tiers);
    const storedTiers = serializeCommissionTiers(tiers);

    const result = await prisma.$transaction(async (tx) => {
      const previous = await tx.commissionSettings.findUnique({
        where: { id: 1 },
        select: { tiers: true },
      });

      await tx.commissionSettings.upsert({
        where: { id: 1 },
        create: { id: 1, tiers: storedTiers },
        update: { tiers: storedTiers },
      });

      const products = await tx.product.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          supplier: {
            select: { commissionPercentOverride: true },
          },
        },
      });

      let repricedProducts = 0;
      let repricedVariants = 0;

      for (const product of products) {
        const repriced = await repriceProductWithCommission(
          tx,
          product.id,
          product.supplier?.commissionPercentOverride ?? null,
          tiers
        );

        if (repriced.repriced) repricedProducts += 1;
        repricedVariants += repriced.repricedVariants;
      }

      return {
        previousTiers: previous?.tiers ?? null,
        repricedProducts,
        repricedVariants,
      };
    }, { maxWait: 10_000, timeout: 120_000 });

    await logAction({
      userId: check.user.id,
      action: "UPDATE_COMMISSION_SETTINGS",
      entityType: "CommissionSettings",
      entityId: "1",
      description: "پلکان کمیسیون پیش‌فرض برجک تغییر کرد و قیمت محصولات فعال باز‌محاسبه شد",
      oldValue: result.previousTiers,
      newValue: {
        tiers: storedTiers,
        repricedProducts: result.repricedProducts,
        repricedVariants: result.repricedVariants,
      },
    });

    return NextResponse.json({
      success: true,
      tiers: storedTiers,
      repricedProducts: result.repricedProducts,
      repricedVariants: result.repricedVariants,
      message: "تنظیمات ذخیره شد و قیمت محصولات فعال باز‌محاسبه شد. سفارش‌های قبلی بدون تغییر باقی ماندند.",
    });
  } catch (error) {
    console.error("UPDATE COMMISSION SETTINGS ERROR:", {
      message: error?.message,
      code: error?.code,
    });

    if (error instanceof PricingError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { error: error?.message || "ذخیره تنظیمات کمیسیون انجام نشد." },
      { status: 400 }
    );
  }
}
