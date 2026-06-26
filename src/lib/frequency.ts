// The Frequency tier ladder. PRD §5.3 draft values.
// Single source of truth — every other file imports from here.

export const TIERS = [
  { n: "Listener", min: 0 },
  { n: "Regular", min: 100 },
  { n: "Inner Circle", min: 300 },
  { n: "Day One", min: 700 },
] as const;

export type Tier = (typeof TIERS)[number];

export function tierIndex(standing: number): number {
  let i = 0;
  for (let k = 0; k < TIERS.length; k++) if (standing >= TIERS[k].min) i = k;
  return i;
}

export function tierName(standing: number): string {
  return TIERS[tierIndex(standing)].n;
}

// Returns 0..100 for the standing bar fill, with tier marks at 0/33.33/66.66/100.
export function standingFillPct(standing: number): number {
  const positions = [0, 33.33, 66.66, 100];
  const i = tierIndex(standing);
  if (i >= TIERS.length - 1) return 100;
  const span = TIERS[i + 1].min - TIERS[i].min;
  const into = (standing - TIERS[i].min) / span;
  return positions[i] + into * (positions[i + 1] - positions[i]);
}
