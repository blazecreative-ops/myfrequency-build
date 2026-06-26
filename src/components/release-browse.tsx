"use client";

import { useEffect, useState } from "react";
import type { ReleaseDTO } from "@/lib/types";
import { money } from "@/lib/format";

// Store browse view — grid of all published releases.
// Clicking a release opens the detail view (cinematic frame, editions, etc.)
export function ReleaseBrowse({ onOpenRelease }: { onOpenRelease: (slug: string) => void }) {
  const [releases, setReleases] = useState<ReleaseDTO[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/releases")
      .then((r) => r.json())
      .then((d) => {
        setReleases(d.releases ?? []);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[2/1] bg-panel border border-line rounded-md animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (releases.length === 0) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-16">
        <div className="bg-panel border border-line rounded-lg p-12 text-center">
          <p className="text-[16px] text-bone mb-2">No releases yet.</p>
          <p className="text-[13px] text-faint">
            Artists who publish releases will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1080px] mx-auto px-6 py-12">
      <p className="text-eyebrow mb-2">The store</p>
      <h1 className="font-display text-[clamp(38px,6vw,64px)] uppercase leading-none tracking-[0.02em] mb-10">
        All releases
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {releases.map((release) => {
          // Find the cheapest edition as the "from" price
          const cheapest = release.editions.reduce(
            (min, ed) => (ed.priceCents < min ? ed.priceCents : min),
            release.editions[0]?.priceCents ?? 0
          );
          return (
            <button
              key={release.id}
              onClick={() => onOpenRelease(release.slug)}
              className="text-left bg-panel border border-line rounded-lg overflow-hidden hover:border-[rgba(239,231,216,0.28)] hover:-translate-y-0.5 transition-all group"
            >
              {/* Cinematic thumbnail (2:1) */}
              <div
                className="aspect-[2/1] relative overflow-hidden"
                style={{ background: release.videoStill ?? "var(--panel-2)" }}
              >
                {/* Grain overlay */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-30 mix-blend-soft-light"
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")",
                  }}
                />
                {/* Title overlay */}
                <div className="absolute inset-0 flex items-end p-4">
                  <span className="font-display text-[clamp(20px,3vw,32px)] uppercase tracking-[0.02em] text-bone opacity-90 leading-none">
                    {release.title}
                  </span>
                </div>
                {/* Premiere badge */}
                {release.premiereLive && (
                  <div className="absolute top-3 right-3 flex items-center gap-1.5 font-mono-ui text-[9px] tracking-[0.14em] uppercase text-bone border border-[rgba(181,85,58,0.6)] rounded-[3px] px-2 py-1 bg-[rgba(181,85,58,0.3)] backdrop-blur-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--clay)] animate-pulse" />
                    LIVE
                  </div>
                )}
              </div>

              {/* Meta */}
              <div className="p-4">
                <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-gold mb-1.5">
                  {release.artist.stageName}
                </p>
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] text-dim">
                    {release.editions.length} editions
                  </span>
                  <span className="font-mono-ui text-[13px] text-bone">
                    from {money(cheapest)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
