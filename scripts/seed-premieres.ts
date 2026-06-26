// Seed: premiere for Goldenhour
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const artist = await db.artist.findFirst({ where: { user: { email: "selah@myfrequency.app" } } });
  if (!artist) throw new Error("artist not found");
  const release = await db.release.findUnique({ where: { slug: "goldenhour" } });
  if (!release) throw new Error("release not found");
  await db.premiereEvent.deleteMany({ where: { releaseId: release.id } });
  const now = new Date();
  const start = new Date(now.getTime() - 5 * 60 * 1000);
  const end = new Date(now.getTime() + 60 * 60 * 1000);
  await db.premiereEvent.create({ data: { releaseId: release.id, artistId: artist.id, title: "Goldenhour — World Premiere", scheduledStart: start, scheduledEnd: end, status: "LIVE", accessType: "OPEN" } });
  await db.release.update({ where: { id: release.id }, data: { premiereLive: true } });
  console.log("✓ Premiere seeded — LIVE");
}
main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
