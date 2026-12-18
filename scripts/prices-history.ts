// Copies alo.bg's monthly price history (since May 2013) for the 27 cities,
// or only the ones named:  npx tsx scripts/prices-history.ts [Пловдив ...]
// The weekly price run in collect.ts refreshes it by itself.
import { prisma } from "../src/lib/prisma";
import { PRICE_CITIES } from "../src/lib/price-stats/cities";
import { refreshAloHistory } from "../src/lib/price-stats/alo-history";

async function main() {
  const names = process.argv.slice(2);
  const cities = names.length ? PRICE_CITIES.filter((c) => names.includes(c.name)) : PRICE_CITIES;
  const { saved, errors } = await refreshAloHistory(cities);
  console.log(`История alo.bg: ${saved} реда за ${cities.length - errors.length} града.`);
  for (const error of errors) console.log(`  без данни: ${error}`);
  await prisma.$disconnect();
}

main();
