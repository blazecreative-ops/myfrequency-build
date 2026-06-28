// GET /api/artists
// Public list of all artists who have at least one published release.
// Each artist row includes release count, fan count (FanArtistLink), and
// follower count (Follow) so the browse grid can show social proof.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const artists = await db.artist.findMany({
    where: {
      releases: { some: { publishedAt: { not: null } } },
    },
    include: {
      _count: {
        select: {
          releases: true,
          fanLinks: true,
          followers: true,
        },
      },
    },
    orderBy: { stageName: "asc" },
  });

  return NextResponse.json({
    artists: artists.map((a) => ({
      id: a.id,
      stageName: a.stageName,
      bio: a.bio,
      profileImageUrl: a.profileImageUrl,
      payoutSplit: a.payoutSplit,
      releaseCount: a._count.releases,
      fanCount: a._count.fanLinks,
      followerCount: a._count.followers,
    })),
  });
});
