// Fills missed weeks for imoti.net, which answers for past dates.
//   npx tsx scripts/prices-backfill.ts 2026-11-09 2026-11-16 ...
// Dates already in the table are skipped. One request every few seconds.
import { prisma } from "../src/lib/prisma";
import { scrapeImotiNet } from "../src/lib/price-stats/sources/imoti-net";
import { saveRows } from "../src/lib/price-stats/run";

async function main() {
  const dates = process.argv.slice(2).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
  if (dates.length === 0) {
    console.log("Дай дати във вида 2026-11-09.");
    return;
  }
  for (const date of dates) {
    const asOfDate = new Date(date);
    const existing = await prisma.marketPriceStat.count({ where: { source: "imoti_net", asOfDate } });
    if (existing > 0) {
      console.log(`${date}: вече има ${existing} реда, пропускам.`);
      continue;
    }
    const rows = await scrapeImotiNet(date);
    const saved = await saveRows("imoti_net", rows, asOfDate);
    console.log(`${date}: ${saved} реда.`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  await prisma.$disconnect();
}

main();
