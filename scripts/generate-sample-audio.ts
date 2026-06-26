// Generate a sample audio file (WAV) for the demo release.
import { promises as fs } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const SAMPLE_RATE = 44100;
const DURATION_SEC = 30;
const START_FREQ = 220;
const END_FREQ = 880;

function generateSweepWav(): Buffer {
  const numSamples = SAMPLE_RATE * DURATION_SEC;
  const dataSize = numSamples * 2;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;
  const buffer = Buffer.alloc(totalSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(totalSize - 8, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    const progress = i / numSamples;
    const freq = START_FREQ * Math.pow(END_FREQ / START_FREQ, progress);
    const phase = 2 * Math.PI * freq * t;
    let sample = Math.sin(phase);
    sample += 0.3 * Math.sin(2 * phase);
    sample *= 0.7 + 0.3 * Math.sin(2 * Math.PI * 4 * t);
    let amp = 0.6;
    if (t < 1) amp *= t;
    if (t > DURATION_SEC - 2) amp *= (DURATION_SEC - t) / 2;
    sample *= amp;
    const intSample = Math.max(-1, Math.min(1, sample));
    buffer.writeInt16LE(Math.round(intSample * 32767), headerSize + i * 2);
  }
  return buffer;
}

async function main() {
  const dir = "/home/z/my-project/public/generated/media";
  await fs.mkdir(dir, { recursive: true });
  const filename = "goldenhour-sample.wav";
  const filepath = path.join(dir, filename);
  console.log("Generating 30-second frequency sweep WAV...");
  const wavBuffer = generateSweepWav();
  await fs.writeFile(filepath, wavBuffer);
  console.log(`Saved: ${filepath} (${(wavBuffer.length / 1024 / 1024).toFixed(2)} MB)`);
  const release = await db.release.findUnique({ where: { slug: "goldenhour" } });
  if (!release) throw new Error("Goldenhour release not found");
  const audioItem = await db.mediaItem.findFirst({ where: { releaseId: release.id, type: "AUDIO" }, orderBy: { ordinal: "asc" } });
  if (audioItem) {
    await db.mediaItem.update({ where: { id: audioItem.id }, data: { url: `/generated/media/${filename}` } });
    console.log(`Updated media item "${audioItem.title}" with URL`);
  }
  await db.release.update({ where: { slug: "goldenhour" }, data: { durationSec: 30 } });
  console.log("Updated durationSec to 30");
}
main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
