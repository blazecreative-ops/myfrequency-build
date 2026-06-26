// POST /api/artist/premieres — schedule a premiere
// GET /api/artist/premieres — list this artist's premieres
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { apiHandler, apiGetHandler } from "@/lib/api-handler";
import { createPremiereSchema } from "@/lib/validation";

export const POST = apiHandler({ rateLimit: "write", body: createPremiereSchema }, async ({ body }) => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const release = await db.release.findUnique({ where: { id: body.releaseId }, select: { id: true, artistId: true, title: true } });
  if (!release || release.artistId !== artist.id) return NextResponse.json({ error: "release not found" }, { status: 404 });

  const scheduledStart = new Date(body.scheduledStart);
  const now = new Date();
  const status = scheduledStart <= now ? "LIVE" : "SCHEDULED";

  const premiere = await db.premiereEvent.create({
    data: {
      releaseId: release.id, artistId: artist.id, title: body.title, scheduledStart,
      scheduledEnd: body.scheduledEnd ? new Date(body.scheduledEnd) : null,
      status, accessType: body.accessType, minStanding: body.minStanding,
    },
  });
  return NextResponse.json({ ok: true, premiere });
});

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const premieres = await db.premiereEvent.findMany({
    where: { artistId: artist.id },
    include: { release: { select: { id: true, title: true, slug: true, durationSec: true } } },
    orderBy: { scheduledStart: "desc" },
  });
  return NextResponse.json({
    premieres: premieres.map((p) => ({
      id: p.id, title: p.title, scheduledStart: p.scheduledStart, scheduledEnd: p.scheduledEnd,
      status: p.status, accessType: p.accessType, minStanding: p.minStanding, release: p.release,
    })),
  });
});
