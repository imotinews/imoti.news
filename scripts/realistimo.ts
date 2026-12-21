// Realistimo's monthly neighbourhood figures for Plovdiv (decided 22.12.2026).
//
//   npx.cmd tsx --env-file=.env scripts/realistimo.ts check
//     Asks Realistimo's public MCP server (free, made for AI assistants) for the
//     latest monthly index. A new edition: saves its figures, writes the original
//     for the story into drafts/inbox/<day>/, prints НОВ ИНДЕКС. About ten
//     requests a month. Their figures are CC BY 4.0: always named and linked.
//   npx.cmd tsx --env-file=.env scripts/realistimo.ts link <YYYY-MM> <article id>
//     Ties the month's figures to its story. The home page boxes show the newest
//     figures whose story is PUBLISHED, so they change when the owner publishes.
//   npx.cmd tsx --env-file=.env scripts/realistimo.ts list
//   ... check --dry   everything except saving: prints the figures it would save.
//
// It never writes to the site by itself and never publishes.

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import type { RealistimoData } from "../src/lib/realistimo-data";

const ENDPOINT = "https://realistimo.com/mcp";
const SOURCE_NAME = "Реалистимо";
// The big neighbourhoods of slide Б (rent and yield).
const HOODS = ["Център", "Каменица 1", "Кършияка", "Христо Смирненски", "Кючук Париж", "Южен"];
// Neighbourhoods asked for slide А (the dearest ten by median). Only through the
// MCP: their web pages block scripts (Cloudflare) and we do not get around that.
const HOODS_A = [
  ...HOODS,
  "Мараша", "Каменица 2", "Младежки хълм", "Отдих и култура", "Съдийски", "Захарна фабрика",
  "Изгрев", "Гагарин", "Въстанически", "Беломорски", "Остромила", "Прослав", "Тракия-парк Лаута",
];
// Their limit is 30 requests a minute; keep well under it.
const pause = () => new Promise((r) => setTimeout(r, 2500));

const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
const round1 = (v: number) => Math.round(v * 10) / 10;

// ---- a minimal MCP client (streamable HTTP, JSON or SSE answers) ----
let sessionId: string | null = null;
let nextId = 1;

async function rpc(method: string, params: unknown, notify = false): Promise<unknown> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "user-agent": "imoti.news (+https://imoti.news)",
  };
  if (sessionId) headers["mcp-session-id"] = sessionId;
  const body = notify ? { jsonrpc: "2.0", method, params } : { jsonrpc: "2.0", id: nextId++, method, params };
  const res = await fetch(ENDPOINT, { method: "POST", headers, body: JSON.stringify(body) });
  sessionId = res.headers.get("mcp-session-id") ?? sessionId;
  if (notify) return null;
  if (!res.ok) throw new Error(`Реалистимо MCP: ${res.status} ${await res.text()}`);
  const text = await res.text();
  const json = (res.headers.get("content-type") ?? "").includes("text/event-stream")
    ? text
        .split("\n")
        .filter((l) => l.startsWith("data:"))
        .map((l) => JSON.parse(l.slice(5)))
        .find((m) => m.id !== undefined)
    : JSON.parse(text);
  if (json?.error) throw new Error(`Реалистимо MCP: ${JSON.stringify(json.error)}`);
  return json?.result;
}

async function connect() {
  await rpc("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "imoti.news", version: "1.0" },
  });
  await rpc("notifications/initialized", {}, true);
}

type ToolResult = { content?: { type: string; text?: string }[]; structuredContent?: unknown; isError?: boolean };
async function tool<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const r = (await rpc("tools/call", { name, arguments: args })) as ToolResult;
  if (r.isError) throw new Error(`${name}: ${r.content?.map((c) => c.text).join(" ")}`);
  if (r.structuredContent) return r.structuredContent as T;
  const text = r.content?.find((c) => c.type === "text")?.text;
  if (!text) throw new Error(`${name}: празен отговор`);
  return JSON.parse(text) as T;
}

