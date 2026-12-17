import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";

// Top of the home page (variant Б, chosen 17.12): the lead story as one box,
// its picture beside its text, three smaller stories with pictures under it,
// and the latest headlines on the right. Every picture sits right above its
// own headline, so no picture can be read as part of another story.
export default function HeroSection({
  lead,
  leadExtra,
  row = [],
  latest,
}: {
  lead: ArticleCardData;
  leadExtra?: React.ReactNode;
  row?: ArticleCardData[];
  latest: ArticleCardData[];
}) {
  const leadDate = formatArticleDate(lead.publishedAt);
  const leadHasImage = Boolean(lead.imageUrl);
  // Without a picture, the "Plovdiv this week" box takes the picture's place
  // beside the lead; with one, the box goes under the latest headlines.
  const extraBesideLead = !leadHasImage && Boolean(leadExtra);

  return (
    <section className="pb-8 pt-6 sm:pt-7">
      <Container>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2.6fr)_minmax(0,0.95fr)] lg:gap-0">
          <div className="lg:pr-6">
            <div className={extraBesideLead ? "grid gap-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}>
              <Link
                href={`/statia/${lead.slug}`}
                className={`group grid gap-5 ${leadHasImage ? "md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-6" : ""}`}
              >
                {leadHasImage && (
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <ArticleImage src={lead.imageUrl} alt={lead.title} sizes="(min-width: 1024px) 40vw, 100vw" />
                  </div>
                )}
                <div>
                  {lead.category && (
                    <span className="text-[15px] font-bold leading-none text-primary">{lead.category.name}</span>
                  )}
                  <h1 className="mt-2.5 font-serif text-[29px] font-bold leading-[1.12] tracking-[-0.01em] group-hover:text-primary sm:text-[36px]">
                    {lead.title}
                  </h1>
                  {lead.excerpt && (
                    <p className="mt-3 line-clamp-5 text-lg leading-relaxed text-[#3d3833]">{lead.excerpt}</p>
                  )}
                  {leadDate && <p className="mt-3 text-sm text-muted-foreground">{leadDate}</p>}
                </div>
              </Link>
              {extraBesideLead && <div>{leadExtra}</div>}
            </div>

            {row.length > 0 && (
              <div className="mt-6 grid gap-5 border-t border-border pt-5 sm:grid-cols-3 sm:gap-6">
                {row.map((article) => (
                  <Link
                    key={article.slug}
                    href={`/statia/${article.slug}`}
                    className="group grid grid-cols-[112px_minmax(0,1fr)] gap-3 sm:block"
                  >
                    <div className="relative aspect-[3/2] overflow-hidden sm:mb-2.5">
                      <ArticleImage src={article.imageUrl} alt={article.title} sizes="(min-width: 640px) 22vw, 112px" />
                    </div>
                    <div>
                      {article.category && (
                        <span className="text-sm font-bold leading-none text-primary">{article.category.name}</span>
                      )}
                      <h2 className="mt-1.5 font-serif text-lg font-semibold leading-snug group-hover:text-primary sm:text-[19px]">
                        {article.title}
                      </h2>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="lg:border-l lg:border-border lg:pl-6">
            <p className="mb-1 text-base font-bold text-accent">Последни новини</p>
            <div className="divide-y divide-border">
              {latest.map((article) => (
                <Link key={article.slug} href={`/statia/${article.slug}`} className="group block py-3">
                  <h3 className="font-serif text-lg font-semibold leading-snug group-hover:text-primary">
                    {article.title}
                  </h3>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {article.category?.name}
                    {article.category && " · "}
                    {formatArticleDate(article.publishedAt)}
                  </span>
                </Link>
              ))}
            </div>
            {leadExtra && !extraBesideLead && <div className="mt-6">{leadExtra}</div>}
          </div>
        </div>
      </Container>
    </section>
  );
}
