"use client";

import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Storefront } from "@/components/storefront";
import { ArtistDashboard } from "@/components/artist-dashboard";
import { FanLibrary } from "@/components/fan-library";

type View = "store" | "dashboard" | "library";

export default function Home() {
  const [view, setView] = useState<View>("store");

  return (
    <AppShell view={view} onView={setView}>
      {view === "store" && <Storefront />}
      {view === "dashboard" && <ArtistDashboard />}
      {view === "library" && <FanLibrary />}
    </AppShell>
  );
}
