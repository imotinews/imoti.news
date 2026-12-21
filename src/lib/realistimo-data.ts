// Realistimo's neighbourhood figures for Plovdiv (decided 22.12.2026).
// Published by Realistimo under CC BY 4.0: always shown with their name and a link.
// Asking prices from listings, not transaction prices.
//
// Saved once a month by scripts/realistimo.ts (morning task) from their public MCP
// server, together with a draft story. The site shows the newest figures whose
// story is PUBLISHED, so the boxes change only when the owner publishes it.

import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";

// avg: the index's average, or the median when index.measure is "median".
// change: on the month; null when there is nothing to compare with.
export type IndexHood = { name: string; avg: number; change: number | null };
export type StatsHood = { name: string; median: number; rent: number; yieldPct: number };

export type RealistimoData = {
  // Monthly "Индекс Realistimo": average asking price per m² and change on the month.
  // From December 2026 the neighbourhood table comes from the price statistics
  // (median), since only the MCP is read; November used the index's averages.
  index: { month: string; url: string; city: { avg: number; change: number }; measure?: "avg" | "median"; hoods: IndexHood[] };
  // Price statistics: median asking price and rent per m², gross rental yield.
  stats: { asOf: string; url: string; city: { median: number; rent: number; yieldPct: number }; hoods: StatsHood[] };
};

export type Realistimo = RealistimoData & { articleSlug: string };

// Hidden when the figures were not refreshed for about two months.
const MAX_AGE_DAYS = 70;

export async function getRealistimo(): Promise<Realistimo | null> {
  const row = await prisma.realistimoSnapshot.findFirst({
    where: { article: { is: live() } },
    orderBy: { month: "desc" },
    include: { article: { select: { slug: true } } },
  });
  if (!row?.article) return null;
  const data = row.data as unknown as RealistimoData;
  const asOf = new Date(`${data.stats.asOf}T00:00:00Z`).getTime();
  if (Date.now() - asOf > MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return null;
  return { ...data, articleSlug: row.article.slug };
}

// Years for the rent to pay the price back: 100 / gross yield.
export const paybackYears = (yieldPct: number) => Math.round(100 / yieldPct);

// One decimal, Bulgarian comma: 6 → "6,0".
export const num = (value: number) => value.toFixed(1).replace(".", ",");

export const monthName = (yyyyMm: string, withYear = true) =>
  new Date(`${yyyyMm}-01T00:00:00Z`)
    .toLocaleDateString("bg-BG", { month: "long", year: withYear ? "numeric" : undefined, timeZone: "UTC" })
    .replace(/ г\.$/, "");
