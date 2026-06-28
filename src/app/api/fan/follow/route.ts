// /api/fan/follow
// POST   — follow an artist           body: { artistId }
// DELETE — unfollow an artist         ?artistId=X
// GET    — list follows, or check one ?artistId=X (returns { following: boolean })
//
// Follow is free — no purchase required (PRD §4.3). One row per (fan, artist).
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiHandler, apiGetHandler } from "@/lib/api-handler";

const followSchema = z.object({ artistId: z.string().min(1).max(100) });

// ── POST /api/fan/follow ────────────────────────────────────────────────
export const POST = apiHandler({ rateLimit: "write", body: followSchema }, async ({ body }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const { artistId } = body;
  const artist = await db.artist.findUnique({ where: { id: artistId }, select: { id: true } });
  if (!artist) return NextResponse.json({ error: "artist not found" }, { status: 404 });

  // Upsert handles the @@unique([fanId, artistId]) constraint idempotently.
  const follow = await db.follow.upsert({
    where: { fanId_artistId: { fanId: fan.id, artistId } },
    update: {},
    create: { fanId: fan.id, artistId },
  });

  return NextResponse.json({ ok: true, following: true, followId: follow.id });
});

// ── DELETE /api/fan/follow?artistId=X ───────────────────────────────────
export const DELETE = apiHandler({ rateLimit: "write" }, async ({ url }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ error: "not a fan" }, { status: 403 });

  const artistId = url.searchParams.get("artistId");
  if (!artistId) return NextResponse.json({ error: "artistId required" }, { status: 400 });

  await db.follow.deleteMany({ where: { fanId: fan.id, artistId } });
  return NextResponse.json({ ok: true, following: false });
});

// ── GET /api/fan/follow ─────────────────────────────────────────────────
//   ?artistId=X → { following: boolean }
//   no param    → { follows: [{ artistId, artistName, createdAt }] }
export const GET = apiGetHandler({ rateLimit: "read" }, async ({ url }) => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ following: false, follows: [] });

  const artistId = url.searchParams.get("artistId");
  if (artistId) {
    const existing = await db.follow.findUnique({
      where: { fanId_artistId: { fanId: fan.id, artistId } },
      select: { id: true },
    });
    return NextResponse.json({ following: !!existing });
  }

  const follows = await db.follow.findMany({
    where: { fanId: fan.id },
    include: { artist: { select: { id: true, stageName: true, profileImageUrl: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    follows: follows.map((f) => ({
      followId: f.id,
      artistId: f.artistId,
      artistName: f.artist.stageName,
      profileImageUrl: f.artist.profileImageUrl,
      createdAt: f.createdAt,
    })),
  });
});
