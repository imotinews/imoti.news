/**
 * НСИ: прессъобщенията за строителството и новите жилища, направо от института (решение на
 * Ивайло, 30.12.2026: „да разширим НСИ… ДАВАЙ“; дотогава ги взимахме от Investor.bg и Money.bg,
 * понякога с месец закъснение). Три теми:
 *   razreshitelni  разрешителни за строеж и започнати сгради, на тримесечие (около 3-то число на
 *                  февруари, май, август, ноември), с таблица по области;
 *   vavedeni       завършени (въведени в експлоатация) жилища, на тримесечие (около 6–12-о число
 *                  на същите месеци);
 *   produkciya     индекс на строителната продукция, всеки месец (около 10-о число).
 * Цените и броят продажби на жилища излизат заедно и са в scripts/nsi-hpi.ts.
 *
 *   npx.cmd tsx --env-file=.env scripts/nsi.ts                   проверка; ново прессъобщение -> оригинал в drafts/inbox
 *   npx.cmd tsx --env-file=.env scripts/nsi.ts --dry             само показва последните, нищо не записва
 *   npx.cmd tsx --env-file=.env scripts/nsi.ts --dry --text      показва и целия оригинал
 *   npx.cmd tsx --env-file=.env scripts/nsi.ts --seen            отбелязва последните като видени, без новина
 *   npx.cmd tsx --env-file=.env scripts/nsi.ts --original <тема> прави оригинала и за вече видяно
 *
 * Най-много 6 страници на пускане, с пауза между тях. При отказ (403/429) спира.
 * Промяната за Пловдив спрямо година по-рано НСИ не я пише: смята я скриптът от същото
 * прессъобщение отпреди година и я дава само ако по същия начин сметнатото число за страната
 * съвпада с онова, което пише НСИ (иначе данните са преработени и сравнението не е вярно).
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ScrapeStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { clean, pageOf, parseRelease, type Parsed } from "./lib/nsi-release";

const SOURCE_NAME = "НСИ";
const BASE = "https://www.nsi.bg";
const MAX_AGE_DAYS = 21;
const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
const pause = () => new Promise((r) => setTimeout(r, 2000));

type Topic = { key: string; page: string; title: RegExp; name: string; quarterly: boolean };
const TOPICS: Topic[] = [
  { key: "razreshitelni", page: `${BASE}/statistical-data/414`, title: /^Издадени разрешителни за строеж и започнато строителство/, name: "Разрешителни за строеж и започнати сгради", quarterly: true },
  { key: "vavedeni", page: `${BASE}/statistical-data/245`, title: /^Краткосрочна статистика на жилищните сгради - .*тримесечие/, name: "Завършени жилища", quarterly: true },
  { key: "produkciya", page: `${BASE}/statistical-data/339`, title: /^Индекси на строителната продукция - /, name: "Строителна продукция", quarterly: false },
];

class Refused extends Error {}

async function get(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (imoti.news)" }, signal: AbortSignal.timeout(30000) });
  if (res.status === 403 || res.status === 429) throw new Refused(`${url}: ${res.status} (спирам, не опитвам пак днес)`);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

type Release = { url: string; title: string; period: string };

/** The topic's releases, newest first, as its page lists them. */
function releases(html: string, topic: Topic): Release[] {
  const seen = new Map<string, Release>();
  const anchors = pageOf(html).querySelectorAll<HTMLAnchorElement>('a[href*="/press-release/"]');
  for (const a of anchors) {
    const title = clean(a.textContent);
    // "… - III тримесечие 2026 година" / "… - октомври 2026 година"
    const m = title.match(/ - ((?:IV|III|II|I) тримесечие|[а-я]+) (?:на )?(\d{4})/);
    if (!m || !topic.title.test(title)) continue;
    const url = new URL(a.getAttribute("href")!, BASE).toString();
    if (!seen.has(url)) seen.set(url, { url, title, period: `${m[1]} ${m[2]}` });
  }
  return [...seen.values()];
}

