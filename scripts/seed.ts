// Seed: Selah Royale — Goldenhour
// Mirrors the cinematic-release.html prototype exactly so the storefront looks
// identical to the validated mock on first load.
//
// Run with: bun run db:seed  (script added to package.json)

import { PrismaClient } from "@prisma/client";
import { hashPassword, DEMO_PASSWORD } from "../src/lib/password";

const db = new PrismaClient();

async function main() {
  const hashedPassword = await hashPassword(DEMO_PASSWORD);

  // ── Artist account ─────────────────────────────────────────────────
  const artistUser = await db.user.upsert({
    where: { email: "selah@myfrequency.app" },
    update: { password: hashedPassword },
    create: {
      email: "selah@myfrequency.app",
      name: "Selah Royale",
      password: hashedPassword,
      role: "ARTIST",
    },
  });

  const artist = await db.artist.upsert({
    where: { userId: artistUser.id },
    update: {},
    create: {
      userId: artistUser.id,
      stageName: "Selah Royale",
      bio: "Direct-to-fan. Music-first. Every release is a cinematic object, not a file.",
      payoutSplit: 90,
    },
  });

  // ── Release: Goldenhour ────────────────────────────────────────────
  const release = await db.release.upsert({
    where: { slug: "goldenhour" },
    update: {},
    create: {
      artistId: artist.id,
      title: "Goldenhour",
      slug: "goldenhour",
      description:
        "The lead single from Selah Royale. One cinematic object — audio, video, and the world around it, sold as one ownable experience.",
      videoStill:
        "radial-gradient(120% 90% at 72% 18%, rgba(240,180,90,.55), transparent 55%), radial-gradient(140% 120% at 30% 100%, rgba(181,85,58,.5), transparent 60%), linear-gradient(165deg,#3a2a1c,#160f0a)",
      artStill:
        "radial-gradient(90% 90% at 50% 40%, rgba(232,162,61,.3), transparent 60%), linear-gradient(180deg,#241a12,#120c08)",
      durationSec: 222,
      premiereLive: true,
      publishedAt: new Date(),
    },
  });

  // ── Media items (typed — PRD §4.1) ────────────────────────────────
  await db.mediaItem.deleteMany({ where: { releaseId: release.id } });
  await db.mediaItem.createMany({
    data: [
      {
        releaseId: release.id,
        type: "AUDIO",
        title: "The single — lossless audio",
        unlockFrom: "release",
        ordinal: 0,
      },
      {
        releaseId: release.id,
        type: "VIDEO",
        title: "Official video — 2:1, shot on location",
        unlockFrom: "release",
        ordinal: 1,
      },
      {
        releaseId: release.id,
        type: "VIDEO",
        title: "Extended cut + cover art file",
        unlockFrom: "cut",
        ordinal: 2,
      },
      {
        releaseId: release.id,
        type: "VIDEO",
        title: "Behind-the-scenes reel",
        unlockFrom: "cut",
        ordinal: 3,
      },
      {
        releaseId: release.id,
        type: "IMAGE",
        title: "Full stems + your name in the credits",
        unlockFrom: "dub",
        ordinal: 4,
      },
      {
        releaseId: release.id,
        type: "IMAGE",
        title: "48-hour early access",
        unlockFrom: "dub",
        ordinal: 5,
      },
    ],
  });

  // ── Editions (PRD §4.2) ───────────────────────────────────────────
  await db.edition.deleteMany({ where: { releaseId: release.id } });
  await db.edition.createMany({
    data: [
      {
        releaseId: release.id,
        slug: "release",
        code: "ED. 01 — open",
        name: "The Release",
        description:
          "The single and the official video. Yours to keep, download, and play anywhere.",
        priceCents: 700,
        pwyw: true,
        ordinal: 0,
        frequencyAward: 40,
      },
      {
        releaseId: release.id,
        slug: "cut",
        code: "ED. 02 — deluxe",
        name: "Director's Cut",
        description:
          "Everything above, plus the extended cut, the cover art file, and a behind-the-scenes reel.",
        priceCents: 1800,
        pwyw: false,
        ordinal: 1,
        frequencyAward: 80,
      },
      {
        releaseId: release.id,
        slug: "dub",
        code: "ED. 03 — collector",
        name: "Dubplate",
        description:
          "The whole object, full stems, your name in the credits, and 48-hour early access.",
        priceCents: 4500,
        pwyw: false,
        limited: true,
        limitQty: 100,
        claimedQty: 37,
        ordinal: 2,
        frequencyAward: 180,
      },
    ],
  });

  // ── Demo fan account ──────────────────────────────────────────────
  const fanUser = await db.user.upsert({
    where: { email: "fan@myfrequency.app" },
    update: { password: hashedPassword },
    create: {
      email: "fan@myfrequency.app",
      name: "Demo Fan",
      password: hashedPassword,
      role: "FAN",
    },
  });
  const fan = await db.fan.upsert({
    where: { userId: fanUser.id },
    update: {},
    create: { userId: fanUser.id },
  });

  const editions = await db.edition.findMany({
    where: { releaseId: release.id },
    orderBy: { ordinal: "asc" },
  });
  const rel = editions.find((e) => e.slug === "release")!;

  // Link demo fan to artist + create empty FanStatus
  const link = await db.fanArtistLink.upsert({
    where: { artistId_fanId: { artistId: artist.id, fanId: fan.id } },
    update: {},
    create: {
      artistId: artist.id,
      fanId: fan.id,
      email: fanUser.email,
    },
  });
  await db.fanStatus.upsert({
    where: { linkId: link.id },
    update: {},
    create: { linkId: link.id, balance: 0, standing: 0 },
  });

  // Sample orders from synthetic fans so the artist dashboard has data on first load.
  const sampleOrders: Array<{
    email: string;
    name: string;
    editionSlug: string;
    amountCents: number;
    createdAt: Date;
  }> = [
    { email: "alex@demo.fan", name: "Alex", editionSlug: "release", amountCents: 1200, createdAt: daysAgo(2) },
    { email: "kit@demo.fan", name: "Kit", editionSlug: "cut", amountCents: 1800, createdAt: daysAgo(2) },
    { email: "mara@demo.fan", name: "Mara", editionSlug: "release", amountCents: 1500, createdAt: daysAgo(1) },
    { email: "jules@demo.fan", name: "Jules", editionSlug: "dub", amountCents: 4500, createdAt: daysAgo(1) },
    { email: "remy@demo.fan", name: "Remy", editionSlug: "release", amountCents: 900, createdAt: hoursAgo(8) },
    { email: "theo@demo.fan", name: "Theo", editionSlug: "cut", amountCents: 1800, createdAt: hoursAgo(3) },
  ];

  for (const s of sampleOrders) {
    const ed = editions.find((e) => e.slug === s.editionSlug)!;
    let sampleFan = await db.fan.findFirst({
      where: { user: { email: s.email } },
    });
    if (!sampleFan) {
      const u = await db.user.create({
        data: {
          email: s.email,
          name: s.name,
          password: null,
          role: "FAN",
        },
      });
      sampleFan = await db.fan.create({ data: { userId: u.id } });
    }

    const sampleLink = await db.fanArtistLink.upsert({
      where: { artistId_fanId: { artistId: artist.id, fanId: sampleFan.id } },
      update: {},
      create: {
        artistId: artist.id,
        fanId: sampleFan.id,
        email: s.email,
      },
    });
    await db.fanStatus.upsert({
      where: { linkId: sampleLink.id },
      update: {},
      create: { linkId: sampleLink.id, balance: 0, standing: 0 },
    });

    const artistCents = Math.round(s.amountCents * (artist.payoutSplit / 100));
    await db.order.create({
      data: {
        fanId: sampleFan.id,
        artistId: artist.id,
        releaseId: release.id,
        editionId: ed.id,
        fanLinkId: sampleLink.id,
        amountCents: s.amountCents,
        artistCents,
        platformCents: s.amountCents - artistCents,
        status: "PAID",
        email: s.email,
        createdAt: s.createdAt,
        updatedAt: s.createdAt,
      },
    });

    if (ed.slug === "dub") {
      await db.edition.update({
        where: { id: ed.id },
        data: { claimedQty: { increment: 1 } },
      });
    }

    // Award Frequency standing for the synthetic fan
    await db.fanStatus.update({
      where: { linkId: sampleLink.id },
      data: {
        balance: { increment: ed.frequencyAward },
        standing: { increment: ed.frequencyAward },
      },
    });
  }

  // One order for the demo fan, so the storefront shows "owned"
  const artistCut = Math.round(1200 * (artist.payoutSplit / 100));
  await db.order.create({
    data: {
      fanId: fan.id,
      artistId: artist.id,
      releaseId: release.id,
      editionId: rel.id,
      fanLinkId: link.id,
      amountCents: 1200,
      artistCents: artistCut,
      platformCents: 1200 - artistCut,
      status: "PAID",
      email: fanUser.email,
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
  });
  await db.fanStatus.update({
    where: { linkId: link.id },
    data: { balance: { increment: 40 }, standing: { increment: 40 } },
  });

  console.log("✓ Seed complete");
  console.log(`  Artist: ${artist.stageName} (${artistUser.email})`);
  console.log(`  Release: ${release.title} with ${editions.length} editions`);
  console.log(`  Sample orders: ${sampleOrders.length + 1}`);
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}
function hoursAgo(n: number): Date {
  const d = new Date();
  d.setHours(d.getHours() - n);
  return d;
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
