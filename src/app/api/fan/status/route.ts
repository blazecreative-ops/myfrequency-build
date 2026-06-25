// GET /api/fan/status
// Returns the current fan's per-artist Frequency standing + balance + tier.
// Drives the storefront's "your standing with this artist" panel.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { tierName } from "@/lib/frequency";

export async function GET() {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ fan: null });

  const links = await db.fanArtistLink.findMany({
    where: { fanId: fan.id },
    include: { artist: true, status: true },
  });

  const rows = links.map((l) => {
    const standing = l.status?.standing ?? 0;
    const balance = l.status?.balance ?? 0;
    return {
      artistId: l.artistId,
      artistName: l.artist.stageName,
      standing,
      balance,
      tier: tierName(standing),
    };
  });

  return NextResponse.json({ fan: { email: fan.user.email, name: fan.user.name }, artists: rows });
}
