// Collects new items from the active sources on the owner's computer. It only
// collects: nothing is rewritten and no article is created. Claude writes the
// drafts afterwards from the saved texts (skill imoti-news-writer).
//
//   npx tsx scripts/collect.ts            news, plus the weekly prices if due
//   npx tsx scripts/collect.ts --prices   force the price collection too
//
// Each new item of a "rewrite" source is saved to drafts/inbox/<day>/<id>.txt
// and marked "signal" (waiting) in scraped_urls, so it is never taken twice.
import { setDefaultResultOrder } from "node:dns";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { fetchRssItems } from "../src/lib/scraper/rss";
import { fetchListingLinks } from "../src/lib/scraper/html";
import { extractArticleText } from "../src/lib/scraper/extract";
import { findSimilarTitle } from "../src/lib/scraper/dedup";
import { runPriceStatsScrape } from "../src/lib/price-stats/run";

setDefaultResultOrder("ipv4first");

const MAX_ITEMS_PER_SOURCE = 20;
const MAX_ARTICLE_AGE_DAYS = 3;
const RECENT_TITLES_WINDOW_DAYS = 5;
const PRICE_INTERVAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
// The newspaper's weekly PDF belongs to the calendar, not to the news queue.
const SKIP_URL_PARTS = ["/pdf_edition/"];

const forcePrices = process.argv.includes("--prices");

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const isTooOld = (date: Date | null) =>
  Boolean(date) && !Number.isNaN(date!.getTime()) && Date.now() - date!.getTime() > MAX_ARTICLE_AGE_DAYS * DAY_MS;

async function recentTitles(): Promise<string[]> {
  const since = new Date(Date.now() - RECENT_TITLES_WINDOW_DAYS * DAY_MS);
  const [articles, waiting] = await Promise.all([
    prisma.article.findMany({ where: { createdAt: { gte: since } }, select: { title: true } }),
    prisma.scrapedUrl.findMany({ where: { status: "signal", createdAt: { gte: since } }, select: { title: true } }),
  ]);
  return [...articles, ...waiting].map((r) => r.title ?? "").filter(Boolean);
}

async function collectNews() {
  const folder = path.join(process.cwd(), "drafts", "inbox", localDay(new Date()));
  mkdirSync(folder, { recursive: true });

  const sources = await prisma.source.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  const titles = await recentTitles();
  let total = 0;

  for (const source of sources) {
    const count = { queued: 0, radar: 0, old: 0, similar: 0, failed: 0 };
    try {
      const items =
        source.type === "rss"
          ? await fetchRssItems(source.url, MAX_ITEMS_PER_SOURCE)
          : await fetchListingLinks(source.url, MAX_ITEMS_PER_SOURCE);

      for (const item of items) {
        if (SKIP_URL_PARTS.some((part) => item.url.includes(part))) continue;

        let id: string;
        try {
          const claimed = await prisma.scrapedUrl.create({
            data: { url: item.url, status: "error", title: item.title, sourceId: source.id },
          });
          id = claimed.id;
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
          throw error;
        }
        const mark = (data: Prisma.ScrapedUrlUpdateInput) => prisma.scrapedUrl.update({ where: { id }, data });

        try {
          if (isTooOld(item.publishedAt)) {
            count.old += 1;
            await mark({ status: "too_old" });
            continue;
          }
          const similar = findSimilarTitle(item.title, titles);
          if (similar) {
            count.similar += 1;
            await mark({ status: "similar_duplicate", errorMessage: `Прилича на: ${similar}` });
            continue;
          }
          // Card and signal sources are never retold: title only, for the radar.
          if (source.mode !== "rewrite") {
            count.radar += 1;
            await mark({ status: "signal" });
            continue;
          }

          const page = await extractArticleText(item.url);
          if (!page) {
            count.failed += 1;
            await mark({ status: "error", errorMessage: "Извличането на текста се провали" });
            continue;
          }
          const published = item.publishedAt ?? page.publishedAt;
          if (isTooOld(published)) {
            count.old += 1;
            await mark({ status: "too_old" });
            continue;
          }

          const title = page.title || item.title;
          const date =
            published && !Number.isNaN(published.getTime())
              ? published.toLocaleDateString("bg-BG", { day: "numeric", month: "long", year: "numeric" })
              : "";
          const file = path.join(folder, `${id}.txt`);
          writeFileSync(
            file,
            `source: ${source.name}\nurl: ${item.url}\ndate: ${date}\ntitle: ${title}\n\n${page.text}\n`,
            "utf8"
          );
          appendFileSync(path.join(folder, "index.txt"), `${id} | ${source.name} | ${date} | ${title}\n`, "utf8");
          await mark({ status: "signal", title });
          titles.push(title);
          count.queued += 1;
        } catch (error) {
          // A network hiccup should not lose the item: release it for next time.
          count.failed += 1;
          console.log(`  грешка, ще опитам пак следващия път: ${item.url} (${(error as Error).message.slice(0, 80)})`);
          await prisma.scrapedUrl.delete({ where: { id } }).catch(() => {});
        }
      }

      await prisma.source.update({ where: { id: source.id }, data: { lastCheckedAt: new Date() } });
      total += count.queued;
      console.log(
        `${source.name}: ${count.queued} за писане, ${count.radar} само в радара, ${count.old} стари, ${count.similar} повторения, ${count.failed} неуспешни`
      );
    } catch (error) {
      console.log(`${source.name}: ИЗТОЧНИКЪТ НЕ СЕ ОТВОРИ (${(error as Error).message.slice(0, 100)})`);
    }
  }

  console.log(`\nНови за писане: ${total}. Папка: ${folder}`);
}

async function collectPrices() {
  const latest = await prisma.marketPriceStat.aggregate({ _max: { asOfDate: true } });
  const last = latest._max.asOfDate;
  if (!forcePrices && last && Date.now() - last.getTime() < PRICE_INTERVAL_DAYS * DAY_MS) {
    console.log(`Цени: последно събрани на ${last.toISOString().slice(0, 10)}, още не е време.`);
    return;
  }
  for (const result of await runPriceStatsScrape()) {
    console.log(`Цени ${result.source}: ${result.error ? `ГРЕШКА ${result.error}` : `${result.rowsSaved} реда`}`);
    if (!result.error && result.rowsSaved === 0) console.log(`  ВНИМАНИЕ: ${result.source} не върна нищо.`);
  }
}

async function main() {
  let peak = 0;
  const sample = () => (peak = Math.max(peak, process.memoryUsage().rss));
  const timer = setInterval(sample, 500);
  const started = Date.now();

  await collectNews();
  await collectPrices();

  sample();
  clearInterval(timer);
  console.log(`Време: ${Math.round((Date.now() - started) / 1000)} сек. Най-много памет: ${Math.round(peak / 1024 / 1024)} MB.`);
}

main()
  .catch((error) => {
    console.error("ГРЕШКА:", (error as Error).message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit();
  });
