"use client";

import { useEffect, useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import type { ArtistReleaseRow } from "@/lib/types";

export function MediaModal({ onClose }: { onClose: () => void }) {
  const [releases, setReleases] = useState<ArtistReleaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const [mediaItems, setMediaItems] = useState<
    Array<{ id: string; type: string; title: string; url: string | null; unlockFrom: string }>
  >([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<{ type: "AUDIO" | "VIDEO"; title: string } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/artist/releases")
      .then((r) => r.json())
      .then((d) => {
        setReleases(d.releases ?? []);
        if (d.releases?.length > 0) setReleaseId(d.releases[0].id);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!releaseId) return;
    refreshMedia();
  }, [releaseId]);

  function refreshMedia() {
    if (!releaseId) return;
    const release = releases.find((r) => r.id === releaseId);
    if (!release) return;
    fetch(`/api/releases/${release.slug}`)
      .then((r) => r.json())
      .then((d) => {
        setMediaItems(
          (d.release?.mediaItems ?? []).map((m: { id: string; type: string; title: string; url: string | null; unlockFrom: string }) => ({
            id: m.id,
            type: m.type,
            title: m.title,
            url: m.url,
            unlockFrom: m.unlockFrom,
          }))
        );
      });
  }

  function triggerUpload(type: "AUDIO" | "VIDEO", title: string) {
    setUploadTarget({ type, title });
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !releaseId || !uploadTarget) return;
    e.target.value = "";
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("releaseId", releaseId);
      formData.append("mediaType", uploadTarget.type);
      formData.append("title", uploadTarget.title);
      formData.append("unlockFrom", "release");
      formData.append("file", file);
      const res = await fetch("/api/artist/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Upload failed",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "✓ Media uploaded",
        description: `${uploadTarget.title} — ${(file.size / 1024 / 1024).toFixed(1)}MB`,
      });
      refreshMedia();
    } finally {
      setUploading(false);
      setUploadTarget(null);
    }
  }

  const audioItems = mediaItems.filter((m) => m.type === "AUDIO");
  const videoItems = mediaItems.filter((m) => m.type === "VIDEO");

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-base border border-line rounded-lg w-full max-w-2xl my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,video/*"
          onChange={handleFileSelected}
          className="hidden"
        />
        <div className="flex items-center justify-between px-6 py-5 border-b border-line-soft sticky top-0 bg-base z-10">
          <div>
            <p className="text-eyebrow">Media manager</p>
            <h2 className="font-display text-[24px] uppercase leading-none tracking-[0.02em] mt-1">
              Upload audio & video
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
          <div>
            <label className="text-eyebrow block mb-2">Release</label>
            {loading ? (
              <div className="h-10 bg-panel animate-pulse rounded-md" />
            ) : (
              <select
                value={releaseId ?? ""}
                onChange={(e) => setReleaseId(e.target.value)}
                className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[14px] text-bone focus:border-[var(--gold)] focus:outline-none"
              >
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <h3 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-3 font-normal">
              Audio tracks
            </h3>
            <div className="space-y-2">
              {audioItems.length === 0 && (
                <button
                  onClick={() => triggerUpload("AUDIO", "The single — lossless audio")}
                  disabled={uploading}
                  className="w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line border-dashed rounded-md px-3 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
                >
                  + Upload audio track
                </button>
              )}
              {audioItems.map((item) => (
                <MediaRow
                  key={item.id}
                  item={item}
                  onUpload={() => triggerUpload("AUDIO", item.title)}
                  uploading={uploading && uploadTarget?.title === item.title}
                />
              ))}
            </div>
          </div>
          <div>
            <h3 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-3 font-normal">
              Video (optional — for the cinematic frame)
            </h3>
            <div className="space-y-2">
              {videoItems.map((item) => (
                <MediaRow
                  key={item.id}
                  item={item}
                  onUpload={() => triggerUpload("VIDEO", item.title)}
                  uploading={uploading && uploadTarget?.title === item.title}
                />
              ))}
              {videoItems.length === 0 && (
                <button
                  onClick={() => triggerUpload("VIDEO", "Official video")}
                  disabled={uploading}
                  className="w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line border-dashed rounded-md px-3 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
                >
                  + Upload video
                </button>
              )}
            </div>
          </div>
          <p className="text-[11px] text-faint leading-relaxed">
            Audio: MP3, WAV, OGG, FLAC, AAC — max 50MB. Video: MP4, WebM — max 200MB.
            Files are stored in R2 (production) or local filesystem (dev).
          </p>
        </div>
      </div>
    </div>
  );
}

function MediaRow({
  item,
  onUpload,
  uploading,
}: {
  item: { id: string; type: string; title: string; url: string | null; unlockFrom: string };
  onUpload: () => void;
  uploading: boolean;
}) {
  const hasFile = !!item.url;
  return (
    <div
      className={`flex items-center gap-3 rounded-md px-3.5 py-3 border transition-all ${
        hasFile
          ? "border-[rgba(155,191,106,0.4)] bg-[rgba(155,191,106,0.06)]"
          : "border-line bg-panel"
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="text-[14px] text-bone font-medium">{item.title}</div>
        <div className="text-[11.5px] text-faint mt-0.5">
          {hasFile ? (
            <span className="text-green-freq">✓ Uploaded · {item.url?.split("/").pop()}</span>
          ) : (
            "No file uploaded"
          )}
        </div>
      </div>
      <button
        onClick={onUpload}
        disabled={uploading}
        className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-md px-3 py-1.5 transition-colors disabled:opacity-50 ${
          hasFile
            ? "text-faint border-line hover:text-bone hover:border-[var(--dim)]"
            : "text-bone border-[var(--gold)] hover:bg-[var(--gold)] hover:text-[var(--base)]"
        }`}
      >
        {uploading ? "Uploading…" : hasFile ? "Replace" : "Upload"}
      </button>
    </div>
  );
}
