import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { ALO_CITY_WIDE } from "@/lib/price-stats/constants";
import { PRICE_CITIES } from "@/lib/price-stats/cities";
import { ALO_MONTHLY } from "@/lib/price-stats/alo-history";

// Figures for the moving price strip and the "Пловдив тази седмица" box.
// Every number is exactly what the named site publishes; the only thing we
// work out ourselves is the change against the same site's own figure a week
// earlier (same district, same type).

export type TickerItem = {
  label: string;
  value: string;
  change: number | null; // percent
  changeLabel?: string;
  yearChange?: number | null; // percent, alo.bg's own monthly history
  source: string;
};

const DAY = 24 * 60 * 60 * 1000;
const MAX_AGE_DAYS = 21;

// Well-known Plovdiv districts, in the order they run along the strip, as
// alo.bg names them, with the shorter name shown on the strip. alo.bg gives
// districts by apartment type only, so the strip shows two-room flats (the
// type most alike across districts). imot.bg's districts were shown here
// until 19.12.2026: its terms allow personal use only, so it is no longer
// published anywhere.
const ALO_DISTRICTS: [string, string][] = [
  ["Център", "Център"],
  ["Каменица 1", "Каменица 1"],
  ["Кършияка", "Кършияка"],
  ["Тракия", "Тракия"],
  ["Христо Смирненски", "Смирненски"],
  ["Въстанически / Кючук Париж", "Кючук Париж"],
  ["Южен", "Южен"],
  ["Остромила", "Остромила"],
  ["Гагарин", "Гагарин"],
  ["Мараша", "Мараша"],
];
// Fewer two-room ads than this and a district's average is not shown.
const DISTRICT_MIN_LISTINGS = 30;

// Big cities shown on the strip after Plovdiv.
const TICKER_CITIES = ["София", "Варна", "Бургас", "Русе", "Стара Загора"];

function perSqm(value: number) {
  const rounded = Math.round(value);
  return `${rounded < 10000 ? rounded : rounded.toLocaleString("bg-BG")} €/м²`;
}

function pctChange(now: number, before: number | null | undefined) {
  if (!before) return null;
  return Math.round(((now - before) / before) * 1000) / 10;
}

type Row = { district: string; propertyType: string; pricePerSqm: number | null; listingCount: number | null; asOfDate: Date };

// Latest week and the closest week 6-10 days before it, for one source and
// one city. The city matters: other towns have districts with the same names
// (Център), and their weeks may be collected on other days.
async function latestTwoWeeks(
  source: string,
  where: { district?: { in: string[] } | string; propertyType?: { in: string[] } | string },
  city = "Пловдив"
) {
  const latest = await prisma.marketPriceStat.aggregate({ where: { source, city }, _max: { asOfDate: true } });
  const last = latest._max.asOfDate;
  if (!last || Date.now() - last.getTime() > MAX_AGE_DAYS * DAY) return null;

  const rows: Row[] = await prisma.marketPriceStat.findMany({
    where: {
      source,
      city,
      ...where,
      asOfDate: { gte: new Date(last.getTime() - 10 * DAY), lte: last },
    },
    select: { district: true, propertyType: true, pricePerSqm: true, listingCount: true, asOfDate: true },
  });
  const current = rows.filter((r) => r.asOfDate.getTime() === last.getTime());
  const earlier = rows.filter((r) => last.getTime() - r.asOfDate.getTime() >= 6 * DAY);
  const before = (r: Row) =>
    earlier
      .filter((e) => e.district === r.district && e.propertyType === r.propertyType)
      .sort((a, b) => b.asOfDate.getTime() - a.asOfDate.getTime())[0]?.pricePerSqm;
  return { last, current, before };
}

export const getPlovdivCityWide = cache(async () => {
  const data = await latestTwoWeeks("alo_bg", {
    district: ALO_CITY_WIDE,
    propertyType: { in: ["Всички апартаменти", "Двустаен апартамент", "Тристаен апартамент"] },
  });
  if (!data) return null;
  const pick = (type: string) => {
    const row = data.current.find((r) => r.propertyType === type);
    if (!row?.pricePerSqm) return null;
    return { value: row.pricePerSqm, change: pctChange(row.pricePerSqm, data.before(row)) };
  };
  const all = pick("Всички апартаменти");
  if (!all) return null;
  return {
    asOf: data.last,
    all,
    twoRoom: pick("Двустаен апартамент"),
    threeRoom: pick("Тристаен апартамент"),
  };
});

