// The calendar of industry events (decided 22.12.2026), for the morning task.
//
//   npx.cmd tsx scripts/events.ts add <file>        add a found event as a DRAFT (not on the site)
//   npx.cmd tsx scripts/events.ts due               ended 1-7 days ago, no story yet: look for coverage
//   npx.cmd tsx scripts/events.ts link <id> <slug>  the story (Бранш) about how it went
//   npx.cmd tsx scripts/events.ts list              upcoming, drafts included
//
// File for "add": header lines, a blank line, then 2-3 sentences of facts:
//   title: ...            starts: 2027-01-20      ends: 2027-01-22 (optional)
//   time: 10:00 – 17:00   city: София             venue: Интер Експо Център
//   organizer: ...        url: https://...        registration: https://...
// Only Ivaylo puts an event on the site (admin, "Показва се на сайта").
import { readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";
import { formatEventDates, sofiaToday } from "../src/lib/events";

const DAY_MS = 24 * 60 * 60 * 1000;

function parse(file: string) {
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const split = raw.indexOf("\n\n");
  const head = split === -1 ? raw : raw.slice(0, split);
  const body = split === -1 ? "" : raw.slice(split + 2).trim();
  const fields: Record<string, string> = {};
  for (const line of head.split("\n")) {
    const m = line.match(/^([a-z]+):\s*(.*)$/);
    if (m) fields[m[1]] = m[2].trim();
  }
  const day = (v?: string) => {
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`Невалидна дата: ${v}`);
    return new Date(v);
  };
  const startsOn = day(fields.starts);
  if (!fields.title || !startsOn) throw new Error("Трябват title: и starts:");
  return {
    title: fields.title,
    startsOn,
    endsOn: day(fields.ends),
    time: fields.time || null,
    city: fields.city || null,
    venue: fields.venue || null,
    organizer: fields.organizer || null,
    url: fields.url || null,
    registrationUrl: fields.registration || null,
    description: body || null,
  };
}

async function main() {
  const [command, a, b] = process.argv.slice(2);

  if (command === "add" && a) {
    const data = parse(a);
    const same = await prisma.event.findFirst({ where: { title: data.title, startsOn: data.startsOn } });
    if (same) {
      console.log(`Вече го има: ${same.id} | ${same.title}`);
      return;
    }
    const event = await prisma.event.create({ data: { ...data, published: false } });
    console.log(`Добавено като чернова: ${event.id} | ${formatEventDates(event.startsOn, event.endsOn)} | ${event.title}`);
    return;
  }

  if (command === "due") {
    const today = sofiaToday();
    const events = await prisma.event.findMany({
      where: { coverageArticleId: null, startsOn: { lt: today } },
      orderBy: { startsOn: "asc" },
    });
    const due = events.filter((e) => {
      const end = (e.endsOn ?? e.startsOn).getTime();
      return end < today.getTime() && today.getTime() - end <= 7 * DAY_MS;
    });
    if (due.length === 0) console.log("Няма минали събития без отразяване.");
    for (const e of due) {
      console.log(`${e.id} | ${formatEventDates(e.startsOn, e.endsOn)} | ${e.title} | ${e.city ?? ""} | ${e.organizer ?? ""} | ${e.url ?? ""}`);
    }
    return;
  }

  if (command === "link" && a && b) {
    const article = await prisma.article.findFirst({ where: { OR: [{ slug: b }, { id: b }] }, select: { id: true, title: true } });
    if (!article) throw new Error(`Няма новина ${b}`);
    await prisma.event.update({ where: { id: a }, data: { coverageArticleId: article.id } });
    console.log(`Свързано: ${a} -> ${article.title}`);
    return;
  }

  if (command === "list") {
    const today = sofiaToday();
    const events = await prisma.event.findMany({
      where: { OR: [{ endsOn: { gte: today } }, { endsOn: null, startsOn: { gte: today } }] },
      orderBy: { startsOn: "asc" },
    });
    for (const e of events) {
      console.log(`${e.published ? "НА САЙТА" : "чернова "} | ${formatEventDates(e.startsOn, e.endsOn)} | ${e.title} | ${e.city ?? ""}`);
    }
    return;
  }

  console.log("Употреба: events.ts add <файл> | due | link <id> <slug> | list");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
