// NSI's quarterly house price index from real sales (decided 24.12.2026).
//
//   npx.cmd tsx --env-file=.env scripts/nsi-hpi.ts         reads two NSI pages, saves a new quarter
//   npx.cmd tsx --env-file=.env scripts/nsi-hpi.ts --dry   prints what it would save (--dry --sales: the number of sales too)
//   ... --original   also for a quarter already saved: writes the original for the story
//
// A new quarter also gets an original for a story, like every collected text:
// drafts/inbox/<day>/<id>.txt with NSI's figures and, for comparison, alo.bg's
// asking prices for Plovdiv. NSI is a first-hand source (Google News).
//
// The original also has the number of homes sold against a year earlier (ППЖ,
// added 30.12.2026): two more pages, read only when a story is due.
//
// Two requests to nsi.bg. NSI publishes about the 23rd-26th of March, June,
// September and December; the city pages show the newest saved quarter.
// A quarter already saved is updated (NSI may revise preliminary figures).

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { NSI_PAGES, NSI_SALES_PAGES, parseNsi, parseNsiSales, quarterLabel, type NsiChange, type NsiHousingData } from "../src/lib/nsi-hpi";

const SOURCE_NAME = "НСИ";
const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
const n = (v: number | null) => (v === null ? "няма данни (ниска точност)" : `${v > 0 ? "+" : ""}${String(v).replace(".", ",")}%`);
const line = (area: string, v: NsiChange) => `${area}: общо ${n(v.all)}; нови жилища ${n(v.new)}; съществуващи жилища ${n(v.existing)}.`;

// alo.bg's Plovdiv figures for the comparison: the latest weekly city-wide
// average and the monthly history's change over a year.
async function aloPlovdiv() {
  const week = await prisma.marketPriceStat.findFirst({
    where: { source: "alo_bg", city: "Пловдив", district: "Пловдив, целият град", propertyType: "Всички апартаменти" },
    orderBy: { asOfDate: "desc" },
  });
  const month = await prisma.marketPriceStat.findFirst({
    where: { source: "alo_bg_monthly", city: "Пловдив", propertyType: "Всички апартаменти" },
    orderBy: { asOfDate: "desc" },
  });
  if (!week?.pricePerSqm || !month?.pricePerSqm) return [];
  const yearAgo = await prisma.marketPriceStat.findFirst({
    where: {
      source: "alo_bg_monthly", city: "Пловдив", propertyType: "Всички апартаменти",
      asOfDate: new Date(Date.UTC(month.asOfDate.getUTCFullYear() - 1, month.asOfDate.getUTCMonth(), 1)),
    },
  });
  const change = yearAgo?.pricePerSqm ? Math.round((month.pricePerSqm / yearAgo.pricePerSqm - 1) * 1000) / 10 : null;
  return [
    "",
    "--- За сравнение: офертни цени (обяви) в alo.bg, събрани от imoti.news ---",
    `Пловдив, всички апартаменти, ${localDay(week.asOfDate)}: средно ${Math.round(week.pricePerSqm)} евро на кв. м по обявите.`,
    change === null ? "" : `Месечна история на alo.bg: ${localDay(month.asOfDate).slice(0, 7)} спрямо същия месец година по-рано: ${n(change)}.`,
    "Страница на imoti.news с двете: https://imoti.news/ceni-po-gradove/plovdiv",
  ];
}

// Best effort: the price story is not held back if the sales pages change.
async function salesLines(quarter: string) {
  try {
    const cities = await get(NSI_SALES_PAGES.cities);
    await new Promise((r) => setTimeout(r, 2000));
    const sales = parseNsiSales(cities, await get(NSI_SALES_PAGES.country));
    if (sales.quarter !== quarter) throw new Error(`данните са за ${sales.quarter}`);
    return [
      "",
      `--- НСИ, брой продажби на жилища (ППЖ), ${quarterLabel(quarter)}: промяна спрямо същото тримесечие на предходната година. Предварителни данни; само покупки от домакинства. ---`,
      line("Общо за страната", sales.country),
      ...Object.entries(sales.cities).map(([c, v]) => line(c, v)),
      `Страници: ${NSI_SALES_PAGES.cities} и ${NSI_SALES_PAGES.country}`,
    ];
  } catch (e) {
    console.error("Броят продажби не е прочетен:", e instanceof Error ? e.message : e);
    return [];
  }
}