export const getAloDistricts = cache(async () => {
  const data = await latestTwoWeeks("alo_bg", {
    district: { in: ALO_DISTRICTS.map(([name]) => name) },
    propertyType: "Двустаен апартамент",
  });
  if (!data) return [];
  return ALO_DISTRICTS.flatMap(([name, label]) => {
    const row = data.current.find((r) => r.district === name);
    if (!row?.pricePerSqm || (row.listingCount ?? 0) < DISTRICT_MIN_LISTINGS) return [];
    return [{ district: label, value: row.pricePerSqm, change: pctChange(row.pricePerSqm, data.before(row)) }];
  });
});

// Whole-city figures for all 27 cities (alo.bg), each city's latest week and
// its change against the same city a week earlier. "listings" is how many
// ads the average rests on: under FEW_LISTINGS it is not reliable.
export const FEW_LISTINGS = 50;
export type CityPrice = {
  city: string;
  asOf: Date;
  all: number;
  allChange: number | null;
  twoRoom: number | null;
  threeRoom: number | null;
  listings: number;
};

export const getAllCityPrices = cache(async (): Promise<CityPrice[]> => {
  const since = new Date(Date.now() - MAX_AGE_DAYS * DAY);
  const [rows, counts] = await Promise.all([
    prisma.marketPriceStat.findMany({
      where: { source: "alo_bg", district: { endsWith: ", целият град" }, asOfDate: { gte: since } },
      select: { city: true, propertyType: true, pricePerSqm: true, asOfDate: true },
    }),
    prisma.marketPriceStat.groupBy({
      by: ["city", "asOfDate"],
      where: { source: "alo_bg", NOT: { district: { endsWith: ", целият град" } }, asOfDate: { gte: since } },
      _sum: { listingCount: true },
    }),
  ]);

  const result: CityPrice[] = [];
  for (const { name } of PRICE_CITIES) {
    const own = rows.filter((r) => r.city === name);
    const last = Math.max(...own.map((r) => r.asOfDate.getTime()));
    if (!Number.isFinite(last)) continue;
    const at = (type: string, time: number) =>
      own.find((r) => r.propertyType === type && r.asOfDate.getTime() === time)?.pricePerSqm ?? null;
    const all = at("Всички апартаменти", last);
    if (!all) continue;
    const earlier = own
      .filter((r) => r.propertyType === "Всички апартаменти" && last - r.asOfDate.getTime() >= 6 * DAY)
      .sort((a, b) => b.asOfDate.getTime() - a.asOfDate.getTime())[0]?.pricePerSqm;
    result.push({
      city: name,
      asOf: new Date(last),
      all,
      allChange: pctChange(all, earlier),
      twoRoom: at("Двустаен апартамент", last),
      threeRoom: at("Тристаен апартамент", last),
      listings: counts.find((c) => c.city === name && c.asOfDate.getTime() === last)?._sum.listingCount ?? 0,
    });
  }
  return result.sort((a, b) => b.all - a.all);
});

// Change over a year, from alo.bg's monthly history: the latest month
// against the same month a year earlier (the same figure alo.bg shows on its
// own history page). Per city, for all apartments, two- and three-room.
export type YearChange = { month: Date; all: number | null; twoRoom: number | null; threeRoom: number | null };
const YEAR_TYPES = ["Всички апартаменти", "Двустаен апартамент", "Тристаен апартамент"];

export const getYearChanges = cache(async (): Promise<Map<string, YearChange>> => {
  const newest = await prisma.marketPriceStat.aggregate({ where: { source: ALO_MONTHLY }, _max: { asOfDate: true } });
  const month = newest._max.asOfDate;
  const result = new Map<string, YearChange>();
  // Older than about six weeks means the monthly refresh has stopped.
  if (!month || Date.now() - month.getTime() > 45 * DAY) return result;
  const yearAgo = new Date(Date.UTC(month.getUTCFullYear() - 1, month.getUTCMonth(), 1));

  const rows = await prisma.marketPriceStat.findMany({
    where: { source: ALO_MONTHLY, propertyType: { in: YEAR_TYPES }, asOfDate: { in: [month, yearAgo] } },
    select: { city: true, propertyType: true, pricePerSqm: true, asOfDate: true },
  });
  const at = (city: string, type: string, date: Date) =>
    rows.find((r) => r.city === city && r.propertyType === type && r.asOfDate.getTime() === date.getTime())?.pricePerSqm ?? null;
  const change = (city: string, type: string) => {
    const now = at(city, type, month);
    return now ? pctChange(now, at(city, type, yearAgo)) : null;
  };
  for (const city of new Set(rows.map((r) => r.city))) {
    result.set(city, {
      month,
      all: change(city, YEAR_TYPES[0]),
      twoRoom: change(city, YEAR_TYPES[1]),
      threeRoom: change(city, YEAR_TYPES[2]),
    });
  }
  return result;
});

