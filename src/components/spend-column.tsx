"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { freq } from "@/lib/format";
import type { SpendPerkDTO } from "@/lib/types";

export function SpendColumn({
  artistId,
  balance,
  onBalanceChange,
}: {
  artistId: string;
  balance: number;
  onBalanceChange: (newBalance: number) => void;
}) {
  const [perks, setPerks] = useState<SpendPerkDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetch(`/api/fan/perks?artistId=${artistId}`)
      .then((r) => r.json())
      .then((d) => {
        setPerks(d.perks ?? []);
        setLoading(false);
      });
  }, [artistId, balance]);

  async function purchase(perk: SpendPerkDTO) {
    setPurchasing(perk.id);
    try {
      const res = await fetch(`/api/fan/perks/${perk.id}/purchase`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't unlock",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      if (data.alreadyOwned) {
        toast({ title: "Already active", description: `${perk.name} is already on your account.` });
        return;
      }
      onBalanceChange(data.newBalance);
      toast({ title: "✦ Unlocked", description: `${perk.name} · spent ${freq(perk.costFreq)}` });
      const fresh = await fetch(`/api/fan/perks?artistId=${artistId}`).then((r) => r.json());
      setPerks(fresh.perks ?? []);
    } finally {
      setPurchasing(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-2.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-[68px] bg-panel border border-line rounded-md animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint font-normal">
          Spend — Frequency powers the site
        </h3>
        <span className="font-mono-ui text-[11px] text-gold">{freq(balance)}</span>
      </div>
      {perks.length === 0 ? (
        <div className="bg-panel border border-line rounded-md p-4 text-[13px] text-faint">
          No perks available from this artist yet.
        </div>
      ) : (
        perks.map((p) => {
          const owned = p.owned;
          const affordable = balance >= p.costFreq && !owned;
          const disabled = !owned && !affordable;
          return (
            <button
              key={p.id}
              onClick={() => !owned && affordable && purchase(p)}
              disabled={disabled || purchasing === p.id}
              className={`w-full text-left bg-panel border rounded-md p-3.5 flex items-center gap-3.5 transition-all ${
                owned
                  ? "border-[rgba(155,191,106,0.4)] bg-[rgba(155,191,106,0.06)] cursor-default"
                  : disabled
                  ? "border-line opacity-45 cursor-not-allowed"
                  : "border-line hover:border-[rgba(239,231,216,0.28)] hover:translate-x-0.5 cursor-pointer"
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="text-[14.5px] text-bone font-medium">{p.name}</div>
                <div className="text-[12px] text-dim mt-0.5">{p.description}</div>
              </div>
              <div className={`font-mono-ui text-[14px] whitespace-nowrap ${owned ? "text-green-freq" : "text-gold"}`}>
                {owned ? "active ✦" : purchasing === p.id ? "…" : freq(p.costFreq)}
              </div>
            </button>
          );
        })
      )}
    </div>
  );
}
