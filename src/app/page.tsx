"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Storefront } from "@/components/storefront";
import { ArtistDashboard } from "@/components/artist-dashboard";
import { FanLibrary } from "@/components/fan-library";
import { ErrorBoundary } from "@/components/error-boundary";

type View = "store" | "dashboard" | "library";

export default function Home() {
  const [view, setView] = useState<View>("store");

  return (
    <AppShell view={view} onView={setView}>
      <ErrorBoundary>
        {view === "store" && <Storefront />}
        {view === "dashboard" && <ArtistDashboard />}
        {view === "library" && <FanLibrary />}
      </ErrorBoundary>
    </AppShell>
  );
}
