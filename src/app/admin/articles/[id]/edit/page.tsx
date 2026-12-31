import Link from "next/link";
import { parseImageStats } from "@/lib/image-stats";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { stockChoicesFor } from "@/lib/stock-choices";
import { updateArticle } from "@/lib/actions/articles";
import ArticleForm from "@/components/admin/ArticleForm";
import ArticleImagePanel from "@/components/admin/ArticleImagePanel";
import ArticleGalleryPanel from "@/components/admin/ArticleGalleryPanel";
import ArticleActionsPanel from "@/components/admin/ArticleActionsPanel";
import ArticlePlacementPanel from "@/components/admin/ArticlePlacementPanel";
import { youtubeWatchUrl } from "@/lib/youtube";

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [article, categories, stockPhotos] = await Promise.all([
    prisma.article.findUnique({ where: { id }, include: { photos: { orderBy: { order: "asc" } } } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    stockChoicesFor(id),
  ]);

  if (!article) {
    notFound();
  }

  return (
    <div>
      <Link
        href={`/admin/articles/${article.id}`}
        className="text-sm text-muted-foreground hover:text-primary"
      >
        ← Обратно към прегледа
      </Link>

      <h1 className="mt-3 text-2xl font-bold tracking-tight text-foreground">Редакция на новина</h1>

      <div className="mt-6 flex flex-col gap-6 lg:flex-row">
        <div className="min-w-0 flex-1">
          <ArticleForm
            action={updateArticle.bind(null, article.id)}
            categoryOptions={categories}
            defaultValues={{
              title: article.title,
              content: article.rewrittenContent,
              categoryId: article.categoryId,
              sourceName: article.sourceName,
              originalUrl: article.originalUrl,
              youtubeUrl: article.youtubeId ? youtubeWatchUrl(article.youtubeId) : "",
              status: article.status,
            }}
          />
        </div>

        <aside className="w-full shrink-0 lg:w-72">
          <ArticleActionsPanel
            article={article}
            secondaryHref={`/admin/articles/${article.id}`}
            secondaryLabel="Преглед"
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
        </aside>
      </div>

      <ArticleGalleryPanel articleId={article.id} photos={article.photos} />
    </div>
  );
}
