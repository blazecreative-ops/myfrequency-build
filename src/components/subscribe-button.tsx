"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { money, freq } from "@/lib/format";

export function SubscribeButton({
  artistId,
  artistName,
  onSubscribed,
}: {
  artistId: string;
  artistName: string;
  onSubscribed?: (standingAwarded: number, newBalance: number) => void;
}) {
  const [sub, setSub] = useState<{
    monthlyCents: number;
    currentPeriodEnd: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/fan/subscriptions")
      .then((r) => r.json())
      .then((d) => {
        const found = (d.subscriptions ?? []).find((s: { artistId: string }) => s.artistId === artistId);
        if (found) {
          setSub({ monthlyCents: found.monthlyCents, currentPeriodEnd: found.currentPeriodEnd });
        }
        setLoading(false);
      });
  }, [artistId]);

  async function subscribe() {
    setSubscribing(true);
    try {
      const res = await fetch("/api/fan/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artistId }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't subscribe",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      setSub({ monthlyCents: data.monthlyCents, currentPeriodEnd: data.currentPeriodEnd });
      if (!data.alreadySubscribed) {
        toast({
          title: "✦ Subscribed",
          description: `${money(data.monthlyCents)}/mo to ${artistName} · +${freq(data.standingAwarded)} Frequency earned`,
        });
        onSubscribed?.(data.standingAwarded, data.newBalance);
      } else {
        toast({ title: "Already subscribed", description: `Your ${money(data.monthlyCents)}/mo sub is active.` });
      }
    } finally {
      setSubscribing(false);
    }
  }

  if (loading) {
    return <div className="h-[44px] bg-panel animate-pulse rounded-md w-full" />;
  }

  if (sub) {
    const periodEnd = sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
    return (
      <div className="border border-[rgba(155,191,106,0.4)] bg-[rgba(155,191,106,0.06)] rounded-md px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <div className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-green-freq">
            ✓ Subscribed · {money(sub.monthlyCents)}/mo
          </div>
          {periodEnd && (
            <div className="text-[11px] text-faint mt-0.5">
              Renews {periodEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={subscribe}
      disabled={subscribing}
      className="w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
    >
      {subscribing ? "Subscribing…" : `Subscribe · ${money(500)}/mo · +${freq(60)}/mo`}
    </button>
  );
}
