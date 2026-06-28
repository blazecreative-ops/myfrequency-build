"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { BrandMark } from "@/components/brand-mark";
import { AuthModal } from "@/components/auth-modal";
import { NotificationBell } from "@/components/notification-bell";

type View = "store" | "dashboard" | "library";

export function AppShell({
  view,
  onView,
  children,
}: {
  view: View;
  onView: (v: View) => void;
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const [authOpen, setAuthOpen] = useState(false);

  const loading = status === "loading";
  const isArtist = session?.user?.role === "ARTIST";
  const isFan = session?.user?.role === "FAN";

  useEffect(() => {
    if (status !== "authenticated") return;
    if (isArtist && view === "library") onView("dashboard");
    if (isFan && view === "dashboard") onView("library");
  }, [status, isArtist, isFan, view, onView]);

  return (
    <div className="min-h-screen flex flex-col grain-overlay">
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}

      <header className="border-b border-line-soft">
        <div className="max-w-[1080px] mx-auto px-6 flex items-center justify-between py-5 gap-4 flex-wrap">
          <button
            onClick={() => onView("store")}
            className="flex items-center gap-3 group"
            aria-label="My Frequency home"
          >
            <BrandMark size={22} />
            <span className="font-mono-ui text-[12px] tracking-[0.18em] uppercase text-dim group-hover:text-bone transition-colors">
              My&nbsp;Frequency
            </span>
          </button>

          <nav className="flex gap-1.5 order-3 md:order-2 w-full md:w-auto">
            <TabButton active={view === "store"} onClick={() => onView("store")}>
              Store
            </TabButton>
            {isArtist && (
              <TabButton active={view === "dashboard"} onClick={() => onView("dashboard")}>
                Dashboard
              </TabButton>
            )}
            {isFan && (
              <TabButton active={view === "library"} onClick={() => onView("library")}>
                Library
              </TabButton>
            )}
          </nav>

          <div className="flex items-center gap-2 order-2 md:order-3">
            {loading ? (
              <span className="font-mono-ui text-[11px] text-faint">…</span>
            ) : session?.user ? (
              <>
                {isFan && <NotificationBell />}
                <span className="font-mono-ui text-[11px] tracking-[0.1em] uppercase text-faint hidden sm:inline">
                  {isArtist ? "artist" : "fan"}
                </span>
                <span className="font-mono-ui text-[11px] text-dim hidden md:inline">
                  {session.user.email}
                </span>
                <button
                  onClick={() => signOut({ redirect: false })}
                  className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint border border-line rounded-[5px] px-3 py-1.5 hover:text-bone hover:border-[var(--dim)] transition-colors"
                >
                  Sign out
                </button>
              </>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-bone border border-line rounded-[5px] px-3 py-1.5 hover:border-[var(--gold)] hover:text-gold transition-colors"
              >
                Sign in / Sign up
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line-soft mt-12">
        <div className="max-w-[1080px] mx-auto px-6 py-8 flex justify-between items-center flex-wrap gap-3">
          <span className="font-mono-ui text-[11px] tracking-[0.16em] uppercase text-faint">
            My Frequency · direct to fan
          </span>
          <span className="text-[12.5px] text-dim">
            Artists keep the master, the fanbase, and{" "}
            <span className="text-bone font-medium">90% of every sale</span>.
          </span>
        </div>
      </footer>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`font-mono-ui text-[11px] tracking-[0.14em] uppercase border rounded-[4px] px-3.5 py-2 transition-all ${
        active
          ? "text-[var(--base)] bg-[var(--bone)] border-[var(--bone)]"
          : "text-dim border-line hover:text-bone hover:border-[rgba(239,231,216,0.28)]"
      }`}
    >
      {children}
    </button>
  );
}
