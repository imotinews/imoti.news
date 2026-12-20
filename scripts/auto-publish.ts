// Publishes foreign deal-and-figure stories by themselves, spread through the
// day (Ivaylo's decision, 21.12.2026, one week on trial from 21.12). Bulgarian
// stories, and anything that fails a guard below, stay drafts for him.
//
//   npx tsx scripts/auto-publish.ts <article id> ...         publish, spread from now to 20:00
//   npx tsx scripts/auto-publish.ts --dry <article id> ...   only say what would happen
//
// The morning task chooses the candidates (deals, sales, prices, forecasts);
// this script refuses any that are not safe to go out without a human look.
// Each article gets a time later today and stays hidden on the site until then.
import { prisma } from "../src/lib/prisma";
import { applyCategoryStockPhotoFallback } from "../src/lib/actions/stock-photo-fallback";

const CATEGORY = "mezhdunarodni-pazari";
const MAX_OVERLAP = 0.1;
const LAST_HOUR = 20; // Sofia time
const FIRST_HOUR = 10;
// Courts, blame, debts and the like are never published without Ivaylo.
const RISKY = /съд|дело|обвин|арест|прокур|разслед|измам|фалит|несъстоятел|дълг|глоб|скандал|присъд|полиц|корупц|санкци/i;

const dry = process.argv.includes("--dry");
const ids = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));

// Hours and minutes in Sofia for a moment, and the UTC moment of a Sofia time today.
function sofiaParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}
function sofiaToday(hour: number, now: Date): Date {
  const p = sofiaParts(now);
  const guess = new Date(Date.UTC(p.y, p.m - 1, p.d, hour, 0));
  const offsetMin = (sofiaParts(guess).h - hour) * 60; // Sofia is ahead of UTC
  return new Date(guess.getTime() - offsetMin * 60_000);
}
const hhmm = (date: Date) => {
  const p = sofiaParts(date);
  return `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
};

function refusal(article: {
  status: string;
  aiGenerated: boolean;
  evidence: string | null;
  title: string;
  rewrittenContent: string | null;
  category: { slug: string } | null;
}): string | null {
  if (article.status !== "draft") return "не е чернова";
  if (article.category?.slug !== CATEGORY) return "не е от „Международни пазари“";
  if (!article.aiGenerated || !article.evidence) return "няма запис от проверката";
  let evidence: { overlapWithOriginal?: number | null; checks?: string[] };
  try {
    evidence = JSON.parse(article.evidence);
  } catch {
    return "записът от проверката не се чете";
  }
  if (evidence.overlapWithOriginal == null || evidence.overlapWithOriginal > MAX_OVERLAP) return "съвпадението с оригинала не е под 10%";
  const warning = (evidence.checks ?? []).find((line) => line.startsWith("ВНИМАНИЕ"));
  if (warning) return `проверката има забележка (${warning.slice(0, 80)})`;
  if (RISKY.test(`${article.title} ${article.rewrittenContent ?? ""}`)) return "има съд, обвинения, дългове или подобни";
  return null;
}

async function main() {
  if (ids.length === 0) throw new Error("Кажи кои статии (id).");
  const articles = await prisma.article.findMany({
    where: { id: { in: ids } },
    select: { id: true, status: true, aiGenerated: true, evidence: true, title: true, rewrittenContent: true, category: { select: { slug: true } } },
  });

  const now = new Date();
  const start = new Date(Math.max(now.getTime() + 15 * 60_000, sofiaToday(FIRST_HOUR, now).getTime()));
  const end = sofiaToday(LAST_HOUR, now);
  const ok = ids.map((id) => articles.find((a) => a.id === id)).filter((a): a is (typeof articles)[number] => {
    return Boolean(a) && refusal(a!) === null;
  });

  for (const id of ids) {
    const article = articles.find((a) => a.id === id);
    if (!article) console.log(`ОСТАВА ЧЕРНОВА ${id}: няма такава статия`);
    else {
      const why = refusal(article);
      if (why) console.log(`ОСТАВА ЧЕРНОВА: ${article.title} (${why})`);
    }
  }

  // Evenly from start to 20:00; after 20:00 they all go out at once, now.
  const span = Math.max(end.getTime() - start.getTime(), 0);
  for (const [i, article] of ok.entries()) {
    const at = span > 0 ? new Date(start.getTime() + (ok.length > 1 ? (span * i) / (ok.length - 1) : 0)) : now;
    if (!dry) {
      const evidence = JSON.parse(article.evidence!);
      await prisma.article.update({
        where: { id: article.id },
        data: {
          status: "published",
          publishedAt: at,
          evidence: JSON.stringify({ ...evidence, autoPublished: now.toISOString() }),
        },
      });
      await applyCategoryStockPhotoFallback(article.id);
    }
    console.log(`${dry ? "ЩЕ СЕ ПУБЛИКУВА" : "ПУБЛИКУВАНА"} в ${hhmm(at)}: ${article.title}\n  https://imoti.news/admin/articles/${article.id}`);
  }
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
