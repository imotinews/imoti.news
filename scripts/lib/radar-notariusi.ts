// Internal radar (decided 21.12.2026, two-day trial): tells Ivaylo when a notary
// from the Notary Chamber register, or the Chamber itself, is mentioned in what
// we collect. Only for him: nothing from here is published. The register copy
// lives in drafts/notariusi/ (never in git, never on the site).
import { existsSync, readdirSync, readFileSync, appendFileSync } from "node:fs";
import path from "node:path";

type Notary = { номер: string; име: string; вид: string; град: string };
type Matcher = { notary: Notary; pair: string; full: string };

const DIR = path.join(process.cwd(), "drafts", "notariusi");
const CHAMBER = /Нотариалн(?:а|ата) камара/;
// A name counts with the word нотариус (any form) nearby, or written with all three
// names. The town alone is not enough: Иван Иванов in Перник is a footballer too.
const CONTEXT_CHARS = 120;

let matchers: Matcher[] | null = null;

function load(): Matcher[] {
  if (matchers) return matchers;
  matchers = [];
  if (!existsSync(DIR)) return matchers;
  const file = readdirSync(DIR).filter((f) => /^notariusi-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().at(-1);
  if (!file) return matchers;
  const rows = (JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as { записи: Notary[] }).записи;
  for (const notary of rows) {
    const parts = notary.име.split(/\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    matchers.push({ notary, pair: `${parts[0]} ${parts[parts.length - 1]}`, full: parts.join(" ") });
  }
  return matchers;
}

const snippet = (text: string, at: number, length: number) =>
  text
    .slice(Math.max(0, at - CONTEXT_CHARS), at + length + CONTEXT_CHARS)
    .replace(/\s+/g, " ")
    .trim();

// All three names in the text: counted without the word нотариус.
function parts3(text: string, fullName: string, notary: Notary) {
  if (fullName.split(" ").length < 3) return null;
  const at = text.indexOf(fullName);
  if (at === -1) return null;
  return (meta: { source: string; title: string; url: string }) =>
    `НОТАРИУС ${notary.име} (№ ${notary.номер}, ${notary.вид}, ${notary.град}) | ${meta.source} | ${meta.title} | ${meta.url} | „…${snippet(text, at, fullName.length)}…“`;
}

// Looks through one collected text; writes any hit to radar-notariusi.txt in the day's folder.
export function radarScan(folder: string, meta: { source: string; title: string; url: string }, text: string) {
  const full = `${meta.title}\n${text}`;
  const lines: string[] = [];

  for (const { notary, pair, full: fullName } of load()) {
    const byFullName = parts3(full, fullName, notary);
    if (byFullName) {
      lines.push(byFullName(meta));
      continue;
    }
    let at = full.indexOf(pair);
    while (at !== -1) {
      const around = full.slice(Math.max(0, at - CONTEXT_CHARS), at + pair.length + CONTEXT_CHARS);
      if (/нотариус/i.test(around)) {
        lines.push(`НОТАРИУС ${notary.име} (№ ${notary.номер}, ${notary.вид}, ${notary.град}) | ${meta.source} | ${meta.title} | ${meta.url} | „…${snippet(full, at, pair.length)}…“`);
        break;
      }
      at = full.indexOf(pair, at + pair.length);
    }
  }

  const chamber = full.search(CHAMBER);
  if (chamber !== -1) {
    lines.push(`КАМАРАТА | ${meta.source} | ${meta.title} | ${meta.url} | „…${snippet(full, chamber, 20)}…“`);
  }

  if (lines.length > 0) appendFileSync(path.join(folder, "radar-notariusi.txt"), lines.join("\n") + "\n", "utf8");
  return lines.length;
}
