// Cover-art provider implementations (server-only).
// Imports z-ai-web-dev-sdk — never bundle into the client.

import ZAI from "z-ai-web-dev-sdk";
import { promises as fs } from "fs";
import path from "path";
import type { ImageGenProvider, GeneratedImage } from "./cover-art";

// ── z-ai-web-dev-sdk implementation ───────────────────────────────────
// Uses the SDK already in our stack. Returns a data: URL so we don't need
// a public storage bucket for MVP — the asset lives entirely in the
// CoverArtJob.outputs JSON.
//
// For production we'd swap the data URL for an R2/Cloudflare Images URL.
export class ZaiImageProvider implements ImageGenProvider {
  name = "zai";

  async generate(prompt: string, size: string): Promise<GeneratedImage> {
    const zai = await ZAI.create();
    const response = await zai.images.generations.create({ prompt, size });

    const b64 = response.data?.[0]?.base64;
    if (!b64) throw new Error("image generation returned no data");

    const [w, h] = size.split("x").map(Number);
    return {
      url: `data:image/png;base64,${b64}`,
      width: w,
      height: h,
    };
  }
}

// Factory — picks the provider based on env. Defaults to z-ai.
export function getProvider(): ImageGenProvider {
  const name = process.env.COVER_ART_PROVIDER ?? "zai";
  switch (name) {
    case "zai":
    default:
      return new ZaiImageProvider();
  }
}

// ── Filesystem fallback (script-only path, not the API) ──────────────
// Saves generated images to /home/z/my-project/download/cover-art/ for the
// artist to download directly. Useful for batch generation outside the app.
export async function saveGeneratedImage(
  img: GeneratedImage,
  filename: string
): Promise<string> {
  const dir = "/home/z/my-project/download/cover-art";
  await fs.mkdir(dir, { recursive: true });
  const out = path.join(dir, filename);

  if (img.url.startsWith("data:image/png;base64,")) {
    const b64 = img.url.slice("data:image/png;base64,".length);
    await fs.writeFile(out, Buffer.from(b64, "base64"));
  } else {
    const res = await fetch(img.url);
    const buf = await res.arrayBuffer();
    await fs.writeFile(out, Buffer.from(buf));
  }
  return out;
}
