import { COMMISSION_TIERS, normalizeCommissionTiers } from "@/lib/pricing";

export async function getCommissionTiers(client) {
  const settings = await client.commissionSettings.findUnique({
    where: { id: 1 },
    select: { tiers: true },
  });

  return normalizeCommissionTiers(settings?.tiers ?? COMMISSION_TIERS);
}

export function serializeCommissionTiers(tiers) {
  return tiers.map((tier) => ({
    maxPrice: Number.isFinite(tier.maxPrice) ? tier.maxPrice : null,
    percent: tier.percent,
  }));
}
