import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";

// Top of the home page (variant 5, chosen 17.12): one row with the lead's
// text, its small picture, the latest headlines by date and "Plovdiv this
// week"; under it four small pictured stories and eight headlines in text.
// Pictures stay small so the page reads as news, not as a magazine.
export default function HeroSection({
  lead,
  leadExtra,
  latest,
  row = [],
  textList = [],
}: {
  lead: ArticleCardData;
  leadExtra?: React.ReactNode;
  latest: ArticleCardData[];
  row?: ArticleCardData[];
  textList?: ArticleCardData[];
}) {
  const leadDate = formatArticleDate(lead.publishedAt);
  const leadHasImage = Boolean(lead.imageUrl);

  return (
    <section className="pb-8 pt-6 sm:pt-7">
      <Container>
        <div
          className={`grid gap-6 border-b-2 border-foreground pb-6 md:grid-cols-2 lg:gap-0 ${
            leadHasImage
              ? "lg:grid-cols-[minmax(0,1.4fr)_240px_minmax(0,1fr)_290px]"
              : "lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_290px]"
          }`}
        >
          <Link
            href={`/statia/${lead.slug}`}
            className={`group md:col-span-2 ${
              leadHasImage ? "grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:contents" : "lg:col-span-1 lg:pr-6"
            }`}
          >
            <div className={leadHasImage ? "lg:pr-6" : ""}>
              {lead.category && (
                <span className="text-[15px] font-bold leading-none text-primary">{lead.category.name}</span>
              )}
              <h1 className="mt-2.5 font-serif text-[28px] font-bold leading-[1.13] tracking-[-0.01em] group-hover:text-primary sm:text-[32px]">
                {lead.title}
              </h1>
              {lead.excerpt && (
                <p className="mt-3 line-clamp-5 text-[17px] leading-relaxed text-[#3d3833] lg:line-clamp-[9]">{lead.excerpt}</p>
              )}
              {leadDate && <p className="mt-3 text-sm text-muted-foreground">{leadDate}</p>}
            </div>
            {leadHasImage && (
              <div className="relative aspect-[16/9] self-start overflow-hidden md:aspect-[4/3] lg:mr-6">
                <ArticleImage
                  src={lead.imageUrl}
                  alt={lead.title}
                  sizes="(min-width: 1024px) 240px, (min-width: 768px) 40vw, 100vw"
                />
              </div>
            )}
          </Link>

          <div className="lg:border-l lg:border-r lg:border-border lg:px-5">
            <p className="mb-1 text-base font-bold text-accent">Последни новини</p>
            <div className="divide-y divide-border">
              {latest.map((article) => (
                <Link key={article.slug} href={`/statia/${article.slug}`} className="group block py-2.5">
                  <span className="block text-[13px] font-bold text-muted-foreground">
                    {formatArticleDate(article.publishedAt)}
                  </span>
                  <h3 className="mt-0.5 font-serif text-base font-semibold leading-snug group-hover:text-primary">
                    {article.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>

          {leadExtra && <div className="lg:pl-5">{leadExtra}</div>}
        </div>

        {row.length > 0 && (
          <div className="grid gap-5 border-b border-border py-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {row.map((article) => (
              <Link
                key={article.slug}
                href={`/statia/${article.slug}`}
                className="group grid grid-cols-[112px_minmax(0,1fr)] gap-3 sm:block"
              >
                <div className="relative aspect-[3/2] overflow-hidden sm:mb-2.5 sm:aspect-[16/9]">
                  <ArticleImage
                    src={article.imageUrl}
                    alt={article.title}
                    sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 112px"
                  />
                </div>
                <div>
                  {article.category && (
                    <span className="text-sm font-bold leading-none text-primary">{article.category.name}</span>
                  )}
                  <h2 className="mt-1.5 font-serif text-lg font-semibold leading-snug group-hover:text-primary">
                    {article.title}
                  </h2>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {formatArticleDate(article.publishedAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {textList.length > 0 && (
          <div className="grid gap-x-6 border-b border-border sm:grid-cols-2 lg:grid-cols-4">
            {textList.map((article) => (
              <Link key={article.slug} href={`/statia/${article.slug}`} className="group block border-t border-border py-3.5 first:border-t-0 sm:[&:nth-child(2)]:border-t-0 lg:[&:nth-child(-n+4)]:border-t-0">
                <span className="text-[13px] font-bold text-primary">
                  {article.category?.name}
                  {article.category && " · "}
                  <span className="font-normal text-muted-foreground">{formatArticleDate(article.publishedAt)}</span>
                </span>
                <h3 className="mt-1 font-serif text-base font-semibold leading-snug group-hover:text-primary">
                  {article.title}
                </h3>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
