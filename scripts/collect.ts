// Collects new items from the active sources on the owner's computer. It only
// collects: nothing is rewritten and no article is created. Claude writes the
// drafts afterwards from the saved texts (skill imoti-news-writer).
//
//   npx tsx scripts/collect.ts              news, plus the weekly prices if due
//   npx tsx scripts/collect.ts --prices     force the price collection too
//   npx tsx scripts/collect.ts --news-only  news only (for the hourly Windows task)
//   npx tsx scripts/collect.ts --news-only --source <id> [--source <id>]
//       only the given sources (to test a newly added one, not the whole list)
//
// Each new item of a "rewrite" source is saved to drafts/inbox/<day>/<id>.txt
// and marked "signal" (waiting) in scraped_urls, so it is never taken twice.
//
// Every source goes through a free keyword filter, so horoscopes, sport and the
// like never reach Claude. What the filter drops is
// marked "irrelevant" and listed in drafts/inbox/<day>/filtered-out.txt.
import { setDefaultResultOrder } from "node:dns";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { fetchRssItems } from "../src/lib/scraper/rss";
import { fetchListingLinks } from "../src/lib/scraper/html";
import { extractArticleText } from "../src/lib/scraper/extract";
import type { FeedItem } from "../src/lib/scraper/types";
import { findSimilarTitle } from "../src/lib/scraper/dedup";
import { DV_HOST, EMPTY_DV_STATE, dvVerdict, fetchDvItems, type DvItem, type DvState } from "../src/lib/scraper/dv";
import { radarScan } from "./lib/radar-notariusi";
import { runPriceStatsScrape, PRICE_SOURCES } from "../src/lib/price-stats/run";
import { refreshAloHistory } from "../src/lib/price-stats/alo-history";
import { PRICE_CITIES } from "../src/lib/price-stats/cities";

setDefaultResultOrder("ipv4first");

// No practical cap: a feed is read to its end (Plovdiv24 puts 30 items in under 2 hours).
const MAX_ITEMS_PER_SOURCE = 200;
const MAX_ARTICLE_AGE_DAYS = 3;
const RECENT_TITLES_WINDOW_DAYS = 5;
const PRICE_INTERVAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
// The newspaper's weekly PDF belongs to the calendar, not to the news queue.
const SKIP_URL_PARTS = ["/pdf_edition/"];

// Every source goes through the filter, property sections too (owner's decision, 13.12.2026:
// "we check things"). Roots, so that every form of the word matches. Deliberately generous:
// Claude makes the final call.
const KEYWORDS = [
  "имот", "адсиц", "жилищ", "жилище", "апартамент", "строителств", "строеж", "строител", "ипотек",
  "недвижим", "квартир", "наем", "новострой", "сграда", "сгради", "кадастър", "вписван",
  "данъчна оценка", "етажна собственост", "устройствен", "урбанист", "инвестиционен проект",
  "лихв", "кредит", "банк", "застрахов", "отчужд", "саниран", "панелн", "квадратен метър",
  "кв. м", "real estate", "property", "housing", "mortgage", "apartment", "construction",
  // English words for rates and lending, so the ECB's own rate decisions pass (19.12.2026:
  // its 17.12 decision was filtered out and reached us only through Investor.bg).
  "interest rate", "lending", "deposit facility",
];
// Design and home sources (content_type "lifestyle") rarely say "имот": they also pass on these.
const DESIGN_KEYWORDS = ["интериор", "обзавеждане", "ремонт", "дизайн", "мебел", "кухня", "баня", "спалня", "архитект"];
const BODY_MIN_HITS = 2;

