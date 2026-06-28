// POST /api/checkout/stripe
// Body: { releaseSlug, editionSlug, amountCents?, email? }
//
// Creates a real Stripe Checkout Session for a release purchase.
// Returns the checkout URL — the frontend redirects to it.
// After payment, Stripe sends a webhook to /api/stripe/webhook which
// marks the order PAID and awards Frequency.
//
// When Stripe is not configured (no STRIPE_SECRET_KEY), falls back to
// the mock checkout flow (order created as PAID immediately).
//
// Validation: checkoutSchema (same as mock checkout)
// Rate limit: "checkout" bucket — 10/min per IP
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentFan } from "@/lib/session";
import { ensureFanArtistLink } from "@/lib/fan-link";
import { apiHandler } from "@/lib/api-handler";
import { checkoutSchema } from "@/lib/validation";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export const POST = apiHandler(
  { rateLimit: "checkout", body: checkoutSchema },
  async ({ body }) => {
    const { releaseSlug, editionSlug, amountCents, email: emailFromBody } = body;

    const release = await db.release.findUnique({
      where: { slug: releaseSlug },
      include: { artist: true, editions: true },
    });
    if (!release) return NextResponse.json({ error: "release not found" }, { status: 404 });

    const edition = release.editions.find((e) => e.slug === editionSlug);
    if (!edition) return NextResponse.json({ error: "edition not found" }, { status: 404 });

    const finalAmountCents = edition.pwyw
      ? Math.max(amountCents ?? edition.priceCents, edition.priceCents)
      : edition.priceCents;

    if (edition.limited && edition.claimedQty >= (edition.limitQty ?? 0)) {
      return NextResponse.json({ error: "sold out" }, { status: 409 });
    }

    // Resolve fan
    let fan = await getCurrentFan();
    const email = (emailFromBody ?? fan?.user.email ?? "").trim();
    if (!email) return NextResponse.json({ error: "email required" }, { status: 400 });

    if (!fan) {
      let user = await db.user.findUnique({ where: { email } });
      if (!user) {
        user = await db.user.create({ data: { email, role: "FAN", password: null } });
      }
      fan = (await db.fan.findFirst({ where: { userId: user.id } })) ?? null;
      if (!fan) fan = await db.fan.create({ data: { userId: user.id } });
    }

    // If Stripe is not configured, fall back to mock checkout
    const stripe = getStripe();
    if (!stripe || !isStripeConfigured()) {
      return mockCheckout(fan.id, release, edition, finalAmountCents, email);
    }

    // Create a PENDING order — webhook will mark it PAID
    const link = await ensureFanArtistLink(fan.id, release.artistId, email);
    const split = release.artist.payoutSplit;
    const artistCents = Math.round(finalAmountCents * (split / 100));
    const platformCents = finalAmountCents - artistCents;

    const order = await db.order.create({
      data: {
        fanId: fan.id,
        artistId: release.artistId,
        releaseId: release.id,
        editionId: edition.id,
        fanLinkId: link.id,
        amountCents: finalAmountCents,
        artistCents,
        platformCents,
        status: "PENDING",
        stripeSessionId: "", // will be set after session creation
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
            unit_amount: finalAmountCents,
            product_data: {
              name: `${release.title} — ${edition.name}`,
              description: edition.description,
            },
          },
        },
      ],
      metadata: {
        orderId: order.id,
        fanId: fan.id,
        artistId: release.artistId,
        releaseId: release.id,
        editionId: edition.id,
        editionSlug: edition.slug,
        frequencyAward: String(edition.frequencyAward),
        type: "purchase",
      },
      success_url: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/?checkout=success&order=${order.id}`,
      cancel_url: `${process.env.NEXTAUTH_URL ?? "http://localhost:3000"}/?checkout=cancelled`,
    });

    // Update order with Stripe session ID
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

// Mock checkout fallback — creates order as PAID immediately
async function mockCheckout(
  fanId: string,
  release: { id: string; artistId: string; artist: { payoutSplit: number; stageName: string } },
  edition: { id: string; slug: string; name: string; frequencyAward: number; limited: boolean; limitQty: number | null; claimedQty: number },
  amountCents: number,
  email: string
) {
  const link = await ensureFanArtistLink(fanId, release.artistId, email);

  await db.fanStatus.update({
    where: { linkId: link.id },
    data: {
      balance: { increment: edition.frequencyAward },
      standing: { increment: edition.frequencyAward },
    },
  });

  const split = release.artist.payoutSplit;
  const artistCents = Math.round(amountCents * (split / 100));
  const platformCents = amountCents - artistCents;

  const order = await db.order.create({
    data: {
      fanId,
      artistId: release.artistId,
      releaseId: release.id,
      editionId: edition.id,
      fanLinkId: link.id,
      amountCents,
      artistCents,
      platformCents,
      status: "PAID",
      stripeSessionId: `mock_${Date.now()}`,
      email,
    },
  });

  if (edition.limited) {
    await db.edition.update({
      where: { id: edition.id },
      data: { claimedQty: { increment: 1 } },
    });
  }

  const newStanding = link.status.standing + edition.frequencyAward;
  return NextResponse.json({
    ok: true,
    stripe: false,
    mock: true,
    orderId: order.id,
    amountCents,
    artistCents,
    edition: { slug: edition.slug, name: edition.name },
    frequencyEarned: edition.frequencyAward,
    newStanding,
  });
}
