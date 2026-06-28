// /api/artist/posts
// POST — create a post (and notify followers via NEW_POST notification)
// GET  — list the current artist's own posts
//
// Post body is capped at 1000 chars (schema: Post.content). imageUrl is
// optional and currently unused by the composer UI but supported here.
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { apiHandler, apiGetHandler } from "@/lib/api-handler";
import { notifyFollowers } from "@/lib/notify";

const createPostSchema = z.object({
  content: z.string().trim().min(1).max(1000),
  imageUrl: z.string().url().max(2048).optional(),
});

export const POST = apiHandler({ rateLimit: "write", body: createPostSchema }, async ({ body }) => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const post = await db.post.create({
    data: {
      artistId: artist.id,
      content: body.content,
      imageUrl: body.imageUrl ?? null,
    },
  });

  // Fan-out notifications + emails to followers. Best-effort.
  const preview = body.content.length > 140 ? body.content.slice(0, 140) + "…" : body.content;
  try {
    await notifyFollowers({
      artistId: artist.id,
      type: "NEW_POST",
      title: `${artist.stageName} posted`,
      preview,
      postId: post.id,
    });
  } catch (err) {
    console.error("[artist/posts] notifyFollowers failed:", err);
  }

  return NextResponse.json({
    ok: true,
    post: {
      id: post.id,
      artistId: post.artistId,
      content: post.content,
      imageUrl: post.imageUrl,
      createdAt: post.createdAt,
    },
  });
});

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const posts = await db.post.findMany({
    where: { artistId: artist.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    posts: posts.map((p) => ({
      id: p.id,
      artistId: p.artistId,
      content: p.content,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt,
    })),
  });
});
