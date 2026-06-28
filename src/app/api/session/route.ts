// GET /api/session — backward-compat endpoint.
// Returns the NextAuth session overview.
import { NextResponse } from "next/server";
import { getSessionOverview } from "@/lib/session";

export async function GET() {
  return NextResponse.json(await getSessionOverview());
}
