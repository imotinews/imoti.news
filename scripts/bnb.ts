/**
 * БНБ, месечните данни за кредитите (решение на Ивайло, 25.12.2026: „давай, започни с БНБ“).
 * Две прессъобщения излизат в един и същи ден, около 26-о число за предходния месец:
 *   „Лихвена статистика“ (лихвата и ГПР по новите жилищни кредити, обемът им) и
 *   „Парични, кредитни и депозитни показатели“ (всички жилищни кредити и ръстът им за година).
 * Когато излезе нов месец и в двете, скриптът прави оригинал за новина (първоизточник).
 *
 *   npx tsx --env-file=.env scripts/bnb.ts            проверка; нов месец -> оригинал в drafts/inbox
 *   npx tsx --env-file=.env scripts/bnb.ts --dry      само показва кой месец е последен
 *   npx tsx --env-file=.env scripts/bnb.ts --original прави оригинала и за вече видян месец (проба)
 *   npx tsx --env-file=.env scripts/bnb.ts --seen     отбелязва последния месец като видян, без новина
 *
 * Условията на БНБ (Права за ползване): данните може да се разпространяват и възпроизвеждат,
 * ако се посочи източникът и материалът не се променя или изопачава.
 * Само две страници и два PDF файла, с пауза между тях. При отказ (403/429) спира.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const SOURCE_NAME = "БНБ";
const BASE = "https://www.bnb.bg";
const PAGES = {
  rates: `${BASE}/AboutUs/PressOffice/POStatisticalPressReleases/POPRSInterestRate/index.htm`,
  money: `${BASE}/AboutUs/PressOffice/POStatisticalPressReleases/POPRSMonetarySurvey/index.htm`,
};
const PDF_RE = {
  rates: /\/bnbweb\/groups\/public\/documents\/bnb_download\/(\d{6})_s_irs_press_a1_bg\.pdf/,
  money: /\/bnbweb\/groups\/public\/documents\/bnb_download\/(\d{6})_s_ms_press_a1_bg\.pdf/,
};
const MONTHS = ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"];
const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(4, 6)) - 1]} ${ym.slice(0, 4)} г.`;
const pause = () => new Promise((r) => setTimeout(r, 2000));

async function get(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (imoti.news)" } });
  if (!res.ok) throw new Error(`${url}: ${res.status} (спирам, не опитвам пак днес)`);
  return res;
}

/** The newest report on a release page: its month (YYYYMM) and PDF address. */
async function latest(kind: keyof typeof PAGES) {
  const html = await (await get(PAGES[kind])).text();
  const m = html.match(PDF_RE[kind]);
  if (!m) throw new Error(`Не намирам PDF на ${PAGES[kind]}: страницата може да е сменена.`);
  return { month: m[1], pdf: `${BASE}${m[0]}` };
}

/** The press release text, without the chart axis numbers. */
async function pdfText(url: string) {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const bytes = new Uint8Array(await (await get(url)).arrayBuffer());
  const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: true });
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^[\d.,%\s/-]+$/.test(l) && !/^(\d{2}\/\d{2}\s*)+$/.test(l))
    .join("\n");
}

async function ensureSource() {
  const found = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only this script fills it.
  return (
    found ??
    prisma.source.create({
      data: { name: SOURCE_NAME, url: `${BASE}/`, type: "scrape", mode: "rewrite", active: false, primary: true },
    })
  );
}

async function writeOriginal(month: string, ratesPdf: string, moneyPdf: string) {
  const source = await ensureSource();
  const title = `Лихвена статистика и кредити, ${monthLabel(month)} (БНБ)`;
  const scraped =
    (await prisma.scrapedUrl.findUnique({ where: { url: ratesPdf } })) ??
    (await prisma.scrapedUrl.create({ data: { url: ratesPdf, status: "signal", sourceId: source.id, title } }));
  const rates = await pdfText(ratesPdf);
  await pause();
  const money = await pdfText(moneyPdf);
  const today = localDay(new Date());
  const lines = [
    `source: ${SOURCE_NAME}`,
    `url: ${PAGES.rates}`,
    `date: ${today}`,
    `title: ${title}`,
    "",
    `=== БНБ, „Лихвена статистика“, ${monthLabel(month)} (${ratesPdf})`,
    rates,
    "",
    `=== БНБ, „Парични, кредитни и депозитни показатели“, ${monthLabel(month)} (${moneyPdf})`,
    money,
    "",
  ];
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, `${scraped.id}.txt`), lines.join("\n"), "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${scraped.id} | ${SOURCE_NAME} | ${month} | ${title}\n`, "utf8");
  console.log(`ОРИГИНАЛ ЗА НОВИНА: drafts/inbox/${today}/${scraped.id}.txt (inbox: ${scraped.id})`);
}

async function main() {
  const rates = await latest("rates");
  await pause();
  const money = await latest("money");
  console.log(`БНБ: лихвена статистика ${monthLabel(rates.month)}, парични показатели ${monthLabel(money.month)}`);
  if (rates.month !== money.month) {
    console.log("Двата отчета са за различни месеци: чакам и другия (обикновено излизат в един ден).");
    return;
  }
  if (process.argv.includes("--dry")) return;
  const seen = await prisma.scrapedUrl.findUnique({ where: { url: rates.pdf } });
  if (seen && !process.argv.includes("--original")) {
    console.log(`Месецът ${monthLabel(rates.month)} вече е видян. Нищо ново.`);
    return;
  }
  if (process.argv.includes("--seen")) {
    const source = await ensureSource();
    await prisma.scrapedUrl.create({
      data: { url: rates.pdf, status: "too_old", sourceId: source.id, title: `Лихвена статистика и кредити, ${monthLabel(rates.month)} (БНБ)` },
    });
    console.log(`Месецът ${monthLabel(rates.month)} е отбелязан като видян (без новина).`);
    return;
  }
  console.log(`НОВ МЕСЕЦ ${monthLabel(rates.month)}.`);
  await pause();
  await writeOriginal(rates.month, rates.pdf, money.pdf);
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
