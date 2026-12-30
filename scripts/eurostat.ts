/**
 * Евростат: жилищата в България сред другите страни от ЕС, направо от базата данни на Евростат
 * (решение на Ивайло, 30.12.2026: „давай сега Евростат“). Теми:
 *   ceni           цени на жилищата, на тримесечие, и наемите по инфлацията (начало на януари, април, юли, октомври)
 *   prodajbi       брой продажби на жилища, на тримесечие
 *   razreshitelni  разрешителни за строеж (брой жилища), на тримесечие
 *   stroitelstvo   строителна продукция, всеки месец
 *   razhodi        разходи за жилище, собственици и наематели, пренаселеност, веднъж годишно
 *   dostapnost     цените на жилищата спрямо доходите, веднъж годишно
 *   naemi          среден месечен наем в столиците, веднъж годишно
 *
 *   npx.cmd tsx --env-file=.env scripts/eurostat.ts                   проверка; нов период -> оригинал в drafts/inbox
 *   npx.cmd tsx --env-file=.env scripts/eurostat.ts --dry [<тема>]    само показва последния период; с тема показва и текста
 *   npx.cmd tsx --env-file=.env scripts/eurostat.ts --seen            отбелязва сегашните периоди като видени, без новина
 *   npx.cmd tsx --env-file=.env scripts/eurostat.ts --original <тема> прави оригинала и за вече видян период
 *
 * Чете официалния им безплатен достъп за програми (API), по една малка заявка на тема; пълните
 * таблици само при нов период. Данните може да се ползват свободно, ако Евростат е посочен.
 * Мястото на България в класацията го смята скриптът, само сред страните от ЕС с число за същия период.
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ScrapeStatus } from "@prisma/client";
import { prisma } from "../src/lib/prisma";

const SOURCE_NAME = "Евростат";
const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data";
const localDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
const pause = () => new Promise((r) => setTimeout(r, 700));

const EU: Record<string, string> = {
  BE: "Белгия", BG: "България", CZ: "Чехия", DK: "Дания", DE: "Германия", EE: "Естония", IE: "Ирландия", EL: "Гърция",
  ES: "Испания", FR: "Франция", HR: "Хърватия", IT: "Италия", CY: "Кипър", LV: "Латвия", LT: "Литва", LU: "Люксембург",
  HU: "Унгария", MT: "Малта", NL: "Нидерландия", AT: "Австрия", PL: "Полша", PT: "Португалия", RO: "Румъния",
  SI: "Словения", SK: "Словакия", FI: "Финландия", SE: "Швеция",
};
const CAPITALS: Record<string, string> = {
  BE_CAP: "Брюксел", BG_CAP: "София", CZ_CAP: "Прага", DK_CAP: "Копенхаген", DE_CAP: "Берлин", EE_CAP: "Талин", IE_CAP: "Дъблин",
  EL_CAP: "Атина", ES_CAP: "Мадрид", FR_CAP: "Париж", HR_CAP: "Загреб", IT_CAP: "Рим", CY_CAP: "Никозия", LV_CAP: "Рига",
  LT_CAP: "Вилнюс", LU_CAP: "Люксембург", HU_CAP: "Будапеща", MT_CAP: "Валета", NL_CAP: "столицата на Нидерландия", AT_CAP: "Виена", PL_CAP: "Варшава",
  PT_CAP: "Лисабон", RO_CAP: "Букурещ", SI_CAP: "Любляна", SK_CAP: "Братислава", FI_CAP: "Хелзинки", SE_CAP: "Стокхолм",
};
const AGGREGATES: Record<string, string> = { EU27_2020: "ЕС", EA: "Еврозоната", EA21: "Еврозоната (21 страни)" };

type Query = {
  label: string;
  dataset: string;
  params: Record<string, string>;
  unit: "%" | " евро" | "";
  signed?: boolean; // a change, so "+" and "-" are written
  periods?: number; // how many periods back for Bulgaria and the EU (default 6)
  places?: Record<string, string>; // cities instead of countries
};
type Topic = { key: string; name: string; notes: string[]; queries: Query[] };

const change = { unit: "%", signed: true } as const;
const TOPICS: Topic[] = [
  {
    key: "ceni",
    name: "Цени на жилищата",
    notes: ["Индексът обхваща жилищата, купени от домакинствата, нови и съществуващи. За България данните ги подава НСИ."],
    queries: [
      { label: "Цени на жилищата, промяна за година", dataset: "prc_hpi_q", params: { purchase: "TOTAL", unit: "RCH_A" }, ...change },
      { label: "Цени на жилищата, промяна спрямо предходното тримесечие", dataset: "prc_hpi_q", params: { purchase: "TOTAL", unit: "RCH_Q" }, ...change },
      { label: "Нови жилища, промяна за година", dataset: "prc_hpi_q", params: { purchase: "DW_NEW", unit: "RCH_A" }, ...change, periods: 1 },
      { label: "Съществуващи жилища, промяна за година", dataset: "prc_hpi_q", params: { purchase: "DW_EXST", unit: "RCH_A" }, ...change, periods: 1 },
      { label: "Цени на жилищата, индекс при 2015 г. = 100 (число 250 значи 2,5 пъти над средното за 2015 г.)", dataset: "prc_hpi_q", params: { purchase: "TOTAL", unit: "I15_Q" }, unit: "", periods: 1 },
      { label: "Наеми на жилища, промяна за година (по индекса на потребителските цени)", dataset: "prc_hicp_minr", params: { coicop18: "CP041", unit: "RCH_A" }, ...change },
    ],
  },
  {
    key: "prodajbi",
    name: "Продажби на жилища",
    notes: ["Покупки на жилища от домакинства. Не всички страни подават данни и Евростат не дава общо число за ЕС."],
    queries: [
      { label: "Брой продажби на жилища, промяна за година", dataset: "prc_hpi_hsnq", params: { purchase: "TOTAL", unit: "RCH_A" }, ...change },
      { label: "Брой продажби на жилища", dataset: "prc_hpi_hsnq", params: { purchase: "TOTAL", unit: "NR" }, unit: "" },
    ],
  },
  {
    key: "razreshitelni",
    name: "Разрешителни за строеж",
    notes: ["Брой жилища в разрешителните за нови жилищни сгради (без общежития и подобни). Промяната за година е по неизгладени данни, както в прессъобщението на НСИ; промяната спрямо предходното тримесечие е сезонно и календарно изгладена и се различава от числото на НСИ."],
    queries: [
      { label: "Жилища в разрешителните, промяна за година", dataset: "sts_cobp_q", params: { indic_bt: "BPRM_DW", cpa2_1: "CPA_F41001_X_410014", s_adj: "NSA", unit: "PCH_SM" }, ...change },
      { label: "Жилища в разрешителните, промяна спрямо предходното тримесечие", dataset: "sts_cobp_q", params: { indic_bt: "BPRM_DW", cpa2_1: "CPA_F41001_X_410014", s_adj: "SCA", unit: "PCH_PRE" }, ...change },
    ],
  },
  {
    key: "stroitelstvo",
    name: "Строителна продукция",
    notes: ["Обем на строителната продукция. Промяната за година е по календарно изгладени данни, промяната за месец по сезонно изгладени."],
    queries: [
      { label: "Строителна продукция, промяна за година", dataset: "sts_copr_m", params: { indic_bt: "PRD", nace_r2: "F", s_adj: "CA", unit: "PCH_SM" }, ...change },
      { label: "Строителна продукция, промяна спрямо предходния месец", dataset: "sts_copr_m", params: { indic_bt: "PRD", nace_r2: "F", s_adj: "SCA", unit: "PCH_PRE" }, ...change },
      { label: "Строителство на сгради, промяна за година", dataset: "sts_copr_m", params: { indic_bt: "PRD", nace_r2: "F41", s_adj: "CA", unit: "PCH_SM" }, ...change, periods: 1 },
    ],
  },
  {
    key: "razhodi",
    name: "Разходи за жилище, собственици и наематели",
    notes: [
      "Прекомерни разходи: живеещите в домакинства, които дават над 40% от разполагаемия си доход за жилището (без жилищните помощи).",
      "Пренаселено жилище: с по-малко стаи, отколкото Евростат смята за нужни според броя и възрастта на хората в него.",
    ],
    queries: [
      { label: "Дял на хората с прекомерни разходи за жилище", dataset: "ilc_lvho07a", params: { rskpovth: "TOTAL", age: "TOTAL", sex: "T", unit: "PC" }, unit: "%" },
      { label: "Дял на хората, които живеят в собствено жилище", dataset: "ilc_lvho02", params: { rskpovth: "TOTAL", hhcomp: "TOTAL", tenure: "OWN", unit: "PC" }, unit: "%" },
      { label: "Дял на хората в собствено жилище с кредит", dataset: "ilc_lvho02", params: { rskpovth: "TOTAL", hhcomp: "TOTAL", tenure: "OWN_L", unit: "PC" }, unit: "%", periods: 1 },
      { label: "Дял на хората в пренаселено жилище", dataset: "ilc_lvho05a", params: { rskpovth: "TOTAL", age: "TOTAL", sex: "T", unit: "PC" }, unit: "%" },
    ],
  },
  {
    key: "dostapnost",
    name: "Цени на жилищата спрямо доходите",
    notes: ["Съотношение между цените на жилищата и доходите. 100 е дългосрочната средна за самата страна: над 100 значи, че жилищата са по-скъпи спрямо доходите от обичайното за нея. Не показва къде жилищата са най-скъпи."],
    queries: [
      { label: "Цени спрямо доходи, дългосрочната средна за страната = 100", dataset: "tipsho60", params: { unit: "PTIR_LT_AVG" }, unit: "" },
    ],
  },
  {
    key: "naemi",
    name: "Среден месечен наем в столиците",
    notes: [
      "Наемите са от ежегодно проучване сред агенции за имоти към 1 юли, с което Евростат изчислява заплатите на служителите на ЕС по градове. Сравнява столиците; да не се представя като средния наем, който плащат местните хора.",
    ],
    queries: [
      { label: "Апартамент с две спални (у нас тристаен), среден месечен наем", dataset: "prc_colc_rents", params: { building: "FLAT2", currency: "EUR" }, unit: " евро", places: CAPITALS, periods: 3 },
      { label: "Апартамент с една спалня (у нас двустаен), среден месечен наем", dataset: "prc_colc_rents", params: { building: "FLAT1", currency: "EUR" }, unit: " евро", places: CAPITALS, periods: 3 },
    ],
  },
];

class Refused extends Error {}

type JsonStat = {
  id: string[];
  size: number[];
  dimension: Record<string, { category: { index: Record<string, number> } }>;
  value: Record<string, number>;
  status?: Record<string, string>;
  updated?: string;
};
type Cell = { v: number; flag: string };
/** place -> period -> value */
type Table = { cells: Map<string, Map<string, Cell>>; periods: string[]; updated: Date };

