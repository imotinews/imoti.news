import Link from "next/link";
import { parseImageStats } from "@/lib/image-stats";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { stockChoicesFor } from "@/lib/stock-choices";
import ArticleImagePanel from "@/components/admin/ArticleImagePanel";
import ArticleGalleryPanel from "@/components/admin/ArticleGalleryPanel";
import ArticleActionsPanel from "@/components/admin/ArticleActionsPanel";
import ArticlePlacementPanel from "@/components/admin/ArticlePlacementPanel";

export default async function ArticlePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [article, stockPhotos] = await Promise.all([
    prisma.article.findUnique({
      where: { id },
      include: { category: true, photos: { orderBy: { order: "asc" } } },
      omit: { evidence: false },
    }),
    stockChoicesFor(id),
  ]);

  if (!article) {
    notFound();
  }

  const paragraphs = article.rewrittenContent.split("\n").filter(Boolean);

  type Evidence = {
    recordedAt?: string;
    textReadFrom?: string;
    facts?: string[];
    quote?: { text: string; by: string } | null;
    overlapWithOriginal?: number | null;
    checks?: string[];
    writer?: "claude";
    sourceName?: string;
    sourceUrl?: string;
    review?: string[];
    originalText?: string;
  };
  let evidence: Evidence | null = null;
  if (article.evidence) {
    try {
      evidence = JSON.parse(article.evidence) as Evidence;
    } catch {
      evidence = null;
    }
  }

  return (
    <div>
      <Link href="/admin/articles" className="text-sm text-muted-foreground hover:text-primary">
        ← Обратно към новини
      </Link>

      <div className="mt-3 flex flex-col gap-6 lg:flex-row">
        <article className="min-w-0 flex-1 rounded-lg border border-border bg-background p-6">
          <span
            className={
              article.status === "published"
                ? "rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                : "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
            }
          >
            {article.status === "published" ? "Публикувана" : "Чернова"}
          </span>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="mt-2 text-base text-muted-foreground">{article.excerpt}</p>
          )}

          <div className="mt-6 space-y-4 text-sm leading-relaxed text-foreground">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
          {evidence?.writer === "claude" && (
            <details className="mt-8 rounded-md border border-border bg-muted p-4 text-sm">
              <summary className="cursor-pointer font-medium text-foreground">
                Доказателства за написването
              </summary>
              <div className="mt-3 space-y-3 text-muted-foreground">
                <p>
                  Написана от Claude като преразказ и проверена срещу оригинала.
                  {typeof evidence.overlapWithOriginal === "number"
                    ? ` Съвпадение на 5-думови фрази: ${(evidence.overlapWithOriginal * 100).toFixed(1)}% (праг 10%).`
                    : ""}
                </p>
                <p className="break-all">
                  Източник: {evidence.sourceName} ·{" "}
                  <a href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {evidence.sourceUrl}
                  </a>
                </p>
                <p className="font-medium text-foreground">Проверки</p>
                <ul className="list-disc space-y-1 pl-5">
                  {(evidence.checks ?? []).map((check, index) => (
                    <li key={index}>{check}</li>
                  ))}
                </ul>
                {(evidence.review?.length ?? 0) > 0 && (
                  <>
                    <p className="font-medium text-foreground">Поправки при прочита по смисъл</p>
                    <ul className="list-disc space-y-1 pl-5">
                      {evidence.review!.map((note, index) => (
                        <li key={index}>{note}</li>
                      ))}
                    </ul>
                  </>
                )}
                {evidence.originalText && (
                  <details>
                    <summary className="cursor-pointer font-medium text-foreground">
                      Копие на оригинала към датата на писане (само за админа)
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap text-xs">{evidence.originalText}</p>
                  </details>
                )}
                {evidence.recordedAt && <p className="text-xs">Записано: {new Date(evidence.recordedAt).toLocaleString("bg-BG")}</p>}
              </div>
            </details>
          )}
          {evidence && evidence.writer !== "claude" && (
            <details className="mt-8 rounded-md border border-border bg-muted p-4 text-sm">
              <summary className="cursor-pointer font-medium text-foreground">
                Доказателства за написването
              </summary>
              <div className="mt-3 space-y-3 text-muted-foreground">
                <p>
                  Текстът е написан от тези факти, не от изреченията на източника
                  {evidence.textReadFrom === "previous-text" ? " (оригиналната страница не беше достъпна)" : ""}.
                  {typeof evidence.overlapWithOriginal === "number"
                    ? ` Съвпадение на 5-думови фрази с оригинала: ${(evidence.overlapWithOriginal * 100).toFixed(1)}%.`
                    : ""}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {(evidence.facts ?? []).map((fact, index) => (
                    <li key={index}>{fact}</li>
                  ))}
                </ul>
                {evidence.quote && (
                  <p>
                    Цитат: „{evidence.quote.text}“ — {evidence.quote.by}
                  </p>
                )}
                {evidence.recordedAt && <p className="text-xs">Записано: {new Date(evidence.recordedAt).toLocaleString("bg-BG")}</p>}
              </div>
            </details>
          )}
        </article>

        <aside className="w-full shrink-0 lg:w-72">
          <ArticleActionsPanel
            article={article}
            secondaryHref={`/admin/articles/${article.id}/edit`}
            secondaryLabel="Редактирай"
          />

          <div className="mt-4">
            <ArticleImagePanel
              articleId={article.id}
              imageUrl={article.imageUrl}
              stockPhotos={stockPhotos}
              credit={{
                name: article.imageAttributionName,
                url: article.imageAttributionUrl,
                source: article.imageAttributionSource,
              }}
              takenFrom={{ url: article.imageSourceUrl, at: article.imageTakenAt }}
              stats={parseImageStats(article.imageStats)}
            />
          </div>

          <div className="mt-4">
            <ArticlePlacementPanel
              articleId={article.id}
              isPublished={article.status === "published"}
              heroSince={article.heroSince}
              firstHand={article.firstHand}
              statsCount={parseImageStats(article.imageStats).length}
              isOriginal={article.isOriginal}
            />
          </div>

          <div className="mt-4 rounded-lg border border-border bg-background p-4 text-sm">
            <h2 className="text-sm font-semibold text-foreground">Детайли</h2>
            <dl className="mt-3 space-y-2">
              <div>
                <dt className="text-xs text-muted-foreground">Източник</dt>
                <dd className="text-foreground">{article.sourceName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Оригинал</dt>
                <dd className="truncate">
                  <a
                    href={article.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {article.originalUrl}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Категория</dt>
                <dd className="text-foreground">{article.category?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">AI генерирана</dt>
                <dd className="text-foreground">{article.aiGenerated ? "Да" : "Не"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Създадена</dt>
                <dd className="text-foreground">{article.createdAt.toLocaleString("bg-BG")}</dd>
              </div>
              {article.publishedAt && (
                <div>
                  <dt className="text-xs text-muted-foreground">Публикувана</dt>
                  <dd className="text-foreground">{article.publishedAt.toLocaleString("bg-BG")}</dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      <ArticleGalleryPanel articleId={article.id} photos={article.photos} />
    </div>
  );
}
