"use client";

// ActivityFeed — posts from followed artists.
// Fetches /api/fan/feed. If the fan isn't signed in (or isn't following
// anyone), falls back to /api/posts so the landing view is never empty.
import { useEffect, useState } from "react";

type FeedPost = {
  id: string;
  artistId: string;
  artistName: string;
  artistProfileImageUrl: string | null;
  content: string;
  imageUrl: string | null;
  createdAt: string;
};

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

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function ActivityFeed() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const feedRes = await fetch("/api/fan/feed", { credentials: "same-origin" });
        const feedData = await feedRes.json();
        if (cancelled) return;
        if (feedData.posts && feedData.posts.length > 0) {
          setPosts(feedData.posts);
          setMessage(feedData.message ?? null);
          setLoading(false);
          return;
        }
        // Fallback: public posts (so logged-out visitors still see something).
        const postsRes = await fetch("/api/posts");
        const postsData = await postsRes.json();
        if (cancelled) return;
        setPosts(postsData.posts ?? []);
        setMessage(feedData.message ?? "Latest from across the store.");
        setLoading(false);
      } catch {
        if (cancelled) return;
        setLoading(false);
        setMessage("Couldn't load the feed right now.");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <section className="max-w-[640px] mx-auto px-6 py-12">
        <p className="text-eyebrow mb-6">Latest from artists</p>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border border-line rounded-md p-4 bg-panel animate-pulse">
              <div className="h-3 w-32 bg-panel-2 rounded mb-3" />
              <div className="h-3 w-full bg-panel-2 rounded mb-2" />
              <div className="h-3 w-2/3 bg-panel-2 rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[640px] mx-auto px-6 py-12">
      <p className="text-eyebrow mb-6">Latest from artists</p>
      {message && posts.length === 0 ? (
        <div className="border border-line rounded-md p-8 bg-panel text-center">
          <p className="text-[14px] text-bone mb-1">{message}</p>
          <p className="text-[12px] text-faint">Follow some artists to see their updates here.</p>
        </div>
      ) : (
        <>
          {message && (
            <p className="text-[12px] text-faint mb-4 font-mono-ui">{message}</p>
          )}
          <div className="space-y-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="border border-line rounded-md p-4 bg-panel hover:border-[rgba(239,231,216,0.22)] transition-colors"
              >
                <header className="flex items-center gap-3 mb-3">
                  {post.artistProfileImageUrl ? (
                    <img
                      src={post.artistProfileImageUrl}
                      alt={post.artistName}
                      className="w-8 h-8 rounded-full object-cover border border-line"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-panel-2 border border-line flex items-center justify-center font-mono-ui text-[10px] tracking-[0.14em] uppercase text-gold">
                      {initials(post.artistName)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-gold truncate">
                      {post.artistName}
                    </p>
                    <p className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint">
                      {timeAgo(post.createdAt)} ago
                    </p>
                  </div>
                </header>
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
        </>
      )}
    </section>
  );
}
