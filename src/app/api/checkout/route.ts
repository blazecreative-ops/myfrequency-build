// POST /api/checkout
// Body: { releaseSlug: string, editionSlug: string, amountCents?: number, email?: string }
//
// Phase 1 mock checkout. In production this would create a Stripe Checkout
// Session and redirect; here we just record the order as PAID (no payment
// was actually collected). The shape of the order row matches what a real
// Stripe webhook would write, so Phase 2 can swap the create path without
// touching the data model.
//
// Side effects (PRD §4.3 + §5):
//   - Creates/upserts the FanArtistLink (artist-owned relationship)
//   - Increments edition.claimedQty for limited editions
//   - Awards Frequency (balance + standing) per edition.frequencyAward
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !body.releaseSlug || !body.editionSlug) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  const release = await db.release.findUnique({
    where: { slug: body.releaseSlug },
    include: {
      artist: true,
      editions: true,
    },
  });
  if (!release) return NextResponse.json({ error: "release not found" }, { status: 404 });

  const edition = release.editions.find((e) => e.slug === body.editionSlug);
  if (!edition) return NextResponse.json({ error: "edition not found" }, { status: 404 });

  // Determine the final amount. For PWYW editions, use the supplied amount
  // clamped to the floor; for fixed editions, ignore the body and use the list price.
  const amountCents = edition.pwyw
    ? Math.max(Number(body.amountCents) || edition.priceCents, edition.priceCents)
    : edition.priceCents;

  // Limited-edition stock check.
  if (edition.limited && edition.claimedQty >= (edition.limitQty ?? 0)) {
    return NextResponse.json({ error: "sold out" }, { status: 409 });
  }

  // Resolve fan: prefer the logged-in fan, otherwise create/find by email.
  // This is the "fans pay in normal money" path (PRD §7.3) — no wallet needed.
  let fan = await getCurrentFan();
  const email = (body.email ?? fan?.user.email ?? "").trim();
  if (!email) {
    return NextResponse.json({ error: "email required" }, { status: 400 });
  }

  if (!fan) {
    let user = await db.user.findUnique({ where: { email } });
    if (!user) {
      user = await db.user.create({
        data: { email, role: "FAN", password: "demo" },
      });
    }
    fan = (await db.fan.findFirst({ where: { userId: user.id } })) ?? null;
    if (!fan) {
      fan = await db.fan.create({ data: { userId: user.id } });
    }
  }

  // The artist-owned fan relationship. PRD §4.3 — every purchase creates one.
  const link = await db.fanArtistLink.upsert({
    where: { artistId_fanId: { artistId: release.artistId, fanId: fan.id } },
    update: { email },
    create: {
      artistId: release.artistId,
      fanId: fan.id,
      email,
    },
  });

  // Frequency economy (PRD §5). Standing + balance both increment on earn.
  const status = await db.fanStatus.upsert({
    where: { linkId: link.id },
    update: {},
    create: { linkId: link.id, balance: 0, standing: 0 },
  });
  await db.fanStatus.update({
    where: { linkId: link.id },
    data: {
      balance: { increment: edition.frequencyAward },
      standing: { increment: edition.frequencyAward },
    },
  });

  // Record the order. Split is rounded to keep cents consistent.
  const split = release.artist.payoutSplit;
  const artistCents = Math.round(amountCents * (split / 100));
  const platformCents = amountCents - artistCents;

  const order = await db.order.create({
    data: {
      fanId: fan.id,
      artistId: release.artistId,
      releaseId: release.id,
      editionId: edition.id,
      fanLinkId: link.id,
      amountCents,
      artistCents,
      platformCents,
      status: "PAID", // mock — real flow sets PENDING then webhook marks PAID
      stripeSessionId: `mock_${Date.now()}`,
      email,
    },
  });

  // Increment claimed count for limited editions.
  if (edition.limited) {
    await db.edition.update({
      where: { id: edition.id },
      data: { claimedQty: { increment: 1 } },
    });
  }

  const newStanding = status.standing + edition.frequencyAward;
  return NextResponse.json({
    ok: true,
    orderId: order.id,
    amountCents,
    artistCents,
    edition: { slug: edition.slug, name: edition.name },
    frequencyEarned: edition.frequencyAward,
    newStanding,
  });
}
