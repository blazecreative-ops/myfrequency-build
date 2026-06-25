// GET /api/artist/releases
// Returns the logged-in artist's releases. Used by the cover-art modal
// to populate the release picker.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";

export async function GET() {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const releases = await db.release.findMany({
    where: { artistId: artist.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      coverUrl: true,
      publishedAt: true,
      _count: { select: { coverArtJobs: true } },
    },
  });

  return NextResponse.json({
    releases: releases.map((r) => ({
      ...r,
      hasCover: !!r.coverUrl,
      jobCount: r._count.coverArtJobs,
    })),
  });
}
