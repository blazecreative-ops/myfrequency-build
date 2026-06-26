// GET /api/fan/library
// Returns everything the current fan owns (paid orders), grouped by release.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";

export async function GET() {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ library: [] });

  const orders = await db.order.findMany({
    where: { fanId: fan.id, status: "PAID" },
    include: { release: { include: { artist: true, editions: true } }, edition: true },
    orderBy: { createdAt: "desc" },
  });

  // group by release
  const byRelease = new Map<
    string,
    {
      releaseId: string;
      title: string;
      artistName: string;
      ownedEditions: Array<{ slug: string; name: string; ownedAt: Date }>;
      coverStill: string | null;
    }
  >();
  for (const o of orders) {
    const key = o.release.id;
    const cur =
      byRelease.get(key) ?? {
        releaseId: o.release.id,
        title: o.release.title,
        artistName: o.release.artist.stageName,
        ownedEditions: [],
        coverStill: o.release.videoStill,
      };
    cur.ownedEditions.push({
      slug: o.edition.slug,
      name: o.edition.name,
      ownedAt: o.createdAt,
    });
    byRelease.set(key, cur);
  }

  return NextResponse.json({ library: Array.from(byRelease.values()) });
}
