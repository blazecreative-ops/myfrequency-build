"use client";

// ArtistBrowse — grid of artist cards.
// Each card: avatar, stageName, release/follower counts, bio, FollowButton,
// TipButton. Clicking the card opens the artist profile (onOpenArtist).
// onBackToReleases returns to the release browse view.
import { useEffect, useState } from "react";
import { FollowButton } from "@/components/follow-button";
import { TipButton } from "@/components/tip-button";

type ArtistCard = {
  id: string;
  stageName: string;
  bio: string | null;
  profileImageUrl: string | null;
  payoutSplit: number;
  releaseCount: number;
  fanCount: number;
  followerCount: number;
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

export function ArtistBrowse({
  onOpenArtist,
  onBackToReleases,
}: {
  onOpenArtist: (artistId: string) => void;
  onBackToReleases: () => void;
}) {
  const [artists, setArtists] = useState<ArtistCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/artists")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setArtists(d.artists ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[260px] bg-panel border border-line rounded-md animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (artists.length === 0) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-16">
        <div className="bg-panel border border-line rounded-lg p-12 text-center">
          <p className="text-[16px] text-bone mb-2">No artists have published yet.</p>
          <p className="text-[13px] text-faint mb-6">
            Once artists publish releases they'll show up here.
          </p>
          <button
            type="button"
            onClick={onBackToReleases}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors"
          >
            ← Back to releases
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1080px] mx-auto px-6 py-12">
      <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
        <div>
          <p className="text-eyebrow mb-2">The roster</p>
          <h1 className="font-display text-[clamp(38px,6vw,64px)] uppercase leading-none tracking-[0.02em]">
            All artists
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToReleases}
          className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors"
        >
          ← Back to releases
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {artists.map((artist) => (
          <article
            key={artist.id}
            className="bg-panel border border-line rounded-lg overflow-hidden hover:border-[rgba(239,231,216,0.28)] hover:-translate-y-0.5 transition-all flex flex-col"
          >
            <button
              type="button"
              onClick={() => onOpenArtist(artist.id)}
              className="text-left p-5 flex items-start gap-4 flex-1"
            >
              {artist.profileImageUrl ? (
                <img
                  src={artist.profileImageUrl}
                  alt={artist.stageName}
                  className="w-16 h-16 rounded-full object-cover border border-line flex-shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-panel-2 border border-line flex items-center justify-center font-display text-[22px] uppercase text-gold flex-shrink-0">
                  {initials(artist.stageName)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-[24px] uppercase tracking-[0.02em] text-bone leading-none truncate">
                  {artist.stageName}
                </h3>
                <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint mt-1.5">
                  {artist.releaseCount} release{artist.releaseCount === 1 ? "" : "s"} · {artist.followerCount} follower{artist.followerCount === 1 ? "" : "s"} · {artist.fanCount} fan{artist.fanCount === 1 ? "" : "s"}
                </p>
                {artist.bio && (
                  <p className="text-[13px] text-dim mt-3 line-clamp-3 leading-relaxed">
                    {artist.bio}
                  </p>
                )}
              </div>
            </button>
            <div className="px-5 pb-5 pt-2 grid grid-cols-2 gap-2">
              <FollowButton artistId={artist.id} artistName={artist.stageName} />
              <TipButton artistId={artist.id} artistName={artist.stageName} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
