// POST /api/artist/releases/create
// Body: { title, description?, videoStill?, artStill?, durationSec?, editions? }
//
// Creates a new release for the logged-in artist. Auto-generates slug from
// title. If no editions provided, creates the 3 default editions (Release,
// Director's Cut, Dubplate) matching the prototype. Creates default media
// items so the artist can upload audio/video immediately.
//
// Validation: releaseCreateSchema
// Rate limit: "write" bucket — 30/min per IP.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { apiHandler } from "@/lib/api-handler";
import { z } from "zod";

// Default gradients — same palette as the prototype
const DEFAULT_VIDEO_STILL =
  "radial-gradient(120% 90% at 72% 18%, rgba(240,180,90,.55), transparent 55%), radial-gradient(140% 120% at 30% 100%, rgba(181,85,58,.5), transparent 60%), linear-gradient(165deg,#3a2a1c,#160f0a)";
const DEFAULT_ART_STILL =
  "radial-gradient(90% 90% at 50% 40%, rgba(232,162,61,.3), transparent 60%), linear-gradient(180deg,#241a12,#120c08)";

// Preset gradients the artist can pick from in the publisher UI
export const GRADIENT_PRESETS = [
  { id: "sun-drenched", name: "Sun-drenched", videoStill: DEFAULT_VIDEO_STILL, artStill: DEFAULT_ART_STILL },
  {
    id: "noir",
    name: "Noir",
    videoStill:
      "radial-gradient(80% 80% at 50% 30%, rgba(60,60,70,.4), transparent 60%), linear-gradient(180deg,#0a0a0f,#000)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(180,180,200,.15), transparent 60%), linear-gradient(180deg,#0a0a0f,#000)",
  },
  {
    id: "neon",
    name: "Neon dusk",
    videoStill:
      "radial-gradient(100% 100% at 20% 80%, rgba(255,0,128,.3), transparent 50%), radial-gradient(100% 100% at 80% 20%, rgba(0,200,255,.3), transparent 50%), linear-gradient(135deg,#1a0a2a,#0a1a2a)",
    artStill:
      "radial-gradient(60% 60% at 50% 40%, rgba(255,0,128,.2), transparent 60%), linear-gradient(180deg,#1a0a2a,#0a1a2a)",
  },
  {
    id: "ocean",
    name: "Deep ocean",
    videoStill:
      "radial-gradient(120% 100% at 50% 0%, rgba(20,80,120,.5), transparent 60%), linear-gradient(180deg,#0a1a2a,#000814)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(20,80,120,.3), transparent 60%), linear-gradient(180deg,#0a1a2a,#000814)",
  },
  {
    id: "clay",
    name: "Dubplate clay",
    videoStill:
      "radial-gradient(100% 90% at 40% 60%, rgba(181,85,58,.4), transparent 55%), linear-gradient(165deg,#2a1810,#100a08)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(232,162,61,.25), transparent 60%), linear-gradient(180deg,#1a1208,#0a0604)",
  },
] as const;

// Default editions — mirrors the Goldenhour seed
const DEFAULT_EDITIONS = [
  {
    slug: "release",
    code: "ED. 01 — open",
    name: "The Release",
    description: "The single and the official video. Yours to keep, download, and play anywhere.",
    priceCents: 700,
    pwyw: true,
    limited: false,
    limitQty: null,
    ordinal: 0,
    frequencyAward: 40,
  },
  {
    slug: "cut",
    code: "ED. 02 — deluxe",
    name: "Director's Cut",
    description: "Everything above, plus the extended cut, the cover art file, and a behind-the-scenes reel.",
    priceCents: 1800,
    pwyw: false,
    limited: false,
    limitQty: null,
    ordinal: 1,
    frequencyAward: 80,
  },
  {
    slug: "dub",
    code: "ED. 03 — collector",
    name: "Dubplate",
    description: "The whole object, full stems, your name in the credits, and 48-hour early access.",
    priceCents: 4500,
    pwyw: false,
    limited: true,
    limitQty: 100,
    ordinal: 2,
    frequencyAward: 180,
  },
];

