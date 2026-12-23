// NSI's quarterly house price index from real sales (decided 24.12.2026).
//
//   npx.cmd tsx --env-file=.env scripts/nsi-hpi.ts         reads two NSI pages, saves a new quarter
//   npx.cmd tsx --env-file=.env scripts/nsi-hpi.ts --dry   prints what it would save
//
// Two requests to nsi.bg. NSI publishes about the 23rd-26th of March, June,
// September and December; the city pages show the newest saved quarter.
// A quarter already saved is updated (NSI may revise preliminary figures).

import { prisma } from "../src/lib/prisma";
import { NSI_PAGES, parseNsi } from "../src/lib/nsi-hpi";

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
  if (dry) return;
  await prisma.nsiHousingIndex.upsert({
    where: { quarter: data.quarter },
    create: { quarter: data.quarter, data },
    update: { data },
  });
  console.log(before ? `Тримесечието ${data.quarter} е обновено.` : `НОВО ТРИМЕСЕЧИЕ ${data.quarter}: записано.`);
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
