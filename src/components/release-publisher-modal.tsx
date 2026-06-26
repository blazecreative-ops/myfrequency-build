"use client";

import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

// Gradient presets — must match the server-side presets in
// /api/artist/releases/create/route.ts
const GRADIENT_PRESETS = [
  {
    id: "sun-drenched",
    name: "Sun-drenched",
    videoStill:
      "radial-gradient(120% 90% at 72% 18%, rgba(240,180,90,.55), transparent 55%), radial-gradient(140% 120% at 30% 100%, rgba(181,85,58,.5), transparent 60%), linear-gradient(165deg,#3a2a1c,#160f0a)",
    artStill:
      "radial-gradient(90% 90% at 50% 40%, rgba(232,162,61,.3), transparent 60%), linear-gradient(180deg,#241a12,#120c08)",
  },
  {
    id: "noir",
    name: "Noir",
    videoStill:
      "radial-gradient(80% 80% at 50% 30%, rgba(60,60,70,.4), transparent 60%), linear-gradient(180deg,#0a0a0f,#000)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(180,180,200,.15), transparent 60%), linear-gradient(180deg,#0a0a0f,#000)",
  },
  {
    id: "neon",
    name: "Neon dusk",
    videoStill:
      "radial-gradient(100% 100% at 20% 80%, rgba(255,0,128,.3), transparent 50%), radial-gradient(100% 100% at 80% 20%, rgba(0,200,255,.3), transparent 50%), linear-gradient(135deg,#1a0a2a,#0a1a2a)",
    artStill:
      "radial-gradient(60% 60% at 50% 40%, rgba(255,0,128,.2), transparent 60%), linear-gradient(180deg,#1a0a2a,#0a1a2a)",
  },
  {
    id: "ocean",
    name: "Deep ocean",
    videoStill:
      "radial-gradient(120% 100% at 50% 0%, rgba(20,80,120,.5), transparent 60%), linear-gradient(180deg,#0a1a2a,#000814)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(20,80,120,.3), transparent 60%), linear-gradient(180deg,#0a1a2a,#000814)",
  },
  {
    id: "clay",
    name: "Dubplate clay",
    videoStill:
      "radial-gradient(100% 90% at 40% 60%, rgba(181,85,58,.4), transparent 55%), linear-gradient(165deg,#2a1810,#100a08)",
    artStill: "radial-gradient(60% 60% at 50% 40%, rgba(232,162,61,.25), transparent 60%), linear-gradient(180deg,#1a1208,#0a0604)",
  },
];

