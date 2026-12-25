import { fetchWithTimeout, readHtml } from "./fetch-with-timeout";
import type { FeedItem } from "./types";

// Държавен вестник (decided 26.12.2026): the first source for laws, regulations,
// detailed plans and expropriations. The front page lists only the official
// section of the newest issue; every act and every notice of the unofficial
// section (municipal plans, expropriations) has its own page, showMaterialDV.jsp.
// The page numbers of several issues are mixed, and pages of an issue that is not
// out yet already open. Those are never used before the issue's own date.

const BASE = "https://dv.parliament.bg/DVWeb/";
export const DV_HOST = "dv.parliament.bg";
// How far back from the newest official act a new issue's pages can be, and how
// many empty numbers after it mean that there is nothing more.
const LOOK_BACK = 450;
const EMPTY_TAIL = 40;
const MAX_AHEAD = 250;

export type DvItem = FeedItem & { official: boolean; section: string; institution: string; text: string };
export type DvVerdict = "write" | "list" | "skip";
/** What is already read: kept in drafts/inbox/.dv-state.json by the collector. */
export type DvState = { issue: string; done: number[]; future: Record<string, string> };
export const EMPTY_DV_STATE: DvState = { issue: "", done: [], future: {} };

const TOPICS =
  /имот|жилищ|сград|строител|строеж|кадаст|устройствен|ПУП|устройство на територията|устройство на черноморското|отчужд|етажната собственост|общинската собственост|държавната собственост|закона за собствеността|земеделските земи|местните данъци|(?:^|[^а-я])наем|ипотек|енергийната ефективност|санир|нотари|вписван|благоустройств|проектиране|техническите правила|национален обект|обект с национално значение|концеси|добавената стойност|доходите на физическите лица|потребителския кредит|кредитните институции/i;
