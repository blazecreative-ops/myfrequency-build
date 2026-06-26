import { NextResponse } from "next/server";
import type { z } from "zod";
import { validateBody, ValidationError } from "@/lib/validation";
import { checkRateLimit, rateLimitResponse, rateLimitHeaders, type RateLimitKey } from "@/lib/rate-limit";

export type ApiHandlerContext<TBody = unknown> = { body: TBody; url: URL; req: Request };

export type ApiHandlerConfig<TBody> = { rateLimit?: RateLimitKey; body?: z.ZodType<TBody> };

export function apiHandler<TBody = unknown>(
  config: ApiHandlerConfig<TBody>,
  handler: (ctx: ApiHandlerContext<TBody>) => Promise<Response | NextResponse>
) {
  return async (req: Request): Promise<Response> => {
    let rl = null;
    if (config.rateLimit) {
      rl = checkRateLimit(req, config.rateLimit);
      if (!rl.allowed) return rateLimitResponse(rl);
    }
    try {
      let body: TBody;
      if (config.body) body = await validateBody(req, config.body);
      else body = (await req.json().catch(() => ({}))) as TBody;
      const url = new URL(req.url);
      const result = await handler({ body, url, req });
      if (rl && result instanceof NextResponse) {
        for (const [k, v] of Object.entries(rateLimitHeaders(rl))) result.headers.set(k, v);
      }
      return result;
    } catch (err) {
      if (err instanceof ValidationError) return NextResponse.json({ error: "validation failed", fieldErrors: err.fieldErrors }, { status: 400 });
      console.error("[apiHandler] error:", err);
      return NextResponse.json({ error: "internal server error" }, { status: 500 });
    }
  };
}

export function apiGetHandler(
  config: { rateLimit?: RateLimitKey },
  handler: (ctx: { url: URL; req: Request }) => Promise<Response | NextResponse>
) {
  return async (req: Request): Promise<Response> => {
    let rl = null;
    if (config.rateLimit) {
      rl = checkRateLimit(req, config.rateLimit);
      if (!rl.allowed) return rateLimitResponse(rl);
    }
    try {
      const url = new URL(req.url);
      const result = await handler({ url, req });
      if (rl && result instanceof NextResponse) {
        for (const [k, v] of Object.entries(rateLimitHeaders(rl))) result.headers.set(k, v);
      }
      return result;
    } catch (err) {
      console.error("[apiGetHandler] error:", err);
      return NextResponse.json({ error: "internal server error" }, { status: 500 });
    }
  };
}

export function paramAt(req: Request, index: number): string {
  const url = new URL(req.url);
  const segments = url.pathname.split("/").filter(Boolean);
  return segments[index] ?? "";
}