// The Parliament's site is built in JavaScript, so its pages give no text. For its
// bills and news the title is the news: a title about property, building, the
// territory or the taxes on them goes to the morning report (owner's decision,
// 18.12.2026), with the bill's sponsors and committees from the Parliament's own
// API. Nothing is written or published from it automatically.
const PARLIAMENT_FEED = "parliament.bg/feed/";
const YOUTUBE_FEED = "youtube.com/feeds/videos.xml";
// Mixed channels (business, finance, life): only episodes whose title is about property
// (owner's decision, 22.12.2026). Property channels pass whole. Finance words alone
// ("банк", "кредит") are not enough here: a bitcoin episode is not ours.
const YOUTUBE_MIXED = new Set([
  "UCX4axFOrfRKwiWJUfsSUFzg", // Бизнес подкаст с Цветан Радушев
  "UCnWm4ilnc_xbnv3qxfCoTuw", // Живот и Имоти с Иво Димовски
  "UCKxCyM_alFD4Qo_3GHeUsVg", // Голямата картина с Лаков
]);
const VIDEO_FINANCE_ONLY = new Set(["лихв", "кредит", "банк", "застрахов", "interest rate", "lending", "deposit facility"]);
const videoTitleOnTopic = (title: string) => {
  const t = title.toLowerCase();
  return KEYWORDS.some((word) => !VIDEO_FINANCE_ONLY.has(word) && t.includes(word));
};
const PARLIAMENT_TOPICS =
  /имот|жилищ|наем|ипотек|строител|строеж|кадаст|устройство на територията|устройство на черноморското|етажната собственост|общинската собственост|държавната собственост|закона за собствеността|местните данъци|добавената стойност|доходите на физическите лица|енергийната ефективност|камарите на архитектите|нотариус|вписван|отчужд|концеси/i;

type ParliamentBill = {
  L_Act_sign?: string;
  imp_list?: { A_ns_MPL_Name1?: string; A_ns_MPL_Name3?: string }[];
  imp_list_min?: unknown[];
  dist_list?: { A_ns_CL_value?: string; L_Act_DTL_value?: string }[];
};

