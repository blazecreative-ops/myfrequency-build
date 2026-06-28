"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { CinematicFrame } from "@/components/cinematic-frame";
import { StandingPanel } from "@/components/standing-panel";
import { PremiereRoom } from "@/components/premiere-room";
import { VaultSection } from "@/components/vault-section";
import { ReleaseBrowse } from "@/components/release-browse";
import { ArtistBrowse } from "@/components/artist-browse";
import { ArtistProfile } from "@/components/artist-profile";
import { ActivityFeed } from "@/components/activity-feed";
import { FollowButton } from "@/components/follow-button";
import { TipButton } from "@/components/tip-button";
import type {
  ReleaseDTO,
  OwnershipDTO,
  EditionDTO,
  MediaItemDTO,
  CheckoutResult,
  PremiereEventDTO,
  PremiereAccessDTO,
} from "@/lib/types";
import { money, freq } from "@/lib/format";

// Edition ranks for bundle unlock comparison.
const RANK: Record<string, number> = { release: 0, cut: 1, dub: 2 };
function rankOf(slug: string): number {
  return RANK[slug] ?? 0;
}

export function Storefront() {
  const [view, setView] = useState<"releases" | "artists" | { type: "artist-profile"; artistId: string } | { type: "detail"; slug: string }>("releases");

  if (view === "artists") {
    return (
      <ArtistBrowse
        onOpenArtist={(artistId) => setView({ type: "artist-profile", artistId })}
        onBackToReleases={() => setView("releases")}
      />
    );
  }

  if (typeof view === "object" && view.type === "artist-profile") {
    return (
      <ArtistProfile
        artistId={view.artistId}
        onOpenRelease={(slug) => setView({ type: "detail", slug })}
        onBack={() => setView("artists")}
      />
    );
  }

  if (typeof view === "object" && view.type === "detail") {
    return <ReleaseDetail slug={view.slug} onBack={() => setView("releases")} />;
  }

  // Default: browse releases with toggle
  return (
    <div>
      <div className="max-w-[1080px] mx-auto px-6 pt-8 flex gap-1.5">
        <button onClick={() => setView("releases")} className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3.5 py-2 transition-all ${view === "releases" ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]" : "text-dim border-line hover:text-bone"}`}>Releases</button>
        <button onClick={() => setView("artists")} className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3.5 py-2 transition-all ${view === "artists" ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]" : "text-dim border-line hover:text-bone"}`}>Artists</button>
      </div>
      <ReleaseBrowse onOpenRelease={(slug) => setView({ type: "detail", slug })} />
      <ActivityFeed />
    </div>
  );
}

