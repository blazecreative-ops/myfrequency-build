// Smoke test for the cover-art provider + prompt builder.
// Generates one image with the default preset and saves it to /download/cover-art/.
// Run: bun run scripts/test-cover-art.ts

import {
  buildPrompt,
  DEFAULT_CONTROLS,
} from "../src/lib/cover-art";
import { getProvider, saveGeneratedImage } from "../src/lib/cover-art-provider";

async function main() {
  const vibe = "lonely highway at golden hour, vintage convertible, dust in the air";
  const prompt = buildPrompt(vibe, DEFAULT_CONTROLS);
  console.log("Prompt:\n" + prompt + "\n");

  const provider = getProvider();
  console.log(`Provider: ${provider.name}`);
  console.log("Generating…");

  const start = Date.now();
  const img = await provider.generate(prompt, "1024x1024");
  console.log(`Generated in ${Date.now() - start}ms — ${img.width}x${img.height}`);

  const out = await saveGeneratedImage(img, "smoke-test.png");
  console.log("Saved:", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
