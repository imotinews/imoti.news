// The lead carousel at the top of the home page (decided 23.12.2026):
// three stories that change every 10 seconds. A story the owner makes a lead
// goes first and pushes the others down; the third drops out. Each stays a
// lead for two days. Empty places fill by themselves: first our own stories
// (marked imoti.news in the admin), then the newest market story, then the newest.

export const LEAD_SLOTS = 3;
export const LEAD_DAYS = 2;
export const LEAD_INTERVAL_MS = 10_000;
// How far back our own stories are taken to fill an empty place.
export const LEAD_ORIGINAL_DAYS = 7;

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

export type LeadKind = "pinned" | "original" | "market" | "latest";

export const LEAD_KIND_LABEL: Record<LeadKind, string> = {
  pinned: "избрана от теб",
  original: "сама: наша новина (imoti.news)",
  market: "сама: най-новата от „Пазар“",
  latest: "сама: най-новата",
};

export function daysAgo(days: number, now = new Date()): Date {
  return new Date(now.getTime() - days * DAY);
}
