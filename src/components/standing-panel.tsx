"use client";

import { TIERS, tierIndex, standingFillPct } from "@/lib/frequency";
import { freq } from "@/lib/format";
import type { OwnershipDTO } from "@/lib/types";

// The per-artist standing panel. Mirrors the frequency-economy.html
// prototype's tier ladder. PRD §5.2 — standing is per-artist by design.
export function StandingPanel({
  ownership,
  artistName,
}: {
  ownership: OwnershipDTO;
  artistName: string;
}) {
  const curIdx = tierIndex(ownership.standing);
  const fillPct = standingFillPct(ownership.standing);

  return (
    <div className="mt-10 pt-7 border-t border-line-soft">
      <p className="text-eyebrow mb-2">Your standing with this artist</p>
      <div className="flex justify-between items-end flex-wrap gap-4 mb-5">
        <div>
          <p className="font-display text-[clamp(30px,5vw,46px)] uppercase tracking-[0.02em] leading-none">
            {artistName}
          </p>
          <p className="text-[13px] text-dim mt-1.5">
            Standing is per-artist — it&apos;s a relationship, not a global score.
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-[clamp(34px,6vw,54px)] text-gold leading-none">
            {freq(ownership.balance)}
          </p>
          <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint mt-1">
            Frequency to spend
          </p>
        </div>
      </div>

      <div className="relative mt-2">
        <div className="h-[5px] rounded-[3px] bg-[rgba(239,231,216,0.12)] relative overflow-hidden">
          <div
            className="absolute left-0 top-0 bottom-0 transition-[width] duration-500"
            style={{
              width: `${fillPct}%`,
              background: "linear-gradient(90deg,var(--clay),var(--gold))",
            }}
          />
        </div>
        <div className="flex justify-between mt-3 gap-1">
          {TIERS.map((t, i) => {
            const isCur = i === curIdx;
            const isOn = i < curIdx;
            return (
              <div
                key={t.n}
                className="flex flex-col flex-1 min-w-0 last:items-end first:items-start"
                style={i > 0 && i < TIERS.length - 1 ? { alignItems: "center" } : undefined}
              >
                <span
                  className={`font-mono-ui text-[9px] sm:text-[11px] tracking-[0.08em] uppercase transition-colors whitespace-nowrap ${
                    isCur ? "text-bone" : isOn ? "text-gold" : "text-faint"
                  }`}
                >
                  {isCur && <span className="text-gold text-[8px] mr-1.5 align-middle">●</span>}
                  {t.n}
                </span>
                <span className="font-mono-ui text-[8px] sm:text-[10px] text-faint mt-0.5 whitespace-nowrap">
                  ∿ {t.min}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-[12px] text-faint mt-4">
        Current tier: <span className="text-gold">{TIERS[curIdx].n}</span> · Next:{" "}
        <span className="text-dim">
          {curIdx < TIERS.length - 1 ? TIERS[curIdx + 1].n : "—"}
        </span>
        {curIdx < TIERS.length - 1 && (
          <span className="text-faint">
            {" "}
            · {TIERS[curIdx + 1].min - ownership.standing} standing to go
          </span>
        )}
      </p>
    </div>
  );
}
