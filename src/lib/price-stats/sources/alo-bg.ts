import { JSDOM } from "jsdom";
import { parseBgNumber } from "../parse-helpers";
import type { RawPriceRow } from "../types";
import { ALO_CITY_WIDE, cityWideName } from "../constants";
import { PLOVDIV, type PriceCity } from "../cities";

export { ALO_CITY_WIDE };

const USER_AGENT = "imoti.news scraper (+https://imoti.news)";
// region_id / location_ids are alo.bg's own numbers for a city (cities.ts).
const BASE_URL = "https://www.alo.bg/sredni_ceni/imoti-prodajbi/apartamenti-stai/";

// Layout since late October 2026: one <tr data-id> per district in the
// table body, the district name in data-sort-name, and one
// <td class="sc2-t-type"> per apartment type carrying its numbers as
// attributes (data-type, data-price, data-price-per, data-count). Type names
// match what the old layout used, so the weekly series continue unbroken.
const TYPE_NAMES: Record<string, string> = {
  "1": "Едностаен апартамент",
  "2": "Двустаен апартамент",
  "3": "Тристаен апартамент",
  "4": "Многостаен апартамент",
  "35": "Ателие/Студио",
};

export async function scrapeAloBg(city: PriceCity = PLOVDIV): Promise<RawPriceRow[]> {
  const url = `${BASE_URL}?region_id=${city.alo.region}&location_ids=${city.alo.location}`;
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`alo.bg ${city.name}: HTTP ${res.status}`);

  const html = await res.text();
  const dom = new JSDOM(html);
  const dataRows = dom.window.document.querySelectorAll("tbody tr[data-id][data-sort-name]") as unknown as HTMLElement[];
  const rows: RawPriceRow[] = [];

  for (const row of Array.from(dataRows)) {
    const district = row.getAttribute("data-sort-name")?.trim();
    if (!district) continue;

    for (const cell of Array.from(row.querySelectorAll("td.sc2-t-type")) as HTMLElement[]) {
      const propertyType = TYPE_NAMES[cell.getAttribute("data-type") ?? ""];
      if (!propertyType) continue;
      // 0 means "no listings of this type here", never a real price.
      const price = parseBgNumber(cell.getAttribute("data-price")) || null;
      const pricePerSqm = parseBgNumber(cell.getAttribute("data-price-per")) || null;
      const listingCount = parseBgNumber(cell.getAttribute("data-count")) || null;
      if (price === null && pricePerSqm === null) continue;
      rows.push({ district, propertyType, price, pricePerSqm, listingCount });
    }
  }

  const cityWide = readCityWide(dom.window.document, cityWideName(city.name));
  // A small town may have no district table, only the whole-town figures.
  if (dataRows.length === 0 && cityWide.length === 0) {
    throw new Error(`alo.bg ${city.name}: no prices found (page layout may have changed)`);
  }
  rows.push(...cityWide);

  return rows;
}

// The whole-city figures alo.bg prints above the table ("Средна цена на кв.м
// 1518 €/м², всички апартаменти, към 14.12.2026"), stored under ALO_CITY_WIDE
// so they sit next to the per-district rows.

const CITY_WIDE_TYPES: Record<string, string> = {
  "всички апартаменти": "Всички апартаменти",
  "Едностаен": "Едностаен апартамент",
  "Двустаен": "Двустаен апартамент",
  "Тристаен": "Тристаен апартамент",
  "Многостаен": "Многостаен апартамент",
  "Ателие/Студио": "Ателие/Студио",
};

function readCityWide(document: Document, district: string = ALO_CITY_WIDE): RawPriceRow[] {
  const rows: RawPriceRow[] = [];
  const seen = new Set<string>();
  for (const block of Array.from(document.querySelectorAll(".sc2-num"))) {
    const label = block.querySelector(".sc2-num__label")?.textContent?.trim() ?? "";
    if (!label.startsWith("Средна цена на кв")) continue;
    const pricePerSqm = parseBgNumber(block.querySelector(".sc2-num__value .sc2-v, .sc2-num__value")?.textContent?.replace(/[^\d\s,.]/g, ""));
    const note = block.querySelector(".sc2-num__note")?.textContent ?? "";
    const typeKey = note.split(",")[0]?.trim() ?? "";
    const propertyType = CITY_WIDE_TYPES[typeKey];
    if (!propertyType || !pricePerSqm || seen.has(propertyType)) continue;
    seen.add(propertyType);
    rows.push({ district, propertyType, price: null, pricePerSqm, listingCount: null });
  }
  return rows;
}
