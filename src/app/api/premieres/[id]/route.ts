// GET /api/premieres/[id] — premiere details + access verdict
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan, getCurrentArtist } from "@/lib/session";
import { tierName } from "@/lib/frequency";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const premiere = await db.premiereEvent.findUnique({
    where: { id },
    include: { release: { include: { artist: true } }, artist: true },
  });
  if (!premiere) return NextResponse.json({ error: "not found" }, { status: 404 });

  const fan = await getCurrentFan();
  const artist = await getCurrentArtist();

  let access: { canEnter: boolean; reason: string | null; isArtist: boolean; viewerName: string; viewerRole: "FAN" | "ARTIST" };

  if (artist && artist.id === premiere.artistId) {
    access = { canEnter: true, reason: null, isArtist: true, viewerName: artist.stageName, viewerRole: "ARTIST" };
  } else if (fan) {
    const link = await db.fanArtistLink.findUnique({
      where: { artistId_fanId: { artistId: premiere.artistId, fanId: fan.id } },
      include: { status: true },
    });
    const standing = link?.status?.standing ?? 0;
    let canEnter = false, reason: string | null = null;

    if (premiere.accessType === "OPEN") canEnter = true;
    else if (premiere.accessType === "FRONT_ROW") {
      const frontPerk = await db.spendPerk.findUnique({ where: { artistId_slug: { artistId: premiere.artistId, slug: "front" } } });
      const fanPerks = await db.fanSpendPerk.findMany({ where: { fanId: fan.id, artistId: premiere.artistId, status: "AVAILABLE" }, select: { perkId: true } });
      const owns = frontPerk && fanPerks.some((p) => p.perkId === frontPerk.id);
      if (owns) canEnter = true; else reason = "Requires the Front row at the premiere perk";
    } else if (premiere.accessType === "TIER_GATED") {
      const { tierIndex } = await import("@/lib/frequency");
      if (tierIndex(standing) >= tierIndex(premiere.minStanding)) canEnter = true;
      else reason = `Requires tier at or above ${tierName(premiere.minStanding)} (min ∿${premiere.minStanding} standing)`;
    }
    access = { canEnter, reason, isArtist: false, viewerName: fan.user.name ?? fan.user.email, viewerRole: "FAN" };
  } else {
    access = { canEnter: false, reason: "Sign in as a fan to enter the premiere", isArtist: false, viewerName: "", viewerRole: "FAN" };
  }

  return NextResponse.json({
    premiere: {
      id: premiere.id, title: premiere.title, scheduledStart: premiere.scheduledStart, scheduledEnd: premiere.scheduledEnd,
      status: premiere.status, accessType: premiere.accessType, minStanding: premiere.minStanding,
      release: { id: premiere.release.id, title: premiere.release.title, slug: premiere.release.slug, videoStill: premiere.release.videoStill, artStill: premiere.release.artStill, durationSec: premiere.release.durationSec },
      artist: { id: premiere.artist.id, stageName: premiere.artist.stageName },
    },
    access,
  });
}
