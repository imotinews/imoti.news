/**
 * Кратки известия към телефона на собственика през Telegram (само в едната посока).
 *
 *   npx tsx scripts/notify-telegram.ts --setup          # веднъж: след като е натиснал START на бота
 *   npx tsx scripts/notify-telegram.ts --test           # пробно съобщение
 *   npx tsx scripts/notify-telegram.ts --file <път>     # праща съдържанието на текстов файл
 *   npx tsx scripts/notify-telegram.ts "текст"          # праща текста
 *
 * secrets/telegram.json (gitignored): bot_token (поставя го собственикът; никога не се печата), chat_id.
 * Съобщенията са обикновен текст (без HTML), до 4000 знака.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const CFG_FILE = path.join(process.cwd(), "secrets", "telegram.json");

type Cfg = { bot_token: string; chat_id?: number };

function cfg(): Cfg {
  if (!existsSync(CFG_FILE)) throw new Error("Липсва secrets/telegram.json");
  const c = JSON.parse(readFileSync(CFG_FILE, "utf8").replace(/^﻿/, "")) as Cfg;
  c.bot_token = (c.bot_token ?? "").replace(/\s+/g, "");
  if (!c.bot_token.includes(":")) throw new Error("secrets/telegram.json: постави токена от @BotFather в bot_token");
  return c;
}

async function api<T>(method: string, c: Cfg, body?: object): Promise<T> {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`https://api.telegram.org/bot${c.bot_token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(60_000),
    });
    const j = (await r.json()) as { ok: boolean; result: T; description?: string; parameters?: { retry_after?: number } };
    if (j.ok) return j.result;
    const wait = j.parameters?.retry_after;
    if (!wait) throw new Error(`Telegram ${method}: ${j.description}`); // никога не печатаме URL-а (в него е токенът)
    await new Promise((res) => setTimeout(res, (wait + 1) * 1000));
  }
  throw new Error(`Telegram ${method}: твърде много опити`);
}

async function send(text: string) {
  const c = cfg();
  if (!c.chat_id) throw new Error("Първо пусни: npx tsx scripts/notify-telegram.ts --setup");
  const t = text.trim().slice(0, 4000);
  if (!t) throw new Error("Празно съобщение");
  await api("sendMessage", c, { chat_id: c.chat_id, text: t, disable_web_page_preview: true });
  console.log("Изпратено в Telegram.");
}

async function setup() {
  const c = cfg();
  const me = await api<{ username: string }>("getMe", c);
  const ups = await api<{ message?: { chat: { id: number; type: string; first_name?: string } } }[]>("getUpdates", c);
  const chats = ups.map((u) => u.message?.chat).filter((ch) => ch?.type === "private");
  const last = chats[chats.length - 1];
  if (!last) throw new Error(`Отвори @${me.username} в Telegram, натисни START (или напиши нещо) и пусни --setup пак`);
  c.chat_id = last.id;
  writeFileSync(CFG_FILE, JSON.stringify(c, null, 2), "utf8");
  console.log(`Ботът @${me.username} е свързан с чата на ${last.first_name ?? "?"}.`);
  await send("✅ Ботът на imoti.news е свързан. Тук ще идват сутрешните известия.");
}

async function main() {
  const [arg, val] = process.argv.slice(2);
  if (arg === "--setup") return setup();
  if (arg === "--test") return send("🔔 imoti.news: пробно съобщение. Всичко работи.");
  if (arg === "--file") return send(readFileSync(val, "utf8"));
  if (arg) return send(process.argv.slice(2).join(" "));
  console.log("Употреба: --setup | --test | --file <път> | \"текст\"");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