// ── Release detail view ───────────────────────────────────────────────
// The full storefront for a single release: cinematic frame, editions,
// checkout, standing panel, vault, premiere banner.
function ReleaseDetail({ slug, onBack }: { slug: string; onBack: () => void }) {
  const [release, setRelease] = useState<ReleaseDTO | null>(null);
  const [ownership, setOwnership] = useState<OwnershipDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedEditionSlug, setSelectedEditionSlug] = useState<string>("release");
  const [pwywInput, setPwywInput] = useState<number>(12);
  const [emailInput, setEmailInput] = useState<string>("");
  const [checkingOut, setCheckingOut] = useState(false);
  const [justOwned, setJustOwned] = useState<string | null>(null);
  const [premiere, setPremiere] = useState<PremiereEventDTO | null>(null);
  const [premiereAccess, setPremiereAccess] = useState<PremiereAccessDTO | null>(null);
  const [inRoom, setInRoom] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setLoading(true);
    fetch(`/api/releases/${slug}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.release) {
          setRelease(data.release);
          setOwnership(data.ownership);
          if (data.ownership?.ownedEditionSlug) {
            const ownedRank = rankOf(data.ownership.ownedEditionSlug);
            const next = data.release.editions.find(
              (e: EditionDTO) => rankOf(e.slug) > ownedRank
            );
            setSelectedEditionSlug(next?.slug ?? data.ownership.ownedEditionSlug);
          } else {
            setSelectedEditionSlug("release");
          }
        }
        setLoading(false);
      });
    // Check for a live/scheduled premiere for this release
    fetch("/api/premieres")
      .then((r) => r.json())
      .then((d) => {
        const found = (d.premieres ?? []).find(
          (p: PremiereEventDTO) => p.release.slug === slug
        );
        if (found) {
          setPremiere(found);
          fetch(`/api/premieres/${found.id}/access`)
            .then((r) => r.json())
            .then((a) => setPremiereAccess(a));
        } else {
          setPremiere(null);
          setPremiereAccess(null);
        }
      });
  }, [slug]);

  const edition = release?.editions.find((e) => e.slug === selectedEditionSlug);
  const editionRank = edition ? rankOf(edition.slug) : 0;
  const ownedRank = ownership?.ownedEditionSlug ? rankOf(ownership.ownedEditionSlug) : -1;
  const alreadyOwned = edition && ownership?.ownedEditionSlug === edition.slug;
  const wouldUpgrade = edition && ownedRank >= 0 && editionRank > ownedRank;

  function priceCents(): number {
    if (!edition) return 0;
    if (edition.pwyw) return Math.max(Math.round(pwywInput * 100), edition.priceCents);
    return edition.priceCents;
  }

  async function checkout() {
    if (!release || !edition) return;
    setCheckingOut(true);
    try {
      const res = await fetch("/api/checkout/stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          releaseSlug: release.slug,
          editionSlug: edition.slug,
          amountCents: priceCents(),
          email: emailInput || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Checkout failed",
          description: data.error ?? "Something went wrong. Try again.",
          variant: "destructive",
        });
        return;
      }
      // If Stripe is configured, redirect to Stripe Checkout
      if (data.stripe && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      // Mock checkout — handle immediately
      const fresh = await fetch(`/api/releases/${release.slug}`).then((r) => r.json());
      setRelease(fresh.release);
      setOwnership(fresh.ownership);
      setSelectedEditionSlug(data.edition.slug);
      setJustOwned(data.edition.slug);
      toast({
        title: "✦ Owned — it's yours",
        description: `${data.edition.name} · ${money(data.amountCents)} · +${freq(
          data.frequencyEarned
        )} Frequency earned`,
      });
      setTimeout(() => setJustOwned(null), 2200);
    } finally {
      setCheckingOut(false);
    }
  }

  if (loading) {
    return <SkeletonHero onBack={onBack} />;
  }
  if (!release || !edition) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-16">
        <BackButton onBack={onBack} />
        <p className="text-dim">Release not found.</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1080px] mx-auto px-6">
      <BackButton onBack={onBack} />

      {/* ── Premiere banner (if live/scheduled) ─────────────── */}
      {premiere && !inRoom && (
        <PremiereBanner
          premiere={premiere}
          access={premiereAccess}
          onEnter={() => {
            if (!premiereAccess) {
              fetch(`/api/premieres/${premiere.id}/access`)
                .then((r) => r.json())
                .then((a) => {
                  setPremiereAccess(a);
                  if (a.canEnter) setInRoom(true);
                  else
                    toast({
                      title: "Can't enter yet",
                      description: a.reason ?? "Try again later.",
                      variant: "destructive",
                    });
                });
              return;
            }
            if (premiereAccess.canEnter) setInRoom(true);
            else
              toast({
                title: "Can't enter yet",
                description: premiereAccess.reason ?? "Try again later.",
                variant: "destructive",
              });
          }}
        />
      )}

      {/* ── Premiere room (full-screen overlay) ─────────────── */}
      {premiere && inRoom && premiereAccess?.canEnter && (
        <PremiereRoom
          premiere={premiere}
          access={premiereAccess}
          onClose={() => setInRoom(false)}
        />
      )}

      {/* ── Hero / cinematic frame ───────────────────────── */}
      <section className="pt-6">
        <p className="text-eyebrow mb-4">New release / one cinematic object</p>
        <CinematicFrame release={release} owned={!!ownership?.ownedEditionSlug} />
      </section>

      {/* ── Meta ─────────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-10 pt-11 pb-3 items-end">
        <div>
          <div className="flex items-center gap-3 mb-2.5 flex-wrap">
            <p className="font-mono-ui text-[13px] tracking-[0.22em] uppercase text-gold">
              {release.artist.stageName}
            </p>
            <FollowButton artistId={release.artist.id} artistName={release.artist.stageName} />
            <TipButton artistId={release.artist.id} artistName={release.artist.stageName} />
          </div>
          <h1 className="font-display text-[clamp(48px,9vw,92px)] leading-[0.9] uppercase tracking-[0.01em]">
            {release.title}
          </h1>
          {release.premiereLive && (
            <div className="flex items-center gap-2 mt-3 text-premiere">
              <span className="premiere-dot" aria-hidden />
              Premiere · live now
            </div>
          )}
          {release.description && (
            <p className="text-[14px] text-dim mt-4 max-w-lg leading-relaxed">
              {release.description}
            </p>
          )}
        </div>
        <div className="md:border-l md:border-line md:pl-6 md:pt-0 pt-5 md:border-t-0 border-t border-line">
          <h3 className="font-mono-ui text-[11px] tracking-[0.18em] uppercase text-faint mb-3.5 font-normal">
            In this release
          </h3>
          <ul className="space-y-1.5">
            {release.mediaItems.map((item: MediaItemDTO) => {
              const unlocked = editionRank >= rankOf(item.unlockFrom);
              return (
                <li
                  key={item.id}
                  className={`flex items-baseline gap-2.5 text-[14.5px] ${
                    unlocked ? "text-bone" : "text-faint"
                  }`}
                >
                  <span className="text-gold text-[12px]">✦</span>
                  {item.title}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ── Editions ─────────────────────────────────────── */}
      <section className="pt-9">
        <p className="text-eyebrow mb-5">Choose your edition</p>
        <div role="group" aria-label="Editions" className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {release.editions.map((ed) => (
            <EditionCard
              key={ed.id}
              edition={ed}
              selected={ed.slug === selectedEditionSlug}
              owned={ownership?.ownedEditionSlug === ed.slug}
              onSelect={() => setSelectedEditionSlug(ed.slug)}
            />
          ))}
        </div>

        {/* ── Checkout bar ─────────────────────────────── */}
        <CheckoutBar
          edition={edition}
          pwywInput={pwywInput}
          setPwywInput={setPwywInput}
          emailInput={emailInput}
          setEmailInput={setEmailInput}
          priceCents={priceCents()}
          checkingOut={checkingOut}
          justOwned={justOwned !== null}
          alreadyOwned={!!alreadyOwned}
          wouldUpgrade={!!wouldUpgrade}
          ownedEditionName={ownership?.ownedEditionName ?? null}
          artistName={release.artist.stageName}
          hasOwnership={!!ownership}
          onCheckout={checkout}
        />

        {/* ── Frequency bridge ─────────────────────────── */}
        {edition.slug === "dub" && !alreadyOwned && (
          <div className="mt-3.5 border border-dashed border-[rgba(232,162,61,0.4)] rounded-lg px-5 py-4 flex items-center gap-3.5 bg-[rgba(232,162,61,0.05)]">
            <span className="font-mono-ui text-gold text-[18px]">→</span>
            <p className="text-[13.5px] text-bone">
              <span className="text-gold font-medium">This moves you into the Inner Circle.</span>{" "}
              <span className="text-dim">
                Collector editions raise your standing with this artist — and open the door to the
                Vault, where the videos, films, and one-of-one drops live.
              </span>
            </p>
          </div>
        )}

        {/* ── Standing panel (if logged-in fan) ────────── */}
        {ownership && (
          <StandingPanel
            ownership={ownership}
            artistId={release.artist.id}
            artistName={release.artist.stageName}
          />
        )}

        {/* ── Vault section (if logged-in fan) ─────────── */}
        {ownership && (
          <VaultSection
            artistId={release.artist.id}
            artistName={release.artist.stageName}
          />
        )}
      </section>
    </div>
  );
}

// ── Back button ───────────────────────────────────────────────────────
function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      onClick={onBack}
      className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint hover:text-gold transition-colors mb-6 flex items-center gap-1.5"
    >
      ← All releases
    </button>
  );
}

// ── Premiere banner ──────────────────────────────────────────────────
function PremiereBanner({
  premiere,
  access,
  onEnter,
}: {
  premiere: PremiereEventDTO;
  access: PremiereAccessDTO | null;
  onEnter: () => void;
}) {
  const isLive = premiere.status === "LIVE";
  const canEnter = access?.canEnter ?? false;
  const accessLabel =
    premiere.accessType === "OPEN"
      ? "Open to everyone"
      : premiere.accessType === "FRONT_ROW"
      ? "Front row perk required"
      : `Min ∿${premiere.minStanding} standing`;

  return (
    <div className="mt-6 mb-2 border border-[rgba(232,162,61,0.4)] rounded-lg px-5 py-4 flex items-center gap-4 bg-[rgba(232,162,61,0.05)] flex-wrap">
      <span className="premiere-dot flex-shrink-0" aria-hidden />
      <div className="flex-1 min-w-0">
        <p className="text-[14.5px] text-bone">
          <span className="text-gold font-medium">{premiere.title}</span>
          {isLive ? " · live now" : " · starts " + new Date(premiere.scheduledStart).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
        </p>
        <p className="text-[12px] text-faint mt-0.5">
          {accessLabel} · {premiere.artist.stageName}
        </p>
      </div>
      <button
        onClick={onEnter}
        disabled={access !== null && !canEnter}
        className={`btn-gold ${access !== null && !canEnter ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        {access === null
          ? "Checking…"
          : canEnter
          ? isLive
            ? "Enter premiere →"
            : "I'm in — notify me"
          : "Locked"}
      </button>
    </div>
  );
}

