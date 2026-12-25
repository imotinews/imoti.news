// Opens every link of "Справочник" once and names the ones that do not work.
// Mondays, by the morning task:  npx.cmd tsx scripts/check-links.ts
import { setDefaultResultOrder } from "node:dns";
import { GUIDE_TOPICS } from "../src/lib/spravochnik";

setDefaultResultOrder("ipv4first");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function open(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "imoti.news link check (+https://imoti.news)", "Accept-Language": "bg" },
      signal: AbortSignal.timeout(25000),
    });
    await res.arrayBuffer();
    if (!res.ok) return `код ${res.status}`;
    // A page that now sits on another site needs a look: a domain may have changed hands.
    const site = (u: string) => new URL(u).hostname.split(".").slice(-2).join(".");
    return site(res.url) !== site(url) ? `води към друг сайт: ${new URL(res.url).hostname}` : null;
  } catch (error) {
    const cause = (error as { cause?: { code?: string } }).cause?.code;
    return cause ?? (error as Error).message.slice(0, 80);
  }
}

async function main() {
  const links = GUIDE_TOPICS.flatMap((t) => t.links.map((l) => ({ ...l, url: l.url.startsWith("/") ? `https://imoti.news${l.url}` : l.url })));
  const bySite = Map.groupBy(links, (l) => new URL(l.url).hostname);
  const bad: string[] = [];
  // Sites side by side, the pages of one site one after another.
  await Promise.all(
    [...bySite.values()].map(async (group) => {
      for (const link of group) {
        const problem = await open(link.url);
        if (problem) bad.push(`- ${link.title} (${link.owner}): ${problem}\n  ${link.url}`);
        await sleep(1200);
      }
    })
  );
  console.log(`Справочник: ${links.length} връзки, ${links.length - bad.length} работят, ${bad.length} за проверка.`);
  bad.forEach((line) => console.log(line));
}
main();
