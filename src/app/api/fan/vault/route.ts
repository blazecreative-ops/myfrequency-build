// GET /api/fan/vault — fan's owned vault collectibles
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ ownerships: [] });

  const ownerships = await db.vaultOwnership.findMany({
    where: { fanId: fan.id },
    include: { vaultAsset: { select: { id: true, name: true, description: true, artUrl: true, editionType: true, editionSize: true, artist: { select: { id: true, stageName: true } } } } },
    orderBy: { claimedAt: "desc" },
  });

  return NextResponse.json({
    ownerships: ownerships.map((o) => ({
      id: o.id, claimedAt: o.claimedAt, custodyTier: o.custodyTier, chainAddress: o.chainAddress, walletAddress: o.walletAddress,
      asset: o.vaultAsset,
    })),
  });
});
