// GET /api/session
// POST /api/session { role: "artist" | "fan" | null }
import { NextResponse } from "next/server";
import {
  getSessionOverview,
  setCurrentSession,
  clearSession,
  type DemoRole,
} from "@/lib/session";

export async function GET() {
  return NextResponse.json(await getSessionOverview());
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.role === "artist" || body.role === "fan") {
    await setCurrentSession(body.role as DemoRole);
    return NextResponse.json({ ok: true, role: body.role });
  }
  if (body.role === null || body.logout) {
    await clearSession();
    return NextResponse.json({ ok: true, role: null });
  }
  return NextResponse.json({ error: "invalid role" }, { status: 400 });
}
