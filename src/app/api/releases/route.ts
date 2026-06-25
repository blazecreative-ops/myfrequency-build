// GET /api/releases
// List of published releases (with artist + editions). Drives the store index.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  const releases = await db.release.findMany({
    where: { publishedAt: { not: null } },
    include: {
      artist: true,
      editions: { orderBy: { ordinal: "asc" } },
    },
    orderBy: { publishedAt: "desc" },
  });
  return NextResponse.json({ releases });
}
