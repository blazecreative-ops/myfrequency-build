// GET /api/artist/releases
// Returns the logged-in artist's releases with media + cover status.
// Used by the cover-art modal, media modal, and the release list in the dashboard.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const releases = await db.release.findMany({
    where: { artistId: artist.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      coverUrl: true,
      videoStill: true,
      artStill: true,
      durationSec: true,
      publishedAt: true,
      premiereLive: true,
      createdAt: true,
      _count: { select: { coverArtJobs: true, orders: true, mediaItems: true, editions: true, premieres: true } },
      mediaItems: {
        select: { id: true, type: true, url: true },
      },
    },
  });

  return NextResponse.json({
    releases: releases.map((r) => {
      const hasAudio = r.mediaItems.some((m) => m.type === "AUDIO" && m.url);
      const hasVideo = r.mediaItems.some((m) => m.type === "VIDEO" && m.url);
      return {
        id: r.id,
        title: r.title,
        slug: r.slug,
        description: r.description,
        coverUrl: r.coverUrl,
        videoStill: r.videoStill,
        artStill: r.artStill,
        durationSec: r.durationSec,
        publishedAt: r.publishedAt,
        premiereLive: r.premiereLive,
        createdAt: r.createdAt,
        hasCover: !!r.coverUrl,
        hasAudio,
        hasVideo,
        coverArtJobCount: r._count.coverArtJobs,
        orderCount: r._count.orders,
        editionCount: r._count.editions,
        mediaItemCount: r._count.mediaItems,
        premiereCount: r._count.premieres,
      };
    }),
  });
});
