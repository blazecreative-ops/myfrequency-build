// Stripe client — configured via environment variables.
//
// In production, set these in .env:
//   STRIPE_SECRET_KEY=sk_test_... (or sk_live_...)
//   STRIPE_PUBLISHABLE_KEY=pk_test_... (or pk_live_...)
//   STRIPE_WEBHOOK_SECRET=whsec_... (from Stripe Dashboard → Developers → Webhooks)
//
// When STRIPE_SECRET_KEY is not set, the app falls back to mock checkout
// (orders are marked PAID immediately, no real payment). This lets dev work
// without a Stripe account.

import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (stripeInstance) return stripeInstance;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  stripeInstance = new Stripe(key, {
    apiVersion: "2025-01-27.acacia" as Stripe.LatestApiVersion,
  });
  return stripeInstance;
}

export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function getPublishableKey(): string | null {
  return process.env.STRIPE_PUBLISHABLE_KEY ?? null;
}

export function getWebhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET ?? null;
}
