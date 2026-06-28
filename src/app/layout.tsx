import type { Metadata } from "next";
import { Inter, Anton, Space_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/components/auth-provider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const anton = Anton({
  variable: "--font-anton",
  subsets: ["latin"],
  weight: ["400"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "My Frequency — direct-to-fan music",
  description:
    "Artists sell direct, keep their audience, and earn transparently. Music-first, cinematic releases — yours to keep, not a stream.",
  keywords: ["direct-to-fan", "music", "artists", "Frequency", "cinematic releases"],
  authors: [{ name: "Blaze Creative Labs" }],
  openGraph: {
    title: "My Frequency — direct-to-fan music",
    description:
      "Artists sell direct, keep their audience, and earn transparently. Music-first, cinematic releases — yours to keep, not a stream.",
    type: "website",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "My Frequency — direct-to-fan music",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "My Frequency — direct-to-fan music",
    description:
      "Artists sell direct, keep their audience, and earn transparently. Music-first, cinematic releases — yours to keep, not a stream.",
    images: ["/api/og"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} ${anton.variable} ${spaceMono.variable} antialiased bg-base text-bone`}
      >
        <AuthProvider>{children}</AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
