import { cache } from "react";
import { prisma } from "@/lib/prisma";

// NSI's house price index (ИЦЖ), from real sales in the property register
// (decided 24.12.2026). NSI no longer publishes a price per square metre by
// city (that series stopped in 2014); it publishes how much sale prices moved
// against the same quarter a year earlier, for the six cities over 120 000
// people and for the six statistical regions. Free to use with NSI named.

export const NSI_PAGES = {
  cities: "https://www.nsi.bg/statistical-data/98/326",
  regions: "https://www.nsi.bg/statistical-data/98/329",
};

// How many homes households bought, against the same quarter a year earlier
// (ППЖ). Comes out together with the price index (added 30.12.2026).
export const NSI_SALES_PAGES = {
  cities: "https://www.nsi.bg/statistical-data/93/309",
  country: "https://www.nsi.bg/statistical-data/94/315",
};

// Year-on-year change in per cent; null where NSI withholds it (low accuracy).
export type NsiChange = { all: number | null; new: number | null; existing: number | null };
export type NsiHousingData = {
  quarter: string; // "2026-Q3"
  cities: Record<string, NsiChange>;
  regions: Record<string, NsiChange>;
  country: NsiChange | null;
};

// The six statistical regions (NUTS 2) and their district cities.
export const NSI_REGION_OF: Record<string, string> = {
  Видин: "Северозападен", Враца: "Северозападен", Ловеч: "Северозападен", Монтана: "Северозападен", Плевен: "Северозападен",
  "Велико Търново": "Северен централен", Габрово: "Северен централен", Разград: "Северен централен",
  Русе: "Северен централен", Силистра: "Северен централен",
  Варна: "Североизточен", Добрич: "Североизточен", Търговище: "Североизточен", Шумен: "Североизточен",
  Бургас: "Югоизточен", Сливен: "Югоизточен", "Стара Загора": "Югоизточен", Ямбол: "Югоизточен",
  Благоевград: "Югозападен", Кюстендил: "Югозападен", Перник: "Югозападен", София: "Югозападен",
  Кърджали: "Южен централен", Пазарджик: "Южен централен", Пловдив: "Южен централен", Смолян: "Южен централен",
  Хасково: "Южен централен",
};
const REGIONS = new Set(Object.values(NSI_REGION_OF));

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4 };
const DWELLING: Record<string, keyof NsiChange> = { "Общ ИЦЖ": "all", "Общ ППЖ": "all", "Нови жилища": "new", "Съществуващи жилища": "existing" };

function decode(text: string) {
  return text
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z]+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// The first data table of an NSI statistical-data page: rows of cells, and the
// quarter from its header ("2026 III тримесечие").
function readTable(html: string) {
  const start = html.indexOf("stats-data");
  const table = /<table[\s\S]*?<\/table>/.exec(html.slice(start))?.[0];
  if (!table) throw new Error("няма таблица на страницата");
  const rows = [...table.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((r) =>
    [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => decode(c[1])),
  );
  // The caption also says "тримесечие" ("съответното тримесечие ..."), so
  // look for a year followed by a Roman numeral anywhere in the table.
  const q = /(\d{4})\s*(IV|III|II|I)\s*тримесечие/.exec(decode(table));
  if (!q) throw new Error("не личи тримесечието");
  return { rows, quarter: `${q[1]}-Q${ROMAN[q[2]]}` };
}

const num = (cell: string) => {
  const v = Number(cell.replace(",", "."));
  return cell && cell !== "/" && Number.isFinite(v) ? v : null;
};

// City rows look like [city, code, dwelling type, value], the city only on
// the first of its three rows.
function collectCities(rows: string[][]) {
  const out: Record<string, NsiChange> = {};
  let area = "";
  for (const cells of rows) {
    const type = cells.find((c) => DWELLING[c]);
    if (!type || cells.length < 3) continue;
    if (cells[0] && !DWELLING[cells[0]] && !/^[HN]\./.test(cells[0])) area = cells[0];
    if (!area) continue;
    out[area] ??= { all: null, new: null, existing: null };
    out[area][DWELLING[type]] = num(cells[cells.length - 1]);
  }
  return out;
}

// The regions table names the dwelling type only on the first of its nine
// rows; carry it down.
function collectRegions(rows: string[][]) {
  const out: Record<string, NsiChange> = {};
  let type: keyof NsiChange | null = null;
  for (const cells of rows) {
    const named = cells.find((c) => DWELLING[c]);
    if (named) type = DWELLING[named];
    if (!type || cells.length < 2) continue;
    const area = cells[cells.length - 2];
    if (!area || (!REGIONS.has(area) && area !== "Общо за страната")) continue;
    out[area] ??= { all: null, new: null, existing: null };
    out[area][type] = num(cells[cells.length - 1]);
  }
  return out;
}

export function parseNsi(citiesHtml: string, regionsHtml: string): NsiHousingData {
  const c = readTable(citiesHtml);
  const r = readTable(regionsHtml);
  if (c.quarter !== r.quarter) throw new Error(`различни тримесечия: ${c.quarter} и ${r.quarter}`);
  const cities = collectCities(c.rows);
  const regions = collectRegions(r.rows);
  const country = regions["Общо за страната"] ?? null;
  delete regions["Общо за страната"];
  if (Object.keys(cities).length < 6 || Object.keys(regions).length < 6) {
    throw new Error(`непълни данни: ${Object.keys(cities).length} града, ${Object.keys(regions).length} района`);
  }
  return { quarter: c.quarter, cities, regions, country };
}

// Change in the number of sales; the country's page has no column for the place.
export function parseNsiSales(citiesHtml: string, countryHtml: string) {
  const c = readTable(citiesHtml);
  const n = readTable(countryHtml);
  if (c.quarter !== n.quarter) throw new Error(`продажби: различни тримесечия: ${c.quarter} и ${n.quarter}`);
  const cities = collectCities(c.rows);
  if (Object.keys(cities).length < 6) throw new Error(`продажби: непълни данни: ${Object.keys(cities).length} града`);
  const country: NsiChange = { all: null, new: null, existing: null };
  for (const cells of n.rows) {
    const type = cells.find((x) => DWELLING[x]);
    if (type) country[DWELLING[type]] = num(cells[cells.length - 1]);
  }
  if (country.all === null) throw new Error("продажби: няма число за страната");
  return { quarter: c.quarter, cities, country };
}

// "III тримесечие на 2026 г."
export const quarterLabel = (quarter: string) => {
  const [y, q] = quarter.split("-Q");
  return `${["", "I", "II", "III", "IV"][Number(q)]} тримесечие на ${y} г.`;
};

export const getNsiLatest = cache(async (): Promise<NsiHousingData | null> => {
  const row = await prisma.nsiHousingIndex.findFirst({ orderBy: { quarter: "desc" } });
  return row ? (row.data as NsiHousingData) : null;
});
