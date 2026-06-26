// GET /api/fan/perks?artistId=X — list perks with owned/affordable state
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async ({ url }) => {
  const artistId = url.searchParams.get("artistId");
  if (!artistId) return NextResponse.json({ error: "artistId required" }, { status: 400 });

  const perks = await db.spendPerk.findMany({ where: { artistId, active: true }, orderBy: { ordinal: "asc" } });
  const fan = await getCurrentFan();

  let ownedMap = new Map<string, { owned: boolean; status: string }>();
  let balance = 0;

  if (fan) {
    const owned = await db.fanSpendPerk.findMany({ where: { fanId: fan.id, artistId }, include: { perk: true } });
    for (const o of owned) {
      const isOwned = o.status === "AVAILABLE" || !o.perk?.consumable;
      ownedMap.set(o.perkId, { owned: isOwned, status: o.status });
    }
    const link = await db.fanArtistLink.findUnique({ where: { artistId_fanId: { artistId, fanId: fan.id } }, include: { status: true } });
    balance = link?.status?.balance ?? 0;
  }

  return NextResponse.json({
    perks: perks.map((p) => ({
      id: p.id, slug: p.slug, name: p.name, description: p.description, costFreq: p.costFreq,
      type: p.type, consumable: p.consumable, ordinal: p.ordinal,
      owned: ownedMap.get(p.id)?.owned ?? false, ownedStatus: ownedMap.get(p.id)?.status ?? null,
      affordable: balance >= p.costFreq,
    })),
    balance,
  });
});
