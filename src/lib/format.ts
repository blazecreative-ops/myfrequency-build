// Shared helpers for currency + Frequency.

export function money(cents: number): string {
  return "$" + (cents / 100).toFixed(2);
}

export function freq(n: number): string {
  return "∿ " + n;
}

export function centsFromInput(input: number, floorCents: number): number {
  if (isNaN(input) || input < 0) return floorCents;
  return Math.max(Math.round(input * 100), floorCents);
}
