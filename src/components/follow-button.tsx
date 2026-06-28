"use client";

// FollowButton — toggles follow state for an artist.
// Checks current state on mount via GET /api/fan/follow?artistId=X.
// Click toggles via POST or DELETE.
import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";

export function FollowButton({
  artistId,
  artistName,
}: {
  artistId: string;
  artistName: string;
}) {
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/fan/follow?artistId=${encodeURIComponent(artistId)}`, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setFollowing(!!d.following);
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

  async function toggle() {
    setBusy(true);
    try {
      const method = following ? "DELETE" : "POST";
      const res = await fetch("/api/fan/follow", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artistId }),
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok || (method === "POST" && !data.ok)) {
        toast({
          title: "Couldn't update follow",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      const nowFollowing = method === "POST";
      setFollowing(nowFollowing);
      toast({
        title: nowFollowing ? `✓ Following ${artistName}` : `Unfollowed ${artistName}`,
        description: nowFollowing
          ? "You'll see their new posts in your feed."
          : "You won't see their posts in your feed anymore.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="h-[40px] bg-panel animate-pulse rounded-md w-full max-w-[180px]" />
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={
        following
          ? "w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-green-freq border border-[rgba(155,191,106,0.4)] bg-[rgba(155,191,106,0.06)] rounded-md px-4 py-2.5 hover:border-[var(--green)] transition-colors disabled:opacity-50"
          : "w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
      }
    >
      {busy ? "…" : following ? "✓ Following" : "+ Follow"}
    </button>
  );
}
