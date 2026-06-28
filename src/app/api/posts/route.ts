// GET /api/posts
// Public list of posts — all posts across all artists, newest first.
// Filter with ?artistId=X to scope to one artist.
//
// Used by the activity feed as a fallback when the fan isn't signed in or
// isn't following anyone yet.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiGetHandler } from "@/lib/api-handler";

export const GET = apiGetHandler({ rateLimit: "read" }, async ({ url }) => {
  const artistId = url.searchParams.get("artistId");

  const posts = await db.post.findMany({
    where: artistId ? { artistId } : undefined,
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
