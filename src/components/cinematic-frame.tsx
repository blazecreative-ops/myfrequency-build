"use client";

import { useEffect, useRef, useState } from "react";
import type { ReleaseDTO } from "@/lib/types";

// The 2:1 cinematic frame — the signature view of a release.
// PRD §4.1: native audio and video playback in a 2:1 cinematic frame.
//
// For MVP the player is a stylized placeholder: it plays/pauses a synthetic
// scrubber against the release's durationSec, and toggles between the
// "video still" and "cover art" backgrounds defined on the release.
// Phase 2 will swap the stills for real <video> + <audio> elements pointing
// at R2/Stream URLs stored on the MediaItem rows.
export function CinematicFrame({
  release,
  owned,
}: {
  release: ReleaseDTO;
  owned: boolean;
}) {
  const [view, setView] = useState<"video" | "art">("video");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = release.durationSec;

  useEffect(() => {
    if (playing) {
      timerRef.current = setInterval(() => {
        setT((prev) => {
          if (prev + 1 >= total) {
            setPlaying(false);
            return total;
          }
          return prev + 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, total]);

  function fmt(s: number): string {
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  return (
    <>
      <div className="relative w-full aspect-[2/1] rounded-md overflow-hidden border border-line bg-black">
        {/* video still */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: release.videoStill ?? "#000",
            opacity: view === "video" ? 1 : 0,
          }}
        />
        {/* art still with title overlay */}
        <div
          className="absolute inset-0 flex items-center justify-center text-center px-6 transition-opacity duration-500"
          style={{
            background: release.artStill ?? "#000",
            opacity: view === "art" ? 1 : 0,
            pointerEvents: view === "art" ? "auto" : "none",
          }}
        >
          <span className="font-display text-[clamp(34px,7vw,72px)] tracking-[0.04em] uppercase leading-[0.95] text-bone opacity-90">
            {release.title}
          </span>
        </div>
        {/* 35mm grain over frame */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40 mix-blend-soft-light"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")",
          }}
        />

        {/* Play button */}
        <button
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause release" : "Play release"}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[74px] h-[74px] rounded-full border-[1.5px] border-[rgba(239,231,216,0.7)] bg-[rgba(20,16,12,0.32)] backdrop-blur-sm flex items-center justify-center transition-all hover:scale-105 hover:border-[var(--gold)]"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-[26px] h-[26px] fill-bone"
            style={{ marginLeft: playing ? 0 : 4 }}
          >
            {playing ? (
              <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
            ) : (
              <path d="M8 5v14l11-7z" />
            )}
          </svg>
        </button>

        {/* Own stamp */}
        {owned && (
          <div className="absolute right-4 top-4 font-mono-ui text-[10px] tracking-[0.16em] uppercase text-bone border border-[rgba(239,231,216,0.4)] rounded-[3px] px-2.5 py-1.5 bg-[rgba(20,16,12,0.4)] backdrop-blur-sm">
            you <span className="text-gold font-bold">own</span> this · not a stream
          </div>
        )}

        {/* Scrubber */}
        <div className="absolute left-0 right-0 bottom-0 px-4 py-3.5 flex items-center gap-3 bg-gradient-to-t from-[rgba(15,11,8,0.85)] to-transparent">
          <span className="font-mono-ui text-[11px] text-dim min-w-[42px]">{fmt(t)}</span>
          <div className="flex-1 h-[3px] rounded-sm bg-[rgba(239,231,216,0.2)] relative overflow-hidden">
            <div
              className="absolute left-0 top-0 bottom-0 bg-gold transition-[width] duration-200"
              style={{ width: `${(t / total) * 100}%` }}
            />
          </div>
          <span className="font-mono-ui text-[11px] text-dim min-w-[42px] text-right">
            {fmt(total)}
          </span>
        </div>
      </div>

      {/* View toggle */}
      <div className="flex gap-1.5 mt-4">
        <ViewToggle active={view === "video"} onClick={() => setView("video")}>
          ▶ video
        </ViewToggle>
        <ViewToggle active={view === "art"} onClick={() => setView("art")}>
          ◼ cover art
        </ViewToggle>
      </div>
    </>
  );
}

function ViewToggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3.5 py-2 transition-all ${
        active
          ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]"
          : "text-dim border-line hover:text-bone hover:border-[var(--dim)]"
      }`}
    >
      {children}
    </button>
  );
}
