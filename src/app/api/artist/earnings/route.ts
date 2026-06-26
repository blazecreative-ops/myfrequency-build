// GET /api/artist/earnings
// Live, itemized earnings for the logged-in artist. PRD §4.5.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentArtist } from "@/lib/session";

export async function GET() {
  const artist = await getCurrentArtist();
  if (!artist) return NextResponse.json({ error: "not an artist" }, { status: 403 });

  const orders = await db.order.findMany({
    where: { artistId: artist.id, status: "PAID" },
    include: { edition: true, release: true },
    orderBy: { createdAt: "desc" },
  });

  const totalCents = orders.reduce((s, o) => s + o.artistCents, 0);
  const platformCents = orders.reduce((s, o) => s + o.platformCents, 0);

  // Break down by release
  const byRelease = new Map<string, { title: string; orders: number; cents: number }>();
  for (const o of orders) {
    const key = o.release.id;
    const cur = byRelease.get(key) ?? { title: o.release.title, orders: 0, cents: 0 };
    cur.orders += 1;
    cur.cents += o.artistCents;
    byRelease.set(key, cur);
  }

  // Break down by edition
  const byEdition = new Map<string, { name: string; orders: number; cents: number }>();
  for (const o of orders) {
    const key = o.edition.slug;
    const cur = byEdition.get(key) ?? { name: o.edition.name, orders: 0, cents: 0 };
    cur.orders += 1;
    cur.cents += o.artistCents;
    byEdition.set(key, cur);
  }

  // Last-7-days sparkline
  const days: { date: string; cents: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const next = new Date(d);
    next.setDate(d.getDate() + 1);
    const cents = orders
      .filter((o) => o.createdAt >= d && o.createdAt < next)
      .reduce((s, o) => s + o.artistCents, 0);
    days.push({ date: d.toISOString().slice(0, 10), cents });
  }

  return NextResponse.json({
    artist: { stageName: artist.stageName, payoutSplit: artist.payoutSplit },
    summary: {
      totalCents,
      platformCents,
      orderCount: orders.length,
      payoutSplit: artist.payoutSplit,
    },
    byRelease: Array.from(byRelease.values()),
    byEdition: Array.from(byEdition.values()),
    recent: orders.slice(0, 8).map((o) => ({
      id: o.id,
      title: o.release.title,
      edition: o.edition.name,
      amountCents: o.amountCents,
      artistCents: o.artistCents,
      email: o.email,
      createdAt: o.createdAt,
    })),
    last7Days: days,
  });
}
