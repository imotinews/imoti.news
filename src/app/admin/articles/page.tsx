import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteArticle, publishArticle, setArticleLead, unpublishArticle } from "@/lib/actions/articles";
import { getLeads } from "@/lib/queries";
import { CLAUDE_WRITER, LEAD_DAYS, LEAD_KIND_LABEL, LEAD_STATS, leadUntil } from "@/lib/leads";
import { parseImageStats } from "@/lib/image-stats";
import ArticleFilters from "@/components/admin/ArticleFilters";
import {
  articleListHref,
  sofiaDayStart,
  STATUS_TABS,
  todaysDraftsWhere,
  type ArticleFilterValues,
} from "@/lib/admin/article-list";

// Sentinel for "articles with no category at all" in the ?category= filter.
const NO_CATEGORY = "none";
// The list is cut here so it stays fast; the count above it says so.
const MAX_ROWS = 300;

type Status = "draft" | "published";


function periodWhere(period: string): Prisma.ArticleWhereInput {
  const range = (from: Date, to?: Date) => ({ gte: from, ...(to ? { lt: to } : {}) });
  let created: { gte: Date; lt?: Date } | null = null;
  if (period === "today") created = range(sofiaDayStart(0));
  else if (period === "yesterday") created = range(sofiaDayStart(1), sofiaDayStart(0));
  else if (period === "7d") created = range(sofiaDayStart(6));
  else if (period === "30d") created = range(sofiaDayStart(29));
  if (!created) return {};
  return { OR: [{ createdAt: created }, { publishedAt: created }, { status: "draft", updatedAt: created }] };
}

