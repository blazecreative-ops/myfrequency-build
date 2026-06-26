// POST /api/cover-art/jobs/[id]/select
// Body: { chosenIndex: number }
//
// Artist picks one of the generated options. Sets chosenIndex on the job
// and pushes the chosen asset onto Release.coverUrl + Release.artStill
// (replacing the placeholder CSS gradients with the real image).
//
// PRD §8.3: "Artists confirm/own the final art before it attaches to a release."
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { deserializeOutputs } from "@/lib/cover-art";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (typeof body?.chosenIndex !== "number") {
    return NextResponse.json({ error: "chosenIndex required" }, { status: 400 });
  }

  const job = await db.coverArtJob.findUnique({
    where: { id },
    include: { release: true },
  });
  if (!job || job.artistId !== artist.id) {
    return NextResponse.json({ error: "job not found" }, { status: 404 });
  }
  if (job.status !== "SUCCEEDED") {
    return NextResponse.json({ error: "job not succeeded" }, { status: 400 });
  }

  const outputs = deserializeOutputs(job.outputs);
  if (body.chosenIndex < 0 || body.chosenIndex >= outputs.length) {
    return NextResponse.json({ error: "chosenIndex out of range" }, { status: 400 });
  }

  const chosen = outputs[body.chosenIndex];

  // Push the chosen asset onto the release.
  // coverUrl is the canonical cover image; artStill is what the cinematic
  // frame's "cover art" view shows. We use the image URL for both — the
  // cinematic frame will render it as a background-image.
  await db.release.update({
    where: { id: job.releaseId },
    data: {
      coverUrl: chosen.url,
      // Override the placeholder CSS gradient with the real image.
      artStill: `url("${chosen.url}") center/cover`,
    },
  });

  const updated = await db.coverArtJob.update({
    where: { id: job.id },
    data: { chosenIndex: body.chosenIndex, pushed: true },
  });

  return NextResponse.json({
    ok: true,
    job: {
      id: updated.id,
      chosenIndex: updated.chosenIndex,
      pushed: updated.pushed,
    },
    release: {
      id: job.release.id,
      title: job.release.title,
      coverUrl: chosen.url,
    },
  });
}
