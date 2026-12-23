import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { Prisma } from "@prisma/client";
import { CLAUDE_WRITER, LEAD_FILL_DAYS, LEAD_SLOTS, LEAD_STATS, daysAgo, leadCutoff, type LeadKind } from "@/lib/leads";
import { parseImageStats } from "@/lib/image-stats";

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
// (see lib/leads.ts): the owner's picks of the last two days, newest pick
// first; then our stories of the last week with three figures, own analyses
// first. Only when there is none at all, the newest story with a picture.
export const getLeads = cache(async () => {
  const now = new Date();
  const withPicture = { ...live(), imageUrl: { not: null } };
  const hasStats = (row: { imageStats: unknown }) => parseImageStats(row.imageStats).length >= LEAD_STATS;
  const [pinned, ours] = await Promise.all([
    prisma.article.findMany({
      where: { ...live(), heroSince: { gte: leadCutoff(now) } },
      include: { category: true },
      orderBy: { heroSince: "desc" },
      take: 10,
    }),
    prisma.article.findMany({
      where: {
        ...withPicture,
        publishedAt: { gte: daysAgo(LEAD_FILL_DAYS, now), lte: now },
        evidence: { contains: CLAUDE_WRITER },
        imageStats: { not: Prisma.DbNull },
      },
      include: { category: true },
      orderBy: { publishedAt: "desc" },
      take: 60,
    }),
  ]);
  const withStats = ours.filter(hasStats);
  const pool: { article: (typeof ours)[number]; kind: LeadKind }[] = [
    ...pinned.filter(hasStats).map((article) => ({ article, kind: "pinned" as const })),
    ...withStats.filter((row) => row.isOriginal).map((article) => ({ article, kind: "original" as const })),
    ...withStats.map((article) => ({ article, kind: "ours" as const })),
  ];
  const leads: typeof pool = [];
  for (const item of pool) {
    if (leads.length >= LEAD_SLOTS) break;
    if (!leads.some((lead) => lead.article.id === item.article.id)) leads.push(item);
  }
  if (leads.length === 0) {
    const newest = await prisma.article.findFirst({ where: withPicture, include: { category: true }, orderBy: { publishedAt: "desc" } });
    if (newest) leads.push({ article: newest, kind: "latest" });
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
