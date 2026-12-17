// The hidden old articles still waiting to be retold, most valuable first.
//
//   npx tsx scripts/old-queue.ts                    show the next candidates
//   npx tsx scripts/old-queue.ts skip <id> ...      never offer these again
//
// The ids come from drafts/skriti-stari.txt (the articles hidden at launch) and
// drafts/okt-noem-za-preraskaz.txt (old-scraper drafts from Oct-Nov 2026 picked
// for retelling). One is done once its evidence says Claude wrote it.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";

const HIDDEN = ["drafts/skriti-stari.txt", "drafts/okt-noem-za-preraskaz.txt"];
const SKIPPED = "drafts/stari-propusnati.txt";
const SHOWN = 20;
const CATEGORY_ORDER = [
  "pazar-na-imoti",
  "ipoteki-finansirane",
  "regulatsii-zakoni",
  "stroitelstvo",
  "investitsii",
  "mezhdunarodni-pazari",
  "saveti-dizain",
];

const lines = (file: string) =>
  existsSync(file) ? readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean) : [];

async function main() {
  const [command, ...ids] = process.argv.slice(2);
  if (command === "skip" && ids.length > 0) {
    appendFileSync(SKIPPED, ids.join("\n") + "\n", "utf8");
    console.log(`Пропуснати: ${ids.length}`);
    return;
  }

  const skipped = new Set(lines(SKIPPED));
  const articles = await prisma.article.findMany({
    where: { id: { in: HIDDEN.flatMap(lines).filter((id) => !skipped.has(id)) }, status: "draft" },
    omit: { evidence: false },
    include: { category: true },
  });
  const waiting = articles.filter((a) => !a.evidence?.includes('"writer":"claude"'));

  const rank = (slug: string) => {
    const index = CATEGORY_ORDER.indexOf(slug);
    return index === -1 ? CATEGORY_ORDER.length : index;
  };
  const local = (title: string) => (title.includes("Пловдив") ? 0 : 1);
  waiting.sort(
    (a, b) =>
      local(a.title) - local(b.title) ||
      rank(a.category?.slug ?? "") - rank(b.category?.slug ?? "") ||
      (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
  );

  for (const a of waiting.slice(0, SHOWN)) {
    console.log(
      `${a.id} | ${a.category?.slug} | ${a.publishedAt?.toISOString().slice(0, 10)} | ${a.sourceName} | ${a.title}`
    );
  }
  const ready = articles.length - waiting.length;
  console.log(`\nЧакат: ${waiting.length}. Преразказани и чакащи преглед: ${ready}. Пропуснати: ${skipped.size}.`);
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => process.exit()));
