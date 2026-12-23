// Registry Agency sales per office and quarter into the database (decided 24.12.2026).
//
//   npx.cmd tsx --env-file=.env scripts/registry-sales.ts import [file]
//     file defaults to drafts/podgotovka/vpisvaniya/prodazhbi-po-sluzhbi.json:
//     { "2026-Q3": { "Пловдив": 3354, ... }, ... }, extracted from the agency's
//     quarterly PDF and checked (the offices add up to the agency's total).
//     A quarter already saved is replaced. The city pages show the figures.

import { readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const [cmd, file = "drafts/podgotovka/vpisvaniya/prodazhbi-po-sluzhbi.json"] = process.argv.slice(2);
  if (cmd !== "import") throw new Error("npx.cmd tsx --env-file=.env scripts/registry-sales.ts import [file]");
  const all = JSON.parse(readFileSync(file, "utf8")) as Record<string, Record<string, number>>;
  for (const [quarter, offices] of Object.entries(all)) {
    if (!/^\d{4}-Q[1-4]$/.test(quarter)) throw new Error(`непознато тримесечие: ${quarter}`);
    const bad = Object.entries(offices).find(([, v]) => !Number.isInteger(v) || v < 0);
    if (bad) throw new Error(`${quarter}: странно число за ${bad[0]}: ${bad[1]}`);
    const data = { offices };
    await prisma.registrySales.upsert({ where: { quarter }, create: { quarter, data }, update: { data } });
    const total = Object.values(offices).reduce((a, b) => a + b, 0);
    console.log(`${quarter}: ${Object.keys(offices).length} служби, общо ${total}, Пловдив ${offices["Пловдив"] ?? "–"}`);
  }
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
