// GET /api/artists/[id]
// Full public artist profile — releases (published), recent posts, and counts.
// This is the payload behind the artist-profile component.
//
// Path param is read via paramAt(req, 3):
//   /api/artists/<id>
//    0    1      2
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiGetHandler, paramAt } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async ({ req }) => {
  const id = paramAt(req, 2);
  if (!id) return NextResponse.json({ error: "artist id required" }, { status: 400 });

  const artist = await db.artist.findUnique({
    where: { id },
    include: {
      releases: {
        where: { publishedAt: { not: null } },
        orderBy: { publishedAt: "desc" },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          coverUrl: true,
          videoStill: true,
          artStill: true,
          durationSec: true,
          premiereLive: true,
          publishedAt: true,
          editions: { orderBy: { ordinal: "asc" }, select: { id: true, slug: true, code: true, name: true, priceCents: true, pwyw: true, limited: true, limitQty: true, claimedQty: true, ordinal: true } },
        },
      },
      posts: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, content: true, imageUrl: true, createdAt: true },
      },
      _count: {
        select: { releases: true, fanLinks: true, followers: true },
      },
    },
  });

  if (!artist) return NextResponse.json({ error: "not found" }, { status: 404 });

  return NextResponse.json({
    artist: {
      id: artist.id,
      stageName: artist.stageName,
      bio: artist.bio,
      profileImageUrl: artist.profileImageUrl,
      payoutSplit: artist.payoutSplit,
      onboardingComplete: artist.onboardingComplete,
      createdAt: artist.createdAt,
      releaseCount: artist._count.releases,
      fanCount: artist._count.fanLinks,
      followerCount: artist._count.followers,
    },
    releases: artist.releases,
    posts: artist.posts,
  });
});
