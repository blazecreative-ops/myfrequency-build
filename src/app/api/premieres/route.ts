// GET /api/premieres — list upcoming + live premieres
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async ({ url }) => {
  const status = url.searchParams.get("status");
  const where = status
    ? { status: status as "SCHEDULED" | "LIVE" | "ENDED" | "CANCELED" }
    : { status: { in: ["SCHEDULED", "LIVE"] as const } };

  const premieres = await db.premiereEvent.findMany({
    where,
    include: {
      release: { select: { id: true, title: true, slug: true, videoStill: true, artStill: true, durationSec: true } },
      artist: { select: { id: true, stageName: true } },
    },
    orderBy: { scheduledStart: "asc" },
  });

  return NextResponse.json({
    premieres: premieres.map((p) => ({
      id: p.id, title: p.title, scheduledStart: p.scheduledStart, scheduledEnd: p.scheduledEnd,
      status: p.status, accessType: p.accessType, minStanding: p.minStanding,
      release: p.release, artist: p.artist,
    })),
  });
});