async function read(q: Query, periods: number, places?: string[]): Promise<Table> {
  const url = new URL(`${API}/${q.dataset}`);
  url.searchParams.set("lang", "EN");
  for (const [k, v] of Object.entries(q.params)) url.searchParams.set(k, v);
  for (const p of places ?? []) url.searchParams.append("geo", p);
  url.searchParams.set("lastTimePeriod", String(periods));
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (imoti.news)" }, signal: AbortSignal.timeout(40000) });
  if (res.status === 403 || res.status === 429) throw new Refused(`${q.dataset}: ${res.status} (спирам, не опитвам пак днес)`);
  if (!res.ok) throw new Error(`${q.dataset}: ${res.status}`);
  const d = (await res.json()) as JsonStat;
  if (!d.id?.includes("geo") || !d.id.includes("time")) throw new Error(`${q.dataset}: непознат вид на отговора`);
  // Every dimension but place and time must be pinned to one value, or numbers would mix.
  d.id.forEach((k, i) => {
    if (k !== "geo" && k !== "time" && d.size[i] !== 1) throw new Error(`${q.dataset}: „${k}“ не е уточнено (${d.size[i]} стойности)`);
  });
  const keys = (k: string) => {
    const index = d.dimension[k].category.index;
    return Object.keys(index).sort((a, b) => index[a] - index[b]);
  };
  const [geo, time] = [keys("geo"), keys("time")];
  const [gAt, tAt] = [d.id.indexOf("geo"), d.id.indexOf("time")];
  const cells: Table["cells"] = new Map();
  geo.forEach((g, gi) =>
    time.forEach((t, ti) => {
      // All other dimensions have size 1, so only these two move the position.
      const at = String(gAt < tAt ? gi * time.length + ti : ti * geo.length + gi);
      if (!(at in d.value)) return;
      if (!cells.has(g)) cells.set(g, new Map());
      cells.get(g)!.set(t, { v: d.value[at], flag: d.status?.[at] ?? "" });
    }),
  );
  return { cells, periods: time, updated: new Date(d.updated ?? Date.now()) };
}

