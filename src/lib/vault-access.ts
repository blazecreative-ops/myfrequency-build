// Vault access logic — shared between routes.
// Mirrors the premiere access pattern (OPEN / TIER_GATED / FRONT_ROW).

import { db } from "@/lib/db";
import { tierIndex } from "@/lib/frequency";
import type { Fan } from "@prisma/client";

export type VaultAccessVerdict = {
  canClaim: boolean;
  reason: string | null;
  fanStanding: number;
  fanTierIdx: number;
  requiredTierIdx: number;
};

export async function checkVaultAccess(
  asset: { artistId: string; accessType: "OPEN" | "TIER_GATED" | "FRONT_ROW"; minStanding: number },
  fan: (Fan & { user: { email: string; name: string | null } }) | null
): Promise<VaultAccessVerdict> {
  if (!fan) {
    return { canClaim: false, reason: "Sign in as a fan to claim", fanStanding: 0, fanTierIdx: 0, requiredTierIdx: tierIndex(asset.minStanding) };
  }

  const link = await db.fanArtistLink.findUnique({
    where: { artistId_fanId: { artistId: asset.artistId, fanId: fan.id } },
    include: { status: true },
  });
  const standing = link?.status?.standing ?? 0;
  const fanTierIdx = tierIndex(standing);

  if (asset.accessType === "OPEN") {
    return { canClaim: true, reason: null, fanStanding: standing, fanTierIdx, requiredTierIdx: 0 };
  }

  if (asset.accessType === "TIER_GATED") {
    const requiredTierIdx = tierIndex(asset.minStanding);
    if (fanTierIdx >= requiredTierIdx) return { canClaim: true, reason: null, fanStanding: standing, fanTierIdx, requiredTierIdx };
    return { canClaim: false, reason: `Requires tier at or above min ∿${asset.minStanding} standing`, fanStanding: standing, fanTierIdx, requiredTierIdx };
  }

  if (asset.accessType === "FRONT_ROW") {
    const frontPerk = await db.spendPerk.findUnique({
      where: { artistId_slug: { artistId: asset.artistId, slug: "front" } },
    });
    const owns = frontPerk
      ? !!(await db.fanSpendPerk.findUnique({ where: { fanId_perkId: { fanId: fan.id, perkId: frontPerk.id } } }))
      : false;
    if (owns) return { canClaim: true, reason: null, fanStanding: standing, fanTierIdx, requiredTierIdx: 0 };
    return { canClaim: false, reason: "Requires the Front row at the premiere perk", fanStanding: standing, fanTierIdx, requiredTierIdx: 0 };
  }

  return { canClaim: false, reason: "Unknown access type", fanStanding: standing, fanTierIdx, requiredTierIdx: 0 };
}
