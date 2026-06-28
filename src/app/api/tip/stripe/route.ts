// POST /api/tip/stripe
// Body: { artistId, amountCents, email? }
//
// Creates a Stripe Checkout Session for a tip.
// When Stripe is not configured, falls back to mock tip (immediate PAID).
//
// Validation: tipSchema (artistId required, amountCents 100-$10,000)
// Rate limit: "checkout" bucket — 10/min per IP
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { ensureFanArtistLink } from "@/lib/fan-link";
import { apiHandler } from "@/lib/api-handler";
import { z } from "zod";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

const tipSchema = z.object({
  artistId: z.string().min(1).max(100),
  amountCents: z.number().int().min(100, "minimum $1").max(1_000_000_00),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
});

const STANDING_PER_DOLLAR = 1;

export const POST = apiHandler(
  { rateLimit: "checkout", body: tipSchema },
  async ({ body }) => {
    const { artistId, amountCents, email: emailFromBody } = body;

    const artist = await db.artist.findUnique({
      where: { id: artistId },
      select: { id: true, stageName: true, payoutSplit: true },
    });
    if (!artist) return NextResponse.json({ error: "artist not found" }, { status: 404 });

    let fan = await getCurrentFan();
    const email = (emailFromBody ?? fan?.user.email ?? "").trim();
    if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });

    if (!fan) {
      let user = await db.user.findUnique({ where: { email } });
      if (!user) user = await db.user.create({ data: { email, role: "FAN", password: null } });
      fan = (await db.fan.findFirst({ where: { userId: user.id } })) ?? null;
      if (!fan) fan = await db.fan.create({ data: { userId: user.id } });
    }

    const link = await ensureFanArtistLink(fan.id, artistId, email);

    // If Stripe is not configured, fall back to mock tip
    const stripe = getStripe();
    if (!stripe || !isStripeConfigured()) {
      return mockTip(fan.id, artistId, artist, amountCents, email, link);
    }

    // Create PENDING order for the tip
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
        status: "PENDING",
        stripeSessionId: "",
        email,
      },
    });

    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: amountCents,
            product_data: {
              name: `Tip to ${artist.stageName}`,
              description: "Support the artist directly.",
            },
          },
        },
      ],
      metadata: {
        orderId: order.id,
        fanId: fan.id,
        artistId,
        type: "tip",
      },
      success_url: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/?tip=success&order=${order.id}`,
      cancel_url: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/?tip=cancelled`,
    });

    await db.order.update({
      where: { id: order.id },
      data: { stripeSessionId: session.id },
    });

    return NextResponse.json({
      ok: true,
      stripe: true,
      checkoutUrl: session.url,
      orderId: order.id,
    });
  }
);

async function mockTip(
  fanId: string,
  artistId: string,
  artist: { stageName: string; payoutSplit: number },
  amountCents: number,
  email: string,
  link: { id: string; status: { standing: number } }
) {
  const standingAward = Math.floor(amountCents / 100) * STANDING_PER_DOLLAR;

  await db.fanStatus.update({
    where: { linkId: link.id },
    data: {
      balance: { increment: standingAward },
      standing: { increment: standingAward },
    },
  });

  const split = artist.payoutSplit;
  const artistCents = Math.round(amountCents * (split / 100));
  const platformCents = amountCents - artistCents;

  const order = await db.order.create({
    data: {
      fanId,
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
    stripe: false,
    mock: true,
    orderId: order.id,
    amountCents,
    artistCents,
    artistName: artist.stageName,
    standingAwarded: standingAward,
    newStanding: link.status.standing + standingAward,
  });
}