const home = (q: Query) => (q.places ? "BG_CAP" : "BG");

/** The newest period that has Bulgaria and, where Eurostat gives one, the EU. */
function latestPeriod(q: Query, table: Table) {
  const eu = table.cells.get("EU27_2020");
  return [...table.periods].reverse().find((p) => table.cells.get(home(q))?.has(p) && (!eu || eu.has(p)));
}

const MONTHS = ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"];
const periodLabel = (p: string) => {
  const quarter = p.match(/^(\d{4})-Q([1-4])$/);
  if (quarter) return `${["", "I", "II", "III", "IV"][Number(quarter[2])]} тримесечие на ${quarter[1]} г.`;
  const month = p.match(/^(\d{4})-(\d{2})$/);
  return month ? `${MONTHS[Number(month[2]) - 1]} ${month[1]} г.` : `${p} г.`;
};
const show = (q: Query, c: Cell) =>
  `${q.signed && c.v > 0 ? "+" : ""}${String(c.v).replace(".", ",")}${q.unit}${/p/.test(c.flag) ? " (предварително)" : /e/.test(c.flag) ? " (оценка)" : ""}`;

const pageOf = (dataset: string) => `https://ec.europa.eu/eurostat/databrowser/view/${dataset}/default/table?lang=en`;

async function block(q: Query): Promise<string[]> {
  const table = await read(q, Math.max(q.periods ?? 6, 2));
  const period = latestPeriod(q, table);
  if (!period) return ["", `${q.label}: няма число за България в последните периоди.`];
  const names = q.places ?? EU;
  const rows = [...table.cells]
    .filter(([g, t]) => names[g] && t.has(period))
    .map(([g, t]) => ({ g, name: names[g], cell: t.get(period)! }))
    .sort((a, b) => b.cell.v - a.cell.v);
  const own = rows.find((r) => r.g === home(q))!;
  const above = rows.filter((r) => r.cell.v > own.cell.v).length;
  const same = rows.filter((r) => r.cell.v === own.cell.v).length - 1;
  const missing = Object.keys(names).filter((g) => !rows.some((r) => r.g === g)).map((g) => names[g]);
  const out = [
    "",
    `=== ${q.label}, ${periodLabel(period)} (Евростат, ${q.dataset}: ${pageOf(q.dataset)})`,
    ...Object.entries(AGGREGATES).flatMap(([g, name]) => {
      const cell = table.cells.get(g)?.get(period);
      return cell ? [`${name}: ${show(q, cell)}`] : [];
    }),
    `${own.name}: ${show(q, own.cell)}; място ${above + 1} от ${rows.length}, като 1 е най-високото число${same > 0 ? ` (още ${same} със същото число)` : ""}`,
    `Всички: ${rows.map((r) => `${r.name} ${show(q, r.cell)}`).join("; ")}`,
  ];
  if (missing.length > 0) out.push(`Без данни: ${missing.join(", ")}`);
  if ((q.periods ?? 6) > 1) {
    for (const [g, name] of [[home(q), own.name], ["EU27_2020", "ЕС"]]) {
      const series = table.cells.get(g);
      if (series) out.push(`${name} по периоди: ${[...series].map(([p, c]) => `${periodLabel(p)} ${show(q, c)}`).join("; ")}`);
    }
  }
  return out;
}

