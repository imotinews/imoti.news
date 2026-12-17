/**
 * Links the owner sends to the Telegram bot go into the writing queue, like
 * any collected item (decided 18.12.2026). The morning task runs this first;
 * it judges and writes them with the rest, in whatever section fits.
 *
 *   npx tsx scripts/telegram-links.ts
 *
 * Only messages from the phones listed in secrets/telegram.json
 * (link_senders) are taken; anything else is ignored. The page behind a link
 * is untrusted text, like every collected page. The bot answers each link:
 * taken, already had it, or could not open it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { extractArticleText } from "../src/lib/scraper/extract";

const CFG_FILE = path.join(process.cwd(), "secrets", "telegram.json");
const OFFSET_FILE = path.join(process.cwd(), "drafts", "inbox", ".telegram-offset");
// Updates before this one were read by hand earlier and are not links to take.
const FIRST_UPDATE_ID = 489791124;
const SOURCE_NAME = "Изпратено от Ивайло (Telegram)";
const MAX_LINKS_PER_RUN = 30;

type Cfg = { bot_token: string; link_senders?: number[] };
type Entity = { type: string; offset: number; length: number; url?: string };
type Message = {
  chat: { id: number };
  from?: { id: number };
  text?: string;
  caption?: string;
  entities?: Entity[];
  caption_entities?: Entity[];
};
type Update = { update_id: number; message?: Message };

function cfg(): Cfg {
  if (!existsSync(CFG_FILE)) throw new Error("Липсва secrets/telegram.json");
  const c = JSON.parse(readFileSync(CFG_FILE, "utf8").replace(/^﻿/, "")) as Cfg;
  c.bot_token = (c.bot_token ?? "").replace(/\s+/g, "");
  if (!c.bot_token.includes(":")) throw new Error("secrets/telegram.json: няма bot_token");
  return c;
}

async function api<T>(c: Cfg, method: string, body: object): Promise<T> {
  const r = await fetch(`https://api.telegram.org/bot${c.bot_token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const j = (await r.json()) as { ok: boolean; result: T; description?: string };
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description}`); // never print the URL: it holds the token
  return j.result;
}

function linksIn(message: Message): string[] {
  const text = message.text ?? message.caption ?? "";
  const entities = message.entities ?? message.caption_entities ?? [];
  const found = entities.flatMap((e) => {
    if (e.type === "text_link" && e.url) return [e.url];
    if (e.type === "url") return [text.slice(e.offset, e.offset + e.length)];
    return [];
  });
  const plain = text.match(/https?:\/\/[^\s<>"]+/g) ?? [];
  return Array.from(new Set([...found, ...plain]))
    .map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`))
    .filter((u) => {
      try {
        return ["http:", "https:"].includes(new URL(u).protocol);
      } catch {
        return false;
      }
    });
}

const localDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

async function main() {
  const c = cfg();
  const allowed = new Set(c.link_senders ?? []);
  if (allowed.size === 0) throw new Error("secrets/telegram.json: няма link_senders");

  const saved = existsSync(OFFSET_FILE) ? Number(readFileSync(OFFSET_FILE, "utf8").trim()) : 0;
  const offset = Math.max(saved || 0, FIRST_UPDATE_ID);
  const updates = await api<Update[]>(c, "getUpdates", { offset, timeout: 0, allowed_updates: ["message"] });
  if (updates.length === 0) {
    console.log("Telegram: няма нови съобщения.");
    return;
  }

  let source = await prisma.source.findFirst({ where: { name: SOURCE_NAME } });
  // Inactive on purpose: the collector never visits it, only this script fills it.
  source ??= await prisma.source.create({
    data: { name: SOURCE_NAME, url: "https://t.me/", type: "scrape", mode: "rewrite", active: false },
  });

  const folder = path.join(process.cwd(), "drafts", "inbox", localDay(new Date()));
  mkdirSync(folder, { recursive: true });
  let taken = 0;
  let handled = 0;

  for (const update of updates) {
    if (handled >= MAX_LINKS_PER_RUN) break; // the rest stays for the next run
    const message = update.message;
    const sender = message?.from?.id ?? message?.chat.id;
    if (message && sender !== undefined && allowed.has(sender)) {
      const reply = (text: string) =>
        api(c, "sendMessage", { chat_id: message.chat.id, text, disable_web_page_preview: true }).catch(() => {});

      for (const url of linksIn(message)) {
        if (handled >= MAX_LINKS_PER_RUN) break;
        handled += 1;
        let id: string;
        try {
          id = (await prisma.scrapedUrl.create({ data: { url, status: "error", sourceId: source.id } })).id;
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            await reply(`Вече го имам: ${url}`);
            continue;
          }
          throw error;
        }
        const page = await extractArticleText(url, { minLength: 80, browserFallback: true }).catch(() => null);
        if (!page) {
          await prisma.scrapedUrl.update({ where: { id }, data: { errorMessage: "Не се отваря (Telegram)" } });
          await reply(`Не мога да отворя текста: ${url}\nАко е Facebook или TikTok, прати линк към статия за същото.`);
          continue;
        }
        const date = page.publishedAt && !Number.isNaN(page.publishedAt.getTime())
          ? page.publishedAt.toLocaleDateString("bg-BG", { day: "numeric", month: "long", year: "numeric" })
          : "";
        const title = page.title || url;
        writeFileSync(
          path.join(folder, `${id}.txt`),
          `source: ${SOURCE_NAME}\nurl: ${url}\ndate: ${date}\ntitle: ${title}\n\n${page.text}\n`,
          "utf8"
        );
        appendFileSync(path.join(folder, "index.txt"), `${id} | ${SOURCE_NAME} | ${date} | ${title}\n`, "utf8");
        await prisma.scrapedUrl.update({ where: { id }, data: { status: "signal", title } });
        await reply(`Взех го: ${title}\nЩе е чернова при следващото сутрешно пускане.`);
        taken += 1;
      }
    }
    writeFileSync(OFFSET_FILE, String(update.update_id + 1), "utf8");
  }
  console.log(`Telegram: взети линкове ${taken} (от ${handled}).`);
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
