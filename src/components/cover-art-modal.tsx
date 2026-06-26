"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  STYLE_PRESETS,
  MOODS,
  PALETTES,
  ERAS,
  FORMATS,
  DEFAULT_CONTROLS,
  type CoverArtControls,
} from "@/lib/cover-art";
import type { ArtistReleaseRow, CoverArtJobDTO } from "@/lib/types";

// Cover-art generator modal — the artist perk (PRD §8).
// Flow: pick release → enter vibe + controls → generate → pick option → push to release.
export function CoverArtModal({ onClose }: { onClose: () => void }) {
  const [releases, setReleases] = useState<ArtistReleaseRow[]>([]);
  const [loadingReleases, setLoadingReleases] = useState(true);
  const [releaseId, setReleaseId] = useState<string | null>(null);

  const [vibe, setVibe] = useState("");
  const [controls, setControls] = useState<CoverArtControls>(DEFAULT_CONTROLS);
  const [generating, setGenerating] = useState(false);
  const [recentJobs, setRecentJobs] = useState<CoverArtJobDTO[]>([]);
  const [pushing, setPushing] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/artist/releases")
      .then((r) => r.json())
      .then((d) => {
        setReleases(d.releases ?? []);
        if (d.releases?.length > 0) setReleaseId(d.releases[0].id);
        setLoadingReleases(false);
      });
    refreshJobs();
  }, []);

  function refreshJobs() {
    fetch("/api/cover-art/jobs")
      .then((r) => r.json())
      .then((d) => setRecentJobs(d.jobs ?? []));
  }

  async function generate() {
    if (!releaseId || !vibe.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/cover-art/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ releaseId, vibe, controls }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Generation failed",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "✦ Cover generated",
        description: `${data.job.provider} · ${data.job.outputs[0].width}×${data.job.outputs[0].height}`,
      });
      refreshJobs();
      // Refresh releases so the cover badge updates
      const fresh = await fetch("/api/artist/releases").then((r) => r.json());
      setReleases(fresh.releases ?? []);
    } finally {
      setGenerating(false);
    }
  }

  async function selectOption(jobId: string, index: number) {
    setPushing(jobId);
    try {
      const res = await fetch(`/api/cover-art/jobs/${jobId}/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chosenIndex: index }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't push cover",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "✓ Cover pushed to release",
        description: `${data.release.title} now uses this art.`,
      });
      refreshJobs();
      const fresh = await fetch("/api/artist/releases").then((r) => r.json());
      setReleases(fresh.releases ?? []);
    } finally {
      setPushing(null);
    }
  }

  const selectedRelease = releases.find((r) => r.id === releaseId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-base border border-line rounded-lg w-full max-w-5xl my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-line-soft sticky top-0 bg-base z-10">
          <div>
            <p className="text-eyebrow">AI cover-art generator</p>
            <h2 className="font-display text-[28px] uppercase leading-none tracking-[0.02em] mt-1">
              Generate a cover
            </h2>
          </div>
          <button
            onClick={onClose}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
          >
            ✕ Close
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-6">
          {/* ── Left: controls ─────────────────────────────────── */}
          <div className="space-y-5">
            {/* Release picker */}
            <div>
              <label className="text-eyebrow block mb-2">Release</label>
              {loadingReleases ? (
                <div className="h-10 bg-panel animate-pulse rounded-md" />
              ) : (
                <select
                  value={releaseId ?? ""}
                  onChange={(e) => setReleaseId(e.target.value)}
                  className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
                >
                  {releases.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} {r.hasCover ? "· has cover" : ""}
                    </option>
                  ))}
                </select>
              )}
              {selectedRelease?.coverUrl && (
                <div className="mt-3 rounded-md overflow-hidden border border-line">
                  <img
                    src={selectedRelease.coverUrl}
                    alt="Current cover"
                    className="w-full h-auto block"
                  />
                  <p className="text-[11px] text-faint px-3 py-2 bg-panel font-mono-ui tracking-[0.1em] uppercase">
                    Current cover · {selectedRelease.title}
                  </p>
                </div>
              )}
            </div>

            {/* Vibe */}
            <div>
              <label className="text-eyebrow block mb-2">Vibe</label>
              <textarea
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
                placeholder="e.g. golden hour on a coastal highway, vintage convertible, dust in the air"
                rows={3}
                className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none resize-none"
              />
              <p className="text-[11px] text-faint mt-1.5">
                Plain words. The preset + controls do the rest.
              </p>
            </div>

            {/* Preset */}
            <div>
              <label className="text-eyebrow block mb-2">Style preset</label>
              <div className="grid grid-cols-1 gap-1.5">
                {STYLE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setControls((c) => ({ ...c, presetId: p.id }))}
                    aria-pressed={controls.presetId === p.id}
                    className={`text-left rounded-md px-3 py-2 border transition-all ${
                      controls.presetId === p.id
                        ? "border-[var(--gold)] bg-[var(--panel-2)]"
                        : "border-line bg-panel hover:border-[rgba(239,231,216,0.28)]"
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-[13.5px] text-bone font-medium">{p.name}</span>
                      {controls.presetId === p.id && (
                        <span className="text-gold text-[10px] font-mono-ui tracking-[0.14em] uppercase">
                          ✓ selected
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-faint mt-0.5">{p.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Mood / Palette / Era / Format */}
            <div className="grid grid-cols-2 gap-3">
              <ControlSelect
                label="Mood"
                value={controls.mood}
                options={MOODS as unknown as readonly string[]}
                onChange={(v) => setControls((c) => ({ ...c, mood: v }))}
              />
              <ControlSelect
                label="Palette"
                value={controls.palette}
                options={PALETTES as unknown as readonly string[]}
                onChange={(v) => setControls((c) => ({ ...c, palette: v }))}
              />
              <ControlSelect
                label="Era"
                value={controls.era}
                options={ERAS as unknown as readonly string[]}
                onChange={(v) => setControls((c) => ({ ...c, era: v }))}
              />
              <ControlSelect
                label="Format"
                value={controls.format}
                options={FORMATS.map((f) => f.id)}
                labels={FORMATS.map((f) => f.name)}
                onChange={(v) => setControls((c) => ({ ...c, format: v }))}
              />
            </div>

            <button
              onClick={generate}
              disabled={generating || !vibe.trim() || !releaseId}
              className="btn-gold w-full"
            >
              {generating ? "Generating…" : "Generate cover"}
            </button>
            <p className="text-[11px] text-faint text-center">
              ~30–40s per image. Free for artists during MVP.
            </p>
          </div>

          {/* ── Right: recent generations ─────────────────────── */}
          <div>
            <p className="text-eyebrow mb-3">Recent generations</p>
            {recentJobs.length === 0 ? (
              <div className="bg-panel border border-line rounded-lg p-8 text-center">
                <p className="text-[14px] text-dim mb-1">No generations yet.</p>
                <p className="text-[12px] text-faint">
                  Enter a vibe and hit Generate. Your options will show up here.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentJobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    pushing={pushing === job.id}
                    onSelect={(i) => selectOption(job.id, i)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Subcomponents ────────────────────────────────────────────────────
function ControlSelect({
  label,
  value,
  options,
  labels,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  labels?: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="text-eyebrow block mb-2">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-panel border border-line rounded-md px-3 py-2 text-[13px] text-bone focus:border-[var(--gold)] focus:outline-none"
      >
        {options.map((opt, i) => (
          <option key={opt} value={opt}>
            {labels?.[i] ?? opt}
          </option>
        ))}
      </select>
    </div>
  );
}

function JobCard({
  job,
  pushing,
  onSelect,
}: {
  job: CoverArtJobDTO;
  pushing: boolean;
  onSelect: (index: number) => void;
}) {
  if (job.status !== "SUCCEEDED" || job.outputs.length === 0) {
    return (
      <div className="bg-panel border border-line rounded-lg p-4">
        <p className="text-[13px] text-faint">
          {job.status === "FAILED" ? "Generation failed" : job.status}
        </p>
        <p className="text-[12px] text-faint mt-1 truncate">{job.vibe}</p>
      </div>
    );
  }

  const format = FORMATS.find((f) => f.id === job.controls.format);
  const aspectClass = format?.aspect === "2:1" ? "aspect-[2/1]" : "aspect-square";

  return (
    <div className="bg-panel border border-line rounded-lg p-4">
      <div className="flex justify-between items-baseline mb-2 gap-2">
        <p className="text-[12.5px] text-dim truncate flex-1">
          <span className="text-bone">{job.releaseTitle}</span> · {job.vibe}
        </p>
        <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint flex-shrink-0">
          {job.provider}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {job.outputs.map((img, i) => {
          const chosen = job.chosenIndex === i;
          return (
            <div
              key={i}
              className={`relative rounded-md overflow-hidden border ${
                chosen ? "border-[var(--gold)]" : "border-line"
              }`}
            >
              <div className={aspectClass}>
                <img src={img.url} alt={`Option ${i + 1}`} className="w-full h-full object-cover" />
              </div>
              <div className="absolute top-2 right-2 flex gap-1.5">
                {chosen && (
                  <span className="font-mono-ui text-[9px] tracking-[0.14em] uppercase bg-gold text-[var(--base)] px-2 py-1 rounded-[3px] font-bold">
                    ✓ Pushed
                  </span>
                )}
                {!chosen && (
                  <button
                    onClick={() => onSelect(i)}
                    disabled={pushing}
                    className="font-mono-ui text-[9px] tracking-[0.14em] uppercase bg-[rgba(20,16,12,0.7)] backdrop-blur-sm text-bone border border-[rgba(239,231,216,0.4)] px-2 py-1 rounded-[3px] hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
                  >
                    {pushing ? "…" : "Push to release"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="font-mono-ui text-[10px] tracking-[0.1em] uppercase text-faint mt-2.5">
        Preset: {STYLE_PRESETS.find((p) => p.id === job.controls.presetId)?.name ?? job.controls.presetId}
        {" · "}Mood: {job.controls.mood}
        {" · "}{format?.aspect}
      </p>
    </div>
  );
}
