/**
 * Google Search Console за imoti.news (решение на Ивайло, 23.12.2026): с какви думи
 * хората ни намират в Google. САМО ЧЕТЕ: нищо не променя в Search Console.
 *
 *   npx tsx scripts/search-console.ts --setup   # веднъж: Ивайло влиза с office@ и натиска „Разреши“
 *   npx tsx scripts/search-console.ts --check   # проверка, че достъпът работи
 *   npx tsx scripts/search-console.ts           # отчет -> drafts/seo/<ден>.md и drafts/seo/dumi.md
 *
 * Ползва същия OAuth клиент като пощата (secrets/client_secret*.json, проект в Google Cloud
 * на office@). Разрешението се пази в secrets/search-console-token.json. И двата са тайни:
 * никога не се печатат, не се преписват и не се качват в GitHub.
 * Пуска се от сутрешната задача в понеделник и четвъртък.
 */
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SECRETS = path.join(ROOT, "secrets");
const TOKEN_FILE = path.join(SECRETS, "search-console-token.json");
const OUT_DIR = path.join(ROOT, "drafts", "seo");
const ACCOUNT = "office@imoti.news";
const SITE = "sc-domain:imoti.news";
const SCOPES = ["https://www.googleapis.com/auth/webmasters.readonly"];
const API = "https://searchconsole.googleapis.com/webmasters/v3";

type Client = { client_id: string; client_secret: string };

function client(): Client {
  const file = existsSync(SECRETS) && readdirSync(SECRETS).find((f) => /^client_secret.*\.json$/i.test(f));
  if (!file) throw new Error("Липсва файлът client_secret....json в папката secrets.");
  const json = JSON.parse(readFileSync(path.join(SECRETS, file), "utf8").replace(/^\uFEFF/, ""));
  const c = json.installed ?? json.web;
  if (!c?.client_id || !c?.client_secret) throw new Error("Файлът client_secret не е от вида „Desktop app“.");
  return c;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const json = (await res.json()) as { access_token?: string; refresh_token?: string; error?: string; error_description?: string };
  if (!res.ok || !json.access_token) throw new Error(`Google отказа достъп: ${json.error ?? res.status} ${json.error_description ?? ""}`.trim());
  return json;
}

async function accessToken(): Promise<string> {
  if (!existsSync(TOKEN_FILE)) throw new Error("Няма разрешение още: пусни първо --setup.");
  const { refresh_token } = JSON.parse(readFileSync(TOKEN_FILE, "utf8")) as { refresh_token: string };
  const c = client();
  const t = await tokenRequest({ client_id: c.client_id, client_secret: c.client_secret, refresh_token, grant_type: "refresh_token" });
  return t.access_token!;
}

async function api<T>(token: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${url}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    if (res.status === 403 && /has not been used|disabled/i.test(text)) {
      throw new Error("Search Console API не е включен в Google Cloud. Ивайло: включи го (виж инструкциите), после пусни пак.");
    }
    throw new Error(`Search Console върна ${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

async function setup() {
  const c = client();
  const state = randomBytes(16).toString("hex");
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as { port: number }).port;
  const redirect = `http://127.0.0.1:${port}`;
  const url =
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: c.client_id,
      redirect_uri: redirect,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      login_hint: ACCOUNT,
      hd: "imoti.news",
      state,
    });
  const code = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Изтекоха 10 минути без разрешение. Пусни --setup пак.")), 10 * 60_000);
    server.on("request", (req, res) => {
      const u = new URL(req.url ?? "/", redirect);
      const got = u.searchParams.get("code");
      const ok = got && u.searchParams.get("state") === state;
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(ok ? "<h2>Готово. Можеш да затвориш този прозорец.</h2>" : "<h2>Не стана. Върни се в Claude.</h2>");
      if (!ok) return;
      clearTimeout(timer);
      resolve(got);
    });
    console.log("Отваря се браузърът. Влез с office@imoti.news и натисни „Разреши“ (Allow).");
    console.log("Ако не се отвори сам, копирай този адрес в браузъра:\n" + url);
    spawn("rundll32", ["url.dll,FileProtocolHandler", url], { detached: true, stdio: "ignore" }).unref();
  });
  server.close();
  const t = await tokenRequest({ code, client_id: c.client_id, client_secret: c.client_secret, redirect_uri: redirect, grant_type: "authorization_code" });
  if (!t.refresh_token) throw new Error("Google не върна траен достъп. Пусни --setup пак.");
  if (!existsSync(SECRETS)) mkdirSync(SECRETS, { recursive: true });
  writeFileSync(TOKEN_FILE, JSON.stringify({ refresh_token: t.refresh_token, account: ACCOUNT }), "utf8");
  await check(t.access_token!);
}

async function check(token?: string) {
  const tk = token ?? (await accessToken());
  const sites = await api<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(tk, "/sites");
  const mine = sites.siteEntry?.find((s) => s.siteUrl === SITE);
  if (!mine) {
    const seen = (sites.siteEntry ?? []).map((s) => s.siteUrl).join(", ") || "нито един";
    throw new Error(`Достъпът е даден, но ${SITE} го няма в профила (виждам: ${seen}). Влязъл ли си с ${ACCOUNT}?`);
  }
  console.log(`Достъпът работи: ${SITE} (${mine.permissionLevel}), само за четене.`);
}

