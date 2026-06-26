// Session helpers — backed by NextAuth.
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import type { User, Artist, Fan } from "@prisma/client";

export type DemoRole = "artist" | "fan";

export const DEMO_SESSIONS = {
  artist: "selah@myfrequency.app",
  fan: "fan@myfrequency.app",
} as const;

export async function getCurrentUser(): Promise<User | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;
  return db.user.findUnique({ where: { email: session.user.email } });
}

export async function getCurrentArtist(): Promise<(Artist & { user: User }) | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ARTIST") return null;
  return db.artist.findFirst({ where: { userId: user.id }, include: { user: true } });
}

export async function getCurrentFan(): Promise<(Fan & { user: User }) | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "FAN") return null;
  return db.fan.findFirst({ where: { userId: user.id }, include: { user: true } });
}

export async function getSessionOverview() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return { user: null, role: null as DemoRole | null, name: null };
  const role: DemoRole = session.user.role === "ARTIST" ? "artist" : "fan";
  return {
    user: { id: session.user.id, email: session.user.email, name: session.user.name, role: session.user.role },
    role,
    name: session.user.name ?? session.user.email,
  };
}
