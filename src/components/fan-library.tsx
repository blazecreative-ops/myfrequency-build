"use client";

import { useFetch } from "@/hooks/use-fetch";
import type { LibraryItem } from "@/lib/types";

export function FanLibrary() {
  const [data, { loading }] = useFetch<{ library: LibraryItem[] }>("/api/fan/library");

  if (loading || !data) {
    return (
      <div className="max-w-[1080px] mx-auto px-6 py-12">
        <div className="h-[40vh] rounded-md border border-line bg-panel animate-pulse" />
      </div>
    );
  }

  const library = data.library;

  return (
    <div className="max-w-[1080px] mx-auto px-6 py-12">
      <p className="text-eyebrow mb-2">Your library</p>
      <h1 className="font-display text-[clamp(38px,6vw,64px)] uppercase leading-none tracking-[0.02em] mb-10">
        Everything you own
      </h1>
      <p className="text-[14px] text-dim mb-8 max-w-xl">
        You bought it, you keep it. Not a stream, not a license — yours. Direct from the artist,
        every time.
      </p>

      {library.length === 0 ? (
        <div className="bg-panel border border-line rounded-lg p-12 text-center">
          <p className="text-[16px] text-bone mb-2">Nothing here yet.</p>
          <p className="text-[13px] text-faint">
            Head to the store and own your first release — it'll land here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {library.map((item) => (
            <div
              key={item.releaseId}
              className="bg-panel border border-line rounded-lg overflow-hidden flex"
            >
              {/* Cinematic thumbnail */}
              <div
                className="w-[40%] min-h-[140px] flex-shrink-0"
                style={{ background: item.coverStill ?? "var(--panel-2)" }}
              />
              <div className="p-5 flex-1 flex flex-col">
                <p className="font-mono-ui text-[10px] tracking-[0.16em] uppercase text-faint">
                  {item.artistName}
                </p>
                <h3 className="font-display text-[28px] uppercase leading-none tracking-[0.02em] mt-1.5 mb-3">
                  {item.title}
                </h3>
                <div className="flex flex-wrap gap-1.5 mb-auto">
                  {item.ownedEditions.map((e) => (
                    <span
                      key={e.slug}
                      className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-gold border border-[rgba(232,162,61,0.4)] rounded-[3px] px-2 py-1 bg-[rgba(232,162,61,0.05)]"
                    >
                      ✓ {e.name}
                    </span>
                  ))}
                </div>
                <p className="font-mono-ui text-[10px] tracking-[0.14em] uppercase text-faint mt-3">
                  Owned since{" "}
                  {new Date(item.ownedEditions[0].ownedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
