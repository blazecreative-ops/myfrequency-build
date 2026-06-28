// GET /api/og?title=X&artist=Y&price=Z
// Dynamic OG image generator — creates a social card for each release.
// Uses Next.js ImageResponse to generate a PNG on-the-fly.
//
// The card shows: warm dark background, release title (Anton-style),
// artist name (gold), "Own it from $X" CTA, My Frequency brand mark.
import { ImageResponse } from "next/og";
import { db } from "@/lib/db";

export const runtime = "edge";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get("slug");

  // Default values
  let title = "My Frequency";
  let artistName = "Direct to fan music";
  let priceText = "Own it — not a stream";

  // If slug provided, fetch release data
  if (slug) {
    const release = await db.release.findUnique({
      where: { slug },
      include: {
        artist: { select: { stageName: true } },
        editions: { orderBy: { ordinal: "asc" }, take: 1 },
      },
    });
    if (release) {
      title = release.title;
      artistName = release.artist.stageName;
      const cheapest = release.editions[0];
      if (cheapest) {
        priceText = cheapest.pwyw
          ? `Own it from $${cheapest.priceCents / 100}`
          : `Own it for $${cheapest.priceCents / 100}`;
      }
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 630,
          background: "linear-gradient(165deg, #3a2a1c, #160f0a)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          fontFamily: "sans-serif",
        }}
      >
        {/* Top: brand mark */}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              border: "2px solid #e8a23d",
              background: "#e8a23d",
              clipPath: "inset(0 50% 0 0)",
            }}
          />
          <span style={{ color: "#b0a290", fontSize: 18, letterSpacing: 4, textTransform: "uppercase" }}>
            My Frequency
          </span>
        </div>

        {/* Middle: release title + artist */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <span style={{ color: "#e8a23d", fontSize: 20, letterSpacing: 3, textTransform: "uppercase" }}>
            {artistName}
          </span>
          <span style={{ color: "#efe7d8", fontSize: 72, fontWeight: 700, textTransform: "uppercase", lineHeight: 1 }}>
            {title}
          </span>
        </div>

        {/* Bottom: CTA */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              background: "#e8a23d",
              color: "#1a1613",
              fontSize: 22,
              fontWeight: 600,
              padding: "12px 32px",
              borderRadius: 8,
            }}
          >
            {priceText}
          </div>
          <span style={{ color: "#7d7264", fontSize: 16 }}>
            Artists keep 90% · Yours to keep, not a stream
          </span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
