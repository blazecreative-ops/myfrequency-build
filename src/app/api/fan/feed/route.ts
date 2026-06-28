// GET /api/fan/feed
// Aggregated posts from artists the current fan follows, newest first.
// Falls back to a friendly "empty" message when the fan isn't following anyone.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const fan = await getCurrentFan();
  if (!fan) return NextResponse.json({ posts: [], message: "Sign in to see posts from artists you follow." });

  const follows = await db.follow.findMany({
    where: { fanId: fan.id },
    select: { artistId: true },
  });

  if (follows.length === 0) {
    return NextResponse.json({
      posts: [],
      message: "Follow some artists to see their latest posts here.",
    });
  }

  const artistIds = follows.map((f) => f.artistId);

  const posts = await db.post.findMany({
    where: { artistId: { in: artistIds } },
    include: {
      artist: {
        select: { id: true, stageName: true, profileImageUrl: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    posts: posts.map((p) => ({
      id: p.id,
      artistId: p.artistId,
      artistName: p.artist.stageName,
      artistProfileImageUrl: p.artist.profileImageUrl,
      content: p.content,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt,
    })),
  });
});
