"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import type { VaultDropDTO, WalletLinkDTO } from "@/lib/types";

// The Vault — PRD §6: standing-gated collectibles, earn-to-access not pay-to-win.
//
// Progressive custody architecture:
//   - Default claim = Tier A (off-chain registry, zero legal risk)
//   - "Make portable" = Tier B (self-custody, requires linked wallet)
//   - Tier C (custodial) is a feature flag, off until legal greenlights
export function VaultSection({
  artistId,
  artistName,
}: {
  artistId: string;
  artistName: string;
}) {
  const [drops, setDrops] = useState<VaultDropDTO[]>([]);
  const [wallet, setWallet] = useState<WalletLinkDTO>(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    refresh();
  }, [artistId]);

  function refresh() {
    fetch(`/api/vault?artistId=${artistId}`)
      .then((r) => r.json())
      .then((d) => {
        setDrops(d.drops ?? []);
        setWallet(d.fan?.walletAddress ? { address: d.fan.walletAddress, label: null, connectedAt: new Date().toISOString() } : null);
        setLoading(false);
      });
  }

  async function claim(drop: VaultDropDTO, custodyTier: "REGISTRY" | "SELF_CUSTODY") {
    setClaiming(drop.id);
    try {
      const res = await fetch(`/api/vault/${drop.id}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custodyTier }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't claim",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      if (data.alreadyOwned) {
        toast({ title: "Already owned", description: "This drop is already in your collection." });
      } else if (custodyTier === "SELF_CUSTODY") {
        toast({
          title: "✦ Claimed (self-custody queued)",
          description: `${drop.name} — off-chain ownership recorded. Chain mint will process once live.`,
        });
      } else {
        toast({
          title: "✦ Claimed from the Vault",
          description: drop.name,
        });
      }
      refresh();
    } finally {
      setClaiming(null);
    }
  }

  if (loading) {
    return (
      <div className="mt-10 pt-7 border-t border-line-soft">
        <p className="text-eyebrow mb-4">The Vault</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="aspect-square bg-panel border border-line rounded-md animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-10 pt-7 border-t border-line-soft">
      <div className="flex items-baseline justify-between mb-2 flex-wrap gap-2">
        <p className="text-eyebrow">The Vault — earn your way in</p>
        {wallet && (
          <span className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-green-freq">
            ✓ wallet linked · {wallet.address.slice(0, 4)}…{wallet.address.slice(-4)}
          </span>
        )}
      </div>
      <p className="text-[13px] text-dim mb-5 max-w-xl">
        Vault drops are gated by standing, not just price. Show up, climb, unlock.
        This is the bridge between the Front Door and ownable collectibles.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {drops.map((drop) => (
          <VaultDropCard
            key={drop.id}
            drop={drop}
            claiming={claiming === drop.id}
            hasWallet={!!wallet}
            onClaimRegistry={() => claim(drop, "REGISTRY")}
            onClaimSelfCustody={() => claim(drop, "SELF_CUSTODY")}
            onConnectWallet={() => setShowWalletModal(true)}
          />
        ))}
      </div>

      {showWalletModal && (
        <WalletConnectModal
          artistName={artistName}
          existingAddress={wallet?.address ?? null}
          onClose={() => setShowWalletModal(false)}
          onConnected={(addr) => {
            setWallet({ address: addr, label: null, connectedAt: new Date().toISOString() });
            setShowWalletModal(false);
            toast({
              title: "✓ Wallet linked",
              description: `${addr.slice(0, 4)}…${addr.slice(-4)} — you can now claim with self-custody.`,
            });
          }}
        />
      )}
    </div>
  );
}

function VaultDropCard({
  drop,
  claiming,
  hasWallet,
  onClaimRegistry,
  onClaimSelfCustody,
  onConnectWallet,
}: {
  drop: VaultDropDTO;
  claiming: boolean;
  hasWallet: boolean;
  onClaimRegistry: () => void;
  onClaimSelfCustody: () => void;
  onConnectWallet: () => void;
}) {
  const locked = !drop.owned && !drop.canClaim;
  const editionLabel =
    drop.editionType === "open"
      ? "Open edition"
      : drop.editionType === "1of1"
      ? "1 of 1"
      : `1 of ${drop.editionSize}`;

  return (
    <div className="relative border border-line rounded-md overflow-hidden bg-panel">
      <div className="aspect-square relative" style={{ background: drop.artUrl }}>
        {locked && (
          <div className="absolute inset-0 bg-[rgba(15,11,8,0.82)] backdrop-blur-sm flex flex-col items-center justify-center gap-2">
            <svg viewBox="0 0 24 24" className="w-5 h-5 fill-none stroke-[var(--dim)] stroke-[1.6]">
              <rect x="5" y="11" width="14" height="9" rx="1.5" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            <span className="font-mono-ui text-[10.5px] tracking-[0.12em] uppercase text-dim text-center px-3">
              requires
              <br />
              <span className="text-gold">{drop.requiredTier}</span>
            </span>
          </div>
        )}
        {drop.owned && (
          <div className="absolute top-2 right-2 font-mono-ui text-[9px] tracking-[0.14em] uppercase bg-[rgba(155,191,106,0.2)] text-green-freq border border-[rgba(155,191,106,0.4)] rounded-[3px] px-2 py-1 backdrop-blur-sm">
            ✓ {drop.custodyTier === "SELF_CUSTODY" ? "On-chain" : "Owned"}
          </div>
        )}
        {drop.soldOut && !drop.owned && (
          <div className="absolute top-2 right-2 font-mono-ui text-[9px] tracking-[0.14em] uppercase bg-[rgba(181,85,58,0.3)] text-clay border border-[rgba(181,85,58,0.6)] rounded-[3px] px-2 py-1 backdrop-blur-sm">
            Sold out
          </div>
        )}
      </div>
      <div className="p-3.5">
        <div className="font-mono-ui text-[10px] tracking-[0.12em] uppercase text-faint">
          {editionLabel}
          {drop.editionType !== "open" && drop.editionSize ? ` · ${drop.claimedCount}/${drop.editionSize} claimed` : ""}
        </div>
        <div className="text-[14px] font-medium text-bone mt-1 mb-3 leading-[1.3]">{drop.name}</div>
        {drop.owned ? (
          <div className="text-[12px] text-green-freq font-mono-ui tracking-[0.1em] uppercase">
            {drop.custodyTier === "SELF_CUSTODY" && drop.chainAddress
              ? `On-chain · ${drop.chainAddress.slice(0, 4)}…${drop.chainAddress.slice(-4)}`
              : "In your collection"}
          </div>
        ) : drop.canClaim ? (
          <div className="space-y-1.5">
            <button
              onClick={onClaimRegistry}
              disabled={claiming}
              className="w-full font-mono-ui text-[11px] tracking-[0.14em] uppercase text-bone border border-line rounded-md px-3 py-2 hover:border-[var(--gold)] hover:text-gold transition-colors disabled:opacity-50"
            >
              {claiming ? "…" : "Claim (off-chain)"}
            </button>
            {drop.allowedCustody.includes("self-custody") && (
              <button
                onClick={hasWallet ? onClaimSelfCustody : onConnectWallet}
                disabled={claiming}
                className="w-full font-mono-ui text-[10px] tracking-[0.12em] uppercase text-faint hover:text-bone transition-colors disabled:opacity-50"
              >
                {hasWallet ? "Or claim with self-custody →" : "+ Link wallet for self-custody"}
              </button>
            )}
          </div>
        ) : (
          <div className="text-[11px] text-faint">{drop.claimReason ?? "Locked"}</div>
        )}
      </div>
    </div>
  );
}

function WalletConnectModal({
  artistName,
  existingAddress,
  onClose,
  onConnected,
}: {
  artistName: string;
  existingAddress: string | null;
  onClose: () => void;
  onConnected: (address: string) => void;
}) {
  const [address, setAddress] = useState(existingAddress ?? "");
  const [linking, setLinking] = useState(false);
  const { toast } = useToast();

  async function link() {
    if (!address.trim()) return;
    setLinking(true);
    try {
      const res = await fetch("/api/fan/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: address.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        toast({
          title: "Couldn't link wallet",
          description: data.error ?? "Try again.",
          variant: "destructive",
        });
        return;
      }
      onConnected(data.address);
    } finally {
      setLinking(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-base border border-line rounded-lg w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-eyebrow">Self-custody</p>
            <h2 className="font-display text-[24px] uppercase leading-none tracking-[0.02em] mt-1">
              Link Solana wallet
            </h2>
          </div>
          <button
            onClick={onClose}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
          >
            ✕
          </button>
        </div>
        <p className="text-[13px] text-dim mb-4 leading-relaxed">
          Link your Solana wallet to claim Vault drops as portable NFTs. We never
          store your private keys — you hold them. We only record your public address.
        </p>
        <label className="text-eyebrow block mb-2">Solana wallet address</label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="e.g. 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"
          className="w-full bg-panel border border-line rounded-md px-3 py-2.5 text-[13px] text-bone placeholder:text-faint focus:border-[var(--gold)] focus:outline-none font-mono-ui"
        />
        <p className="text-[11px] text-faint mt-2 leading-relaxed">
          For MVP, paste any valid Solana public key (32-44 chars, base58).
          Production will require a signed message to verify ownership.
        </p>
        <button
          onClick={link}
          disabled={linking || !address.trim()}
          className="btn-gold w-full mt-5"
        >
          {linking ? "Linking…" : existingAddress ? "Update wallet" : "Link wallet"}
        </button>
        <p className="text-[11px] text-faint mt-4 leading-relaxed">
          Why self-custody? If you ever want to resell on Tensor or Magic Eden,
          or move your collection to another wallet, you need on-chain ownership.
          Off-chain claims (Tier A) still give you real ownership — just inside
          the {artistName} ecosystem.
        </p>
      </div>
    </div>
  );
}
