// Seed: spend perks + subscriptions
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const PERKS = [
  { slug: "early", name: "Skip the line", description: "48-hour early access to the next drop", costFreq: 50, type: "EARLY_ACCESS", consumable: false, ordinal: 0 },
  { slug: "disc", name: "15% off your next release", description: "a thank-you for showing up", costFreq: 80, type: "DISCOUNT", consumable: true, ordinal: 1 },
  { slug: "front", name: "Front row at the premiere", description: "premiere-room access", costFreq: 40, type: "PREMIERE_ACCESS", consumable: false, ordinal: 2 },
  { slug: "stems", name: "Unlock the stem pack", description: "make your own version", costFreq: 120, type: "STEM_UNLOCK", consumable: false, ordinal: 3 },
] as const;

async function main() {
  const artist = await db.artist.findFirst({ where: { user: { email: "selah@myfrequency.app" } } });
  if (!artist) throw new Error("artist not found");
  for (const p of PERKS) {
    await db.spendPerk.upsert({
      where: { artistId_slug: { artistId: artist.id, slug: p.slug } },
      update: { name: p.name, description: p.description, costFreq: p.costFreq, type: p.type, consumable: p.consumable, ordinal: p.ordinal, active: true },
      create: { artistId: artist.id, ...p },
    });
  }
  const fan = await db.fan.findFirst({ where: { user: { email: "fan@myfrequency.app" } } });
  if (fan) {
    const existing = await db.subscription.findUnique({ where: { fanId_artistId: { fanId: fan.id, artistId: artist.id } } });
    if (!existing) {
      const now = new Date(); const periodEnd = new Date(now); periodEnd.setDate(periodEnd.getDate() + 30);
      await db.subscription.create({ data: { fanId: fan.id, artistId: artist.id, status: "ACTIVE", monthlyCents: 500, currentPeriodEnd: periodEnd, lastAwardedAt: now } });
    }
  }
  console.log("✓ Phase 2 seed complete — perks + subscription");
}
main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