const count = (s: string | undefined) => {
  const v = Number((s ?? "").replace(/[\s\u00a0]/g, ""));
  return s && Number.isFinite(v) ? v : null;
};
const pct = (now: number, before: number) => Math.round((now / before - 1) * 1000) / 10;
const show = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${String(Math.abs(v)).replace(".", ",")}%`;

type Pair = { label: string; now: number; before: number };

/** Row of a district (or the country) in a permits table: buildings, homes, floor area. */
function districtRow(table: string[][] | undefined, name: string) {
  const row = table?.find((r) => r[0] === name);
  const [buildings, homes, area] = [count(row?.[1]), count(row?.[2]), count(row?.[3])];
  return buildings !== null && homes !== null && area !== null ? { buildings, homes, area } : null;
}

/** "Пловдив - 202 сгради с 480 жилища" and the country's totals from the text on completed homes. */
function completed(text: string) {
  const num = "(\\d[\\d \\u00a0]*)";
  const country = text.match(new RegExp(`е ${num}, а новопостроените жилища в тях са ${num}`));
  const plovdiv = text.match(new RegExp(`Пловдив - ${num} сгради с(?:ъс)? ${num} жилища`));
  const pair = (m: RegExpMatchArray | null) => {
    const [buildings, homes] = [count(m?.[1]), count(m?.[2])];
    return buildings !== null && homes !== null ? { buildings, homes } : null;
  };
  return { country: pair(country), plovdiv: pair(plovdiv) };
}

const pairLine = (p: Pair) =>
  `${p.label}: ${p.now} (година по-рано ${p.before}), промяна ${show(pct(p.now, p.before))}`;

/** Plovdiv against a year earlier, calculated here; empty when it can't be done safely. */
function yearOnYear(topic: Topic, now: Parsed, before: Parsed): string[] {
  const out: string[] = [];
  if (topic.key === "razreshitelni") {
    const said = [...now.text.matchAll(/В сравнение с [^.]*? на \d{4} г\.? ([^\n]*)/g)].map((m) => m[1]);
    ["Издадени разрешителни", "Започнато строителство"].forEach((label, i) => {
      const [c1, c0] = [districtRow(now.tables[i], "Общо за страната"), districtRow(before.tables[i], "Общо за страната")];
      const [p1, p0] = [districtRow(now.tables[i], "Пловдив"), districtRow(before.tables[i], "Пловдив")];
      if (!c1 || !c0 || !p1 || !p0) return;
      // NSI's own figures for the country must appear in its sentence on the year.
      const agrees = [pct(c1.buildings, c0.buildings), pct(c1.homes, c0.homes)].every((v) =>
        said[i]?.includes(`${Math.abs(v).toFixed(1)}%`),
      );
      if (!agrees) {
        out.push(`${label}: сравнението за Пловдив не е дадено, защото числата за страната отпреди година са преработени.`);
        return;
      }
      out.push(
        pairLine({ label: `${label}, област Пловдив, жилищни сгради`, now: p1.buildings, before: p0.buildings }),
        pairLine({ label: `${label}, област Пловдив, жилища в тях`, now: p1.homes, before: p0.homes }),
        pairLine({ label: `${label}, област Пловдив, разгъната застроена площ в кв. м`, now: p1.area, before: p0.area }),
      );
    });
  } else {
    const [a, b] = [completed(now.text), completed(before.text)];
    if (a.country && b.country) {
      out.push(
        pairLine({ label: "Страната, завършени жилищни сгради", now: a.country.buildings, before: b.country.buildings }),
        pairLine({ label: "Страната, завършени жилища", now: a.country.homes, before: b.country.homes }),
      );
    }
    if (a.plovdiv && b.plovdiv) {
      out.push(
        pairLine({ label: "Област Пловдив, завършени жилищни сгради", now: a.plovdiv.buildings, before: b.plovdiv.buildings }),
        pairLine({ label: "Област Пловдив, завършени жилища", now: a.plovdiv.homes, before: b.plovdiv.homes }),
      );
    } else {
      out.push("Област Пловдив не е назована в едно от двете прессъобщения (НСИ пише само първите три области).");
    }
  }
  return out;
}

function tableLines(topic: Topic, tables: string[][][]) {
  if (topic.key === "razreshitelni") {
    return ["Издадени разрешителни за строеж", "Започнато строителство"].flatMap((label, i) => [
      "",
      `${label}, по области (област | жилищни сгради | жилища в тях | разгъната застроена площ, кв. м):`,
      ...(tables[i] ?? []).filter((r) => count(r[1]) !== null).map((r) => r.slice(0, 4).join(" | ")),
    ]);
  }
  return tables.flatMap((t) => ["", ...t.map((r) => r.join(" | "))]);
}

async function build(topic: Topic, all: Release[]) {
  const release = all[0];
  await pause();
  const now = parseRelease(await get(release.url), release.title);
  const lines = [now.text];
  const [part, year] = [release.period.slice(0, -5), Number(release.period.slice(-4))];
  const earlier = topic.quarterly ? all.find((r) => r.period === `${part} ${year - 1}`) : undefined;
  if (earlier) {
    await pause();
    const before = parseRelease(await get(earlier.url), earlier.title);
    lines.push(
      "",
      "--- Сметнато от imoti.news по двете прессъобщения на НСИ (в новината: „по изчисления на imoti.news по данни на НСИ“) ---",
      ...yearOnYear(topic, now, before),
      `Прессъобщението отпреди година: ${earlier.url}`,
    );
  }
  lines.push(...tableLines(topic, now.tables));
  return { release, date: now.date, body: lines.join("\n") };
}

async function ensureSource() {
  const found = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only the NSI scripts fill it.
  return (
    found ??
    prisma.source.create({ data: { name: SOURCE_NAME, url: `${BASE}/`, type: "scrape", mode: "rewrite", active: false, primary: true } })
  );
}

async function check(topic: Topic, flags: { dry: boolean; text: boolean; seen: boolean; original: string | undefined }) {
  const all = releases(await get(topic.page), topic);
  if (all.length === 0) throw new Error(`Не намирам прессъобщения на ${topic.page}: страницата може да е сменена.`);
  const release = all[0];
  const force = flags.original === topic.key;
  const known = await prisma.scrapedUrl.findUnique({ where: { url: release.url } });
  if (flags.dry) {
    console.log(`${topic.name}: последно ${release.period}${known ? " (видяно)" : " (НОВО)"}`);
    if (flags.text) console.log(`\n${(await build(topic, all)).body}\n`);
    return;
  }
  if (known && !force) {
    console.log(`${topic.name}: ${release.period} вече е видяно. Нищо ново.`);
    return;
  }
  const source = await ensureSource();
  const save = (status: ScrapeStatus) =>
    prisma.scrapedUrl.create({ data: { url: release.url, status, sourceId: source.id, title: `${release.title} (НСИ)` } });
  if (flags.seen) {
    await save("too_old");
    console.log(`${topic.name}: ${release.period} е отбелязано като видяно (без новина).`);
    return;
  }
  // Read in full first, so that a changed page leaves nothing half-recorded.
  const { date, body } = await build(topic, all);
  if (!force && Date.now() - date.getTime() > MAX_AGE_DAYS * 24 * 60 * 60 * 1000) {
    await save("too_old");
    console.log(`${topic.name}: ${release.period} е от ${localDay(date)}, твърде старо за новина. Отбелязано като видяно.`);
    return;
  }
  const scraped = known ?? (await save("signal"));
  const today = localDay(new Date());
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  const head = [`source: ${SOURCE_NAME}`, `url: ${release.url}`, `date: ${localDay(date)}`, `title: ${release.title}`, "", ""];
  writeFileSync(path.join(folder, `${scraped.id}.txt`), `${head.join("\n")}${body}\n`, "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${scraped.id} | ${SOURCE_NAME} | ${release.period} | ${release.title}\n`, "utf8");
  console.log(`НОВО ОТ НСИ: ${topic.name}, ${release.period}`);
  console.log(`ОРИГИНАЛ ЗА НОВИНА: drafts/inbox/${today}/${scraped.id}.txt (inbox: ${scraped.id})`);
}

async function main() {
  const args = process.argv.slice(2);
  const original = args.includes("--original") ? args[args.indexOf("--original") + 1] : undefined;
  if (args.includes("--original") && !TOPICS.some((t) => t.key === original)) {
    throw new Error(`След --original напиши тема: ${TOPICS.map((t) => t.key).join(", ")}`);
  }
  const flags = { dry: args.includes("--dry"), text: args.includes("--text"), seen: args.includes("--seen"), original };
  for (const topic of TOPICS.filter((t) => !original || t.key === original)) {
    try {
      await check(topic, flags);
    } catch (e) {
      // One changed page does not stop the other topics; a refusal stops everything.
      if (e instanceof Refused) throw e;
      console.error(`${topic.name}: грешка: ${e instanceof Error ? e.message : e}`);
      process.exitCode = 1;
    }
    await pause();
  }
}

main()
  .catch((e) => {
    console.error("Грешка:", e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
