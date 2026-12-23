import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";

// The search page (decided 23.12.2026): one tap on a chip filters (video, Plovdiv,
// a section, our analyses), a second row narrows the time, and typed words are
// matched patiently: endings dropped, Latin typing turned into Cyrillic, and if
// nothing has every word, stories with some of them are offered instead.

export type SearchKind = { id: string; label: string };

export const SEARCH_KINDS: SearchKind[] = [
  { id: "video", label: "Видео" },
  { id: "plovdiv", label: "Пловдив" },
  { id: "pazar-na-imoti", label: "Пазар" },
  { id: "stroitelstvo", label: "Строителство" },
  { id: "ipoteki-finansirane", label: "Финанси" },
  { id: "regulatsii-zakoni", label: "Регулации" },
  { id: "investitsii", label: "Инвестиции" },
  { id: "mezhdunarodni-pazari", label: "Международни" },
  { id: "saveti-dizain", label: "Дизайн" },
  { id: "bransh", label: "Бранш" },
  { id: "analizi", label: "Анализи на imoti.news" },
];

export const SEARCH_PERIODS = [
  { id: "sedmica", label: "Тази седмица", days: 7 },
  { id: "mesec", label: "Този месец", days: 31 },
  { id: "", label: "Всички", days: 0 },
] as const;

export const POPULAR_SEARCHES = ["цени в Пловдив", "наеми", "кредити", "Тракия", "ново строителство", "данък", "София", "Европа"];

export const PAGE_SIZE = 30;

// Latin typed on a phone without a Bulgarian keyboard ("plovdiv", "trakia").
const LATIN_PAIRS: [string, string][] = [
  ["sht", "щ"], ["zh", "ж"], ["ch", "ч"], ["sh", "ш"], ["yu", "ю"], ["ya", "я"], ["ts", "ц"], ["ia", "ия"],
  ["a", "а"], ["b", "б"], ["v", "в"], ["w", "в"], ["g", "г"], ["d", "д"], ["e", "е"], ["z", "з"], ["i", "и"],
  ["y", "й"], ["j", "й"], ["k", "к"], ["q", "к"], ["l", "л"], ["m", "м"], ["n", "н"], ["o", "о"], ["p", "п"],
  ["r", "р"], ["s", "с"], ["t", "т"], ["u", "у"], ["f", "ф"], ["h", "х"], ["c", "ц"], ["x", "кс"],
];

function toCyrillic(word: string): string {
  let out = "";
  let i = 0;
  while (i < word.length) {
    const pair = LATIN_PAIRS.find(([lat]) => word.startsWith(lat, i));
    if (pair) {
      out += pair[1];
      i += pair[0].length;
    } else {
      out += word[i];
      i += 1;
    }
  }
  return out;
}

// Drop the usual Bulgarian endings so "наеми" finds "наем" and "Тракия" finds "Тракия".
const ENDINGS = ["ите", "ата", "ото", "ове", "ища", "ния", "та", "то", "ът", "ят", "те", "и", "а", "я", "о", "е", "ъ"];
function stem(word: string): string {
  for (const end of ENDINGS) {
    if (word.endsWith(end) && word.length - end.length >= 3) return word.slice(0, -end.length);
  }
  return word;
}

const STOP_WORDS = new Set(["в", "на", "за", "и", "с", "от", "по", "до", "the", "in", "na", "za", "v"]);

// Each typed word becomes one or two stems (the Cyrillic version of Latin typing too).
export function queryTerms(query: string): string[][] {
  return query
    .toLowerCase()
    .replace(/[„“"'«».,;:!?()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    .slice(0, 6)
    .map((w) => {
      const forms = new Set([stem(w)]);
      if (/[a-z]/.test(w)) forms.add(stem(toCyrillic(w)));
      return [...forms].filter((f) => f.length >= 2);
    })
    .filter((forms) => forms.length > 0);
}

function wordFilter(forms: string[]): Prisma.ArticleWhereInput {
  return {
    OR: forms.flatMap((f) => [
      { title: { contains: f, mode: "insensitive" as const } },
      { excerpt: { contains: f, mode: "insensitive" as const } },
      { rewrittenContent: { contains: f, mode: "insensitive" as const } },
      { sourceName: { contains: f, mode: "insensitive" as const } },
    ]),
  };
}

function kindFilter(kind: string): Prisma.ArticleWhereInput {
  if (kind === "video") return { youtubeId: { not: null } };
  if (kind === "analizi") return { isOriginal: true };
  if (kind === "plovdiv") return wordFilter(["пловдив"]);
  if (SEARCH_KINDS.some((k) => k.id === kind)) return { category: { slug: kind } };
  return {};
}

function periodFilter(period: string): Prisma.ArticleWhereInput {
  const days = SEARCH_PERIODS.find((p) => p.id === period)?.days ?? 0;
  if (!days) return {};
  return { publishedAt: { gte: new Date(Date.now() - days * 86_400_000) } };
}

const select = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  imageUrl: true,
  youtubeId: true,
  sourceName: true,
  publishedAt: true,
  category: { select: { name: true, slug: true } },
} satisfies Prisma.ArticleSelect;

export type SearchHit = Prisma.ArticleGetPayload<{ select: typeof select }>;

export type SearchResult = {
  hits: SearchHit[];
  total: number;
  // true when nothing had every word and these have only some of them
  loose: boolean;
};

function score(hit: SearchHit, terms: string[][]): number {
  const title = hit.title.toLowerCase();
  const excerpt = (hit.excerpt ?? "").toLowerCase();
  let s = 0;
  for (const forms of terms) {
    if (forms.some((f) => title.includes(f))) s += 3;
    else if (forms.some((f) => excerpt.includes(f))) s += 1;
  }
  return s;
}

export async function searchArticles(opts: {
  query: string;
  kind: string;
  period: string;
  limit: number;
  excludeVideo?: boolean;
}): Promise<SearchResult> {
  const terms = queryTerms(opts.query);
  const base: Prisma.ArticleWhereInput[] = [live(), kindFilter(opts.kind), periodFilter(opts.period)];
  if (opts.excludeVideo) base.push({ youtubeId: null });

  if (terms.length === 0) {
    const where = { AND: base };
    const [hits, total] = await Promise.all([
      prisma.article.findMany({ where, select, orderBy: { publishedAt: "desc" }, take: opts.limit }),
      prisma.article.count({ where }),
    ]);
    return { hits, total, loose: false };
  }

  const run = async (where: Prisma.ArticleWhereInput) => {
    const found = await prisma.article.findMany({ where, select, orderBy: { publishedAt: "desc" }, take: 300 });
    // Headline matches first, newest first within the same weight.
    return found
      .map((hit, i) => ({ hit, s: score(hit, terms), i }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.hit);
  };

  let all = await run({ AND: [...base, ...terms.map(wordFilter)] });
  let loose = false;
  if (all.length === 0 && terms.length > 1) {
    all = await run({ AND: [...base, { OR: terms.map(wordFilter) }] });
    loose = all.length > 0;
  }
  return { hits: all.slice(0, opts.limit), total: all.length, loose };
}

// The stems to mark in a headline.
export function highlightPattern(query: string): RegExp | null {
  const forms = queryTerms(query).flat();
  if (forms.length === 0) return null;
  const escaped = forms.map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // The whole word from where the stem starts ("Траки" marks "Тракия").
  return new RegExp(`((?<!\\p{L})(?:${escaped.join("|")})\\p{L}*)`, "giu");
}
