// POST /api/tip
// Mock tip — immediate PAID. Body: { artistId, amountCents, email? }
//
// This is the simpler sibling of /api/tip/stripe: no Stripe session, no
// redirect — just record the tip as PAID and award standing. The fan link
// is upserted so the tip counts toward the artist's owned audience.
//
// Standing award: 1 per whole dollar tipped (matches STANDING_PER_DOLLAR
// in /api/tip/stripe).
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { ensureFanArtistLink } from "@/lib/fan-link";
import { apiHandler } from "@/lib/api-handler";

const STANDING_PER_DOLLAR = 1;

const tipSchema = z.object({
  artistId: z.string().min(1).max(100),
  amountCents: z.number().int().min(100, "minimum $1").max(1_000_000_00),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
});

export const POST = apiHandler({ rateLimit: "checkout", body: tipSchema }, async ({ body }) => {
  const { artistId, amountCents, email: emailFromBody } = body;

  const artist = await db.artist.findUnique({
    where: { id: artistId },
    select: { id: true, stageName: true, payoutSplit: true },
  });
  if (!artist) return NextResponse.json({ error: "artist not found" }, { status: 404 });

  // Resolve the fan: logged-in fan, otherwise find/create by email.
  let fan = await getCurrentFan();
  const email = (emailFromBody ?? fan?.user.email ?? "").trim();
  if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });

  if (!fan) {
    let user = await db.user.findUnique({ where: { email } });
    if (!user) user = await db.user.create({ data: { email, role: "FAN", password: null } });
    fan = (await db.fan.findFirst({ where: { userId: user.id } })) ?? null;
    if (!fan) fan = await db.fan.create({ data: { userId: user.id } });
  }

  // Ensure the artist-owned relationship + Frequency status exist.
  const link = await ensureFanArtistLink(fan.id, artistId, email);

  // Award standing: 1 per whole dollar.
  const standingAward = Math.floor(amountCents / 100) * STANDING_PER_DOLLAR;
  if (standingAward > 0) {
    await db.fanStatus.update({
      where: { linkId: link.id },
      data: {
        balance: { increment: standingAward },
        standing: { increment: standingAward },
      },
    });
  }

  // Record the order. releaseId/editionId are nullable on Order so a tip
  // (which has no release/edition) can be a first-class Order row.
  const split = artist.payoutSplit;
  const artistCents = Math.round(amountCents * (split / 100));
  const platformCents = amountCents - artistCents;

  const order = await db.order.create({
    data: {
      fanId: fan.id,
      artistId,
      releaseId: null,
      editionId: null,
      fanLinkId: link.id,
      amountCents,
      artistCents,
      platformCents,
      status: "PAID",
      stripeSessionId: `tip_mock_${Date.now()}`,
      email,
    },
  });

  return NextResponse.json({
    ok: true,
    mock: true,
    orderId: order.id,
    amountCents,
    artistCents,
    artistName: artist.stageName,
    standingAwarded: standingAward,
    newStanding: link.status.standing + standingAward,
  });
});