// One city's latest month against the same month some years earlier
// (all apartments, alo.bg's monthly history).
export const getLongChange = cache(async (city: string, years: number) => {
  const latest = await prisma.marketPriceStat.findFirst({
    where: { source: ALO_MONTHLY, city, propertyType: "Всички апартаменти" },
    orderBy: { asOfDate: "desc" },
    select: { pricePerSqm: true, asOfDate: true },
  });
  if (!latest?.pricePerSqm) return null;
  const from = new Date(Date.UTC(latest.asOfDate.getUTCFullYear() - years, latest.asOfDate.getUTCMonth(), 1));
  const earlier = await prisma.marketPriceStat.findFirst({
    where: { source: ALO_MONTHLY, city, propertyType: "Всички апартаменти", asOfDate: from },
    select: { pricePerSqm: true },
  });
  const change = pctChange(latest.pricePerSqm, earlier?.pricePerSqm);
  return change === null ? null : { change, from, to: latest.asOfDate, now: latest.pricePerSqm };
});

// alo.bg's month-by-month average for some cities (all apartments), since
// the history starts (May 2013). Months as ISO strings, a value per month or
// null where the site has none.
export const getPriceHistory = cache(async (cities: string[]) => {
  const rows = await prisma.marketPriceStat.findMany({
    where: { source: ALO_MONTHLY, propertyType: "Всички апартаменти", city: { in: cities } },
    select: { city: true, pricePerSqm: true, asOfDate: true },
    orderBy: { asOfDate: "asc" },
  });
  const months = [...new Set(rows.map((r) => r.asOfDate.toISOString()))].sort();
  const series = cities
    .map((city) => {
      const own = new Map(rows.filter((r) => r.city === city).map((r) => [r.asOfDate.toISOString(), r.pricePerSqm]));
      return { city, values: months.map((m) => (own.get(m) ? Math.round(own.get(m)!) : null)) };
    })
    .filter((s) => s.values.some((v) => v !== null));
  return { months, series };
});

export const getTickerItems = cache(async (): Promise<TickerItem[]> => {
  const [city, districts, cities, years] = await Promise.all([
    getPlovdivCityWide(),
    getAloDistricts(),
    getAllCityPrices(),
    getYearChanges(),
  ]);
  const items: TickerItem[] = [];
  const plovdivYear = years.get("Пловдив");

  if (city) {
    items.push({ label: "Пловдив, всички апартаменти", value: perSqm(city.all.value), change: city.all.change, changeLabel: "за седмица", yearChange: plovdivYear?.all, source: "alo.bg" });
    if (city.twoRoom) items.push({ label: "Пловдив, двустайни", value: perSqm(city.twoRoom.value), change: city.twoRoom.change, changeLabel: "за седмица", yearChange: plovdivYear?.twoRoom, source: "alo.bg" });
    if (city.threeRoom) items.push({ label: "Пловдив, тристайни", value: perSqm(city.threeRoom.value), change: city.threeRoom.change, changeLabel: "за седмица", yearChange: plovdivYear?.threeRoom, source: "alo.bg" });
  }

  // The big cities from our own weekly alo.bg collection, whole city.
  for (const name of TICKER_CITIES) {
    const c = cities.find((row) => row.city === name);
    if (c) items.push({ label: `${c.city}, всички апартаменти`, value: perSqm(c.all), change: c.allChange, changeLabel: "за седмица", yearChange: years.get(name)?.all, source: "alo.bg" });
  }

  for (const d of districts) {
    items.push({ label: `Пловдив, ${d.district}, двустайни`, value: perSqm(d.value), change: d.change, changeLabel: "за седмица", source: "alo.bg" });
  }

  return items;
});

export { perSqm };
