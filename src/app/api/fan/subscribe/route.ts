// POST /api/fan/subscribe — create/activate subscription, +60 standing
// DELETE /api/fan/subscribe?artistId=X — cancel
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { ensureFanArtistLink } from "@/lib/fan-link";
import { apiHandler } from "@/lib/api-handler";
import { subscribeSchema } from "@/lib/validation";

const DEFAULT_MONTHLY_CENTS = 500;
const STANDING_AWARD = 60;

export const POST = apiHandler({ rateLimit: "subscribe", body: subscribeSchema }, async ({ body }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const { artistId } = body;
  const monthlyCents = body.monthlyCents ?? DEFAULT_MONTHLY_CENTS;
  const link = await ensureFanArtistLink(fan.id, artistId, fan.user.email);
  const status = link.status;

  const existing = await db.subscription.findUnique({ where: { fanId_artistId: { fanId: fan.id, artistId } } });
  if (existing && existing.status === "ACTIVE") return NextResponse.json({ ok: true, alreadySubscribed: true, subscriptionId: existing.id, currentPeriodEnd: existing.currentPeriodEnd });

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setDate(periodEnd.getDate() + 30);

  const [sub, updatedStatus] = await db.$transaction([
    db.subscription.upsert({
      where: { fanId_artistId: { fanId: fan.id, artistId } },
      update: { status: "ACTIVE", monthlyCents, currentPeriodEnd: periodEnd, lastAwardedAt: now },
      create: { fanId: fan.id, artistId, status: "ACTIVE", monthlyCents, startedAt: now, currentPeriodEnd: periodEnd, lastAwardedAt: now },
    }),
    db.fanStatus.update({ where: { linkId: link.id }, data: { balance: { increment: STANDING_AWARD }, standing: { increment: STANDING_AWARD } } }),
  ]);

  return NextResponse.json({ ok: true, subscriptionId: sub.id, monthlyCents, currentPeriodEnd: sub.currentPeriodEnd, standingAwarded: STANDING_AWARD, newStanding: updatedStatus.standing, newBalance: updatedStatus.balance });
});

export const DELETE = apiHandler({ rateLimit: "subscribe" }, async ({ url }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const artistId = url.searchParams.get("artistId");
  if (!artistId) return NextResponse.json({ error: "artistId required" }, { status: 400 });

  const sub = await db.subscription.findUnique({ where: { fanId_artistId: { fanId: fan.id, artistId } } });
  if (!sub) return NextResponse.json({ error: "no subscription" }, { status: 404 });

  await db.subscription.update({ where: { id: sub.id }, data: { status: "CANCELED" } });
  return NextResponse.json({ ok: true, status: "CANCELED" });
});
