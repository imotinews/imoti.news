import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Container from "@/components/layout/Container";
import GuideLine from "@/components/articles/GuideLine";
import { guideLinksFor } from "@/lib/spravochnik";
import AdSlotContainer from "@/components/ads/AdSlotContainer";
import NewsletterForm from "@/components/layout/NewsletterForm";
import ArticleImage from "@/components/articles/ArticleImage";
import YouTubePlayer from "@/components/video/YouTubePlayer";
import { youtubeWatchUrl } from "@/lib/youtube";
import ImageStats from "@/components/articles/ImageStat";
import { parseImageStats } from "@/lib/image-stats";
import ArticleCard from "@/components/articles/ArticleCard";
import { getLatestPublished, getPublishedBySlug } from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/newsletter/resend-client";
import { UNSPLASH_HOME_URL } from "@/lib/images/unsplash";
import { isAiIllustration } from "@/lib/images/ai-illustration";
import { estimateReadMinutes, formatArticleDate } from "@/lib/article-helpers";
import ArticleBody, { parseArticleBlocks } from "@/components/articles/ArticleBody";
import ShareButtons, { ShareIcons } from "@/components/articles/ShareButtons";
import SectionRule from "@/components/home/SectionRule";
import { live } from "@/lib/live";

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
  // Share picture: the infographic if the story has one, else its own photo,
  // else a card with the headline.
  const shareImage = article.infographicUrl ?? article.imageUrl;
  const image = shareImage
    ? { url: shareImage, alt: article.title }
    : { url: siteUrl(`/statia/${article.slug}/karta`), width: 1200, height: 630, alt: article.title };

  return {
    title: article.title,
    description,
    alternates: { canonical: url },
    // Google News gets only first-hand stories (decided 23.12.2026); retellings of
    // other news sites stay in ordinary Google search, but not in Google News.
    ...(article.firstHand ? {} : { other: { "googlebot-news": "noindex" } }),
    openGraph: {
      type: "article",
      title: article.title,
      description,
      url,
      publishedTime: article.publishedAt?.toISOString(),
      section: article.category?.name,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description,
      images: [image],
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
  const articleUrl = siteUrl(`/statia/${article.slug}`);
  // A story with an infographic shows it whole instead of its cover, with
  // nothing over it (it carries its own figures). Rule of 25.12.2026: the
  // infographic appears only here; the carousel and lists show the cover.
  const infographic = article.youtubeId ? null : article.infographicUrl;
  const stats = infographic ? [] : parseImageStats(article.imageStats);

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

  const [latest, related] = await Promise.all([
    getLatestPublished(6),
    article.categoryId
      ? prisma.article.findMany({
          where: { ...live(), categoryId: article.categoryId, id: { not: article.id } },
          include: { category: true },
          orderBy: { publishedAt: "desc" },
          take: 3,
        })
      : Promise.resolve([]),
  ]);
  const latestOthers = latest.filter((a) => a.id !== article.id).slice(0, 5);

  return (
    <Container>
      {/* eslint-disable-next-line react/no-danger */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="grid gap-10 pb-10 pt-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14">
        <article className="min-w-0">
          {article.category && (
            <Link href={`/kategoriya/${article.category.slug}`} className="text-[15px] font-bold text-primary hover:underline">
              {article.category.name}
            </Link>
          )}

          <h1 className="mt-3 max-w-[820px] font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.01em] sm:text-[46px]">
            {article.title}
          </h1>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-border py-3 text-[15px]">
            <span>
              <b className="font-bold">imoti.news</b>
              {!article.isOriginal && <> · по данни на {article.sourceName}</>}
              {article.publishedAt && <> · {formatArticleDate(article.publishedAt)}</>}
            </span>
            <ShareIcons url={articleUrl} title={article.title} />
          </div>

          {article.youtubeId && (
            <figure className="mt-6">
              <YouTubePlayer id={article.youtubeId} title={article.title} />
              <figcaption className="mt-2 text-sm text-muted-foreground">
                Видео:{" "}
                <a href={youtubeWatchUrl(article.youtubeId)} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  {article.sourceName.replace(/\s*\(YouTube\)$/, "")} в YouTube
                </a>
              </figcaption>
            </figure>
          )}

          {infographic && (
            <figure className="mt-6">
              {/* eslint-disable-next-line @next/next/no-img-element -- shown whole, any shape */}
              <img src={infographic} alt={article.title} className="h-auto w-full" />
            </figure>
          )}

          {article.imageUrl && !article.youtubeId && !infographic && (
            <figure className="mt-6">
              <div className="relative aspect-[16/9] w-full overflow-hidden">
                <ArticleImage src={article.imageUrl} alt={article.title} sizes="(min-width: 1024px) 66vw, 100vw" />
                {stats.length > 0 && (
                  <div className="absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-[rgba(14,18,24,0.9)] via-[rgba(14,18,24,0.45)] via-45% to-transparent px-[30px] pb-7 sm:flex">
                    <ImageStats stats={stats} size="lg" />
                  </div>
                )}
              </div>
              {stats.length > 0 && (
                <div className="sm:hidden">
                  <ImageStats stats={stats} layout="band" />
                </div>
              )}
              {article.imageAttributionName && (
                <figcaption className="mt-2 text-sm text-muted-foreground">
                  Снимка:{" "}
                  {article.imageAttributionUrl ? (
                    <a href={article.imageAttributionUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                      {article.imageAttributionName}
                    </a>
                  ) : (
                    article.imageAttributionName
                  )}
                  {article.imageAttributionSource ? (
                    `, ${article.imageAttributionSource}`
                  ) : article.imageAttributionUrl?.includes("unsplash.com") ? (
                    <>
                      ,{" "}
                      <a href={UNSPLASH_HOME_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">
                        Unsplash
                      </a>
                    </>
                  ) : null}
                </figcaption>
              )}
              {isAiIllustration(article.imageUrl) && (
                <figcaption className="mt-2 text-sm text-muted-foreground">Илюстрация: изкуствен интелект</figcaption>
              )}
            </figure>
          )}

          {article.isCard && (
            <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Откъс от {article.sourceName}
              {article.sourceAuthor && article.sourceAuthor.includes(" ") ? ` · ${article.sourceAuthor}` : ""}
            </p>
          )}

          <div className={`max-w-[700px] ${article.isCard ? "mt-2" : "mt-7"}`}>
            <ArticleBody blocks={firstHalf} />

            {article.isCard && (
              <a
                href={article.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-block border border-border px-4 py-2.5 font-semibold text-primary hover:bg-muted"
              >
                Прочетете цялата статия в {article.sourceName} →
              </a>
            )}

            {secondHalf.length > 0 && (
              <>
                <div className="my-8">
                  <AdSlotContainer position="in_article" />
                </div>
                <div className="my-8 border-t-[3px] border-foreground bg-muted p-5">
                  <p className="font-serif text-[22px] font-bold">Най-важното от седмицата, всеки петък</p>
                  <p className="mt-1 text-muted-foreground">Бюлетинът на imoti.news по имейл.</p>
                  <div className="mt-3">
                    <NewsletterForm />
                  </div>
                </div>
                <ArticleBody blocks={secondHalf} />
              </>
            )}

            {article.photos.length > 0 && (
              <div className="mt-8">
                <p className="text-sm font-bold uppercase tracking-[0.1em] text-muted-foreground">Галерия</p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {article.photos.map((photo) => (
                    <figure key={photo.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption ?? article.title}
                        className="aspect-[4/3] w-full object-cover"
                      />
                      {photo.caption && <figcaption className="mt-1 text-sm text-muted-foreground">{photo.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              </div>
            )}

            {!article.isOriginal && !article.isCard && (
              <div className="mt-8 border-l-[3px] border-primary bg-muted px-5 py-4 text-base">
                Източник:{" "}
                <a
                  href={article.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="font-bold text-primary hover:underline"
                >
                  {article.sourceName}
                </a>
                . Текстът е преразказ на imoti.news.
              </div>
            )}

            <GuideLine links={guideLinksFor(article.title, article.category?.slug)} />

            <ShareButtons url={articleUrl} title={article.title} />
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="border-t-[3px] border-foreground pt-3">
            <p className="text-base font-bold">Последни новини</p>
            <div className="divide-y divide-border">
              {latestOthers.map((item) => (
                <Link key={item.id} href={`/statia/${item.slug}`} className="group block py-3">
                  <span className="font-serif text-[17px] font-semibold leading-snug group-hover:text-primary">{item.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{formatArticleDate(item.publishedAt)}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="sticky top-6 mt-8">
            <AdSlotContainer position="sidebar" />
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="pb-12">
          <SectionRule title="Още по темата" href={article.category ? `/kategoriya/${article.category.slug}` : undefined} />
          <div className="grid divide-y divide-border sm:grid-cols-3 sm:divide-y-0">
            {related.map((item, i) => (
              <div key={item.id} className={`py-4 sm:py-0 ${i > 0 ? "sm:border-l sm:border-border sm:pl-4" : ""} ${i < 2 ? "sm:pr-4" : ""}`}>
                <ArticleCard article={{ ...item, readMinutes: estimateReadMinutes(item.rewrittenContent) }} showExcerpt />
              </div>
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}
