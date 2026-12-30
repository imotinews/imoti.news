import { JSDOM } from "jsdom";

// Reads one press release of the National Statistical Institute (nsi.bg):
// used by scripts/nsi.ts and scripts/parvoiztochnik.ts.

export const clean = (s: string | null | undefined) => (s ?? "").replace(/[\s\u00a0]+/g, " ").trim();


export const pageOf = (html: string) => new JSDOM(html).window.document as Document;

export type Parsed = { date: Date; text: string; tables: string[][][] };

/** The release itself: its date, its text up to the notes on method, and the tables after it. */
export function parseRelease(html: string, title: string): Parsed {
  const doc = pageOf(html);
  const tables = [...doc.querySelectorAll("table")].map((t) =>
    [...t.querySelectorAll("tr")].map((r) => [...r.querySelectorAll("th,td")].map((c) => clean(c.textContent))),
  );
  doc.querySelectorAll("script,style,table").forEach((el) => el.remove());
  doc.querySelectorAll("p,div,h1,h2,h3,h4,h5,li,br").forEach((el) => el.append("\n"));
  const lines = (doc.body.textContent ?? "").split("\n").map(clean).filter(Boolean);
  const dateAt = lines.findIndex((l) => /^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/.test(l));
  if (dateAt < 0) throw new Error(`не личи датата на „${title}“: страницата може да е сменена`);
  const [d, m, y] = lines[dateAt].slice(0, 10).split(".").map(Number);
  const rest = lines.slice(dateAt + 1);
  const end = rest.findIndex((l) => /^(Методологични бележки|Сподели)/.test(l));
  if (end < 0) throw new Error(`не личи краят на „${title}“: страницата може да е сменена`);
  const text = rest.slice(0, end).filter((l) => l !== title && !/^(Свали|Карта|Инфографика|Фиг\. \d)/.test(l));
  if (text.join(" ").length < 200) throw new Error(`„${title}“ излезе почти празно: страницата може да е сменена`);
  return { date: new Date(Date.UTC(y, m - 1, d)), text: text.join("\n"), tables };
}
