import { JSDOM } from "jsdom";
import { parseBgNumber } from "../parse-helpers";
import type { RawPriceRow } from "../types";
import { PLOVDIV, type PriceCity } from "../cities";

const USER_AGENT = "imoti.news scraper (+https://imoti.news)";

// Table layout confirmed by direct inspection: one row per district, 8 cells
// -- [district, price1, ppsqm1, price2, ppsqm2, price3, ppsqm3, ppsqmOverall].
const PAIRED_TYPES = ["Едностаен", "Двустаен", "Тристаен"];

export async function scrapeImotBg(city: PriceCity = PLOVDIV): Promise<RawPriceRow[]> {
  const res = await fetch(`https://www.imot.bg/${city.imotBg}`, { headers: { "User-Agent": USER_AGENT }, redirect: "manual" });
  if (!res.ok) throw new Error(`imot.bg ${city.name}: HTTP ${res.status}`);

  // imot.bg serves windows-1251 with no charset in the HTTP header; res.text()
  // assumes UTF-8 and silently turned every Cyrillic district name into
  // replacement characters, so different districts collided on one key.
  const html = new TextDecoder("windows-1251").decode(await res.arrayBuffer());
  const dom = new JSDOM(html);
  const table = dom.window.document.querySelector("table.sredni-ceni-2025") as HTMLTableElement | null;
  if (!table) throw new Error(`imot.bg ${city.name}: price table not found (page layout may have changed)`);

  const rows: RawPriceRow[] = [];

  for (let i = 2; i < table.rows.length; i++) {
    const cells = Array.from(table.rows[i].cells);
    if (cells.length < 8) continue;

    const district = cells[0]?.textContent?.trim();
    if (!district) continue;

    for (let g = 0; g < PAIRED_TYPES.length; g++) {
      const price = parseBgNumber(cells[1 + g * 2]?.textContent);
      const pricePerSqm = parseBgNumber(cells[2 + g * 2]?.textContent);
      if (price === null && pricePerSqm === null) continue;
      rows.push({ district, propertyType: PAIRED_TYPES[g], price, pricePerSqm, listingCount: null });
    }

    const overallPricePerSqm = parseBgNumber(cells[7]?.textContent);
    if (overallPricePerSqm !== null) {
      rows.push({ district, propertyType: "Общо", price: null, pricePerSqm: overallPricePerSqm, listingCount: null });
    }
  }

  return rows;
}
