// Mock session helper — Phase 1 only.
// For MVP we ship a simple cookie-based "logged-in-as-X" demo.
// Phase 2 swaps this for NextAuth with real credentials + email magic links.

import { cookies } from "next/headers";
import { db } from "@/lib/db";
import type { User, Artist, Fan } from "@prisma/client";

export const SESSION_COOKIE = "mf_session";
// Two pre-seeded demo identities users can flip between from the auth bar.
// The cookie stores the *role key* ("artist" | "fan"), not the email —
// emails contain "@" which gets URL-encoded in cookie storage and breaks
// the symmetric read-back in some Next.js versions. Storing the plain
// role key sidesteps the issue entirely.
export const DEMO_SESSIONS = {
  artist: "selah@myfrequency.app",
  fan: "fan@myfrequency.app",
} as const;

export type DemoRole = keyof typeof DEMO_SESSIONS;

function emailFromCookieValue(v: string | undefined): string | null {
  if (!v) return null;
  // Accept either the role key ("artist" | "fan") or a raw email.
  if (v === "artist" || v === "fan") return DEMO_SESSIONS[v];
  // Legacy fallback: try decoding an encoded email.
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

export async function getCurrentUser(): Promise<User | null> {
  const c = await cookies();
  const raw = c.get(SESSION_COOKIE)?.value;
  const email = emailFromCookieValue(raw);
  if (!email) return null;
  return db.user.findUnique({ where: { email } });
}

export async function getCurrentArtist(): Promise<(Artist & { user: User }) | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ARTIST") return null;
  const artist = await db.artist.findFirst({
    where: { userId: user.id },
    include: { user: true },
  });
  return artist;
}

export async function getCurrentFan(): Promise<(Fan & { user: User }) | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "FAN") return null;
  const fan = await db.fan.findFirst({
    where: { userId: user.id },
    include: { user: true },
  });
  return fan;
}

export async function setCurrentSession(role: DemoRole) {
  const c = await cookies();
  // Store the role key, not the email. Avoids URL-encoding issues with "@".
  c.set(SESSION_COOKIE, role, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
}

export async function clearSession() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}

// For client components that want to know the session without a fetch.
// Server components can use getCurrentUser() directly.
export async function getSessionOverview() {
  const user = await getCurrentUser();
  if (!user) return { user: null, role: null as DemoRole | null, name: null };
  const role: DemoRole = user.role === "ARTIST" ? "artist" : "fan";
  return { user, role, name: user.name ?? user.email };
}
