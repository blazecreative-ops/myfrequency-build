// Seed: Vault drops
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const DROPS = [
  { name: "Behind the Yard — the making-of", description: "The full making-of documentary. 22 minutes of footage from the Goldenhour sessions.", artUrl: "linear-gradient(160deg,#3a2a1c,#160f0a)", editionType: "open", editionSize: null, accessType: "TIER_GATED", minStanding: 100, ordinal: 0 },
  { name: "Goldenhour — Director's Reel", description: "The complete director's cut, uncut and color-graded. Limited to 50 collectors.", artUrl: "linear-gradient(160deg,#2c2230,#140d12)", editionType: "limited", editionSize: 50, accessType: "TIER_GATED", minStanding: 300, ordinal: 1 },
  { name: "The Master Dubplate", description: "The one-of-one master dubplate. The actual files used to cut the record. One collector. Forever.", artUrl: "radial-gradient(80% 80% at 50% 40%,rgba(232,162,61,.35),transparent 60%),linear-gradient(160deg,#241a12,#120c08)", editionType: "1of1", editionSize: 1, accessType: "TIER_GATED", minStanding: 700, ordinal: 2 },
] as const;

async function main() {
  const artist = await db.artist.findFirst({ where: { user: { email: "selah@myfrequency.app" } } });
  if (!artist) throw new Error("artist not found");
  const release = await db.release.findUnique({ where: { slug: "goldenhour" } });
  if (!release) throw new Error("release not found");
  await db.vaultAsset.deleteMany({ where: { artistId: artist.id } });
  for (const d of DROPS) {
    await db.vaultAsset.create({ data: { artistId: artist.id, releaseId: release.id, ...d, accessType: d.accessType as "TIER_GATED", allowedCustody: "registry,self-custody" } });
  }
  console.log("✓ Vault seeded — 3 drops");
}
main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
