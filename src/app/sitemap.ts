import { CITY_PAGES } from "@/lib/city-pages";
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { live } from "@/lib/live";

// Without this, Next.js treats /sitemap.xml as static and tries to query the
// database at *build time* (a separate, more restricted environment than
// runtime) — which is what broke the Vercel build. Forcing dynamic also means
// the sitemap always reflects newly published articles instead of going
// stale until the next deploy.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [articles, categories] = await Promise.all([
    prisma.article.findMany({
      where: live(),
      select: { slug: true, updatedAt: true },
      orderBy: { publishedAt: "desc" },
    }),
    prisma.category.findMany({ select: { slug: true } }),
  ]);

  const staticEntries: MetadataRoute.Sitemap = [
    { url: siteUrl("/"), changeFrequency: "hourly", priority: 1 },
    { url: siteUrl("/ceni-po-gradove"), changeFrequency: "weekly", priority: 0.7 },
    ...CITY_PAGES.map((c) => ({ url: siteUrl(`/ceni-po-gradove/${c.slug}`), changeFrequency: "weekly" as const, priority: 0.6 })),
    { url: siteUrl("/video"), changeFrequency: "daily", priority: 0.6 },
    { url: siteUrl("/spravochnik"), changeFrequency: "monthly", priority: 0.6 },
    { url: siteUrl("/kak-smyatame"), changeFrequency: "monthly", priority: 0.4 },
    { url: siteUrl("/iztochnitsi"), changeFrequency: "monthly", priority: 0.4 },
    { url: siteUrl("/sabitiya"), changeFrequency: "daily", priority: 0.6 },
    ...categories.map((category) => ({
      url: siteUrl(`/kategoriya/${category.slug}`),
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
  ];

  const articleEntries: MetadataRoute.Sitemap = articles.map((article) => ({
    url: siteUrl(`/statia/${article.slug}`),
    lastModified: article.updatedAt,
    changeFrequency: "daily",
    priority: 0.6,
  }));

  return [...staticEntries, ...articleEntries];
}