const NOT_OURS = /интелектуалната собственост|индустриалната собственост|устройствен(?:ия)? правилник/i;
// A law about something else often changes a property law in its final provisions.
const AMENDS =
  /В (?:Закона|Кодекса) за (?:устройство(?:то)? на (?:територията|черноморското)|кадастъра|собствеността|държавната собственост|общинската собственост|управление на етажната|местните данъци|данък върху добавената|данъците върху доходите|кредитите за недвижими|потребителския кредит|кредитните институции|опазване на земеделските|енергийната ефективност|задълженията и договорите|нотариусите|частните съдебни)[^\n]{0,90}\(обн/i;
const STATE_BUDGET = /^Закон за държавния бюджет/i;
// Many plans and expropriations are titled only "Заповед № …" or "Решение № …": the text decides.
const BARE_TITLE = /^(?:заповед|решение|постановление|разрешение|обявление)\s*№?/i;
const TEXT_TOPICS =
  /подроб(?:ен|ния) устройствен план|парцеларен план|общ(?:ия)? устройствен план|отчужд|поземлен(?:ия)? имот|поземлени(?:те)? имоти|недвижим(?:ия)? имот|недвижими(?:те)? имоти|разрешение за строеж|кадастрална(?:та)? карта|новообразувани(?:те)? имоти/gi;
// Cables, pipes and access roads: hundreds of small notices, never a story by themselves.
const NETWORKS = /кабел|електро|трасе|водопровод|водоснабд|канализац|оптичн|газопровод|топлопровод|БКТП|транспортен достъп|кВ|kV/i;
const EXPROPRIATION = /отчужд/i;
const DETAILED_PLAN = /ПУП|устройствен план/i;
const SMALL = /подземни богатства|за възлагане на недвижим имот/i;
// "ул. Раковски" and "ул. Ал. Стамболийски" are in every town: not the municipalities.
const STREET = /(?:ул|бул|пл)\.\s*[„"“]?(?:[А-Я][а-я]*\.?\s*){1,3}/g;
const PLOVDIV =
  /пловдив|асеновград|„?"?марица"|"родопи"|карлово|раковски|садово|стамболийски|съединение|хисаря|калояново|първомай|куклен|сопот|лъки|брезово|кричим|перущица/i;

/** "write" = to the writing queue; "list" = one line in the morning report; "skip" = not ours. */
export function dvVerdict(item: DvItem): DvVerdict {
  if (NOT_OURS.test(item.title)) return "skip";
  const inTitle = TOPICS.test(item.title);
  const bare = BARE_TITLE.test(item.title);
  const textHits = (item.text.match(TEXT_TOPICS) ?? []).length;
  if (item.official) {
    if (STATE_BUDGET.test(item.title) && !AMENDS.test(item.text)) return "list";
    return inTitle || AMENDS.test(item.text) || (bare && textHits >= 2) ? "write" : "skip";
  }

  // Unofficial section: courts, contests, lost documents are out; only institutions and municipalities.
  if (!/ведомства|общини/i.test(item.section)) return "skip";
  if (!inTitle && !(bare && textHits >= 1)) return "skip";
  if (SMALL.test(item.title)) return "list";
  // A bare title says nothing: the first lines of the text tell what and where.
  const about = bare ? `${item.title} ${item.text.slice(0, 900)}` : item.title;
  const plovdiv = PLOVDIV.test(`${item.institution} ${about}`.replace(STREET, " "));
  const networks = NETWORKS.test(about);
  // A plan that only moves a street line mentions expropriation too: not a story outside Plovdiv.
  const expropriation = EXPROPRIATION.test(item.title) || (EXPROPRIATION.test(item.text) && !DETAILED_PLAN.test(item.title));
  if (expropriation) return networks && !plovdiv ? "list" : "write";
  if (networks) return plovdiv || bare ? "list" : "skip";
  return plovdiv ? "write" : "list";
}

const decode = (s: string) =>
  s
    .replace(/&#160;|&nbsp;/g, " ")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&bdquo;/g, "„")
    .replace(/&[lr]dquo;/g, "“")
    .replace(/&sect;/g, "§")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const clean = (s: string) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const cleanText = (s: string) =>
  decode(
    s
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
      .replace(/\s+/g, " ")
      .replace(/<br\s*\/?>|<\/(?:p|tr|div|li|h\d)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    // What Word leaves at the top of the notices.
    .replace(/^\s*\d+x\d+\s+Normal[\s\S]{0,80}?MicrosoftInternetExplorer4\s*/, "")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

// "23.12.2026" -> Date (noon UTC, so the day never shifts).
const issueDate = (d: string) => {
  const m = d.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  return m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12)) : null;
};
const isOut = (date: Date) => date.toISOString().slice(0, 10) <= new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });

const materialUrl = (id: number) => `${BASE}showMaterialDV.jsp?idMat=${id}`;

async function page(url: string): Promise<string> {
  const res = await fetchWithTimeout(url, { headers: { "User-Agent": "imoti.news scraper (+https://imoti.news)" } }, 30000);
  // 403/429: the site does not want this now. Stop, never push on.
  if (!res.ok) throw new Error(`Държавен вестник върна ${res.status}`);
  return readHtml(res);
}

export function parseDvMaterial(html: string, url: string): DvItem | null {
  const institution = clean(html.match(/class="titleHead">([\s\S]*?)<\/div><\/td>/)?.[1] ?? "");
  const mark = clean(html.match(/<span class="mark">(брой:[\s\S]*?)<\/span>/)?.[1] ?? "");
  const head = html.match(/<span class="tdHead1">([\s\S]*?)<\/span>/);
  const publishedAt = issueDate(mark);
  if (!head || !publishedAt) return null;
  const issue = mark.match(/брой:\s*(\d+)/)?.[1] ?? "?";
  const [kind, section = ""] = mark.replace(/^.*?г\.\s*/, "").split(" / ");
  return {
    url,
    title: clean(head[1]),
    publishedAt,
    institution,
    section,
    official: !/неофициален/i.test(kind),
    summary: `${institution}. Държавен вестник, бр. ${issue} от ${mark.match(/от дата ([\d.]+\d)/)?.[1] ?? ""} г., ${kind.toLowerCase()}`,
    text: cleanText(html.slice((head.index ?? 0) + head[0].length)),
  };
}

/**
 * Everything published since the last read issue. One request when there is no
 * new issue. Save `next` only after the items are stored.
 */
export async function fetchDvItems(state: DvState): Promise<{ items: DvItem[]; next: DvState }> {
  const home = await page(`${BASE}index.faces`);
  const head = clean(home.match(/Брой:\s*[^<]*/)?.[0] ?? "");
  const official = [...home.matchAll(/showMaterialDV\.jsp\?idMat=(\d+)/g)].map((m) => Number(m[1]));
  if (!head || official.length === 0) throw new Error("Държавен вестник: съдържанието на броя не се разчете");
  if (head === state.issue) return { items: [], next: state };

  const newest = Math.max(...official);
  const done = new Set(state.done);
  const future: Record<string, string> = { ...state.future };
  const items: DvItem[] = [];
  let empty = 0;

  const read = async (id: number) => {
    if (done.has(id) || (future[id] && !isOut(new Date(future[id])))) {
      empty = 0;
      return;
    }
    const item = parseDvMaterial(await page(materialUrl(id)), materialUrl(id));
    if (!item) {
      empty += 1; // may be filled later: not marked as read
      return;
    }
    empty = 0;
    if (!isOut(item.publishedAt!)) {
      future[id] = item.publishedAt!.toISOString();
      return;
    }
    delete future[id];
    done.add(id);
    items.push(item);
  };

  // An odd official act can have a much older number.
  for (const id of official.filter((n) => n < newest - LOOK_BACK)) await read(id);
  for (let id = newest - LOOK_BACK; id <= newest + MAX_AHEAD; id++) {
    if (id > newest && empty >= EMPTY_TAIL) break;
    await read(id);
  }

  const floor = newest - 2 * LOOK_BACK;
  return {
    items,
    next: { issue: head, done: [...done].filter((n) => n > floor || official.includes(n)).sort((a, b) => a - b), future },
  };
}
