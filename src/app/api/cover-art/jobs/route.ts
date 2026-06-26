// GET /api/cover-art/jobs
// Returns recent cover-art jobs for the logged-in artist, newest first.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { deserializeControls, deserializeOutputs } from "@/lib/cover-art";

export async function GET() {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const jobs = await db.coverArtJob.findMany({
    where: { artistId: artist.id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { release: { select: { id: true, title: true, slug: true } } },
  });

  return NextResponse.json({
    jobs: jobs.map((j) => ({
      id: j.id,
      releaseId: j.releaseId,
      releaseTitle: j.release.title,
      releaseSlug: j.release.slug,
      vibe: j.vibe,
      controls: deserializeControls(j.controls),
      prompt: j.prompt,
      provider: j.provider,
      status: j.status,
      outputs: deserializeOutputs(j.outputs),
      chosenIndex: j.chosenIndex,
      pushed: j.pushed,
      createdAt: j.createdAt,
    })),
  });
}
