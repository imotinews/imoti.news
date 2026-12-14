// The numbers in the dark price strip and in "Пазарът в числа". Written by
// hand from a published, named source and updated when a newer one comes out
// (the Tuesday data routine). Every figure must be traceable to `source`.

export type CityChange = { city: string; change: number };

export const MARKET_DATA = {
  source: "Имотека",
  asOf: "30 ноември 2026",
  asOfShort: "30.11.2026",
  articleSlug: "imoteka-v-plovdiv-blizo-tri-ot-chetiri-sdelki-s-jilishta-minavat-sled-otstapka",
  averageLabel: "Средна цена, 2- и 3-стайни, 4 града",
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
