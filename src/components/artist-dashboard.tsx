"use client";

import { useEffect, useState } from "react";
import type { EarningsResponse, FanRow } from "@/lib/types";
import { money } from "@/lib/format";
import { CoverArtModal } from "@/components/cover-art-modal";

export function ArtistDashboard() {
  const [earnings, setEarnings] = useState<EarningsResponse | null>(null);
  const [fans, setFans] = useState<FanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [coverArtOpen, setCoverArtOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/artist/earnings").then((r) => r.json()),
      fetch("/api/artist/fans").then((r) => r.json()),
    ])
      .then(([e, f]) => {
        setEarnings(e);
        setFans(f.fans ?? []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading || !earnings) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-12">
        <div className="h-[40vh] rounded-md border border-line bg-panel animate-pulse" />
      </div>
    );
  }

  const { summary, recent, byEdition, byRelease, last7Days, artist } = earnings;
  const maxDay = Math.max(1, ...last7Days.map((d) => d.cents));

  return (
    <div className="max-w-[1080px] mx-auto px-6 py-12">
      {coverArtOpen && <CoverArtModal onClose={() => setCoverArtOpen(false)} />}

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex justify-between items-end flex-wrap gap-4 mb-10">
        <div>
          <p className="text-eyebrow mb-2">Artist dashboard</p>
          <h1 className="font-display text-[clamp(38px,6vw,64px)] uppercase leading-none tracking-[0.02em]">
            {artist.stageName}
          </h1>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setCoverArtOpen(true)}
            className="font-mono-ui text-[11px] tracking-[0.12em] uppercase text-bone border border-line rounded-md px-4 py-2.5 hover:border-[var(--gold)] hover:text-gold transition-colors"
          >
            ✦ Generate cover
          </button>
          <a href="/api/artist/fans?format=csv" className="btn-gold" download>
            Export fans (CSV)
          </a>
        </div>
      </div>

      {/* ── Summary cards ──────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-10">
        <SummaryCard
          label="Total earned"
          value={money(summary.totalCents)}
          sub={`${summary.orderCount} orders · ${summary.payoutSplit}% to artist`}
          accent="gold"
        />
        <SummaryCard
          label="Fan count"
          value={String(fans.length)}
          sub={`${fans.filter((f) => f.tier !== "Listener").length} above Listener tier`}
        />
        <SummaryCard
          label="Avg. order"
          value={
            summary.orderCount > 0
              ? money(summary.totalCents / summary.orderCount)
              : money(0)
          }
          sub="per paid order"
        />
      </div>

      {/* ── Last 7 days sparkline ─────────────────────────── */}
      <section className="bg-panel border border-line rounded-lg p-6 mb-8">
        <div className="flex justify-between items-baseline mb-5">
          <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint font-normal">
            Last 7 days
          </h2>
          <span className="text-[12px] text-faint">
            Artist cut, {summary.payoutSplit}% of every sale
          </span>
        </div>
        <div className="flex items-end gap-2 h-[120px]">
          {last7Days.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-2">
              <div
                className="w-full rounded-t-sm transition-all"
                style={{
                  height: `${Math.max(2, (d.cents / maxDay) * 100)}%`,
                  background:
                    d.cents > 0 ? "linear-gradient(0deg,var(--gold),var(--clay))" : "var(--line)",
                }}
                title={money(d.cents)}
              />
              <span className="font-mono-ui text-[10px] text-faint">
                {new Date(d.date).toLocaleDateString("en-US", { weekday: "short" })}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* ── By edition ─────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div>
          <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-4 font-normal">
            By edition
          </h2>
          <div className="space-y-2">
            {byEdition
              .sort((a, b) => b.cents - a.cents)
              .map((e) => {
                const max = Math.max(...byEdition.map((x) => x.cents), 1);
                return (
                  <div key={e.name} className="bg-panel border border-line rounded-md p-4">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[14.5px] text-bone">{e.name}</span>
                      <span className="font-mono-ui text-[14px] text-gold">{money(e.cents)}</span>
                    </div>
                    <div className="flex justify-between items-baseline mt-1">
                      <span className="text-[12px] text-faint">{e.orders} orders</span>
                      <div className="flex-1 mx-3 h-[2px] bg-line rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-gold"
                          style={{ width: `${(e.cents / max) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <div>
          <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-4 font-normal">
            By release
          </h2>
          <div className="space-y-2">
            {byRelease.map((r) => {
              const max = Math.max(...byRelease.map((x) => x.cents), 1);
              return (
                <div key={r.title} className="bg-panel border border-line rounded-md p-4">
                  <div className="flex justify-between items-baseline">
                    <span className="text-[14.5px] text-bone">{r.title}</span>
                    <span className="font-mono-ui text-[14px] text-gold">{money(r.cents)}</span>
                  </div>
                  <div className="flex justify-between items-baseline mt-1">
                    <span className="text-[12px] text-faint">{r.orders} orders</span>
                    <div className="flex-1 mx-3 h-[2px] bg-line rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-gold"
                        style={{ width: `${(r.cents / max) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Recent orders ──────────────────────────────────── */}
      <section className="mb-8">
        <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint mb-4 font-normal">
          Recent orders
        </h2>
        <div className="bg-panel border border-line rounded-lg overflow-hidden">
          <div className="grid grid-cols-[1.6fr_1fr_0.8fr_0.8fr_0.8fr] gap-3 px-4 py-3 border-b border-line font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint">
            <span>Email</span>
            <span>Release</span>
            <span className="text-right">Edition</span>
            <span className="text-right">Paid</span>
            <span className="text-right">Your cut</span>
          </div>
          {recent.length === 0 ? (
            <div className="px-4 py-6 text-[13px] text-faint">No orders yet.</div>
          ) : (
            recent.map((o) => (
              <div
                key={o.id}
                className="grid grid-cols-[1.6fr_1fr_0.8fr_0.8fr_0.8fr] gap-3 px-4 py-3 border-b border-line-soft text-[13px] last:border-0"
              >
                <span className="text-bone truncate">{o.email}</span>
                <span className="text-dim truncate">{o.title}</span>
                <span className="text-dim text-right truncate">{o.edition}</span>
                <span className="text-dim text-right font-mono-ui">{money(o.amountCents)}</span>
                <span className="text-gold text-right font-mono-ui">{money(o.artistCents)}</span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* ── Fan table ──────────────────────────────────────── */}
      <section>
        <div className="flex justify-between items-baseline mb-4">
          <h2 className="font-mono-ui text-[11px] tracking-[0.2em] uppercase text-faint font-normal">
            Your fanbase ({fans.length})
          </h2>
          <span className="text-[12px] text-faint">Always exportable · never walled off</span>
        </div>
        <div className="bg-panel border border-line rounded-lg overflow-hidden">
          <div className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr_0.7fr] gap-3 px-4 py-3 border-b border-line font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint">
            <span>Email</span>
            <span>Tier</span>
            <span className="text-right">Standing</span>
            <span className="text-right">Orders</span>
            <span className="text-right">Spent</span>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {fans.length === 0 ? (
              <div className="px-4 py-6 text-[13px] text-faint">
                No fans yet — every purchase creates an artist-owned relationship.
              </div>
            ) : (
              fans.map((f, i) => (
                <div
                  key={f.email + i}
                  className="grid grid-cols-[1.6fr_0.8fr_0.7fr_0.7fr_0.7fr] gap-3 px-4 py-3 border-b border-line-soft text-[13px] last:border-0"
                >
                  <span className="text-bone truncate">{f.email}</span>
                  <span className="text-gold font-mono-ui text-[11px] uppercase tracking-[0.1em]">
                    {f.tier}
                  </span>
                  <span className="text-dim text-right font-mono-ui">∿ {f.standing}</span>
                  <span className="text-dim text-right font-mono-ui">{f.orderCount}</span>
                  <span className="text-bone text-right font-mono-ui">
                    {money(f.totalSpentCents)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "gold";
}) {
  return (
    <div className="bg-panel border border-line rounded-lg p-5">
      <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint">{label}</p>
      <p
        className={`font-display text-[clamp(30px,5vw,44px)] mt-2 leading-none ${
          accent === "gold" ? "text-gold" : "text-bone"
        }`}
      >
        {value}
      </p>
      {sub && <p className="text-[12px] text-faint mt-2">{sub}</p>}
    </div>
  );
}
