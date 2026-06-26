import { z } from "zod";

export const email = z.string().trim().toLowerCase().email().max(254);
export const password = z.string().min(8).max(256);
export const name = z.string().trim().min(1).max(100).optional();
export const positiveInt = z.number().int().positive();
export const nonNegativeInt = z.number().int().nonnegative();
export const slug = z.string().regex(/^[a-z0-9-]+$/).max(100);
export const solanaAddress = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).max(44);
export const centsAmount = z.number().int().nonnegative().max(1_000_000_00);
export const releaseSlug = slug;
export const editionSlug = z.enum(["release", "cut", "dub"]);

export const signupSchema = z.object({ email, password, name, role: z.enum(["FAN", "ARTIST"]).optional().default("FAN") });
export const checkoutSchema = z.object({ releaseSlug, editionSlug, amountCents: centsAmount.optional(), email: email.optional() });
export const coverArtGenerateSchema = z.object({
  releaseId: z.string().min(1).max(100),
  vibe: z.string().trim().min(1).max(500),
  controls: z.object({
    presetId: z.string().max(50), mood: z.string().max(50), palette: z.string().max(50), era: z.string().max(50), format: z.enum(["square", "cinematic"]),
  }).optional(),
});
export const vaultClaimSchema = z.object({ custodyTier: z.enum(["REGISTRY", "SELF_CUSTODY"]).optional().default("REGISTRY") });
export const perkPurchaseSchema = z.object({}).optional().default({});
export const subscribeSchema = z.object({ artistId: z.string().min(1).max(100), monthlyCents: centsAmount.optional() });
export const walletLinkSchema = z.object({ address: solanaAddress, label: z.string().max(50).optional() });
export const createPremiereSchema = z.object({
  releaseId: z.string().min(1).max(100), title: z.string().trim().min(1).max(200),
  scheduledStart: z.string().datetime(), scheduledEnd: z.string().datetime().optional(),
  accessType: z.enum(["OPEN", "FRONT_ROW", "TIER_GATED"]).optional().default("OPEN"),
  minStanding: nonNegativeInt.optional().default(0),
});

export class ValidationError extends Error {
  constructor(public fieldErrors: z.ZodError["formErrors"]) { super("validation failed"); this.name = "ValidationError"; }
}

export async function validateBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try { body = await req.json(); } catch { body = {}; }
  const result = schema.safeParse(body);
  if (!result.success) throw new ValidationError(result.error.formErrors);
  return result.data;
}
