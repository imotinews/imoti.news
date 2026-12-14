// The numbers in the dark price strip and in "Пазарът в числа". Written by
// hand from a published, named source and updated when a newer one comes out
// (the Tuesday data routine). Every figure must be traceable to `source`.

export type CityChange = { city: string; change: number };

export const MARKET_DATA = {
  source: "Имотека",
  asOf: "30 ноември 2026",
  asOfShort: "30.11.2026",
  asOfDate: "2026-11-30",
  articleSlug: "imoteka-v-plovdiv-blizo-tri-ot-chetiri-sdelki-s-jilishta-minavat-sled-otstapka",
  averageLabel: "2- и 3-стайни, 4 града",
  averagePerSqm: 2045,
  changeTitle: "Промяна на цената за една година",
  changeSubtitle: "Двустайни и тристайни, % спрямо година по-рано",
  changes: [
    { city: "София", change: 9.9 },
    { city: "Бургас", change: 5.7 },
    { city: "Варна", change: 1.1 },
    { city: "Пловдив", change: -2.2 },
  ] satisfies CityChange[],
  headline: "Пловдив е единственият от четирите големи града, където цената пада",
  intro: "Средната цена на двустайните и тристайните в София, Пловдив, Варна и Бургас.",
  secondFigure: "3 от 4",
  secondFigureLabel: "сделки в Пловдив минават след отстъпка (близо)",
};

export function formatChange(value: number): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${String(Math.abs(value)).replace(".", ",")}%`;
}

export function formatEuro(value: number): string {
  // Four digits stay together (2045 €), as in Bulgarian print; larger
  // numbers get a space every three digits (178 000 €).
  const text = value < 10000 ? String(value) : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${text} €`;
}

// Old numbers must not look current: 45 days after the data date the price
// strip and "Пазарът в числа" hide themselves until the numbers are updated.
export const MARKET_DATA_MAX_AGE_DAYS = 45;

export function isMarketDataFresh(now: Date = new Date()): boolean {
  const asOf = new Date(`${MARKET_DATA.asOfDate}T00:00:00Z`).getTime();
  return now.getTime() - asOf <= MARKET_DATA_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}
