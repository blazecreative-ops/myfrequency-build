"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { ReleaseDTO } from "@/lib/types";

// The 2:1 cinematic frame — the signature view of a release.
// When media URLs are available (MediaItem.url), uses real <audio>/<video>.
// Falls back to synthetic placeholder when no media URL.
export function CinematicFrame({
  release,
  owned,
}: {
  release: ReleaseDTO;
  owned: boolean;
}) {
  const audioItem = release.mediaItems.find((m) => m.type === "AUDIO" && m.url);
  const videoItem = release.mediaItems.find((m) => m.type === "VIDEO" && m.url);

  const [view, setView] = useState<"video" | "art">("video");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(release.durationSec);

  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const hasRealMedia = !!(audioItem || videoItem);

  useEffect(() => {
    const media = videoItem ? videoRef.current : audioRef.current;
    if (!media) return;
    const onLoaded = () => { if (media.duration && !isNaN(media.duration)) setDuration(media.duration); };
    media.addEventListener("loadedmetadata", onLoaded);
    return () => media.removeEventListener("loadedmetadata", onLoaded);
  }, [videoItem, audioItem]);

  useEffect(() => {
    const media = videoItem ? videoRef.current : audioRef.current;
    if (!media) {
      if (playing) {
        timerRef.current = setInterval(() => {
          setCurrentTime((prev) => {
            if (prev + 1 >= duration) { setPlaying(false); return duration; }
            return prev + 1;
          });
        }, 1000);
      }
      return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }
    const onTimeUpdate = () => setCurrentTime(media.currentTime);
    const onEnded = () => setPlaying(false);
    media.addEventListener("timeupdate", onTimeUpdate);
    media.addEventListener("ended", onEnded);
    return () => { media.removeEventListener("timeupdate", onTimeUpdate); media.removeEventListener("ended", onEnded); };
  }, [playing, duration, videoItem, audioItem]);

  useEffect(() => {
    const media = videoItem ? videoRef.current : audioRef.current;
    if (!media) return;
    if (playing) { media.play().catch(() => setPlaying(false)); } else { media.pause(); }
  }, [playing, videoItem, audioItem]);

  const togglePlay = useCallback(() => setPlaying((p) => !p), []);
  const seek = useCallback((pct: number) => {
    const newTime = pct * duration;
    const media = videoItem ? videoRef.current : audioRef.current;
    if (media) media.currentTime = newTime;
    setCurrentTime(newTime);
  }, [duration, videoItem, audioItem]);

  function fmt(s: number): string {
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  const videoBg = videoItem ? undefined : release.videoStill ?? "#000";

  return (
    <>
      {audioItem && !videoItem && (
        <audio ref={audioRef} src={audioItem.url} preload="metadata" />
      )}

      <div className="relative w-full aspect-[2/1] rounded-md overflow-hidden border border-line bg-black">
        {videoItem && view === "video" && (
          <video ref={videoRef} src={videoItem.url} className="absolute inset-0 w-full h-full object-cover" playsInline preload="metadata" />
        )}

        {(!videoItem || view !== "video") && (
          <div className="absolute inset-0 transition-opacity duration-500" style={{ background: videoBg ?? "#000", opacity: view === "video" ? 1 : 0 }} />
        )}

        <div className="absolute inset-0 flex items-center justify-center text-center px-6 transition-opacity duration-500" style={{ background: release.artStill ?? "#000", opacity: view === "art" ? 1 : 0, pointerEvents: view === "art" ? "auto" : "none" }}>
          <span className="font-display text-[clamp(34px,7vw,72px)] tracking-[0.04em] uppercase leading-[0.95] text-bone opacity-90">{release.title}</span>
        </div>

        <div className="absolute inset-0 pointer-events-none opacity-40 mix-blend-soft-light" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23m)'/%3E%3C/svg%3E\")" }} />

        <button onClick={togglePlay} aria-label={playing ? "Pause release" : "Play release"} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[74px] h-[74px] rounded-full border-[1.5px] border-[rgba(239,231,216,0.7)] bg-[rgba(20,16,12,0.32)] backdrop-blur-sm flex items-center justify-center transition-all hover:scale-105 hover:border-[var(--gold)]">
          <svg viewBox="0 0 24 24" className="w-[26px] h-[26px] fill-bone" style={{ marginLeft: playing ? 0 : 4 }}>
            {playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
        </button>

        {owned && (
          <div className="absolute right-4 top-4 font-mono-ui text-[10px] tracking-[0.16em] uppercase text-bone border border-[rgba(239,231,216,0.4)] rounded-[3px] px-2.5 py-1.5 bg-[rgba(20,16,12,0.4)] backdrop-blur-sm">
            you <span className="text-gold font-bold">own</span> this · not a stream
          </div>
        )}

        <div className="absolute left-0 right-0 bottom-0 px-4 py-3.5 flex items-center gap-3 bg-gradient-to-t from-[rgba(15,11,8,0.85)] to-transparent">
          <span className="font-mono-ui text-[11px] text-dim min-w-[42px]">{fmt(currentTime)}</span>
          <div className="flex-1 h-[3px] rounded-sm bg-[rgba(239,231,216,0.2)] relative overflow-hidden cursor-pointer" onClick={(e) => { const rect = e.currentTarget.getBoundingClientRect(); seek((e.clientX - rect.left) / rect.width); }}>
            <div className="absolute left-0 top-0 bottom-0 bg-gold transition-[width] duration-200" style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }} />
          </div>
          <span className="font-mono-ui text-[11px] text-dim min-w-[42px] text-right">{fmt(duration)}</span>
        </div>
      </div>

      <div className="flex gap-1.5 mt-4">
        <ViewToggle active={view === "video"} onClick={() => setView("video")}>{videoItem ? "▶ video" : "▶ audio"}</ViewToggle>
        <ViewToggle active={view === "art"} onClick={() => setView("art")}>◼ cover art</ViewToggle>
      </div>

      {hasRealMedia && playing && (
        <p className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-gold mt-2.5">
          ▸ now playing · {audioItem?.title ?? videoItem?.title}
        </p>
      )}
    </>
  );
}

function ViewToggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3.5 py-2 transition-all ${active ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]" : "text-dim border-line hover:text-bone hover:border-[var(--dim)]"}`}>
      {children}
    </button>
  );
}
