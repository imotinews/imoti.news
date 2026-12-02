// Saves the original text of already existing articles so they can be retold
// the new way. Nothing is changed in the database.
//
//   npx tsx scripts/fetch-old.ts <article id> ...
//
// The draft written from such a file carries "replaces: <article id>" and
// "inbox: <article id>"; save-draft.ts then replaces the old text.
import { setDefaultResultOrder } from "node:dns";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { extractArticleText } from "../src/lib/scraper/extract";

setDefaultResultOrder("ipv4first");

async function main() {
  const folder = path.join("drafts", "inbox", "stari");
  mkdirSync(folder, { recursive: true });
  for (const id of process.argv.slice(2)) {
    const article = await prisma.article.findUnique({ where: { id }, include: { category: true } });
    if (!article) {
      console.log(`${id}: няма такава статия`);
      continue;
    }
    const page = await extractArticleText(article.originalUrl).catch(() => null);
    if (!page) {
      console.log(`${id}: оригиналът не се отвори (${article.originalUrl})`);
      continue;
    }
    const date = page.publishedAt?.toLocaleDateString("bg-BG", { day: "numeric", month: "long", year: "numeric" }) ?? "";
    const file = path.join(folder, `${id}.txt`);
    writeFileSync(
      file,
      `source: ${article.sourceName}\nurl: ${article.originalUrl}\ndate: ${date}\ntitle: ${page.title || article.title}\n\n${page.text}\n`,
      "utf8"
    );
    console.log(`${id} | ${article.category?.slug} | ${date} | ${file}`);
  }
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => process.exit()));
