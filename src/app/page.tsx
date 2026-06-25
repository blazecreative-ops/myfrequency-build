"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Storefront } from "@/components/storefront";
import { ArtistDashboard } from "@/components/artist-dashboard";
import { FanLibrary } from "@/components/fan-library";

type View = "store" | "dashboard" | "library";

export default function Home() {
  const [view, setView] = useState<View>("store");

  useEffect(() => {
    // On first load, check session and route to the right default view.
    let cancelled = false;
    fetch("/api/session")
      .then((r) => r.json())
      .then((s) => {
        if (cancelled) return;
        if (s?.role === "artist") setView("dashboard");
        else if (s?.role === "fan") setView("store");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppShell view={view} onView={setView}>
      {view === "store" && <Storefront />}
      {view === "dashboard" && <ArtistDashboard />}
      {view === "library" && <FanLibrary />}
    </AppShell>
  );
}
