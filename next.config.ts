import type { NextConfig } from "next";
import widths from "./src/lib/images/widths.json";

const nextConfig: NextConfig = {
  images: {
    // Not Vercel's image service: its free limit ran out (26.12.2026). See the loader.
    loader: "custom",
    loaderFile: "./src/lib/images/loader.ts",
    deviceSizes: widths.device,
    imageSizes: widths.small,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        // Stills of the YouTube videos in the Видео section.
        protocol: "https",
        hostname: "i.ytimg.com",
      },
    ],
  },
  // Category addresses from an earlier version of the site that Google still
  // remembers (Search Console, 18.12.2026). They point to today's categories.
  redirects() {
    return [
      { source: "/kategoriya/stroitelstvo-tehnologii", destination: "/kategoriya/stroitelstvo", permanent: true },
      { source: "/kategoriya/zhilishni-imoti", destination: "/kategoriya/pazar-na-imoti", permanent: true },
      { source: "/kategoriya/analizi-pazar", destination: "/kategoriya/pazar-na-imoti", permanent: true },
      { source: "/kategoriya/regulacii-pravni", destination: "/kategoriya/regulatsii-zakoni", permanent: true },
      { source: "/kategoriya/biznes-imoti", destination: "/kategoriya/investitsii", permanent: true },
      // 22.12.2026: Събития became the calendar of upcoming events; its news moved to Бранш.
      { source: "/kategoriya/sabitiya", destination: "/sabitiya", permanent: true },
    ];
  },
  experimental: {
    // Next.js Server Actions default to a 1MB request body cap -- real
    // photos (especially straight from a phone) and multi-file gallery
    // uploads blow past that instantly and fail with an opaque page-load
    // error instead of a clean message. Raised to comfortably cover a
    // batch of a few photos at once.
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
