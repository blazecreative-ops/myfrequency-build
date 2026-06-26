// GET /api/premieres/[id]/access — lightweight access check
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan, getCurrentArtist } from "@/lib/session";
import { tierIndex } from "@/lib/frequency";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const premiere = await db.premiereEvent.findUnique({ where: { id }, select: { artistId: true, accessType: true, minStanding: true } });
  if (!premiere) return NextResponse.json({ error: "not found" }, { status: 404 });

  const artist = await getCurrentArtist();
  if (artist && artist.id === premiere.artistId) {
    return NextResponse.json({ canEnter: true, isArtist: true, reason: null, viewerName: artist.stageName, viewerRole: "ARTIST" as const });
  }

  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ canEnter: false, isArtist: false, reason: "Sign in as a fan to enter", viewerName: "", viewerRole: "FAN" as const });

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
    if (tierIndex(standing) >= tierIndex(premiere.minStanding)) canEnter = true;
    else reason = `Requires min ∿${premiere.minStanding} standing`;
  }

  return NextResponse.json({ canEnter, isArtist: false, reason, viewerName: fan.user.name ?? fan.user.email, viewerRole: "FAN" as const });
}
