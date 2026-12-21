// Calendar of industry events (decided 22.12.2026). Dates are plain calendar days
// (Postgres DATE), read back as midnight UTC, so they are formatted in UTC.

// Today's calendar day in Sofia, as midnight UTC (comparable with starts_on/ends_on).
export function sofiaToday(): Date {
  return new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" }));
}

// Published and not over yet: ends today or later (one-day events: starts today or later).
export function upcomingEvents() {
  const today = sofiaToday();
  return {
    published: true,
    OR: [{ endsOn: { gte: today } }, { endsOn: null, startsOn: { gte: today } }],
  };
}

const day = (date: Date, withYear: boolean) =>
  date.toLocaleDateString("bg-BG", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  });

// "15 януари 2027 г." or "15 – 17 януари 2027 г." or "30 януари – 2 февруари 2027 г."
export function formatEventDates(startsOn: Date, endsOn: Date | null): string {
  if (!endsOn || endsOn.getTime() === startsOn.getTime()) return day(startsOn, true);
  const sameMonth =
    startsOn.getUTCFullYear() === endsOn.getUTCFullYear() && startsOn.getUTCMonth() === endsOn.getUTCMonth();
  if (sameMonth) return `${startsOn.getUTCDate()} – ${day(endsOn, true)}`;
  const sameYear = startsOn.getUTCFullYear() === endsOn.getUTCFullYear();
  return `${day(startsOn, !sameYear)} – ${day(endsOn, true)}`;
}

export const monthHeading = (date: Date) =>
  date.toLocaleDateString("bg-BG", { timeZone: "UTC", month: "long", year: "numeric" }).replace(" г.", "");
