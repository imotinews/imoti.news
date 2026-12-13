import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";
import { isMeaningfulImage } from "@/lib/images/meaningful";

export default function HeroSection({
  lead,
  sideArticles,
}: {
  lead: ArticleCardData;
  sideArticles: ArticleCardData[];
}) {
  const leadHasImage = isMeaningfulImage(lead.imageUrl);
  const leadDate = formatArticleDate(lead.publishedAt);

  return (
    <section className="py-6">
      <Container>
        <div
          className={`grid items-start gap-8 ${
            leadHasImage
              ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.65fr)_minmax(0,0.95fr)]"
              : "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
          }`}
        >
          <div className="flex flex-col justify-center">
            {lead.category && (
              <span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {lead.category.name}
              </span>
            )}
            <Link href={`/statia/${lead.slug}`} className="group">
              <h1 className="mt-3 text-3xl font-bold leading-[1.15] tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-4xl">
                {lead.title}
              </h1>
            </Link>
            {lead.excerpt && (
              <p className="mt-4 line-clamp-3 text-lg leading-relaxed text-muted-foreground">
                {lead.excerpt}
              </p>
            )}
            {leadDate && <p className="mt-3 text-sm text-muted-foreground">{leadDate}</p>}
            <Link
              href={`/statia/${lead.slug}`}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-md bg-primary px-5 py-3 text-base font-semibold text-primary-foreground transition-colors hover:opacity-90"
            >
              Прочети повече →
            </Link>

            <div className="mt-8 flex gap-1.5">
              <span className="h-1.5 w-4 rounded-full bg-primary" />
              <span className="h-1.5 w-1.5 rounded-full bg-border" />
              <span className="h-1.5 w-1.5 rounded-full bg-border" />
            </div>
          </div>

          {leadHasImage && (
            <Link href={`/statia/${lead.slug}`} className="block overflow-hidden rounded-lg">
              <div className="relative aspect-[4/3] w-full lg:aspect-[4/5]">
                <ArticleImage src={lead.imageUrl} alt={lead.title} sizes="(min-width: 1024px) 22vw, 100vw" />
              </div>
            </Link>
          )}

          <div className="flex flex-col divide-y divide-border">
            {sideArticles.map((article) => {
              const hasImage = isMeaningfulImage(article.imageUrl);
              const date = formatArticleDate(article.publishedAt);
              return (
                <Link
                  key={article.slug}
                  href={`/statia/${article.slug}`}
                  className="group flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    {article.category && (
                      <span className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        {article.category.name}
                      </span>
                    )}
                    <h3 className="mt-1.5 text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                      {article.title}
                    </h3>
                    {date && <span className="mt-1.5 block text-sm text-muted-foreground">{date}</span>}
                  </div>
                  {hasImage && (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md">
                      <ArticleImage src={article.imageUrl} alt={article.title} sizes="64px" />
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </Container>
    </section>
  );
}
