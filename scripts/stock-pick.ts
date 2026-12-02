// Chooses an illustration from the catalog for a draft article.
//
//   npx tsx scripts/stock-pick.ts                          list the catalog
//   npx tsx scripts/stock-pick.ts <article id> <photo id>  set it on a DRAFT
//
// Published articles are never touched. A photo used in the last 7 days is
// refused, so the same picture does not keep coming back.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const CATALOG = path.join("drafts", "snimki", "katalog.json");
const REUSE_DAYS = 7;

type Item = { id: string; url: string; category: string; name: string; description: string };

const recentlyUsed = (date: Date | null) =>
  Boolean(date) && Date.now() - date!.getTime() < REUSE_DAYS * 24 * 60 * 60 * 1000;

async function main() {
  const catalog: Item[] = existsSync(CATALOG) ? JSON.parse(readFileSync(CATALOG, "utf8")) : [];
  const photos = await prisma.stockPhoto.findMany({ where: { id: { in: catalog.map((c) => c.id) } } });
  const byId = new Map(photos.map((p) => [p.id, p]));
  const [articleId, photoId] = process.argv.slice(2);

  if (!articleId) {
    const free = catalog.filter((c) => byId.has(c.id) && !recentlyUsed(byId.get(c.id)!.lastUsedAt));
    free.forEach((c) => console.log(`${c.id} | ${c.category} | ${c.name} | ${c.description}`));
    console.log(`Свободни: ${free.length} от ${catalog.length}`);
    return;
  }

  const item = catalog.find((c) => c.id === photoId);
  const photo = byId.get(photoId ?? "");
  if (!item || !photo) throw new Error("Няма такава снимка в каталога.");
  if (recentlyUsed(photo.lastUsedAt)) throw new Error(`Тази снимка е ползвана през последните ${REUSE_DAYS} дни.`);
  const { count } = await prisma.article.updateMany({
    where: { id: articleId, status: "draft" },
    data: { imageUrl: item.url, imageAttributionName: null, imageAttributionUrl: null },
  });
  if (count === 0) throw new Error("Няма такава чернова (публикувани не се променят).");
  await prisma.stockPhoto.update({ where: { id: photo.id }, data: { lastUsedAt: new Date() } });
  console.log(`Сложена снимка "${item.name}" на чернова ${articleId}`);
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => process.exit()));
