import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { LEAD_ORIGINAL_DAYS, LEAD_SLOTS, daysAgo, leadCutoff, type LeadKind } from "@/lib/leads";

// Wrapped with React's cache() so generateMetadata and the page component
// (which both need the same data) share a single DB round trip per request.

export const getLatestPublished = cache((limit?: number) => {
  return prisma.article.findMany({
    where: live(),
    include: { category: true },
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
});

// The three stories of the lead carousel, in order, each with why it is there
// (see lib/leads.ts). The owner's picks of the last two days first, newest
// pick first; then our own stories, the newest market story and the newest
// story, all with a picture.
export const getLeads = cache(async () => {
  const now = new Date();
  const withPicture = { ...live(), imageUrl: { not: null } };
  const [pinned, originals, latest] = await Promise.all([
    prisma.article.findMany({
      where: { ...live(), heroSince: { gte: leadCutoff(now) } },
      include: { category: true },
      orderBy: { heroSince: "desc" },
      take: LEAD_SLOTS,
    }),
    prisma.article.findMany({
      where: { ...withPicture, isOriginal: true, publishedAt: { gte: daysAgo(LEAD_ORIGINAL_DAYS, now), lte: now } },
      include: { category: true },
      orderBy: { publishedAt: "desc" },
      take: LEAD_SLOTS,
    }),
    prisma.article.findMany({
      where: withPicture,
      include: { category: true },
      orderBy: { publishedAt: "desc" },
      take: 20,
    }),
  ]);
  const newest = latest[0]?.publishedAt?.getTime() ?? 0;
  const market = latest.filter(
    (row) => row.category?.slug === "pazar-na-imoti" && (row.publishedAt?.getTime() ?? 0) >= newest - 3 * 24 * 60 * 60 * 1000
  );
  const pool: { article: (typeof latest)[number]; kind: LeadKind }[] = [
    ...pinned.map((article) => ({ article, kind: "pinned" as const })),
    ...originals.map((article) => ({ article, kind: "original" as const })),
    ...market.map((article) => ({ article, kind: "market" as const })),
    ...latest.map((article) => ({ article, kind: "latest" as const })),
  ];
  const leads: typeof pool = [];
  for (const item of pool) {
    if (leads.length >= LEAD_SLOTS) break;
    if (!leads.some((lead) => lead.article.id === item.article.id)) leads.push(item);
  }
  return leads;
});

export const getPublishedByCategorySlug = cache((categorySlug: string) => {
  return prisma.article.findMany({
    where: { ...live(), category: { slug: categorySlug } },
    include: { category: true },
    orderBy: { publishedAt: "desc" },
  });
});

export const getPublishedBySlug = cache((slug: string) => {
  return prisma.article.findFirst({
    where: { slug, ...live() },
    include: { category: true, photos: { orderBy: { order: "asc" } } },
  });
});

export const searchPublished = cache((query: string) => {
  const normalized = query.trim();
  if (!normalized) return Promise.resolve([]);

  return prisma.article.findMany({
    where: {
      ...live(),
      OR: [
        { title: { contains: normalized, mode: "insensitive" } },
        { excerpt: { contains: normalized, mode: "insensitive" } },
      ],
    },
    include: { category: true },
    orderBy: { publishedAt: "desc" },
  });
});