// Default media items — mirrors the Goldenhour seed
const DEFAULT_MEDIA_ITEMS = [
  { type: "AUDIO" as const, title: "The single — lossless audio", unlockFrom: "release", ordinal: 0 },
  { type: "VIDEO" as const, title: "Official video — 2:1, shot on location", unlockFrom: "release", ordinal: 1 },
  { type: "VIDEO" as const, title: "Extended cut + cover art file", unlockFrom: "cut", ordinal: 2 },
  { type: "VIDEO" as const, title: "Behind-the-scenes reel", unlockFrom: "cut", ordinal: 3 },
  { type: "IMAGE" as const, title: "Full stems + your name in the credits", unlockFrom: "dub", ordinal: 4 },
  { type: "IMAGE" as const, title: "48-hour early access", unlockFrom: "dub", ordinal: 5 },
];

const releaseCreateSchema = z.object({
  title: z.string().trim().min(1, "title required").max(200),
  description: z.string().max(2000).optional(),
  videoStill: z.string().max(1000).optional(),
  artStill: z.string().max(1000).optional(),
  durationSec: z.number().int().positive().max(3600).optional(),
  // Optional custom editions — if omitted, uses defaults
  editions: z
    .array(
      z.object({
        slug: z.string().min(1).max(50),
        code: z.string().min(1).max(50),
        name: z.string().min(1).max(100),
        description: z.string().max(500),
        priceCents: z.number().int().nonnegative(),
        pwyw: z.boolean(),
        limited: z.boolean(),
        limitQty: z.number().int().positive().nullable(),
        frequencyAward: z.number().int().nonnegative(),
      })
    )
    .optional(),
});

// Generate a URL-safe slug from a title
function slugify(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export const POST = apiHandler(
  { rateLimit: "write", body: releaseCreateSchema },
  async ({ body }) => {
    const artist = await getCurrentArtist();
    if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

    // Generate slug, ensure uniqueness
    let baseSlug = slugify(body.title);
    if (!baseSlug) baseSlug = `release-${Date.now()}`;
    let slug = baseSlug;
    let suffix = 1;
    while (await db.release.findUnique({ where: { slug } })) {
      suffix++;
      slug = `${baseSlug}-${suffix}`;
    }

    const editions = body.editions ?? DEFAULT_EDITIONS;
    const videoStill = body.videoStill ?? DEFAULT_VIDEO_STILL;
    const artStill = body.artStill ?? DEFAULT_ART_STILL;
    const durationSec = body.durationSec ?? 222;

    // Create release + editions + media items in a transaction
    const release = await db.$transaction(async (tx) => {
      const r = await tx.release.create({
        data: {
          artistId: artist.id,
          title: body.title,
          slug,
          description: body.description,
          videoStill,
          artStill,
          durationSec,
          premiereLive: false,
          publishedAt: new Date(),
        },
      });

      // Create editions
      for (const ed of editions) {
        await tx.edition.create({
          data: {
            releaseId: r.id,
            slug: ed.slug,
            code: ed.code,
            name: ed.name,
            description: ed.description,
            priceCents: ed.priceCents,
            pwyw: ed.pwyw,
            limited: ed.limited,
            limitQty: ed.limitQty,
            claimedQty: 0,
            ordinal: ed.ordinal ?? 0,
            frequencyAward: ed.frequencyAward,
          },
        });
      }

      // Create default media items
      for (const mi of DEFAULT_MEDIA_ITEMS) {
        await tx.mediaItem.create({
          data: {
            releaseId: r.id,
            type: mi.type,
            title: mi.title,
            url: null, // artist uploads via media manager
            unlockFrom: mi.unlockFrom,
            ordinal: mi.ordinal,
          },
        });
      }

      return r;
    });

    return NextResponse.json({
      ok: true,
      release: {
        id: release.id,
        title: release.title,
        slug: release.slug,
        description: release.description,
        publishedAt: release.publishedAt,
      },
    });
  }
);

// Export presets for the UI
export { GRADIENT_PRESETS as gradientPresets };
