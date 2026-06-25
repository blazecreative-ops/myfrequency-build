// POST /api/cover-art/generate
// Body: { releaseId: string, vibe: string, controls?: Partial<CoverArtControls> }
//
// Creates a CoverArtJob, runs generation synchronously (MVP — no queue yet),
// stores outputs as data: URLs in the job row, returns the job with outputs.
//
// PRD §8.2: per-image cost at these rates makes a "free cover art" artist
// perk genuinely affordable. We generate ONE option per call for MVP —
// artists iterate by calling again with tweaked controls.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import {
  buildPrompt,
  serializeControls,
  DEFAULT_CONTROLS,
  FORMATS,
  type CoverArtControls,
} from "@/lib/cover-art";
import { getProvider } from "@/lib/cover-art-provider";

export async function POST(req: Request) {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body?.releaseId || !body?.vibe?.trim()) {
    return NextResponse.json({ error: "releaseId and vibe required" }, { status: 400 });
  }

  // Verify the release belongs to this artist.
  const release = await db.release.findUnique({
    where: { id: body.releaseId },
    select: { id: true, artistId: true, title: true },
  });
  if (!release || release.artistId !== artist.id) {
    return NextResponse.json({ error: "release not found" }, { status: 404 });
  }

  // Merge supplied controls over defaults.
  const controls: CoverArtControls = { ...DEFAULT_CONTROLS, ...(body.controls ?? {}) };
  const format = FORMATS.find((f) => f.id === controls.format) ?? FORMATS[0];
  const prompt = buildPrompt(body.vibe, controls);

  // Create the job in PENDING, then flip to GENERATING, then SUCCEEDED/FAILED.
  const job = await db.coverArtJob.create({
    data: {
      releaseId: release.id,
      artistId: artist.id,
      vibe: body.vibe.trim(),
      controls: serializeControls(controls),
      prompt,
      provider: "zai",
      status: "GENERATING",
    },
  });

  try {
    const provider = getProvider();
    const img = await provider.generate(prompt, format.size);

    const outputs = [img];
    await db.coverArtJob.update({
      where: { id: job.id },
      data: {
        status: "SUCCEEDED",
        outputs: JSON.stringify(outputs),
        provider: provider.name,
      },
    });

    return NextResponse.json({
      ok: true,
      job: {
        id: job.id,
        releaseId: release.id,
        releaseTitle: release.title,
        vibe: body.vibe.trim(),
        controls,
        prompt,
        provider: provider.name,
        status: "SUCCEEDED",
        outputs,
        chosenIndex: null,
        pushed: false,
        createdAt: job.createdAt,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    await db.coverArtJob.update({
      where: { id: job.id },
      data: { status: "FAILED" },
    });
    return NextResponse.json(
      { ok: false, error: message, jobId: job.id },
      { status: 500 }
    );
  }
}
