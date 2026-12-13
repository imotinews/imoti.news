import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import AdSlotContainer from "@/components/ads/AdSlotContainer";
import NewsletterForm from "@/components/layout/NewsletterForm";
import ArticleImage from "@/components/articles/ArticleImage";
import { getPublishedBySlug } from "@/lib/queries";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { isMeaningfulImage } from "@/lib/images/meaningful";
import ArticleBody, { parseArticleBlocks } from "@/components/articles/ArticleBody";
import ShareButtons from "@/components/articles/ShareButtons";

function formatDate(date: Date | null) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("bg-BG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedBySlug(slug);

  if (!article) {
    return { title: "Новината не е намерена" };
  }

  const description = article.excerpt ?? article.rewrittenContent.slice(0, 160);
  const url = siteUrl(`/statia/${article.slug}`);

  return {
    title: article.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      title: article.title,
      description,
      url,
      publishedTime: article.publishedAt?.toISOString(),
      section: article.category?.name,
    },
    twitter: {
      card: "summary",
      title: article.title,
      description,
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getPublishedBySlug(slug);

  if (!article) {
    notFound();
  }

  const blocks = parseArticleBlocks(article.rewrittenContent);
  const firstHalf = blocks.slice(0, Math.ceil(blocks.length / 2));
  const secondHalf = blocks.slice(Math.ceil(blocks.length / 2));
  const showImage = isMeaningfulImage(article.imageUrl);
  const articleUrl = siteUrl(`/statia/${article.slug}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt ?? undefined,
    datePublished: article.publishedAt?.toISOString(),
    dateModified: article.updatedAt.toISOString(),
    articleSection: article.category?.name,
    mainEntityOfPage: siteUrl(`/statia/${article.slug}`),
    publisher: {
      "@type": "Organization",
      name: "imoti.news",
    },
    isBasedOn: article.isOriginal ? undefined : article.originalUrl,
  };

  return (
    <Container>
      {/* eslint-disable-next-line react/no-danger */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="grid gap-10 py-8 lg:grid-cols-[1fr_300px]">
        <article className="min-w-0">
          {article.category && (
            <Link
              href={`/kategoriya/${article.category.slug}`}
              className="inline-block rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
            >
              {article.category.name}
            </Link>
          )}

          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
            {article.title}
          </h1>

          <p className="mt-3 text-base text-muted-foreground">
            {formatDate(article.publishedAt)}
          </p>

          {showImage && (
            <div className="mt-5">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg">
                <ArticleImage src={article.imageUrl} alt={article.title} sizes="(min-width: 1024px) 66vw, 100vw" />
              </div>
            </div>
          )}

          {article.isCard && (
            <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Откъс от {article.sourceName}
              {article.sourceAuthor && article.sourceAuthor.includes(" ") ? ` · ${article.sourceAuthor}` : ""}
            </p>
          )}

          <div className={article.isCard ? "mt-2" : "mt-6"}>
            <ArticleBody blocks={firstHalf} />
          </div>

          {article.isCard && (
            <a
              href={article.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block rounded-md border border-border px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-muted"
            >
              Прочетете цялата статия в {article.sourceName} →
            </a>
          )}

          {secondHalf.length > 0 && (
            <>
              <div className="my-8">
                <AdSlotContainer position="in_article" />
              </div>
              <div className="my-8 rounded-lg border border-border bg-muted p-5">
                <p className="text-sm font-semibold text-foreground">
                  Абонирай се за бюлетина на imoti.news
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Топ новините за имоти всяка седмица в твоята пощенска кутия.
                </p>
                <div className="mt-3">
                  <NewsletterForm />
                </div>
              </div>
              <ArticleBody blocks={secondHalf} />
            </>
          )}

          {article.photos.length > 0 && (
            <div className="mt-8">
              <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Галерия
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {article.photos.map((photo) => (
                  <figure key={photo.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption ?? article.title}
                      className="aspect-[4/3] w-full rounded-md object-cover"
                    />
                    {photo.caption && (
                      <figcaption className="mt-1 text-sm text-muted-foreground">
                        {photo.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          )}

          <ShareButtons url={articleUrl} title={article.title} />

          {!article.isOriginal && !article.isCard && (
            <div className="mt-8 rounded-md border border-border bg-muted p-4 text-base text-muted-foreground">
              Източник: {article.sourceName} —{" "}
              <a
                href={article.originalUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="font-medium text-primary hover:underline break-all"
              >
                {article.originalUrl}
              </a>
            </div>
          )}
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-6">
            <AdSlotContainer position="sidebar" />
          </div>
        </aside>
      </div>
    </Container>
  );
}
