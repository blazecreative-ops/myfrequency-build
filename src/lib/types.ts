// Shared types for client-side API responses.
// Kept loose for MVP — these mirror what the route handlers return.

export type SessionOverview = {
  user: { id: string; email: string; name: string | null; role: "ARTIST" | "FAN" } | null;
  role: "artist" | "fan" | null;
  name: string | null;
};

export type EditionDTO = {
  id: string;
  slug: string;
  code: string;
  name: string;
  description: string;
  priceCents: number;
  pwyw: boolean;
  limited: boolean;
  limitQty: number | null;
  claimedQty: number;
  ordinal: number;
  frequencyAward: number;
};

export type MediaItemDTO = {
  id: string;
  type: "AUDIO" | "VIDEO" | "IMAGE";
  title: string;
  url: string | null;
  unlockFrom: string;
  ordinal: number;
};

export type ReleaseDTO = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  videoStill: string | null;
  artStill: string | null;
  durationSec: number;
  premiereLive: boolean;
  artist: { id: string; stageName: string; bio: string | null; payoutSplit: number };
  editions: EditionDTO[];
  mediaItems: MediaItemDTO[];
};

export type OwnershipDTO = {
  ownedEditionSlug: string | null;
  ownedEditionName: string | null;
  standing: number;
  balance: number;
  tier: string;
};

export type CheckoutResult = {
  ok: boolean;
  orderId: string;
  amountCents: number;
  artistCents: number;
  edition: { slug: string; name: string };
  frequencyEarned: number;
  newStanding: number;
};

export type EarningsResponse = {
  artist: { stageName: string; payoutSplit: number };
  summary: { totalCents: number; platformCents: number; orderCount: number; payoutSplit: number };
  byRelease: Array<{ title: string; orders: number; cents: number }>;
  byEdition: Array<{ name: string; orders: number; cents: number }>;
  recent: Array<{
    id: string;
    title: string;
    edition: string;
    amountCents: number;
    artistCents: number;
    email: string;
    createdAt: string;
  }>;
  last7Days: Array<{ date: string; cents: number }>;
};

export type FanRow = {
  email: string;
  name: string;
  standing: number;
  balance: number;
  tier: string;
  totalSpentCents: number;
  orderCount: number;
  firstOrderAt: string;
  lastOrderAt: string | null;
  topEdition: string | null;
};

export type LibraryItem = {
  releaseId: string;
  title: string;
  artistName: string;
  ownedEditions: Array<{ slug: string; name: string; ownedAt: string }>;
  coverStill: string | null;
};

// Re-exported from the single source of truth in lib/frequency.ts
export { TIERS, tierIndex, tierName } from "@/lib/frequency";

// ── Cover-art (PRD §8) ─────────────────────────────────────────────────
export type GeneratedImage = {
  url: string;
  width: number;
  height: number;
};

export type CoverArtJobDTO = {
  id: string;
  releaseId: string;
  releaseTitle: string;
  releaseSlug: string;
  vibe: string;
  controls: CoverArtControls;
  prompt: string;
  provider: string;
  status: "PENDING" | "GENERATING" | "SUCCEEDED" | "FAILED";
  outputs: GeneratedImage[];
  chosenIndex: number | null;
  pushed: boolean;
  createdAt: string;
};

export type CoverArtControls = {
  presetId: string;
  mood: string;
  palette: string;
  era: string;
  format: string;
};

export type ArtistReleaseRow = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  coverUrl: string | null;
  videoStill: string | null;
  artStill: string | null;
  durationSec: number;
  publishedAt: string | null;
  premiereLive: boolean;
  createdAt: string;
  hasCover: boolean;
  hasAudio: boolean;
  hasVideo: boolean;
  coverArtJobCount: number;
  orderCount: number;
  editionCount: number;
  mediaItemCount: number;
  premiereCount: number;
};
