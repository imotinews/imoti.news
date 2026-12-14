import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";

// Short headlines under a main story, so the three columns end level
// instead of leaving an empty patch under the shorter ones.
function MoreHeadlines({ articles, center = false }: { articles: ArticleCardData[]; center?: boolean }) {
  if (articles.length === 0) return null;
  return (
    <div className={`mt-6 divide-y divide-border border-t border-border ${center ? "lg:px-4" : ""}`}>
      {articles.map((article) => (
        <Link key={article.slug} href={`/statia/${article.slug}`} className="group block py-3">
          <h3 className="font-serif text-lg font-semibold leading-snug group-hover:text-primary">{article.title}</h3>
          <span className="mt-1 block text-sm text-muted-foreground">
            {article.category?.name}
            {article.category && " · "}
            {formatArticleDate(article.publishedAt)}
          </span>
        </Link>
      ))}
    </div>
  );
}

// Three newspaper columns: the lead as big text, a second story with its
// picture in the middle, and the latest headlines on the right.
export default function HeroSection({
  lead,
  leadMore = [],
  leadExtra,
  pictured,
  picturedMore = [],
  latest,
}: {
  lead: ArticleCardData;
  leadMore?: ArticleCardData[];
  leadExtra?: React.ReactNode;
  pictured: ArticleCardData | null;
  picturedMore?: ArticleCardData[];
  latest: ArticleCardData[];
}) {
  const leadDate = formatArticleDate(lead.publishedAt);

  return (
    <section className="pb-8 pt-6 sm:pt-7">
      <Container>
        <div
          className={`grid gap-8 lg:gap-0 ${
            pictured
              ? "lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1.55fr)_minmax(0,0.95fr)]"
              : "lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]"
          }`}
        >
          <div className="lg:pr-6">
            {lead.category && (
              <span className="text-[15px] font-bold leading-none text-primary">{lead.category.name}</span>
            )}
            <Link href={`/statia/${lead.slug}`} className="group">
              <h1 className="mt-3 font-serif text-[31px] font-bold leading-[1.1] tracking-[-0.01em] group-hover:text-primary sm:text-[40px]">
                {lead.title}
              </h1>
            </Link>
            {lead.excerpt && (
              <p className="mt-3.5 line-clamp-5 text-lg leading-relaxed text-[#3d3833]">{lead.excerpt}</p>
            )}
            {leadDate && <p className="mt-3 text-sm text-muted-foreground">{leadDate}</p>}
            <MoreHeadlines articles={leadMore} />
            {leadExtra && <div className="mt-6">{leadExtra}</div>}
          </div>

          {pictured && (
            <div className="lg:px-6">
              <Link href={`/statia/${pictured.slug}`} className="group block">
                <div className="relative mb-3.5 aspect-[3/2] overflow-hidden">
                  <ArticleImage src={pictured.imageUrl} alt={pictured.title} sizes="(min-width: 1024px) 40vw, 100vw" />
                </div>
                <div className="lg:px-4 lg:text-center">
                  {pictured.category && (
                    <span className="text-[15px] font-bold leading-none text-primary">{pictured.category.name}</span>
                  )}
                  <h2 className="mt-2 font-serif text-[23px] font-semibold leading-tight group-hover:text-primary sm:text-[27px]">
                    {pictured.title}
                  </h2>
                  {pictured.excerpt && (
                    <p className="mt-2 line-clamp-3 text-base leading-relaxed text-muted-foreground">{pictured.excerpt}</p>
                  )}
                </div>
              </Link>
              <MoreHeadlines articles={picturedMore} center />
            </div>
          )}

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
          </div>
        </div>
      </Container>
    </section>
  );
}