// Release publisher modal — artists create new releases.
// Creates the release + 3 default editions + 6 default media items.
// After creation, the artist can upload media, generate cover art, and
// schedule premieres from the dashboard.
export function ReleasePublisherModal({ onClose, onCreated }: { onClose: () => void; onCreated?: (slug: string) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [gradientId, setGradientId] = useState(GRADIENT_PRESETS[0].id);
  const [releasePrice, setReleasePrice] = useState(7); // $7 floor
  const [cutPrice, setCutPrice] = useState(18); // $18
  const [dubPrice, setDubPrice] = useState(45); // $45
  const [dubLimit, setDubLimit] = useState(100); // 1 of 100
  const [creating, setCreating] = useState(false);
  const { toast } = useToast();

  const selectedGradient = GRADIENT_PRESETS.find((g) => g.id === gradientId) ?? GRADIENT_PRESETS[0];

  async function create() {
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/artist/releases/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          videoStill: selectedGradient.videoStill,
          artStill: selectedGradient.artStill,
          editions: [
            {
              slug: "release",
              code: "ED. 01 — open",
              name: "The Release",
              description: "The single and the official video. Yours to keep, download, and play anywhere.",
              priceCents: releasePrice * 100,
              pwyw: true,
              limited: false,
              limitQty: null,
              ordinal: 0,
              frequencyAward: 40,
            },
            {
              slug: "cut",
              code: "ED. 02 — deluxe",
              name: "Director's Cut",
              description: "Everything above, plus the extended cut, the cover art file, and a behind-the-scenes reel.",
              priceCents: cutPrice * 100,
              pwyw: false,
              limited: false,
              limitQty: null,
              ordinal: 1,
              frequencyAward: 80,
            },
            {
              slug: "dub",
              code: "ED. 03 — collector",
              name: "Dubplate",
              description: "The whole object, full stems, your name in the credits, and 48-hour early access.",
              priceCents: dubPrice * 100,
              pwyw: false,
              limited: true,
              limitQty: dubLimit,
              ordinal: 2,
              frequencyAward: 180,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't create release",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "✦ Release created",
        description: `"${data.release.title}" is live. Upload media to make it playable.`,
      });
      onCreated?.(data.release.slug);
      onClose();
    } finally {
      setCreating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-base border border-line rounded-lg w-full max-w-2xl my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-line-soft sticky top-0 bg-base z-10">
          <div>
            <p className="text-eyebrow">New release</p>
            <h2 className="font-display text-[24px] uppercase leading-none tracking-[0.02em] mt-1">
              Publish a release
            </h2>
          </div>
          <button
            onClick={onClose}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
          >
            ✕ Close
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Title */}
          <div>
            <label className="text-eyebrow block mb-2">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Goldenhour, Midnight Drive, Velvet Static"
              maxLength={200}
              className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
            />
            <p className="text-[11px] text-faint mt-1.5">
              The slug is auto-generated from the title. You can&apos;t change it later (for now).
            </p>
          </div>

          {/* Description */}
          <div>
            <label className="text-eyebrow block mb-2">Description (optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="One cinematic object — audio, video, and the world around it."
              rows={2}
              maxLength={2000}
              className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none resize-none"
            />
          </div>

          {/* Gradient preset */}
          <div>
            <label className="text-eyebrow block mb-2">Cinematic background</label>
            <div className="grid grid-cols-5 gap-2">
              {GRADIENT_PRESETS.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGradientId(g.id)}
                  aria-pressed={gradientId === g.id}
                  className={`relative aspect-square rounded-md border-2 transition-all ${
                    gradientId === g.id
                      ? "border-[var(--gold)] scale-105"
                      : "border-transparent hover:border-[var(--dim)]"
                  }`}
                  style={{ background: g.videoStill }}
                  title={g.name}
                >
                  <span className="absolute bottom-1 left-1 right-1 font-mono-ui text-[8px] tracking-[0.1em] uppercase text-bone bg-[rgba(0,0,0,0.6)] rounded px-1 py-0.5 text-center">
                    {g.name}
                  </span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-faint mt-1.5">
              Pick a preset now. You can generate AI cover art later from the dashboard.
            </p>
          </div>

          {/* Edition pricing */}
          <div>
            <label className="text-eyebrow block mb-3">Editions & pricing</label>
            <div className="space-y-3">
              {/* Release */}
              <div className="bg-panel border border-line rounded-md p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-[14px] text-bone font-medium">The Release</span>
                    <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint ml-2">
                      ED. 01 — open · PWYW
                    </span>
                  </div>
                  <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq">
                    +∿40
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-dim font-mono-ui text-[14px]">$</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={releasePrice}
                    onChange={(e) => setReleasePrice(Number(e.target.value))}
                    className="w-20 bg-base border border-line rounded-md px-2 py-1.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
                  />
                  <span className="text-[12px] text-faint">minimum (pay-what-you-want floor)</span>
                </div>
              </div>

              {/* Director's Cut */}
              <div className="bg-panel border border-line rounded-md p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-[14px] text-bone font-medium">Director&apos;s Cut</span>
                    <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint ml-2">
                      ED. 02 — deluxe
                    </span>
                  </div>
                  <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq">
                    +∿80
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-dim font-mono-ui text-[14px]">$</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={cutPrice}
                    onChange={(e) => setCutPrice(Number(e.target.value))}
                    className="w-20 bg-base border border-line rounded-md px-2 py-1.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
                  />
                  <span className="text-[12px] text-faint">fixed price</span>
                </div>
              </div>

              {/* Dubplate */}
              <div className="bg-panel border border-line rounded-md p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-[14px] text-bone font-medium">Dubplate</span>
                    <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint ml-2">
                      ED. 03 — collector · limited
                    </span>
                  </div>
                  <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq">
                    +∿180
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-dim font-mono-ui text-[14px]">$</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={dubPrice}
                      onChange={(e) => setDubPrice(Number(e.target.value))}
                      className="w-20 bg-base border border-line rounded-md px-2 py-1.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
                    />
                    <span className="text-[12px] text-faint">price</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-faint">1 of</span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={dubLimit}
                      onChange={(e) => setDubLimit(Number(e.target.value))}
                      className="w-16 bg-base border border-line rounded-md px-2 py-1.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Create button */}
          <button
            onClick={create}
            disabled={creating || !title.trim()}
            className="btn-gold w-full"
          >
            {creating ? "Creating…" : "✦ Publish release"}
          </button>

          <p className="text-[11px] text-faint leading-relaxed text-center">
            Creates the release with 3 editions and 6 media item slots.
            <br />
            After publishing: upload audio/video, generate cover art, schedule a premiere.
          </p>
        </div>
      </div>
    </div>
  );
}
