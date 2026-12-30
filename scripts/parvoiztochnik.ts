/**
 * Новина направо от институцията (правило на Ивайло, 30.12.2026): когато медия цитира НСИ, ЕЦБ,
 * Евростат или Държавен вестник, медията е само сигнал. Този скрипт отваря страницата на самата институция
 * и я записва като оригинал за новина, със същия вид като събраните текстове.
 *
 *   npx.cmd tsx --env-file=.env scripts/parvoiztochnik.ts <адрес>        оригинал в drafts/inbox + номер за inbox:
 *   npx.cmd tsx --env-file=.env scripts/parvoiztochnik.ts <адрес> --dry  само показва текста, нищо не записва
 *   npx.cmd tsx --env-file=.env scripts/parvoiztochnik.ts --dv <думи>    търси акт сред прочетените броеве на ДВ
 *
 * Приема само официалните сайтове по-долу. БНБ не е тук: bnb.bg отказва скриптове и не го заобикаляме.
 * При отказ (403/429) спира.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { parseDvMaterial } from "../src/lib/scraper/dv";
import { extractArticleText } from "../src/lib/scraper/extract";
import { fetchWithTimeout, readHtml } from "../src/lib/scraper/fetch-with-timeout";
import { clean, pageOf, parseRelease } from "./lib/nsi-release";

type Page = { title: string; date: Date | null; text: string };
type Institution = { source: string; accepts: string; allowed: (u: URL) => boolean; read: (url: string) => Promise<Page | null> };

const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });

async function html(url: string) {
  const res = await fetchWithTimeout(url, { headers: { "User-Agent": "imoti.news scraper (+https://imoti.news)" } });
  if (!res.ok) throw new Error(`${url}: ${res.status}${res.status === 403 || res.status === 429 ? " (спирам, не опитвам пак днес)" : ""}`);
  return readHtml(res);
}

const INSTITUTIONS: Record<string, Institution> = {
  "nsi.bg": {
    source: "НСИ",
    accepts: "прессъобщение: https://www.nsi.bg/press-release/…",
    allowed: (u) => u.pathname.startsWith("/press-release/"),
    async read(url) {
      const page = await html(url);
      const title = clean(pageOf(page).querySelector("h1")?.textContent);
      if (!title) return null;
      const release = parseRelease(page, title);
      const tables = release.tables.flatMap((t) => ["", ...t.map((r) => r.join(" | "))]);
      return { title, date: release.date, text: [release.text, ...tables].join("\n") };
    },
  },
  "ecb.europa.eu": {
    source: "ЕЦБ — прессъобщения",
    accepts: "страница на ЕЦБ: https://www.ecb.europa.eu/…",
    allowed: () => true,
    async read(url) {
      const page = await extractArticleText(url);
      return page && { title: page.title, date: page.publishedAt, text: page.text };
    },
  },
  // Housing figures come from scripts/eurostat.ts; this is for its other pages.
  "ec.europa.eu": {
    source: "Евростат",
    accepts: "съобщение на Евростат: https://ec.europa.eu/eurostat/web/products-…",
    allowed: (u) => /^\/eurostat\/(en\/|bg\/)?web\/products-/.test(u.pathname),
    async read(url) {
      const page = await extractArticleText(url);
      return page && { title: page.title, date: page.publishedAt, text: page.text };
    },
  },
  "dv.parliament.bg": {
    source: "Държавен вестник",
    accepts: "акт: https://dv.parliament.bg/DVWeb/showMaterialDV.jsp?idMat=…",
    allowed: (u) => u.pathname.endsWith("/showMaterialDV.jsp") && /^\d+$/.test(u.searchParams.get("idMat") ?? ""),
    async read(url) {
      const act = parseDvMaterial(await html(url), url);
      if (!act) return null;
      // Pages of an issue sometimes open before the issue is out: not ours to use yet.
      if (act.publishedAt!.getTime() > Date.now()) throw new Error("Броят още не е излязъл: не го ползваме преди датата му.");
      return { title: act.title, date: act.publishedAt, text: `${act.summary}\n\n${act.text}` };
    },
  },
};

async function searchDv(words: string[]) {
  if (words.length === 0) throw new Error("След --dv напиши думи от заглавието на акта.");
  const rows = await prisma.scrapedUrl.findMany({
    where: { source: { name: "Държавен вестник" }, AND: words.map((w) => ({ title: { contains: w, mode: "insensitive" as const } })) },
    orderBy: { createdAt: "desc" },
    take: 15,
  });
  if (rows.length === 0) console.log("Няма такъв акт сред прочетените броеве (четем ги от 26.12.2026).");
  for (const r of rows) console.log(`${localDay(r.createdAt)} | ${r.status} | ${(r.title ?? "").slice(0, 160)}\n    ${r.url}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--dv") return searchDv(args.slice(1));
  const address = args.find((a) => !a.startsWith("--"));
  if (!address) throw new Error("Напиши адреса на страницата на институцията.");
  const parsed = new URL(address);
  parsed.hash = "";
  const institution = INSTITUTIONS[parsed.hostname.replace(/^www\./, "")];
  if (!institution || parsed.protocol !== "https:" || !institution.allowed(parsed)) {
    throw new Error(`Не е страница, от която пишем. Приемам:\n${Object.values(INSTITUTIONS).map((i) => `  ${i.accepts}`).join("\n")}`);
  }
  const url = parsed.toString();
  const known = await prisma.scrapedUrl.findUnique({ where: { url } });
  if (known?.status === "created") {
    console.log(`Вече има новина от тази страница: ${known.title}${known.articleId ? ` (https://imoti.news/admin/articles/${known.articleId})` : ""}`);
    return;
  }
  const page = await institution.read(url);
  if (!page || page.text.length < 200) throw new Error("Страницата не даде текст.");
  if (args.includes("--dry")) {
    console.log(`${institution.source} | ${page.date ? localDay(page.date) : "без дата"} | ${page.title}\n\n${page.text}`);
    return;
  }
  const source = await prisma.source.findFirst({ where: { name: institution.source } });
  if (!source?.primary) throw new Error(`Източникът „${institution.source}“ липсва или не е отбелязан като първоизточник.`);
  const row = known
    ? await prisma.scrapedUrl.update({ where: { id: known.id }, data: { status: "signal", errorMessage: null } })
    : await prisma.scrapedUrl.create({ data: { url, status: "signal", sourceId: source.id, title: page.title.slice(0, 300) } });
  const today = localDay(new Date());
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  const date = page.date ? localDay(page.date) : "";
  writeFileSync(path.join(folder, `${row.id}.txt`), `source: ${source.name}\nurl: ${url}\ndate: ${date}\ntitle: ${page.title}\n\n${page.text}\n`, "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${row.id} | ${source.name} | ${date} | ${page.title}\n`, "utf8");
  console.log(`ОРИГИНАЛ ЗА НОВИНА: drafts/inbox/${today}/${row.id}.txt (inbox: ${row.id})`);
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
