// POST /api/stripe/webhook
//
// Receives Stripe webhook events (payment completed, etc.).
// Verifies the signature using STRIPE_WEBHOOK_SECRET.
// On checkout.session.completed: marks the order PAID, awards Frequency,
// increments claimed count for limited editions.
//
// This route reads the raw body (not JSON) for signature verification.
// It does NOT use apiHandler — it handles its own parsing.
//
// To set up locally:
// 1. Install Stripe CLI: https://stripe.com/docs/stripe-cli
// 2. Run: stripe listen --forward-to localhost:3000/api/stripe/webhook
// 3. Copy the webhook secret (whsec_...) to .env as STRIPE_WEBHOOK_SECRET
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getStripe, getWebhookSecret } from "@/lib/stripe";
import type Stripe from "stripe";

export async function POST(req: Request) {
  const stripe = getStripe();
  const webhookSecret = getWebhookSecret();

  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "stripe not configured" }, { status: 501 });
  }

  // Get the raw body for signature verification
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "invalid signature";
    console.error("[stripe webhook] signature verification failed:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // Handle the event
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(session);
        break;
      }
      default:
        // Unhandled event type — log but don't error
        console.log(`[stripe webhook] unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] handler error:", err);
    return NextResponse.json({ error: "webhook handler failed" }, { status: 500 });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const metadata = session.metadata;
  if (!metadata || !metadata.orderId) {
    console.error("[stripe webhook] no orderId in session metadata");
    return;
  }

  const orderId = metadata.orderId;
  const type = metadata.type ?? "purchase";

  // Find the pending order
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { edition: true, release: { include: { artist: true } } },
  });

  if (!order) {
    console.error(`[stripe webhook] order not found: ${orderId}`);
    return;
  }

  // Already processed? (webhooks can be sent multiple times)
  if (order.status === "PAID") {
    console.log(`[stripe webhook] order ${orderId} already PAID — skipping`);
    return;
  }

  // Mark order as PAID
  await db.order.update({
    where: { id: orderId },
    data: {
      status: "PAID",
      stripeSessionId: session.id,
    },
  });

  if (type === "purchase" && order.editionId && order.fanLinkId) {
    // Award Frequency for release purchases
    const edition = order.edition;
    if (edition) {
      await db.fanStatus.update({
        where: { linkId: order.fanLinkId },
        data: {
          balance: { increment: edition.frequencyAward },
          standing: { increment: edition.frequencyAward },
        },
      });

      // Increment claimed count for limited editions
      if (edition.limited) {
        await db.edition.update({
          where: { id: edition.id },
          data: { claimedQty: { increment: 1 } },
        });
      }
    }
  } else if (type === "tip" && order.fanLinkId) {
    // Award Frequency for tips: 1 standing per dollar
    const standingAward = Math.floor(order.amountCents / 100);
    await db.fanStatus.update({
      where: { linkId: order.fanLinkId },
      data: {
        balance: { increment: standingAward },
        standing: { increment: standingAward },
      },
    });
  }

  console.log(`[stripe webhook] order ${orderId} marked PAID — ${type}`);
}
