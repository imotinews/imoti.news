import { prisma } from "@/lib/prisma";
import { scrapeImotBg } from "./sources/imot-bg";
import { scrapeImotiNet } from "./sources/imoti-net";
import { scrapeAloBg } from "./sources/alo-bg";
import type { RawPriceRow } from "./types";
import { PRICE_CITIES, PLOVDIV, type PriceCity } from "./cities";

const DEAL_TYPE = "prodazhbi";

export type PriceStatsSourceResult = { source: string; rowsSaved: number; error: string | null; cityErrors?: string[] };

export async function saveRows(source: string, rows: RawPriceRow[], asOfDate: Date, city: string = PLOVDIV.name): Promise<number> {
  let saved = 0;
  for (const row of rows) {
    await prisma.marketPriceStat.upsert({
      where: {
        source_city_dealType_district_propertyType_asOfDate: {
          source,
          city,
          dealType: DEAL_TYPE,
          district: row.district,
          propertyType: row.propertyType,
          asOfDate,
        },
      },
      create: {
        source,
        city,
        dealType: DEAL_TYPE,
        district: row.district,
        propertyType: row.propertyType,
        price: row.price,
        pricePerSqm: row.pricePerSqm,
        listingCount: row.listingCount,
        asOfDate,
      },
      update: {
        price: row.price,
        pricePerSqm: row.pricePerSqm,
        listingCount: row.listingCount,
      },
    });
    saved += 1;
  }
  return saved;
}

// Each site and each city is fetched and saved independently -- one failing
// (layout change, temporary block, timeout) shouldn't lose the rest of the
// week's data. imoti.net is collected for Plovdiv only. A pause between
// requests keeps the load on the sites small.
export const PRICE_SOURCES = ["imot_bg", "imoti_net", "alo_bg"] as const;
const PAUSE_MS = 1500;

// `only` limits the run to some sources, so one that failed can be tried
// again on the next run without fetching the others twice in a week;
// `cities` limits it to some cities (e.g. to test newly added ones).
export async function runPriceStatsScrape(
  only?: readonly string[],
  cities: PriceCity[] = PRICE_CITIES
): Promise<PriceStatsSourceResult[]> {
  // The Bulgarian calendar day (a run just after midnight belongs to the new day).
  const now = new Date();
  const asOfDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  const jobs: { source: string; cities: PriceCity[]; fn: (city: PriceCity) => Promise<RawPriceRow[]> }[] = [
    { source: "imot_bg", cities, fn: scrapeImotBg },
    { source: "imoti_net", cities: cities.filter((c) => c.name === PLOVDIV.name), fn: () => scrapeImotiNet() },
    { source: "alo_bg", cities, fn: scrapeAloBg },
  ].filter((job) => (!only || only.includes(job.source)) && job.cities.length > 0);

  const results: PriceStatsSourceResult[] = [];

  for (const job of jobs) {
    let rowsSaved = 0;
    const errors: string[] = [];
    for (const city of job.cities) {
      try {
        const rows = await job.fn(city);
        rowsSaved += await saveRows(job.source, rows, asOfDate, city.name);
      } catch (error) {
        console.error(`[price-stats] ${job.source} ${city.name} failed:`, (error as Error).message);
        errors.push(`${city.name}: ${(error as Error).message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
    // Only an error when nothing at all came back; single towns are reported.
    results.push({ source: job.source, rowsSaved, error: rowsSaved === 0 && errors.length > 0 ? errors.join("; ") : null, cityErrors: errors });
  }

  return results;
}
