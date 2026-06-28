"use client";

// TipButton — expandable tip flow.
// Click "♡ TIP" → reveals $ amount input (default $5) → click "Tip $X.XX"
// calls /api/tip/stripe. If response has checkoutUrl, redirect (Stripe flow);
// otherwise show a success toast (mock tip flow).
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { money } from "@/lib/format";

export function TipButton({
  artistId,
  artistName,
}: {
  artistId: string;
  artistName: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState(5); // dollars
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  async function submitTip() {
    if (amount < 1) return;
    setBusy(true);
    try {
      const res = await fetch("/api/tip/stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ artistId, amountCents: Math.round(amount * 100) }),
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Tip failed",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      if (data.checkoutUrl) {
        // Real Stripe Checkout — hand off to Stripe.
        window.location.href = data.checkoutUrl;
        return;
      }
      // Mock tip succeeded immediately.
      toast({
        title: `♡ Tipped ${artistName}`,
        description: `Sent ${money(data.amountCents)} · +${data.standingAwarded} Frequency earned`,
      });
      setExpanded(false);
    } finally {
      setBusy(false);
    }
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--clay)] hover:text-clay transition-colors"
      >
        ♡ Tip
      </button>
    );
  }

  return (
    <div className="border border-line rounded-md p-3 bg-panel-2 space-y-2.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor={`tip-amount-${artistId}`}
          className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint"
        >
          Tip amount
        </label>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint hover:text-bone transition-colors"
          aria-label="Cancel tip"
        >
          ✕
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-display text-[24px] text-gold leading-none">$</span>
        <input
          id={`tip-amount-${artistId}`}
          type="number"
          min={1}
          max={10000}
          step={1}
          value={amount}
          onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 1))}
          className="flex-1 bg-base border border-line rounded px-3 py-2 text-bone font-mono-ui text-[14px] focus:border-[var(--gold)] focus:outline-none"
        />
      </div>
      <div className="flex gap-1.5">
        {[1, 5, 10, 25].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setAmount(preset)}
            className={
              amount === preset
                ? "flex-1 font-mono-ui text-[10px] tracking-[0.14em] uppercase text-base bg-gold rounded px-2 py-1.5"
                : "flex-1 font-mono-ui text-[10px] tracking-[0.14em] uppercase text-bone border border-line rounded px-2 py-1.5 hover:border-[var(--gold)] hover:text-gold transition-colors"
            }
          >
            ${preset}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={submitTip}
        disabled={busy || amount < 1}
        className="w-full btn-gold disabled:opacity-50"
      >
        {busy ? "Processing…" : `Tip ${money(Math.round(amount * 100))}`}
      </button>
    </div>
  );
}
