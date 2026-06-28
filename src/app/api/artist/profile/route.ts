// /api/artist/profile
// GET   — current artist's full profile
// PATCH — update stageName, bio, profileImageUrl, onboardingComplete
//
// Onboarding flow: the modal POSTs stageName+bio with onboardingComplete:true
// on first save. Subsequent edits reuse PATCH for any subset of fields.
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { apiGetHandler, apiHandler } from "@/lib/api-handler";

const patchSchema = z.object({
  stageName: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(2000).optional(),
  profileImageUrl: z.string().url().max(2048).nullable().optional(),
  onboardingComplete: z.boolean().optional(),
});

export const GET = apiGetHandler({ rateLimit: "read" }, async () => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  return NextResponse.json({
    artist: {
      id: artist.id,
      userId: artist.userId,
      stageName: artist.stageName,
      bio: artist.bio,
      profileImageUrl: artist.profileImageUrl,
      onboardingComplete: artist.onboardingComplete,
      payoutSplit: artist.payoutSplit,
      createdAt: artist.createdAt,
    },
  });
});

export const PATCH = apiHandler({ rateLimit: "write", body: patchSchema }, async ({ body }) => {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  // Build the update payload from supplied fields only.
  const data: {
    stageName?: string;
    bio?: string | null;
    profileImageUrl?: string | null;
    onboardingComplete?: boolean;
  } = {};
  if (body.stageName !== undefined) data.stageName = body.stageName;
  if (body.bio !== undefined) data.bio = body.bio;
  if (body.profileImageUrl !== undefined) data.profileImageUrl = body.profileImageUrl;
  if (body.onboardingComplete !== undefined) data.onboardingComplete = body.onboardingComplete;

  const updated = await db.artist.update({
    where: { id: artist.id },
    data,
  });

  return NextResponse.json({
    ok: true,
    artist: {
      id: updated.id,
      stageName: updated.stageName,
      bio: updated.bio,
      profileImageUrl: updated.profileImageUrl,
      onboardingComplete: updated.onboardingComplete,
      payoutSplit: updated.payoutSplit,
    },
  });
});
