// GET /api/releases/[slug]
// Full release page payload: release + artist + editions + media items +
// ownership + standing info for the current fan (if any).
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { tierName } from "@/lib/frequency";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const release = await db.release.findUnique({
    where: { slug },
    include: {
      artist: true,
      editions: { orderBy: { ordinal: "asc" } },
      mediaItems: { orderBy: { ordinal: "asc" } },
    },
  });
  if (!release || !release.publishedAt) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // Look up the fan's ownership state + Frequency standing with this artist.
  const fan = await getCurrentFan();
  let ownership: {
    ownedEditionSlug: string | null;
    ownedEditionName: string | null;
    standing: number;
    balance: number;
    tier: string;
  } = {
    ownedEditionSlug: null,
    ownedEditionName: null,
    standing: 0,
    balance: 0,
    tier: "Listener",
  };

  if (fan) {
    const link = await db.fanArtistLink.findUnique({
      where: { artistId_fanId: { artistId: release.artistId, fanId: fan.id } },
      include: { status: true },
    });
    if (link) {
      const ownedOrder = await db.order.findFirst({
        where: { fanLinkId: link.id, releaseId: release.id, status: "PAID" },
        include: { edition: true },
        orderBy: { createdAt: "desc" },
      });
      const standing = link.status?.standing ?? 0;
      const balance = link.status?.balance ?? 0;
      ownership = {
        ownedEditionSlug: ownedOrder?.edition.slug ?? null,
        ownedEditionName: ownedOrder?.edition.name ?? null,
        standing,
        balance,
        tier: tierName(standing),
      };
    }
  }

  return NextResponse.json({ release, ownership });
}
