import { prisma } from "@/lib/prisma";
import { cityWideName } from "./constants";
import type { PriceCity } from "./cities";

// alo.bg's own monthly history for one city (decided 19.12.2026): the page
// "?istoriya=1" carries, inside its first chart, the average price per m² of
// every month since May 2013, for all apartments and for each type, plus the
// number of listings. We keep an exact copy: one row per month and type,
// source "alo_bg_monthly", asOfDate = the first day of the month.

export const ALO_MONTHLY = "alo_bg_monthly";

const USER_AGENT = "imoti.news scraper (+https://imoti.news)";
const BASE_URL = "https://www.alo.bg/sredni_ceni/imoti-prodajbi/apartamenti-stai/";

// Same type names as the weekly alo.bg rows, so both series read alike.
const TYPE_NAMES: Record<string, string> = {
  "1": "Едностаен апартамент",
  "2": "Двустаен апартамент",
  "3": "Тристаен апартамент",
  "4": "Многостаен апартамент",
  "35": "Ателие/Студио",
};
const ALL = "Всички апартаменти";

type Series = { label: string; all?: boolean; type_id?: string; y: (number | null)[] };
type MonthRow = { propertyType: string; pricePerSqm: number; listingCount: number | null; asOfDate: Date };

const unescapeHtml = (text: string) =>
  text.replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export async function scrapeAloHistory(city: PriceCity): Promise<MonthRow[]> {
  const url = `${BASE_URL}?region_id=${city.alo.region}&location_ids=${city.alo.location}&istoriya=1`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`alo.bg история ${city.name}: HTTP ${res.status}`);
  const html = await res.text();

  // The first chart: <h2 id="sc2-chart-m2">Цена на кв.м по месеци</h2>.
  const start = html.indexOf('id="sc2-chart-m2"');
  const chart = start < 0 ? null : html.slice(start).match(/data-x='(\[[^']*\])'\s+data-series='(\[[^']*\])'/);
  if (!chart) throw new Error(`alo.bg история ${city.name}: няма графика (страницата може да е сменена)`);

  const months = JSON.parse(chart[1]) as number[];
  const series = JSON.parse(unescapeHtml(chart[2])) as Series[];
  const counts = series.find((s) => !s.all && !s.type_id)?.y ?? [];

  const rows: MonthRow[] = [];
  for (const s of series) {
    const propertyType = s.all ? ALL : TYPE_NAMES[s.type_id ?? ""];
    if (!propertyType) continue;
    if (s.y.length !== months.length) throw new Error(`alo.bg история ${city.name}: месеците и цените не съвпадат`);
    s.y.forEach((value, i) => {
      // 0 or empty means "no listings that month", never a real price.
      if (typeof value !== "number" || value <= 0) return;
      const count = counts[i];
      rows.push({
        propertyType,
        pricePerSqm: value,
        listingCount: s.all && typeof count === "number" && count > 0 ? count : null,
        asOfDate: new Date(months[i]),
      });
    });
  }
  if (!rows.some((r) => r.propertyType === ALL)) throw new Error(`alo.bg история ${city.name}: няма цени`);
  return rows;
}

// Replaces the city's whole history with the fresh copy: alo.bg may still
// change the current month, and we want exactly what it shows.
export async function saveAloHistory(city: PriceCity, rows: MonthRow[]): Promise<number> {
  const district = cityWideName(city.name);
  await prisma.$transaction([
    prisma.marketPriceStat.deleteMany({ where: { source: ALO_MONTHLY, city: city.name } }),
    prisma.marketPriceStat.createMany({
      data: rows.map((r) => ({ source: ALO_MONTHLY, city: city.name, district, price: null, ...r })),
    }),
  ]);
  return rows.length;
}

// All the cities one after another, with a pause, each on its own: one
// failing town does not lose the others.
export async function refreshAloHistory(cities: PriceCity[]): Promise<{ saved: number; errors: string[] }> {
  let saved = 0;
  const errors: string[] = [];
  for (const city of cities) {
    try {
      saved += await saveAloHistory(city, await scrapeAloHistory(city));
    } catch (error) {
      errors.push(`${city.name}: ${(error as Error).message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return { saved, errors };
}
