import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { Shell } from "@/components/Shell";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

import "./globals.css";

const display = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap" });
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Muxbook", template: "%s · Muxbook" },
  description: "Operations console for a Muxbook omnibus account on Stellar.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f1e8" },
    { media: "(prefers-color-scheme: dark)", color: "#15171b" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const store = await cookies();
  const signedIn = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{signedIn ? <Shell>{children}</Shell> : children}</body>
    </html>
  );
}
