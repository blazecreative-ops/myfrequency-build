// GET /api/vault?artistId=X — list drops with access + ownership state
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { checkVaultAccess } from "@/lib/vault-access";
import { tierIndex, tierName } from "@/lib/frequency";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async ({ url }) => {
  const artistId = url.searchParams.get("artistId");
  if (!artistId) return NextResponse.json({ error: "artistId required" }, { status: 400 });

  const assets = await db.vaultAsset.findMany({ where: { artistId, active: true }, orderBy: { ordinal: "asc" } });
  const fan = await getCurrentFan();

  let ownershipMap = new Map<string, { owned: boolean; custodyTier: string; chainAddress: string | null }>();
  let walletAddress: string | null = null;
  let fanStanding = 0;
  let fanTier = "Listener";

  if (fan) {
    const [ownerships, walletLink, link] = await Promise.all([
      db.vaultOwnership.findMany({ where: { fanId: fan.id, artistId }, select: { vaultAssetId: true, custodyTier: true, chainAddress: true } }),
      db.walletLink.findUnique({ where: { fanId: fan.id }, select: { address: true } }),
      db.fanArtistLink.findUnique({ where: { artistId_fanId: { artistId, fanId: fan.id } }, include: { status: true } }),
    ]);
    for (const o of ownerships) ownershipMap.set(o.vaultAssetId, { owned: true, custodyTier: o.custodyTier, chainAddress: o.chainAddress });
    walletAddress = walletLink?.address ?? null;
    fanStanding = link?.status?.standing ?? 0;
    fanTier = tierName(fanStanding);
  }

  const drops = await Promise.all(assets.map(async (a) => {
    const verdict = await checkVaultAccess(a, fan);
    const owned = ownershipMap.get(a.id);
    const soldOut = a.editionType !== "open" && a.editionSize !== null && a.claimedCount >= a.editionSize;
    return {
      id: a.id, name: a.name, description: a.description, artUrl: a.artUrl,
      editionType: a.editionType, editionSize: a.editionSize, claimedCount: a.claimedCount,
      accessType: a.accessType, minStanding: a.minStanding, requiredTier: tierName(a.minStanding),
      ordinal: a.ordinal, allowedCustody: a.allowedCustody,
      owned: owned?.owned ?? false, custodyTier: owned?.custodyTier ?? null, chainAddress: owned?.chainAddress ?? null,
      canClaim: verdict.canClaim && !soldOut && !owned, claimReason: verdict.reason, soldOut,
      fanTier, fanTierIdx: tierIndex(fanStanding), requiredTierIdx: tierIndex(a.minStanding),
    };
  }));

  return NextResponse.json({ drops, fan: fan ? { walletAddress, fanStanding, fanTier } : null });
});