// Sponsors and committees of one bill, best effort: the line is useful without them.
async function parliamentBillDetails(url: string): Promise<string> {
  const id = url.match(/\/bills\/ID\/(\d+)/)?.[1];
  if (!id) return "";
  try {
    const res = await fetch(`https://www.parliament.bg/api/v1/bill/${id}`, {
      headers: { "User-Agent": "imoti.news scraper (+https://imoti.news)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return "";
    const bill = (await res.json()) as ParliamentBill;
    const sponsors = (bill.imp_list ?? []).map((mp) => `${mp.A_ns_MPL_Name1 ?? ""} ${mp.A_ns_MPL_Name3 ?? ""}`.trim());
    const by = (bill.imp_list_min ?? []).length > 0 ? "Министерски съвет" : sponsors.length > 3 ? `${sponsors.slice(0, 3).join(", ")} и още ${sponsors.length - 3} депутати` : sponsors.join(", ");
    const committees = (bill.dist_list ?? [])
      .filter((c) => c.L_Act_DTL_value === "водеща")
      .map((c) => c.A_ns_CL_value)
      .filter(Boolean);
    return [by && `вносител: ${by}`, committees.length > 0 && `водеща комисия: ${committees.join(", ")}`, bill.L_Act_sign && `№ ${bill.L_Act_sign}`]
      .filter(Boolean)
      .join(" | ");
  } catch {
    return "";
  }
}

// Listing pages (type "scrape") also contain menus and ads. For these sites only
// links containing the given part are articles. A listing page gives at most
// MAX_LISTING_ITEMS of them (one site lists almost 600 links).
const MAX_LISTING_ITEMS = 40;
const ARTICLE_URL_PART: Record<string, string> = {
  "imoti.net": "/bg/novini/view/",
  "economic.bg": "/bg/a/view/",
  "profit.bg": "/article/",
  "imoti.com": "/blog/",
  "citybuild.bg": "/news/",
  // Builders chamber: news are /bg/<title>_p<number>.html (some menu pages look the same; the filter and Claude sort them).
  "ksb.bg": "_p",
  "property-forum.eu": "/news/",
  "business.dir.bg": "/ikonomika/",
  "blagoevgrad.bg": "/news/",
  "burgas.bg": "/bg/novini/",
  "varna.bg": "/bg/news/",
  "veliko-tarnovo.bg": "/bg/novini/",
  "lovech.bg": "/bg/novini/",
  "pazardzhik.bg": "/bg/novini/",
  "pleven.bg": "/bg/novini/",
  "haskovo.bg": "/bg/novini/",
  "shumen.bg": "/bg/novini/",
  "kardjali.bg": "id_news=",
  "flagman.bg": "/article/",
  "chernomore.bg": "/a/",
  "shum.bg": "/article/",
  "haskovo.net": "/news/",
  "haskovo24.bg": "/news/",
  "smolyannews.com": "/news/",
  "sliven.net": "/news/",
  "dobrichonline.com": "/novini/",
  "konkurent.bg": "/news/",
  "yambolnews.net": "/item/",
  // Regional administrations (26.12.2026).
  "gb.government.bg": "/novini-ot-regiona/",
  "lovech.government.bg": "currentNews-",
  "pk.government.bg": "currentNews-",
  "pleven-oblast.bg": "currentNews-",
  "regionsliven.com": "/news/",
};
const articleUrlPart = (sourceUrl: string) => {
  try {
    const host = new URL(sourceUrl).hostname.replace(/^www\./, "");
    return ARTICLE_URL_PART[host] ?? null;
  } catch {
    return null;
  }
};

const keywordHits = (text: string, design = false) => {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const word of design ? [...KEYWORDS, ...DESIGN_KEYWORDS] : KEYWORDS) {
    let at = lower.indexOf(word);
    while (at !== -1) {
      hits += 1;
      at = lower.indexOf(word, at + word.length);
    }
  }
  return hits;
};

const forcePrices = process.argv.includes("--prices");
const newsOnly = process.argv.includes("--news-only");
const onlySourceIds = process.argv.flatMap((arg, i, all) => (arg === "--source" && all[i + 1] ? [all[i + 1]] : []));

// One collection at a time: the hourly task and the morning task can meet.
const LOCK_FILE = path.join(process.cwd(), "drafts", "inbox", ".collect.lock");
// The first run over many new sources can take long; a lock older than this is a leftover.
const LOCK_STALE_MS = 2 * 60 * 60 * 1000;

function takeLock(): boolean {
  mkdirSync(path.dirname(LOCK_FILE), { recursive: true });
  if (existsSync(LOCK_FILE) && Date.now() - statSync(LOCK_FILE).mtimeMs < LOCK_STALE_MS) return false;
  writeFileSync(LOCK_FILE, String(process.pid), "utf8");
  return true;
}

function releaseLock() {
  try {
    unlinkSync(LOCK_FILE);
  } catch {}
}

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

// State Gazette: which issue and which acts are already read (local file, like the Telegram offset).
const DV_STATE_FILE = path.join(process.cwd(), "drafts", "inbox", ".dv-state.json");
const readDvState = (): DvState =>
  existsSync(DV_STATE_FILE) ? (JSON.parse(readFileSync(DV_STATE_FILE, "utf8")) as DvState) : EMPTY_DV_STATE;

async function collectNews() {
  const folder = path.join(process.cwd(), "drafts", "inbox", localDay(new Date()));
  mkdirSync(folder, { recursive: true });

  const sources = await prisma.source.findMany({
    where: { active: true, ...(onlySourceIds.length > 0 ? { id: { in: onlySourceIds } } : {}) },
    orderBy: { name: "asc" },
  });
  const titles = await recentTitles();
  let total = 0;

  for (const source of sources) {
    const count = { queued: 0, radar: 0, old: 0, similar: 0, failed: 0, filtered: 0 };
    const design = source.contentType === "lifestyle";
    const isDv = source.url.includes(DV_HOST);
    try {
      const onlyPart = articleUrlPart(source.url);
      const dv = isDv ? await fetchDvItems(readDvState()) : null;
      let dvRetry = false;
      const items: FeedItem[] = dv
        ? dv.items
        : source.type === "rss"
          ? await fetchRssItems(source.url, MAX_ITEMS_PER_SOURCE)
          : (await fetchListingLinks(source.url, 400))
              .filter((i) => !onlyPart || i.url.includes(onlyPart))
              .slice(0, MAX_LISTING_ITEMS);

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
          // State Gazette (26.12.2026): laws, plans and expropriations go to the queue with their
          // text; small municipal notices are one line each in dv-obyavleniya.txt for the morning
          // report. No age or similarity check: titles there repeat ("Решение № … за отчуждаване").
          if (isDv) {
            const act = item as DvItem;
            const verdict = dvVerdict(act);
            const date = act.publishedAt!.toLocaleDateString("bg-BG", { day: "numeric", month: "long", year: "numeric" });
            const title = act.title.length > 300 ? `${act.title.slice(0, 297)}…` : act.title;
            if (verdict === "skip") {
              count.filtered += 1;
              await mark({ status: "irrelevant", errorMessage: "Държавен вестник: извън темата" });
            } else if (verdict === "list") {
              appendFileSync(path.join(folder, "dv-obyavleniya.txt"), `${date} | ${act.institution} | ${title} | ${act.url}\n`, "utf8");
              count.radar += 1;
              await mark({ status: "signal", errorMessage: "Държавен вестник: обявление, в сутрешния отчет" });
            } else {
              writeFileSync(
                path.join(folder, `${id}.txt`),
                `source: ${source.name}\nurl: ${act.url}\ndate: ${date}\ntitle: ${title}\n\n${act.summary}\n\n${act.title}\n\n${act.text}\n`,
                "utf8"
              );
              appendFileSync(path.join(folder, "index.txt"), `${id} | ${source.name} | ${date} | ${title}\n`, "utf8");
              count.queued += 1;
              await mark({ status: "signal" });
            }
            continue;
          }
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
          // YouTube channels (decided 21.12.2026): full episodes go to video.txt for
          // the morning task, which has Gemini watch them (video-summary.ts) and
          // writes the summary as this item's original. Shorts are skipped.
          if (source.url.includes(YOUTUBE_FEED)) {
            if (item.url.includes("/shorts/")) {
              count.filtered += 1;
              await mark({ status: "irrelevant", errorMessage: "YouTube short" });
              continue;
            }
            const channel = new URL(source.url).searchParams.get("channel_id") ?? "";
            if (YOUTUBE_MIXED.has(channel) && !videoTitleOnTopic(item.title)) {
              count.filtered += 1;
              await mark({ status: "irrelevant", errorMessage: "Извън темата (заглавие на видео)" });
              continue;
            }
            const date = item.publishedAt ? item.publishedAt.toLocaleDateString("bg-BG", { day: "numeric", month: "long" }) : "";
            appendFileSync(path.join(folder, "video.txt"), `${id} | ${source.name} | ${date} | ${item.title} | ${item.url}\n`, "utf8");
            count.radar += 1;
            await mark({ status: "signal", errorMessage: "Видео: в сутрешния отчет" });
            continue;
          }
          if (source.url.includes(PARLIAMENT_FEED)) {
            if (!PARLIAMENT_TOPICS.test(item.title) || /интелектуалната собственост|индустриалната собственост/i.test(item.title)) {
              count.filtered += 1;
              await mark({ status: "irrelevant", errorMessage: "Извън темата (заглавие)" });
              continue;
            }
            const details = item.url.includes("/bills/") ? await parliamentBillDetails(item.url) : "";
            const date = item.publishedAt ? item.publishedAt.toLocaleDateString("bg-BG", { day: "numeric", month: "long" }) : "";
            appendFileSync(
              path.join(folder, "parlament.txt"),
              `${date} | ${item.title}${details ? ` | ${details}` : ""} | ${item.url}\n`,
              "utf8"
            );
            count.radar += 1;
            await mark({ status: "signal", errorMessage: "Народно събрание: в сутрешния отчет" });
            continue;
          }

          // Card and signal sources are never retold: title only, for the radar.
          if (source.mode !== "rewrite") {
            radarScan(folder, { source: source.name, title: item.title, url: item.url }, item.summary ?? "");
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

          // Some pages (the BNB's) give no title of their own, only "(untitled)": the feed's title is better.
          // Others give only the institution's name (Областна администрация Стара Загора).
          const pageTitle = /^\(?untitled\)?$/i.test(page.title?.trim() ?? "") || page.title?.trim() === source.name ? "" : page.title;
          const title = pageTitle || item.title.replace(/^\d{1,2}[.-]\d{1,2}[.-]\d{4}\s+/, "");
          // Notary radar (only for Ivaylo): every text read, before the topic filter.
          radarScan(folder, { source: source.name, title, url: item.url }, page.text);

          if (keywordHits(`${item.title} ${item.summary ?? ""} ${title}`, design) === 0 && keywordHits(page.text, design) < BODY_MIN_HITS) {
            count.filtered += 1;
            await mark({ status: "irrelevant", title, errorMessage: "Извън темата (филтър по думи)" });
            appendFileSync(path.join(folder, "filtered-out.txt"), `${source.name} | ${title} | ${item.url}\n`, "utf8");
            continue;
          }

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
          dvRetry = true;
          console.log(`  грешка, ще опитам пак следващия път: ${item.url} (${(error as Error).message.slice(0, 80)})`);
          await prisma.scrapedUrl.delete({ where: { id } }).catch(() => {});
        }
      }

      if (dv && !dvRetry) writeFileSync(DV_STATE_FILE, JSON.stringify(dv.next), "utf8");
      await prisma.source.update({ where: { id: source.id }, data: { lastCheckedAt: new Date() } });
      total += count.queued;
      console.log(
        `${source.name}: ${count.queued} за писане, ${count.filtered} извън темата, ${count.radar} само в радара, ${count.old} стари, ${count.similar} повторения, ${count.failed} неуспешни`
      );
    } catch (error) {
      console.log(`${source.name}: ИЗТОЧНИКЪТ НЕ СЕ ОТВОРИ (${(error as Error).message.slice(0, 100)})`);
    }
  }

  console.log(`\nНови за писане: ${total}. Папка: ${folder}`);
}

async function collectPrices() {
  // Each site on its own clock: one that failed (blocked, page changed) is
  // tried again on the next run instead of waiting a whole week.
  // Plovdiv sets the week: the other cities are collected in the same run.
  const latest = await prisma.marketPriceStat.groupBy({ by: ["source"], where: { city: "Пловдив" }, _max: { asOfDate: true } });
  const lastBySource = new Map(latest.map((row) => [row.source, row._max.asOfDate]));
  const due = PRICE_SOURCES.filter((source) => {
    const last = lastBySource.get(source);
    return forcePrices || !last || Date.now() - last.getTime() >= PRICE_INTERVAL_DAYS * DAY_MS;
  });
  if (due.length === 0) {
    console.log("Цени: и трите сайта са събрани тази седмица, още не е време.");
    return;
  }
  for (const result of await runPriceStatsScrape(due)) {
    console.log(`Цени ${result.source}: ${result.error ? `ГРЕШКА ${result.error}` : `${result.rowsSaved} реда`}`);
    if (!result.error && result.rowsSaved === 0) console.log(`  ВНИМАНИЕ: ${result.source} не върна нищо.`);
    if (!result.error) for (const cityError of result.cityErrors ?? []) console.log(`  без данни: ${cityError}`);
  }
  // alo.bg's monthly history goes with its weekly figures (decided 19.12.2026).
  if (due.includes("alo_bg")) {
    const history = await refreshAloHistory(PRICE_CITIES);
    console.log(`История alo.bg по месеци: ${history.saved} реда.`);
    for (const error of history.errors) console.log(`  без данни: ${error}`);
  }
}

async function main() {
  if (!takeLock()) {
    console.log("Друго събиране върви в момента (или е приключило току-що). Пропускам.");
    return;
  }
  let peak = 0;
  const sample = () => (peak = Math.max(peak, process.memoryUsage().rss));
  const timer = setInterval(sample, 500);
  const started = Date.now();

  try {
    await collectNews();
    if (!newsOnly) await collectPrices();
  } finally {
    releaseLock();
    sample();
    clearInterval(timer);
  }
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
