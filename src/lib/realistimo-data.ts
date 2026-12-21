// Realistimo's neighbourhood figures for Plovdiv (decided 22.12.2026).
// Published by Realistimo under CC BY 4.0: always shown with their name and a link.
// Updated BY HAND once a month, together with the monthly Realistimo story, from
// their public MCP server. Never fetched by the site itself: their terms forbid
// automated collection for commercial use without written permission.
// Asking prices from listings, not transaction prices.

export type IndexHood = { name: string; avg: number; change: number };
export type StatsHood = { name: string; median: number; rent: number; yieldPct: number };

export const REALISTIMO = {
  // Monthly "Индекс Realistimo": average asking price per m² and change on the month.
  index: {
    month: "2026-11",
    url: "https://realistimo.com/bg/pazaren-indeks/2026-11",
    city: { avg: 1598, change: 0.3 },
    hoods: [
      { name: "Център", avg: 2364, change: -0.5 },
      { name: "Мараша", avg: 2314, change: -0.1 },
      { name: "Каменица 1", avg: 2205, change: 1.5 },
      { name: "Район Западен", avg: 1909, change: 0.7 },
      { name: "Младежки хълм", avg: 1905, change: 2.8 },
      { name: "Отдих и култура", avg: 1866, change: 2.6 },
      { name: "Съдийски", avg: 1849, change: -1.0 },
      { name: "Каменица 2", avg: 1734, change: 1.3 },
      { name: "Кършияка", avg: 1672, change: 0.9 },
      { name: "Захарна фабрика", avg: 1574, change: 5.5 },
    ] as IndexHood[],
  },
  // Price statistics: median asking price and rent per m², gross rental yield.
  stats: {
    asOf: "2026-12-22",
    url: "https://realistimo.com/bg/stats/52948",
    city: { median: 1498, rent: 7.4, yieldPct: 5.9 },
    hoods: [
      { name: "Център", median: 2293, rent: 7.9, yieldPct: 4.1 },
      { name: "Каменица 1", median: 2138, rent: 7.5, yieldPct: 4.2 },
      { name: "Кършияка", median: 1582, rent: 7.2, yieldPct: 5.5 },
      { name: "Христо Смирненски", median: 1523, rent: 7.6, yieldPct: 6.0 },
      { name: "Кючук Париж", median: 1473, rent: 6.7, yieldPct: 5.5 },
      { name: "Южен", median: 1343, rent: 6.8, yieldPct: 6.1 },
    ] as StatsHood[],
  },
  // Slug of our monthly story about these figures; the boxes link to it when set.
  articleSlug: "tsentar-e-nay-skapiyat-kvartal-v-plovdiv-zaharna-fabrika-poskapva-nay-mnogo-za-m" as string | null,
};

// Hidden when the figures were not refreshed for about two months.
const MAX_AGE_DAYS = 70;
export function realistimoFresh(now = new Date()): boolean {
  const asOf = new Date(`${REALISTIMO.stats.asOf}T00:00:00Z`).getTime();
  return now.getTime() - asOf <= MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

// Years for the rent to pay the price back: 100 / gross yield.
export const paybackYears = (yieldPct: number) => Math.round(100 / yieldPct);

// One decimal, Bulgarian comma: 6 → "6,0".
export const num = (value: number) => value.toFixed(1).replace(".", ",");

export const monthName = (yyyyMm: string, withYear = true) =>
  new Date(`${yyyyMm}-01T00:00:00Z`)
    .toLocaleDateString("bg-BG", { month: "long", year: withYear ? "numeric" : undefined, timeZone: "UTC" })
    .replace(/ г\.$/, "");
