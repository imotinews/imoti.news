// The lead carousel at the top of the home page (decided 23.12.2026):
// three stories that change every 10 seconds. Only stories written by
// imoti.news with three figures on the picture. A story the owner makes a
// lead goes first and pushes the others down; the third drops out. Each stays
// a lead for two days. Empty places fill by themselves with such stories of
// the last week, our own analyses first. If there is none at all, the newest
// story with a picture.

export const LEAD_SLOTS = 3;
export const LEAD_DAYS = 2;
export const LEAD_INTERVAL_MS = 10_000;
// How far back stories are taken to fill an empty place.
export const LEAD_FILL_DAYS = 7;
// Figures a story needs on its picture to be a lead.
export const LEAD_STATS = 3;
// Marks a story written by imoti.news in its evidence record.
export const CLAUDE_WRITER = '"writer":"claude"';

const DAY = 24 * 60 * 60 * 1000;

export function leadCutoff(now = new Date()): Date {
  return new Date(now.getTime() - LEAD_DAYS * DAY);
}

export function leadUntil(since: Date): Date {
  return new Date(since.getTime() + LEAD_DAYS * DAY);
}

export function isActiveLead(heroSince: Date | null, now = new Date()): boolean {
  return Boolean(heroSince && heroSince >= leadCutoff(now));
}

export type LeadKind = "pinned" | "original" | "ours" | "latest";

export const LEAD_KIND_LABEL: Record<LeadKind, string> = {
  pinned: "избрана от теб",
  original: "сама: наш анализ с 3 числа",
  ours: "сама: най-новата с 3 числа",
  latest: "сама: няма новини с 3 числа, затова най-новата",
};

export function daysAgo(days: number, now = new Date()): Date {
  return new Date(now.getTime() - days * DAY);
}
