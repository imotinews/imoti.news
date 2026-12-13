// Shared by the admin news list (server) and its filters (client).
import type { Prisma } from "@prisma/client";

// Drafts made or rewritten today (Bulgarian time). The night retelling keeps an
// old article's creation date, so the rewrite time counts too.
export function todaysDraftsWhere(): Prisma.ArticleWhereInput {
  const today = { gte: sofiaDayStart(0) };
  return { status: "draft", OR: [{ createdAt: today }, { updatedAt: today }] };
}

export type ArticleFilterValues = {
  status?: string;
  period?: string;
  category?: string;
  source?: string;
  q?: string;
  image?: string;
  writer?: string;
  sort?: string;
};

// Every filter lives in the URL, so a filtered list can be bookmarked and the
// status tabs can carry the other filters along.
export function articleListHref(values: ArticleFilterValues) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/admin/articles?${qs}` : "/admin/articles";
}

export const PERIOD_OPTIONS = [
  { value: "all", label: "Целия период" },
  { value: "today", label: "Днес" },
  { value: "yesterday", label: "Вчера" },
  { value: "7d", label: "Последните 7 дни" },
  { value: "30d", label: "Последните 30 дни" },
];

export const STATUS_TABS = [
  { value: "published", label: "Публикувани" },
  { value: "draft", label: "Чернови" },
  { value: "all", label: "Всички" },
];

// Start of a Bulgarian calendar day (Europe/Sofia), `daysAgo` days back, as a UTC Date.
export function sofiaDayStart(daysAgo = 0): Date {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Sofia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now); // YYYY-MM-DD
  const [y, m, d] = parts.split("-").map(Number);
  // Offset of Sofia from UTC right now, in minutes (+120 in winter, +180 in summer).
  const sofiaNow = new Date(now.toLocaleString("en-US", { timeZone: "Europe/Sofia" }));
  const utcNow = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const offsetMin = Math.round((sofiaNow.getTime() - utcNow.getTime()) / 60000);
  return new Date(Date.UTC(y, m - 1, d - daysAgo) - offsetMin * 60000);
}