type IndexAnswer = {
  url: string;
  period: string;
  cities: { name: string; avgEurPerM2: number; monthOnMonthPercent: number | null; listingsSampled: number }[];
  risingNeighbourhoods: { name: string; city: string; avgEurPerM2: number; monthOnMonthPercent: number }[];
  fallingNeighbourhoods: { name: string; city: string; avgEurPerM2: number; monthOnMonthPercent: number }[];
};
type StatsAnswer = {
  url: string;
  available: boolean;
  place: { kind: string; name: string };
  listingsInSample: number | null;
  askingPricePerM2Eur: { p50: number } | null;
  priceCutSharePercent: number | null;
  rentalYield: { grossPercent: number; paybackYears: number; rentPerM2Eur: number } | null;
  registry: { period: string; sales: number; mortgages: number } | null;
};

async function check(dry = false) {
  await connect();
  const index = await tool<IndexAnswer>("realistimo_market_index", {});
  const month = index.period;
  const existing = await prisma.realistimoSnapshot.findUnique({ where: { month } });
  if (existing && !dry) {
    console.log(
      existing.articleId
        ? `Няма нов индекс (последен: ${month}).`
        : `ЧАКА НОВИНА за индекса ${month}: числата са записани, новината още не е свързана (виж drafts/inbox/*/realistimo-${month}.txt).`
    );
    return;
  }
  const plovdiv = index.cities.find((c) => c.name === "Пловдив");
  if (!plovdiv) throw new Error("в индекса няма Пловдив");

  await pause();
  const city = await tool<StatsAnswer>("realistimo_market_stats", { location: "Пловдив" });
  const asked: { name: string; answer: StatsAnswer }[] = [];
  for (const name of HOODS_A) {
    await pause();
    const answer = await tool<StatsAnswer>("realistimo_market_stats", { location: `${name}, Пловдив` });
    // Skip a name that fell back to the whole city or has too few listings (under 30).
    if (answer.available && answer.place.kind === "neighbourhood" && answer.askingPricePerM2Eur && answer.rentalYield) {
      asked.push({ name, answer });
    }
  }
  const statsHoods = asked.filter((h) => HOODS.includes(h.name));
  if (!city.askingPricePerM2Eur || !city.rentalYield || statsHoods.length < 4 || asked.length < 8) {
    throw new Error("непълни данни от статистиката");
  }

  // Slide А: the dearest ten by median; the change on the month is our own sum
  // against last month's median, when last month was measured the same way.
  const previous = await prisma.realistimoSnapshot.findFirst({ where: { month: { lt: month } }, orderBy: { month: "desc" } });
  const prev = previous?.data as unknown as RealistimoData | undefined;
  const prevMedian = new Map(prev?.index.measure === "median" ? prev.index.hoods.map((h) => [h.name, h.avg]) : []);
  for (const h of prev?.stats.hoods ?? []) if (!prevMedian.has(h.name)) prevMedian.set(h.name, h.median);
  const hoodsA = asked
    .map(({ name, answer }) => {
      const median = Math.round(answer.askingPricePerM2Eur!.p50);
      const before = prevMedian.get(name);
      return { name, avg: median, change: before ? round1(((median - before) / before) * 100) : null };
    })
    .sort((x, y) => y.avg - x.avg)
    .slice(0, 10);

  const today = localDay(new Date());
  const data: RealistimoData = {
    index: {
      month,
      url: index.url.split("?")[0],
      city: { avg: plovdiv.avgEurPerM2, change: round1(plovdiv.monthOnMonthPercent ?? 0) },
      measure: "median",
      hoods: hoodsA,
    },
    stats: {
      asOf: today,
      url: city.url.split("?")[0],
      city: {
        median: Math.round(city.askingPricePerM2Eur.p50),
        rent: round1(city.rentalYield.rentPerM2Eur),
        yieldPct: round1(city.rentalYield.grossPercent),
      },
      hoods: statsHoods.map(({ name, answer }) => ({
        name,
        median: Math.round(answer.askingPricePerM2Eur!.p50),
        rent: round1(answer.rentalYield!.rentPerM2Eur),
        yieldPct: round1(answer.rentalYield!.grossPercent),
      })),
    },
  };
  if (dry) {
    console.log(JSON.stringify(data, null, 1));
    return;
  }
  await prisma.realistimoSnapshot.create({ data: { month, data } });

  // The original for the story, like every other collected text.
  let source = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only this script fills it.
  source ??= await prisma.source.create({
    data: { name: SOURCE_NAME, url: "https://realistimo.com/", type: "scrape", mode: "rewrite", active: false },
  });
  const title = `Индекс Realistimo — ${month}`;
  const url = data.index.url;
  const scraped =
    (await prisma.scrapedUrl.findUnique({ where: { url } })) ??
    (await prisma.scrapedUrl.create({ data: { url, status: "signal", sourceId: source.id, title } }));

  const n = (v: number) => String(v).replace(".", ",");
  const lines = [
    `source: ${SOURCE_NAME}`,
    `url: ${url}`,
    `date: ${month}`,
    `title: ${title}`,
    "",
    `Индекс Realistimo за ${month}: средни офертни цени на апартаменти, €/м², и промяна спрямо предходния месец. Офертни цени от обявите, не цени по сделки.`,
    ...index.cities.map((c) => `${c.name}: ${c.avgEurPerM2} €/м², ${n(round1(c.monthOnMonthPercent ?? 0))}% за месец.`),
    "Квартали в Пловдив, медиана на офертните цени, €/м² (статистика на Реалистимо; промяната е спрямо миналия месец, сметната от imoti.news):",
    ...hoodsA.map((h) => `${h.name}: ${h.avg} €/м²${h.change === null ? "" : `, ${n(h.change)}% за месец`}.`),
    "Най-голямо поскъпване за месец (всички градове в индекса):",
    ...index.risingNeighbourhoods.map((h) => `${h.name}, ${h.city}: ${h.avgEurPerM2} €/м², +${n(round1(h.monthOnMonthPercent))}%.`),
    "Най-голямо поевтиняване за месец:",
    ...index.fallingNeighbourhoods.map((h) => `${h.name}, ${h.city}: ${h.avgEurPerM2} €/м², ${n(round1(h.monthOnMonthPercent))}%.`),
    "",
    `--- Статистика на цените, Реалистимо, към ${today}, ${data.stats.url} ---`,
    "Медиана (P50) на офертните цени; наем и брутна доходност от наем.",
    `Пловдив: ${city.listingsInSample} обяви; медиана ${data.stats.city.median} €/м²; наем ${n(data.stats.city.rent)} €/м² на месец; доходност ${n(data.stats.city.yieldPct)}%; изплащане ${n(city.rentalYield.paybackYears)} години; ${n(city.priceCutSharePercent ?? 0)}% с намалена цена.`,
    ...asked.map(
      ({ name, answer }) =>
        `${name}: ${answer.listingsInSample} обяви; медиана ${Math.round(answer.askingPricePerM2Eur!.p50)} €/м²; наем ${n(round1(answer.rentalYield!.rentPerM2Eur))} €/м²; доходност ${n(round1(answer.rentalYield!.grossPercent))}%; изплащане ${n(answer.rentalYield!.paybackYears)} години; ${n(answer.priceCutSharePercent ?? 0)}% с намалена цена.`
    ),
    city.registry ? `Агенция по вписванията, Пловдив, ${city.registry.period}: ${city.registry.sales} продажби, ${city.registry.mortgages} ипотеки.` : "",
    "",
  ];
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${scraped.id}.txt`);
  writeFileSync(file, lines.join("\n"), "utf8");
  writeFileSync(path.join(folder, `realistimo-${month}.txt`), `Оригиналът е ${scraped.id}.txt\n`, "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${scraped.id} | ${SOURCE_NAME} | ${month} | ${title}\n`, "utf8");
  console.log(`НОВ ИНДЕКС ${month}. Оригинал: drafts/inbox/${today}/${scraped.id}.txt (inbox: ${scraped.id})`);
}

async function link(month: string, articleId: string) {
  await prisma.article.findUniqueOrThrow({ where: { id: articleId }, select: { id: true } });
  await prisma.realistimoSnapshot.update({ where: { month }, data: { articleId } });
  console.log(`Свързано: ${month} → ${articleId}. Каретата се обновяват, когато новината бъде публикувана.`);
}

async function list() {
  const rows = await prisma.realistimoSnapshot.findMany({
    orderBy: { month: "desc" },
    include: { article: { select: { status: true, title: true } } },
  });
  for (const r of rows) console.log(`${r.month} | ${r.article ? `${r.article.status} | ${r.article.title}` : "без новина"}`);
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "check") await check(a === "--dry");
  else if (cmd === "link" && a && b) await link(a, b);
  else if (cmd === "list") await list();
  else console.log("check | link <YYYY-MM> <article id> | list");
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