function dateLabel(date: Date) {
  return date.toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function GoogleNewsBadge({ on }: { on: boolean }) {
  if (!on) return null;
  return (
    <span
      title="Първоизточник: отива в Google News"
      className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800"
    >
      imoti.news · първоизточник
    </span>
  );
}

function RowActions({ id, status, stats }: { id: string; status: Status; stats: unknown }) {
  const canLead = parseImageStats(stats).length >= LEAD_STATS;
  return (
    <div className="flex items-center justify-end gap-3">
      {status === "published" && !canLead && (
        <Link
          href={`/admin/articles/${id}`}
          className="whitespace-nowrap text-xs text-muted-foreground hover:underline"
          title={`За водеща трябват ${LEAD_STATS} числа върху снимката`}
        >
          ★ трябват {LEAD_STATS} числа
        </Link>
      )}
      {status === "published" && canLead && (
        <form
          action={async () => {
            "use server";
            await setArticleLead(id, true);
          }}
        >
          <button type="submit" className="whitespace-nowrap text-primary hover:underline" title={`На първо място горе за ${LEAD_DAYS} дни`}>
            ★ Водеща
          </button>
        </form>
      )}
      {status === "published" ? (
        <form
          action={async () => {
            "use server";
            await unpublishArticle(id);
          }}
        >
          <button type="submit" className="text-muted-foreground hover:underline">
            Върни в чернова
          </button>
        </form>
      ) : (
        <form
          action={async () => {
            "use server";
            await publishArticle(id);
          }}
        >
          <button
            type="submit"
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:opacity-90"
          >
            Публикувай
          </button>
        </form>
      )}
      <Link href={`/admin/articles/${id}/edit`} className="text-primary hover:underline">
        Редактирай
      </Link>
      <form
        action={async () => {
          "use server";
          await deleteArticle(id);
        }}
      >
        <button type="submit" className="text-red-600 hover:underline">
          Изтрий
        </button>
      </form>
    </div>
  );
}

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<ArticleFilterValues>;
}) {
  const raw = await searchParams;
  // The main list shows the published news unless another tab is picked.
  const tab = raw.status === "draft" || raw.status === "all" ? raw.status : "published";
  const status: Status | undefined = tab === "all" ? undefined : tab;
  const period = ["today", "yesterday", "7d", "30d"].includes(raw.period ?? "") ? raw.period! : "all";
  const values: ArticleFilterValues = {
    ...raw,
    status: tab === "published" ? undefined : tab,
    period: period === "all" ? undefined : period,
  };

  const base = periodWhere(period);
  const filters: Prisma.ArticleWhereInput[] = [base];
  if (raw.category === NO_CATEGORY) filters.push({ categoryId: null });
  else if (raw.category) filters.push({ category: { slug: raw.category } });
  if (raw.source) filters.push({ sourceName: raw.source });
  if (raw.q) filters.push({ title: { contains: raw.q, mode: "insensitive" } });
  if (raw.image === "yes") filters.push({ imageUrl: { not: null } });
  if (raw.image === "no") filters.push({ imageUrl: null });
  if (raw.writer === "new") filters.push({ evidence: { contains: CLAUDE_WRITER } });
  if (raw.writer === "old") {
    filters.push({ OR: [{ evidence: null }, { NOT: { evidence: { contains: CLAUDE_WRITER } } }] });
  }
  const statusWhere: Prisma.ArticleWhereInput[] = status ? [{ status }] : [];
  const where: Prisma.ArticleWhereInput = { AND: [...filters, ...statusWhere] };

  const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
    raw.sort === "newest"
      ? [{ createdAt: "desc" }]
      : raw.sort === "oldest"
        ? [{ createdAt: "asc" }]
        : raw.sort === "published" || tab === "published"
          ? [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }]
          : [{ status: "asc" }, { updatedAt: "desc" }]; // drafts first (enum order), newest first

  const [leads, todays, articles, total, statusCounts, categories, categoryCounts, sourceCounts] = await Promise.all([
    getLeads(),
    prisma.article.findMany({ where: todaysDraftsWhere(), include: { category: true }, orderBy: { updatedAt: "desc" } }),
    prisma.article.findMany({ where, include: { category: true }, orderBy, take: MAX_ROWS }),
    prisma.article.count({ where }),
    prisma.article.groupBy({ by: ["status"], where: { AND: filters }, _count: { _all: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    // Counts follow the period and the tab only (not the other filters), so
    // each dropdown entry shows how many articles picking it would give.
    prisma.article.groupBy({ by: ["categoryId"], where: { AND: [base, ...statusWhere] }, _count: { _all: true } }),
    prisma.article.groupBy({
      by: ["sourceName"],
      where: { AND: [base, ...statusWhere] },
      _count: { _all: true },
      orderBy: { sourceName: "asc" },
    }),
  ]);

  const countByStatus = new Map(statusCounts.map((s) => [s.status, s._count._all]));
  const tabCount = (value: string) =>
    value === "all"
      ? (countByStatus.get("draft") ?? 0) + (countByStatus.get("published") ?? 0)
      : (countByStatus.get(value as Status) ?? 0);

  const countByCategoryId = new Map(categoryCounts.map((c) => [c.categoryId, c._count._all]));
  const categoryOptions = [
    ...categories.map((c) => ({ value: c.slug, label: `${c.name} (${countByCategoryId.get(c.id) ?? 0})` })),
    { value: NO_CATEGORY, label: `Без категория (${countByCategoryId.get(null) ?? 0})` },
  ];
  const sourceOptions = sourceCounts.map((s) => ({ value: s.sourceName, label: `${s.sourceName} (${s._count._all})` }));
  // Keep a picked source in the list even when the period has none of it.
  if (raw.source && !sourceOptions.some((o) => o.value === raw.source)) {
    sourceOptions.unshift({ value: raw.source, label: `${raw.source} (0)` });
  }

  const tabClass = (active: boolean) =>
    active ? "font-semibold text-primary" : "text-muted-foreground hover:text-primary";

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Новини</h1>
        <Link
          href="/admin/articles/new"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:opacity-90"
        >
          + Нова новина
        </Link>
      </div>

      {/* The lead carousel on the home page as it is right now (lib/leads.ts). */}
      <section className="mt-5 rounded-lg border border-border bg-background">
        <h2 className="border-b border-border px-4 py-3 text-base font-semibold text-foreground">
          Водещи на началната сега
          <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
            Само новини с {LEAD_STATS} числа върху снимката. „★ Водеща“ я слага първа за {LEAD_DAYS} дни. Празните места се пълнят сами с наши новини с {LEAD_STATS} числа от последната седмица, първо анализите.
          </span>
        </h2>
        <ol>
          {leads.map(({ article, kind }, i) => (
            <li
              key={article.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2.5 last:border-0"
            >
              <div className="min-w-0 flex-1">
                <span className="mr-2 font-bold text-primary">{i + 1}.</span>
                <Link href={`/admin/articles/${article.id}`} className="font-medium text-foreground hover:text-primary hover:underline">
                  {article.title}
                </Link>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {LEAD_KIND_LABEL[kind]}
                  {kind === "pinned" && article.heroSince && `, до ${dateLabel(leadUntil(article.heroSince))}`}
                </div>
              </div>
              {kind === "pinned" && (
                <form
                  action={async () => {
                    "use server";
                    await setArticleLead(article.id, false);
                  }}
                >
                  <button type="submit" className="text-sm text-muted-foreground hover:underline">
                    Махни
                  </button>
                </form>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Today's new drafts: the "notification" to review first. */}
      {todays.length > 0 ? (
        <section className="mt-5 rounded-lg border-2 border-accent bg-accent/5">
          <h2 className="flex items-center gap-2 border-b border-accent/30 px-4 py-3 text-base font-semibold text-foreground">
            <span className="rounded-full bg-accent px-2 py-0.5 text-sm font-bold leading-none text-white">
              {todays.length}
            </span>
            Нови за преглед днес
          </h2>
          <ul>
            {todays.map((article) => (
              <li
                key={article.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-accent/20 px-4 py-3 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/admin/articles/${article.id}`}
                    className="font-medium text-foreground hover:text-primary hover:underline"
                  >
                    {article.title}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {article.sourceName} · {article.category?.name ?? "без категория"} · {dateLabel(article.updatedAt)}
                    <GoogleNewsBadge on={article.firstHand} />
                    {!article.imageUrl && <span className="text-amber-700"> · без снимка</span>}
                  </div>
                </div>
                <RowActions id={article.id} status={article.status} stats={article.imageStats} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-5 rounded-lg border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
          Днес още няма нови чернови за преглед.
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold text-foreground">Всички новини</h2>

      <div className="mt-3 flex gap-4 text-sm">
        {STATUS_TABS.map((t) => (
          <Link
            key={t.value}
            href={articleListHref({ ...values, status: t.value === "published" ? undefined : t.value })}
            className={tabClass(tab === t.value)}
          >
            {t.label} ({tabCount(t.value)})
          </Link>
        ))}
      </div>

      <ArticleFilters values={values} categoryOptions={categoryOptions} sourceOptions={sourceOptions} />

      <p className="mt-3 text-xs text-muted-foreground">
        Показани: {articles.length}
        {total > articles.length && ` от ${total} (стесни филтрите или потърси, за да видиш останалите)`}
      </p>

      <div className="mt-2 overflow-x-auto rounded-lg border border-border bg-background">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Заглавие</th>
              <th className="px-4 py-3 font-medium">Източник</th>
              <th className="px-4 py-3 font-medium">Категория</th>
              <th className="px-4 py-3 font-medium">Статус</th>
              <th className="px-4 py-3 font-medium">Дата</th>
              <th className="px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {articles.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                  Няма новини по тези филтри.
                </td>
              </tr>
            )}
            {articles.map((article) => (
              <tr key={article.id} className="border-b border-border last:border-0">
                <td className="max-w-xs px-4 py-3 text-foreground">
                  <Link href={`/admin/articles/${article.id}`} className="hover:text-primary hover:underline">
                    {article.title}
                  </Link>
                  {article.excerpt && (
                    <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{article.excerpt}</div>
                  )}
                  {!article.imageUrl && <div className="mt-0.5 text-xs text-amber-700">без снимка</div>}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {article.sourceName}
                  {article.aiGenerated && <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs">AI</span>}
                  <GoogleNewsBadge on={article.firstHand} />
                </td>
                <td className="px-4 py-3 text-muted-foreground">{article.category?.name ?? "—"}</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      article.status === "published"
                        ? "rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                        : "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                    }
                  >
                    {article.status !== "published"
                      ? "Чернова"
                      : article.publishedAt && article.publishedAt > new Date()
                        ? "Излиза по-късно"
                        : "Публикувана"}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                  {article.status === "published" && article.publishedAt ? (
                    <div>
                      {article.publishedAt > new Date() ? "Излиза" : "Публикувана"} {dateLabel(article.publishedAt)}
                    </div>
                  ) : (
                    <div>Създадена {dateLabel(article.createdAt)}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <RowActions id={article.id} status={article.status} stats={article.imageStats} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
