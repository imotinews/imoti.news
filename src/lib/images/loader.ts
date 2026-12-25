"use client";

import { BLOB_HOST } from "./hosts";

// How next/image gets a picture in the size it needs, without Vercel's image
// service: its free monthly limit ran out on 26.12.2026 and new pictures
// stopped loading (402). Unsplash resizes its own photos; ours go through
// /snimka, which shrinks each size once and is then kept by the CDN.
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  if (!src.startsWith("https://")) return src;
  const url = new URL(src);
  if (url.hostname === "images.unsplash.com") {
    url.searchParams.set("w", String(width));
    url.searchParams.set("q", String(quality ?? 75));
    url.searchParams.set("auto", "format");
    url.searchParams.delete("fm"); // lets "auto" choose the lighter format
    return url.toString();
  }
  if (url.hostname === BLOB_HOST) return `/snimka${url.pathname}?w=${width}`;
  return src; // YouTube stills are small already
}
