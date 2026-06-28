"use client";

// ArtistProfile — full artist view.
// Header: avatar, stageName, bio, follow + tip controls.
// Body: releases grid (click to open release detail) + recent posts.
// Fetches /api/artists/[id].
import { useEffect, useState } from "react";
import { FollowButton } from "@/components/follow-button";
import { TipButton } from "@/components/tip-button";
import { money } from "@/lib/format";

type Release = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  coverUrl: string | null;
  videoStill: string | null;
  artStill: string | null;
  durationSec: number;
  premiereLive: boolean;
  publishedAt: string;
  editions: Array<{
    id: string;
    slug: string;
    name: string;
    priceCents: number;
    pwyw: boolean;
  }>;
};

type Post = {
  id: string;
  content: string;
  imageUrl: string | null;
  createdAt: string;
};

type ArtistPayload = {
  artist: {
    id: string;
    stageName: string;
    bio: string | null;
    profileImageUrl: string | null;
    payoutSplit: number;
    releaseCount: number;
    fanCount: number;
    followerCount: number;
  };
  releases: Release[];
  posts: Post[];
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.max(1, Math.floor((now - then) / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ArtistProfile({
  artistId,
  onOpenRelease,
  onBack,
}: {
  artistId: string;
  onOpenRelease: (slug: string) => void;
  onBack: () => void;
}) {
  const [data, setData] = useState<ArtistPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/artists/${encodeURIComponent(artistId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [artistId]);

  if (loading) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-12">
        <div className="h-[40vh] rounded-md border border-line bg-panel animate-pulse" />
      </div>
    );
  }

  if (!data || !data.artist) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-16">
        <div className="bg-panel border border-line rounded-lg p-12 text-center">
          <p className="text-[16px] text-bone mb-2">Artist not found.</p>
          <button
            type="button"
            onClick={onBack}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors mt-4"
          >
            ← Back
          </button>
        </div>
      </div>
    );
  }

  const { artist, releases, posts } = data;

  return (
    <div className="max-w-[1080px] mx-auto px-6 py-12">
      {/* Back link */}
      <button
        type="button"
        onClick={onBack}
        className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint hover:text-bone transition-colors mb-8"
      >
        ← Back
      </button>

      {/* Header */}
      <header className="flex items-start gap-6 flex-wrap mb-12">
        {artist.profileImageUrl ? (
          <img
            src={artist.profileImageUrl}
            alt={artist.stageName}
            className="w-24 h-24 rounded-full object-cover border border-line flex-shrink-0"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-panel-2 border border-line flex items-center justify-center font-display text-[34px] uppercase text-gold flex-shrink-0">
            {initials(artist.stageName)}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-eyebrow mb-2">Artist</p>
          <h1 className="font-display text-[clamp(38px,6vw,64px)] uppercase leading-none tracking-[0.02em] mb-3">
            {artist.stageName}
          </h1>
          <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint mb-4">
            {artist.releaseCount} release{artist.releaseCount === 1 ? "" : "s"} · {artist.followerCount} follower{artist.followerCount === 1 ? "" : "s"} · {artist.fanCount} fan{artist.fanCount === 1 ? "" : "s"}
          </p>
          {artist.bio && (
            <p className="text-[15px] text-dim leading-relaxed max-w-[640px]">
              {artist.bio}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 min-w-[180px] w-full sm:w-auto">
          <FollowButton artistId={artist.id} artistName={artist.stageName} />
          <TipButton artistId={artist.id} artistName={artist.stageName} />
        </div>
      </header>

      {/* Releases */}
      <section className="mb-12">
        <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-4 font-normal">
          Releases ({releases.length})
        </h2>
        {releases.length === 0 ? (
          <div className="border border-line rounded-md p-8 bg-panel text-center">
            <p className="text-[13px] text-faint">No published releases yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {releases.map((release) => {
              const cheapest = release.editions.reduce(
                (min, ed) => (ed.priceCents < min ? ed.priceCents : min),
                release.editions[0]?.priceCents ?? 0
              );
              return (
                <button
                  key={release.id}
                  type="button"
                  onClick={() => onOpenRelease(release.slug)}
                  className="text-left bg-panel border border-line rounded-lg overflow-hidden hover:border-[rgba(239,231,216,0.28)] hover:-translate-y-0.5 transition-all group"
                >
                  <div
                    className="aspect-[2/1] relative overflow-hidden"
                    style={{ background: release.videoStill ?? "var(--panel-2)" }}
                  >
                    <div className="absolute inset-0 flex items-end p-4">
                      <span className="font-display text-[clamp(20px,3vw,32px)] uppercase tracking-[0.02em] text-bone opacity-90 leading-none">
                        {release.title}
                      </span>
                    </div>
                    {release.premiereLive && (
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 font-mono-ui text-[9px] tracking-[0.14em] uppercase text-bone border border-[rgba(181,85,58,0.6)] rounded-[3px] px-2 py-1 bg-[rgba(181,85,58,0.3)] backdrop-blur-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--clay)] animate-pulse" />
                        LIVE
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    {release.editions.length > 0 && (
                      <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-gold">
                        From {money(cheapest)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent posts */}
      <section>
        <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-4 font-normal">
          Recent posts
        </h2>
        {posts.length === 0 ? (
          <div className="border border-line rounded-md p-8 bg-panel text-center">
            <p className="text-[13px] text-faint">No posts yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="border border-line rounded-md p-4 bg-panel"
              >
                <p className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint mb-2">
                  {timeAgo(post.createdAt)} ago
                </p>
                <p className="text-[14px] text-bone leading-relaxed whitespace-pre-wrap break-words">
                  {post.content}
                </p>
                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt=""
                    className="mt-3 rounded border border-line max-h-[320px] w-auto"
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
