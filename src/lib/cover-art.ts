// Cover-art — shared types, presets, controls, prompt builder.
// Client-safe: no z-ai-web-dev-sdk import here. The provider implementation
// lives in cover-art-provider.ts and is server-only.

// ── Style presets (PRD §8.1) ──────────────────────────────────────────
export const STYLE_PRESETS = [
  {
    id: "sun-drenched",
    name: "Sun-drenched",
    description: "Golden hour warmth, blown highlights, amber & clay",
    promptFragment:
      "golden hour natural light, sun-drenched, warm amber and clay tones, soft blown highlights, 35mm film texture",
  },
  {
    id: "noir-grain",
    name: "Noir grain",
    description: "Deep blacks, hard contrast, 35mm grain, single key light",
    promptFragment:
      "film noir lighting, deep blacks, hard contrast, single key light, heavy 35mm grain, muted desaturated palette",
  },
  {
    id: "neon-dusk",
    name: "Neon dusk",
    description: "Wet streets, magenta/cyan, anamorphic flare",
    promptFragment:
      "neon dusk, wet reflective streets, magenta and cyan neon, anamorphic lens flare, cinematic 2:1 framing",
  },
  {
    id: "natural-grade",
    name: "Natural grade",
    description: "Documentary realism, true color, soft daylight",
    promptFragment:
      "natural documentary grade, true-to-life color, soft diffused daylight, minimal stylization, photographic realism",
  },
  {
    id: "dubplate-clay",
    name: "Dubplate clay",
    description: "Studio-lit, terracotta + bone, record-press texture",
    promptFragment:
      "studio press shot, terracotta and bone palette, record-press metal texture, single overhead light, collector-object framing",
  },
] as const;

export type StylePreset = (typeof STYLE_PRESETS)[number];

// ── Mood / palette / era / format controls (PRD §8.1) ─────────────────
export const MOODS = ["celebratory", "melancholic", "defiant", "intimate", "euphoric", "haunting"] as const;
export const PALETTES = ["warm amber", "deep ocean", "monochrome", "neon", "earth & clay", "ice & gold"] as const;
export const ERAS = ["1970s", "1980s", "1990s", "2000s", "contemporary", "future-nostalgic"] as const;

export const FORMATS = [
  { id: "square", name: "Square cover", size: "1024x1024", aspect: "1:1" },
  { id: "cinematic", name: "2:1 cinematic still", size: "1440x720", aspect: "2:1" },
] as const;

export type CoverArtControls = {
  presetId: (typeof STYLE_PRESETS)[number]["id"];
  mood: (typeof MOODS)[number];
  palette: (typeof PALETTES)[number];
  era: (typeof ERAS)[number];
  format: (typeof FORMATS)[number]["id"];
};

export const DEFAULT_CONTROLS: CoverArtControls = {
  presetId: "sun-drenched",
  mood: "celebratory",
  palette: "warm amber",
  era: "contemporary",
  format: "square",
};

// ── Prompt builder (PRD §8.1) ─────────────────────────────────────────
// "Under the hood, the generator wraps a layered, cinematic prompt method
// so artists get strong results without being prompt engineers."
export function buildPrompt(vibe: string, controls: CoverArtControls): string {
  const preset = STYLE_PRESETS.find((p) => p.id === controls.presetId) ?? STYLE_PRESETS[0];
  const format = FORMATS.find((f) => f.id === controls.format) ?? FORMATS[0];

  const layers = [
    vibe.trim(),
    preset.promptFragment,
    `${controls.mood} mood`,
    `${controls.palette} color palette`,
    `${controls.era} aesthetic`,
    format.aspect === "2:1" ? "2:1 cinematic aspect framing" : "square album cover composition",
    "highly detailed, professional photography, no text, no watermark, no logo",
  ]
    .filter(Boolean)
    .join(", ");

  return layers;
}

// ── Types shared with the provider ────────────────────────────────────
export type GeneratedImage = {
  url: string; // public URL or data: URL
  width: number;
  height: number;
};

export interface ImageGenProvider {
  name: string;
  generate(prompt: string, size: string): Promise<GeneratedImage>;
}

// ── Helpers for working with the controls JSON in the DB ──────────────
export function serializeControls(c: CoverArtControls): string {
  return JSON.stringify(c);
}
export function deserializeControls(s: string): CoverArtControls {
  try {
    return { ...DEFAULT_CONTROLS, ...JSON.parse(s) };
  } catch {
    return DEFAULT_CONTROLS;
  }
}

export function deserializeOutputs(s: string): GeneratedImage[] {
  try {
    return JSON.parse(s);
  } catch {
    return [];
  }
}