async function build(topic: Topic) {
  const lines: string[] = [...topic.notes];
  for (const q of topic.queries) {
    lines.push(...(await block(q)));
    await pause();
  }
  return lines.join("\n");
}

async function ensureSource() {
  const found = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only this script fills it.
  return (
    found ??
    prisma.source.create({
      data: { name: SOURCE_NAME, url: "https://ec.europa.eu/eurostat", type: "scrape", mode: "rewrite", active: false, primary: true },
    })
  );
}

type Flags = { dry: boolean; seen: boolean; force: boolean; text: boolean };

async function check(topic: Topic, flags: Flags) {
  const lead = topic.queries[0];
  const table = await read(lead, 3, [home(lead), ...(lead.places ? [] : ["EU27_2020"])]);
  const period = latestPeriod(lead, table);
  if (!period) throw new Error(`няма число за България в последните периоди на ${lead.dataset}`);
  const url = `${pageOf(lead.dataset)}#${period}`;
  const known = await prisma.scrapedUrl.findUnique({ where: { url } });
  if (flags.dry) {
    console.log(`${topic.name}: последно ${periodLabel(period)}, обновено на ${localDay(table.updated)}${known ? " (видяно)" : " (НОВО)"}`);
    if (flags.text) console.log(`\n${await build(topic)}\n`);
    return;
  }
  if (known && !flags.force) {
    console.log(`${topic.name}: ${periodLabel(period)} вече е видяно. Нищо ново.`);
    return;
  }
  const title = `${topic.name} в ЕС и България, ${periodLabel(period)}`;
  const source = await ensureSource();
  const save = (status: ScrapeStatus) => prisma.scrapedUrl.create({ data: { url, status, sourceId: source.id, title: `${title} (Евростат)` } });
  if (flags.seen) {
    await save("too_old");
    console.log(`${topic.name}: ${periodLabel(period)} е отбелязано като видяно (без новина).`);
    return;
  }
  // Read in full first, so that a failed table leaves nothing half-recorded.
  const body = await build(topic);
  const row = known ?? (await save("signal"));
  const today = localDay(new Date());
  const folder = path.join(process.cwd(), "drafts", "inbox", today);
  mkdirSync(folder, { recursive: true });
  const head = `source: ${SOURCE_NAME}\nurl: ${url}\ndate: ${localDay(table.updated)}\ntitle: ${title}\n\n`;
  writeFileSync(path.join(folder, `${row.id}.txt`), `${head}${body}\n`, "utf8");
  appendFileSync(path.join(folder, "index.txt"), `${row.id} | ${SOURCE_NAME} | ${period} | ${title}\n`, "utf8");
  console.log(`НОВО ОТ ЕВРОСТАТ: ${topic.name}, ${periodLabel(period)}`);
  console.log(`ОРИГИНАЛ ЗА НОВИНА: drafts/inbox/${today}/${row.id}.txt (inbox: ${row.id})`);
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.find((a) => !a.startsWith("--"));
  const force = args.includes("--original");
  if ((only || force) && !TOPICS.some((t) => t.key === only)) throw new Error(`Темите са: ${TOPICS.map((t) => t.key).join(", ")}`);
  const flags: Flags = { dry: args.includes("--dry"), seen: args.includes("--seen"), force, text: Boolean(only) };
  for (const topic of TOPICS.filter((t) => !only || t.key === only)) {
    try {
      await check(topic, flags);
    } catch (e) {
      // One changed table does not stop the other topics; a refusal stops everything.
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