async function writeOriginal(data: NsiHousingData) {
  let source = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only this script fills it.
  source ??= await prisma.source.create({
    data: { name: SOURCE_NAME, url: "https://www.nsi.bg/", type: "scrape", mode: "rewrite", active: false, primary: true },
  });
  const url = `${NSI_PAGES.cities}#${data.quarter}`;
  const title = `Индекси на цените на жилищата, ${quarterLabel(data.quarter)} (НСИ)`;
  const scraped =
    (await prisma.scrapedUrl.findUnique({ where: { url } })) ??
    (await prisma.scrapedUrl.create({ data: { url, status: "signal", sourceId: source.id, title } }));
  const today = localDay(new Date());
  const lines = [
    `source: ${SOURCE_NAME}`,
    `url: ${NSI_PAGES.cities}`,
    `date: ${today}`,
    `title: ${title}`,
    "",
    `НСИ, индекс на цените на жилищата (ИЦЖ), ${quarterLabel(data.quarter)}: промяна на цените спрямо същото тримесечие на предходната година, в проценти. Предварителни данни.`,
    "Индексът се смята от административни данни: имотния регистър на Агенцията по вписванията и кадастъра. Обхваща нови и съществуващи жилища, купени от домакинствата.",
    "",
    `Шестте града с население над 120 000 жители (${NSI_PAGES.cities}):`,
    ...Object.entries(data.cities).map(([c, v]) => line(c, v)),
    "",
    `Статистически райони (${NSI_PAGES.regions}):`,
    ...(data.country ? [line("Общо за страната", data.country)] : []),
    ...Object.entries(data.regions).map(([r, v]) => line(`${r} район`, v)),
    ...(await salesLines(data.quarter)),
    ...(await aloPlovdiv()),
    "",
  ];
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${scraped.id}.txt`), lines.join("\n"), "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${scraped.id} | ${SOURCE_NAME} | ${data.quarter} | ${title}\n`, "utf8");
  console.log(`ОРИГИНАЛ ЗА НОВИНА: drafts/inbox/${today}/${scraped.id}.txt (inbox: ${scraped.id})`);
}

async function get(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (imoti.news)" } });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

async function main() {
  const dry = process.argv.includes("--dry");
  const cities = await get(NSI_PAGES.cities);
  await new Promise((r) => setTimeout(r, 2000));
  const regions = await get(NSI_PAGES.regions);
  const data = parseNsi(cities, regions);
  const before = await prisma.nsiHousingIndex.findUnique({ where: { quarter: data.quarter } });

  console.log(`НСИ, ${data.quarter}, промяна за година в %:`);
  for (const [area, v] of Object.entries({ ...data.cities, ...data.regions, "Страната": data.country! })) {
    console.log(`  ${area}: общо ${v.all ?? "–"}, нови ${v.new ?? "–"}, съществуващи ${v.existing ?? "–"}`);
  }
  if (dry) {
    if (process.argv.includes("--sales")) console.log((await salesLines(data.quarter)).join("\n"));
    return;
  }
  await prisma.nsiHousingIndex.upsert({
    where: { quarter: data.quarter },
    create: { quarter: data.quarter, data },
    update: { data },
  });
  console.log(before ? `Тримесечието ${data.quarter} е обновено.` : `НОВО ТРИМЕСЕЧИЕ ${data.quarter}: записано.`);
  if (!before || process.argv.includes("--original")) await writeOriginal(data);
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