// ── Edition card ────────────────────────────────────────────────────
function EditionCard({
  edition,
  selected,
  owned,
  onSelect,
}: {
  edition: EditionDTO;
  selected: boolean;
  owned: boolean;
  onSelect: () => void;
}) {
  const soldOut = edition.limited && edition.claimedQty >= (edition.limitQty ?? 0);
  return (
    <button
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative text-left bg-panel border rounded-lg p-5 cursor-pointer transition-all flex flex-col gap-3 ${
        selected
          ? "border-[var(--gold)] bg-[var(--panel-2)]"
          : "border-line hover:border-[rgba(239,231,216,0.28)] hover:-translate-y-0.5"
      }`}
    >
      {edition.limited && (
        <span className="absolute -top-2 right-3.5 font-mono-ui text-[9px] tracking-[0.14em] uppercase bg-gold text-[var(--base)] px-2 py-[3px] rounded-[3px] font-bold">
          {edition.claimedQty} of {edition.limitQty} claimed
        </span>
      )}
      <span className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint">
        {edition.code}
      </span>
      <span className="font-display text-[26px] uppercase tracking-[0.02em] leading-none">
        {edition.name}
      </span>
      <span className="font-mono-ui text-[15px] text-gold">
        {edition.pwyw ? (
          <>
            pay what you want{" "}
            <span className="text-dim text-[11px]">· ${edition.priceCents / 100} floor</span>
          </>
        ) : (
          money(edition.priceCents)
        )}
      </span>
      <span className="text-[13px] text-dim leading-[1.5]">{edition.description}</span>
      <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq mt-1">
        +{freq(edition.frequencyAward)} Frequency
      </span>
      {owned && !selected && (
        <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq mt-1">
          ✓ you own this
        </span>
      )}
      {soldOut && (
        <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-clay mt-1">
          Sold out
        </span>
      )}
    </button>
  );
}

// ── Checkout bar ────────────────────────────────────────────────────
function CheckoutBar({
  edition,
  pwywInput,
  setPwywInput,
  emailInput,
  setEmailInput,
  priceCents,
  checkingOut,
  justOwned,
  alreadyOwned,
  wouldUpgrade,
  ownedEditionName,
  artistName,
  hasOwnership,
  onCheckout,
}: {
  edition: EditionDTO;
  pwywInput: number;
  setPwywInput: (n: number) => void;
  emailInput: string;
  setEmailInput: (s: string) => void;
  priceCents: number;
  checkingOut: boolean;
  justOwned: boolean;
  alreadyOwned: boolean;
  wouldUpgrade: boolean;
  ownedEditionName: string | null;
  artistName: string;
  hasOwnership: boolean;
  onCheckout: () => void;
}) {
  const floorUsd = edition.priceCents / 100;
  return (
    <div className="mt-6 bg-panel border border-line rounded-lg px-6 py-5 flex items-center gap-6 flex-wrap">
      {edition.pwyw && (
        <div className="flex items-center gap-3">
          <label
            htmlFor="amt"
            className="font-mono-ui text-[11px] tracking-[0.12em] uppercase text-faint"
          >
            name your price
          </label>
          <div className="flex items-center border border-line rounded-md overflow-hidden bg-base">
            <span className="px-3 text-dim font-mono-ui">$</span>
            <input
              id="amt"
              type="number"
              min={floorUsd}
              step={1}
              value={pwywInput}
              inputMode="numeric"
              onChange={(e) => setPwywInput(Number(e.target.value))}
              onBlur={() => {
                if (Number.isNaN(pwywInput) || pwywInput < floorUsd) setPwywInput(floorUsd);
              }}
              className="w-[74px] bg-transparent border-none text-bone font-mono-ui text-[17px] py-2.5 pr-3 pl-1 focus:outline-none"
            />
          </div>
          <span className="text-[11px] text-faint">${floorUsd} minimum</span>
        </div>
      )}

      <div className="flex-1 min-w-[200px]">
        <p className="text-[13px] text-dim">
          <span className="text-bone font-medium">{edition.name}</span>
          {wouldUpgrade && ownedEditionName ? " · upgrade from " + ownedEditionName : null}
        </p>
        <p className="text-[12px] text-faint mt-[3px]">
          <span className="text-gold font-semibold">{money(priceCents * 0.9)}</span> goes straight
          to {artistName} · always shown, paid fast
        </p>
        {!hasOwnership && (
          <input
            type="email"
            placeholder="your email — so the artist can reach you"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            className="mt-2.5 w-full max-w-md bg-base border border-line rounded-md px-3 py-2 text-[13px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none"
          />
        )}
      </div>

      <div className="flex items-center gap-4 md:ml-auto">
        <span className="font-mono-ui text-[15px] text-bone">{money(priceCents)}</span>
        <button
          onClick={onCheckout}
          disabled={checkingOut || alreadyOwned || justOwned}
          className="btn-gold"
        >
          {justOwned
            ? "✦ Owned — it's yours"
            : alreadyOwned
            ? "✓ You own this"
            : wouldUpgrade
            ? "Upgrade"
            : "Own it"}
        </button>
      </div>
    </div>
  );
}

// ── Skeleton ────────────────────────────────────────────────────────
function SkeletonHero({ onBack }: { onBack: () => void }) {
  return (
    <div className="max-w-[1080px] mx-auto px-6 py-16">
      <BackButton onBack={onBack} />
      <div className="h-[60vh] rounded-md border border-line bg-panel animate-pulse" />
    </div>
  );
}
