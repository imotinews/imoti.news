// The queue of collected items waiting to be judged and written.
//
//   npx tsx scripts/queue.ts                  list what is waiting
//   npx tsx scripts/queue.ts skip <id> ...    mark as not suitable
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";

const WAITING_DAYS = 3;
const LEAD_CHARS = 250;

function findFile(id: string): string | null {
  const root = path.join("drafts", "inbox");
  if (!existsSync(root)) return null;
  for (const day of readdirSync(root).sort().reverse()) {
    const file = path.join(root, day, `${id}.txt`);
    if (existsSync(file)) return file;
  }
  return null;
}

async function list() {
  const since = new Date(Date.now() - WAITING_DAYS * 24 * 60 * 60 * 1000);
  const waiting = await prisma.scrapedUrl.findMany({
    where: { status: "signal", createdAt: { gte: since } },
    include: { source: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });

  let shown = 0;
  for (const item of waiting) {
    const file = findFile(item.id);
    if (!file) continue; // radar-only items have no saved text
    const raw = readFileSync(file, "utf8").replace(/\r/g, "");
    const date = raw.match(/^date: (.*)$/m)?.[1] ?? "";
    const lead = raw.split("\n\n").slice(1).join(" ").replace(/\s+/g, " ").trim().slice(0, LEAD_CHARS);
    console.log(`${item.id} | ${item.source?.name} | ${date} | ${item.title}\n  ${file}\n  ${lead}\n`);
    shown += 1;
  }
  console.log(`Чакащи: ${shown}`);

  // So the same event is not written twice.
  const written = await prisma.article.findMany({
    where: { createdAt: { gte: since } },
    select: { title: true },
    orderBy: { createdAt: "desc" },
  });
  console.log(`\nВече има новини за (последни ${WAITING_DAYS} дни):`);
  written.forEach((a) => console.log(`- ${a.title}`));

  // The owner wants to hear about sign-ups: sending is not set up yet.
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [fresh, total] = await Promise.all([
    prisma.newsletterSubscriber.count({ where: { subscribedAt: { gte: dayAgo } } }),
    prisma.newsletterSubscriber.count(),
  ]);
  console.log(`\nБюлетин: нови записани за 24 часа: ${fresh}, общо: ${total}`);
}

async function skip(ids: string[]) {
  const { count } = await prisma.scrapedUrl.updateMany({
    where: { id: { in: ids }, status: "signal" },
    data: { status: "irrelevant" },
  });
  console.log(`Отбелязани като неподходящи: ${count}`);
}

async function main() {
  const [command, ...ids] = process.argv.slice(2);
  if (command === "skip" && ids.length > 0) await skip(ids);
  else if (!command) await list();
  else throw new Error("Ползване: queue.ts | queue.ts skip <id> ...");
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit();
  });
