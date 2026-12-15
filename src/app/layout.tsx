import type { Metadata } from "next";
import { Literata, Onest } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import CookieConsent from "@/components/CookieConsent";
import ConsentGatedAnalytics from "@/components/analytics/ConsentGatedAnalytics";
import "./globals.css";

// Onest for text and labels, Literata for headlines and article text. Both
// keep the familiar Cyrillic letter shapes on a lang="bg" page (Source Serif
// switches to the Bulgarian italic-like forms, which older readers find odd).
const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
});

const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin", "cyrillic"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3001"),
  title: {
    default: "imoti.news — Новини за недвижими имоти",
    template: "%s | imoti.news",
  },
  description:
    "Новини от пазара на недвижими имоти в България: цени, ипотеки, строителство, регулации и инвестиции.",
  openGraph: {
    siteName: "imoti.news",
    locale: "bg_BG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
};

const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bg" className={`${onest.variable} ${literata.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <CookieConsent />
        {/* Vercel's visitor count: no cookies, no personal data, so it counts
            everyone (Google Analytics only counts those who accept cookies). */}
        <Analytics />
      </body>
      {gaId && <ConsentGatedAnalytics gaId={gaId} />}
    </html>
  );
}
