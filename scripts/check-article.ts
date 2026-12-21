// Checks a hand-written draft against its original before it may be shown to
// the owner as ready. Read-only: touches neither the site nor the database.
//
//   npx tsx scripts/check-article.ts drafts/statia.txt
//   npx tsx scripts/check-article.ts drafts/statia.txt --original drafts/orig.txt
//
// Draft file:
//   source: Investor.bg
//   url: https://...
//   date: 1 декември 2026        (publication date of the original, optional)
//   title: ...
//
//   paragraphs separated by empty lines
//
// A paragraph starting with "Коментар:" is the owner's own and is not compared.
import { readFileSync } from "node:fs";
import { extractArticleText } from "../src/lib/scraper/extract";
import {
  countMentions,
  missingProperNouns,
  overlapRatio,
  sharedPhrases,
  shortSourceName,
  unknownNumbers,
} from "../src/lib/writing/checks";

const MAX_OVERLAP = 0.1;
const MIN_QUOTE_WORDS = 4; // shorter quoted strings are names, not quotes
const MAX_QUOTE_WORDS = 25;

function parseDraft(raw: string) {
  const [head, ...blocks] = raw.replace(/^﻿/, "").replace(/\r/g, "").trim().split(/\n\s*\n/);
  const fields: Record<string, string> = {};
  for (const line of head.split("\n")) {
    const match = line.match(/^(\w+):\s*(.+)$/);
    if (match) fields[match[1]] = match[2].trim();
  }
  // A [text](https://...) link is checked as its text; the address is not prose.
  const paragraphs = blocks
    .map((b) => b.trim().replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, "$1"))
    .filter((b) => b && !b.startsWith("Коментар:"));
  if (!fields.source || !fields.title || paragraphs.length === 0) {
    throw new Error("Черновата трябва да има source:, title: и поне един абзац.");
  }
  return { source: fields.source, url: fields.url, date: fields.date ?? "", title: fields.title, paragraphs };
}

const flat = (text: string) => text.replace(/[„“”«»"]/g, '"').replace(/\s+/g, " ").toLowerCase();

function isBulgarian(text: string): boolean {
  const cyrillic = (text.match(/[а-я]/gi) ?? []).length;
  const latin = (text.match(/[a-z]/gi) ?? []).length;
  return cyrillic > latin;
}

async function main() {
  const [file, flag, originalFile] = process.argv.slice(2);
  if (!file) throw new Error("Кажи кой файл: npx tsx scripts/check-article.ts drafts/statia.txt");
  const draft = parseDraft(readFileSync(file, "utf8"));

  let original: string;
  if (flag === "--original" && originalFile) {
    // A collected file starts with source/url lines; their digits must not
    // count as numbers found in the original.
    original = readFileSync(originalFile, "utf8").replace(/^(?:source|url):.*\r?\n/gm, "");
  } else {
    if (!draft.url) throw new Error("Няма url: в черновата и няма --original файл.");
    const page = await extractArticleText(draft.url);
    if (!page) throw new Error("Оригиналът не можа да се прочете. Запиши текста му във файл и добави --original.");
    original = `${page.title}\n${page.text}`;
  }

  const body = draft.paragraphs.join("\n");
  const everything = `${draft.title}\n${body}`;
  const name = shortSourceName(draft.source);
  const bulgarian = isBulgarian(original);
  const failed: string[] = [];
  const warnings: string[] = [];
  const report = (ok: boolean, label: string, detail: string) => {
    console.log(`${ok ? "OK   " : "НЕ   "} ${label}: ${detail}`);
    if (!ok) failed.push(label);
  };

  const quotes = [...body.matchAll(/„([^“”]+)[“”]|"([^"]+)"|«([^»]+)»/g)]
    .map((m) => (m[1] ?? m[2] ?? m[3]).trim())
    .filter((q) => q.split(/\s+/).length >= MIN_QUOTE_WORDS);
  report(quotes.length <= 1, "Цитати", `${quotes.length} (най-много 1)`);
  for (const quote of quotes) {
    const words = quote.split(/\s+/).length;
    if (words > MAX_QUOTE_WORDS) report(false, "Дължина на цитата", `${words} думи (най-много ${MAX_QUOTE_WORDS})`);
    if (bulgarian && !flat(original).includes(flat(quote.replace(/[.,]$/, "")))) {
      report(false, "Цитатът дословно", `не го намирам в оригинала: „${quote}“`);
    }
  }

  if (bulgarian) {
    // The one allowed quote matches the original by design.
    const compared = quotes.reduce((text, quote) => text.split(quote).join(" "), body);
    const overlap = overlapRatio(original, compared);
    report(overlap <= MAX_OVERLAP, "Съвпадение с оригинала", `${(overlap * 100).toFixed(1)}% (праг 10%)`);
    if (overlap > 0) console.log(`      общи фрази: ${sharedPhrases(original, compared, 8).join(" | ")}`);

    const sentences = everything.split(/(?<=[.!?])\s+|\n/);
    const { missing } = missingProperNouns(sentences, original);
    if (missing.length > 0) warnings.push(`имена, които не намирам в оригинала: ${missing.join(", ")}`);
  } else {
    warnings.push("ЧУЖД ЕЗИК: съвпадението по думи и имената не се проверяват. Сравни ръчно, че не е превод изречение по изречение.");
  }

  const unknown = unknownNumbers(everything, `${original}\n${draft.date}\n${name}`);
  report(unknown.length === 0, "Числа", unknown.length === 0 ? "всички са в оригинала" : `няма ги в оригинала: ${unknown.join(", ")}`);

  const mentions = countMentions(body, name);
  const inFirst = countMentions(draft.paragraphs[0], name) > 0;
  report(inFirst && mentions >= 2, "Източник", `${name} е назован ${mentions} пъти, в първия абзац: ${inFirst ? "да" : "не"}`);

  const listed = draft.paragraphs.filter((p) => /^\s*(?:[-•*#]|\d+[.)]\s)/m.test(p));
  report(listed.length === 0, "Без списъци и подзаглавия", listed.length === 0 ? "да" : `${listed.length} абзаца`);
  if (everything.includes("%")) warnings.push('използван е знакът %, по стила се пише "на сто"');

  warnings.forEach((w) => console.log(`ВНИМАНИЕ  ${w}`));
  console.log(failed.length === 0 ? "\nМИНАВА. Следва прочит по смисъл." : `\nНЕ МИНАВА: ${failed.join(", ")}`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main()
  .catch((error) => {
    console.error((error as Error).message);
    process.exitCode = 2;
  })
  .finally(() => process.exit());
