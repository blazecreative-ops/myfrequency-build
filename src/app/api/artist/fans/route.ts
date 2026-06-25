// GET /api/artist/fans
// Returns the artist's owned fan list (with optional CSV export).
// PRD §4.3 — artists can export their fan list anytime. This promise is never
// quietly walled off.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";
import { tierName } from "@/lib/frequency";
import { toCsv, csvResponse, type CsvColumn } from "@/lib/csv";

type FanRow = {
  email: string;
  name: string;
  standing: number;
  balance: number;
  tier: string;
  totalSpentCents: number;
  orderCount: number;
  firstOrderAt: Date;
  lastOrderAt: Date | null;
  topEdition: string | null;
};

export async function GET(req: Request) {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const url = new URL(req.url);
  const format = url.searchParams.get("format");

  const links = await db.fanArtistLink.findMany({
    where: { artistId: artist.id },
    include: {
      fan: { include: { user: true } },
      status: true,
      orders: {
        where: { status: "PAID" },
        include: { edition: true, release: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const rows: FanRow[] = links.map((l) => ({
    email: l.email,
    name: l.fan.user.name ?? "",
    standing: l.status?.standing ?? 0,
    balance: l.status?.balance ?? 0,
    tier: tierName(l.status?.standing ?? 0),
    totalSpentCents: l.orders.reduce((s, o) => s + o.amountCents, 0),
    orderCount: l.orders.length,
    firstOrderAt: l.orders[l.orders.length - 1]?.createdAt ?? l.createdAt,
    lastOrderAt: l.orders[0]?.createdAt ?? null,
    topEdition: mostFrequent(l.orders.map((o) => o.edition.name)),
  }));

  if (format === "csv") {
    const columns: CsvColumn<FanRow>[] = [
      { header: "email", value: (r) => r.email },
      { header: "name", value: (r) => r.name },
      { header: "tier", value: (r) => r.tier },
      { header: "standing", value: (r) => r.standing },
      { header: "balance", value: (r) => r.balance },
      { header: "total_spent_usd", value: (r) => (r.totalSpentCents / 100).toFixed(2) },
      { header: "order_count", value: (r) => r.orderCount },
      { header: "first_order_at", value: (r) => r.firstOrderAt.toISOString() },
      { header: "last_order_at", value: (r) => r.lastOrderAt?.toISOString() ?? "" },
      { header: "top_edition", value: (r) => r.topEdition ?? "" },
    ];
    const filename = `my-frequency-fans-${artist.stageName.toLowerCase().replace(/\s+/g, "-")}.csv`;
    return csvResponse(filename, toCsv(rows, columns));
  }

  return NextResponse.json({ fans: rows });
}

function mostFrequent<T>(arr: T[]): T | null {
  if (arr.length === 0) return null;
  const counts = new Map<T, number>();
  for (const x of arr) counts.set(x, (counts.get(x) ?? 0) + 1);
  let best: T | null = null;
  let bestN = 0;
  for (const [k, n] of counts) {
    if (n > bestN) {
      best = k;
      bestN = n;
    }
  }
  return best;
}