type Row = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };

const day = (d: Date) => d.toISOString().slice(0, 10);

async function query(token: string, dims: string[], start: string, end: string, limit = 250): Promise<Row[]> {
  const r = await api<{ rows?: Row[] }>(token, `/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`, {
    startDate: start,
    endDate: end,
    dimensions: dims,
    rowLimit: limit,
    dataState: "all",
  });
  return r.rows ?? [];
}

const pos = (n: number) => n.toFixed(1).replace(".", ",");
const pct = (n: number) => `${(n * 100).toFixed(1).replace(".", ",")}%`;
// Someone pasted a whole Facebook post into Google: keep the table readable.
const short = (q: string) => (q.length > 90 ? q.slice(0, 87).trimEnd() + "…" : q);
const page = (u: string) => decodeURIComponent(u.replace(/^https?:\/\/(www\.)?imoti\.news/, "")) || "/";

async function report() {
  const token = await accessToken();
  const now = new Date();
  // Google shows the data with 2-3 days delay.
  const end = day(new Date(now.getTime() - 2 * 86_400_000));
  const start = day(new Date(now.getTime() - 29 * 86_400_000));
  const prevEnd = day(new Date(now.getTime() - 30 * 86_400_000));
  const prevStart = day(new Date(now.getTime() - 57 * 86_400_000));

  const [queries, pages, prevQueries, byDay] = await Promise.all([
    query(token, ["query"], start, end, 500),
    query(token, ["page"], start, end, 100),
    query(token, ["query"], prevStart, prevEnd, 500),
    query(token, ["date"], start, end, 60),
  ]);

  const total = byDay.reduce((a, r) => ({ c: a.c + r.clicks, i: a.i + r.impressions }), { c: 0, i: 0 });
  const prevSet = new Set(prevQueries.map((r) => r.keys[0]));
  const top = [...queries].sort((a, b) => b.impressions - a.impressions).slice(0, 25);
  // "Almost page one": shown often, but on places 8-20.
  const almost = queries.filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 2).sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  const fresh = queries.filter((r) => !prevSet.has(r.keys[0])).sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  const almostPages = pages.filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 5).sort((a, b) => b.impressions - a.impressions).slice(0, 10);
  const topPages = [...pages].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 15);

  const lines: string[] = [];
  lines.push(`# Search Console: imoti.news, ${start} – ${end}`, "");
  lines.push(`Показвания в Google: ${total.i}. Натискания: ${total.c}. Различни търсения: ${queries.length}.`, "");
  const table = (rows: Row[], label = "Търсене") => {
    if (rows.length === 0) return ["(няма)", ""];
    return [
      `| ${label} | Показвания | Натискания | Място |`,
      "|---|---|---|---|",
      ...rows.map((r) => `| ${label === "Страница" ? page(r.keys[0]) : short(r.keys[0])} | ${r.impressions} | ${r.clicks} | ${pos(r.position)} |`),
      "",
    ];
  };
  lines.push("## Най-често показвани търсения", "", ...table(top));
  lines.push("## Почти на първа страница (място 8–20)", "", ...table(almost), ...(almostPages.length ? table(almostPages, "Страница") : []));
  lines.push("## Нови търсения (ги нямаше предишните 4 седмици)", "", ...table(fresh));
  lines.push("## Страници", "", ...table(topPages, "Страница"));
  lines.push(`Средно натискане на показване: ${total.i ? pct(total.c / total.i) : "—"}.`);

  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
  const file = path.join(OUT_DIR, `${day(now)}.md`);
  writeFileSync(file, lines.join("\n") + "\n", "utf8");

  // The words people really use, for the morning task's headlines (only as a hint).
  const words = [...queries].sort((a, b) => b.impressions - a.impressions).slice(0, 60).map((r) => `- ${short(r.keys[0])} (${r.impressions})`);
  writeFileSync(
    path.join(OUT_DIR, "dumi.md"),
    `# Думи, с които ни търсят в Google (${start} – ${end})\n\nСамо подсказка за заглавията: ползвай ги, когато пасват на новината, без да менят смисъла и без пълнене с ключови думи.\n\n${words.join("\n") || "(още няма данни)"}\n`,
    "utf8",
  );

  console.log(`Отчет: ${path.relative(ROOT, file)}`);
  console.log(`Показвания ${total.i}, натискания ${total.c}, търсения ${queries.length}.`);
  console.log(`Най-показвани: ${top.slice(0, 5).map((r) => `${short(r.keys[0])} (${r.impressions})`).join("; ") || "няма"}`);
  const near = [...almost.map((r) => `„${short(r.keys[0])}“`), ...almostPages.map((r) => page(r.keys[0]))].slice(0, 5);
  console.log(`Почти на първа страница: ${near.join("; ") || "няма"}`);
}

const arg = process.argv[2];
(arg === "--setup" ? setup() : arg === "--check" ? check() : report()).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
