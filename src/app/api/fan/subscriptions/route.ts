// GET /api/fan/subscriptions — list fan's active subs
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ subscriptions: [] });

  const subs = await db.subscription.findMany({
    where: { fanId: fan.id, status: "ACTIVE" },
    include: { artist: { select: { id: true, stageName: true } } },
    orderBy: { startedAt: "desc" },
  });

  return NextResponse.json({
    subscriptions: subs.map((s) => ({
      id: s.id, artistId: s.artistId, artistName: s.artist.stageName, monthlyCents: s.monthlyCents,
      startedAt: s.startedAt, currentPeriodEnd: s.currentPeriodEnd, lastAwardedAt: s.lastAwardedAt,
    })),
  });
});
