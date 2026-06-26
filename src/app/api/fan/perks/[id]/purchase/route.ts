// POST /api/fan/perks/[id]/purchase — spend Frequency to acquire a perk
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { ensureFanArtistLink } from "@/lib/fan-link";
import { apiHandler, paramAt } from "@/lib/api-handler";
import { perkPurchaseSchema } from "@/lib/validation";

const PERK_ID_INDEX = 3;

export const POST = apiHandler({ rateLimit: "purchase", body: perkPurchaseSchema }, async ({ req }) => {
  const id = paramAt(req, PERK_ID_INDEX);
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const perk = await db.spendPerk.findUnique({ where: { id } });
  if (!perk || !perk.active) return NextResponse.json({ error: "perk not found" }, { status: 404 });

  const link = await ensureFanArtistLink(fan.id, perk.artistId, fan.user.email);
  const status = link.status;

  if (status.balance < perk.costFreq) return NextResponse.json({ error: "insufficient Frequency", balance: status.balance, cost: perk.costFreq }, { status: 402 });

  if (!perk.consumable) {
    const existing = await db.fanSpendPerk.findUnique({ where: { fanId_perkId: { fanId: fan.id, perkId: perk.id } } });
    if (existing && existing.status === "AVAILABLE") return NextResponse.json({ ok: true, alreadyOwned: true, perkId: perk.id, balance: status.balance });
  }

  const [updatedStatus, fanPerk] = await db.$transaction([
    db.fanStatus.update({ where: { linkId: link.id }, data: { balance: { decrement: perk.costFreq } } }),
    db.fanSpendPerk.create({ data: { fanId: fan.id, perkId: perk.id, artistId: perk.artistId, status: "AVAILABLE" } }),
  ]);

  return NextResponse.json({ ok: true, perkId: perk.id, perkName: perk.name, costFreq: perk.costFreq, newBalance: updatedStatus.balance, fanPerkId: fanPerk.id });
});
