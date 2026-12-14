import Container from "@/components/layout/Container";
import ArticleCard, { type ArticleCardData } from "@/components/articles/ArticleCard";
import SectionRule from "./SectionRule";

type GridArticle = ArticleCardData & { href?: string };

// A named newspaper section: hatched divider, then up to four stories in
// columns separated by thin rules (one under another on a phone).
export default function ArticleGrid({
  title,
  viewAllHref,
  articles,
  showExcerpt = false,
}: {
  title: string;
  viewAllHref: string;
  articles: GridArticle[];
  showExcerpt?: boolean;
}) {
  if (articles.length === 0) return null;

  return (
    <section className="pb-8">
      <Container>
        <SectionRule title={title} href={viewAllHref} />
        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          {articles.slice(0, 4).map((article, i) => (
            <div
              key={article.slug}
              className={`py-4 sm:py-0 sm:pb-6 lg:px-4 ${i === 0 ? "lg:pl-0" : "lg:border-l lg:border-border"} ${
                i === 3 ? "lg:pr-0" : ""
              } ${i % 2 === 0 ? "sm:pr-4" : "sm:pl-4"} lg:pb-0`}
            >
              <ArticleCard article={article} href={article.href} showExcerpt={showExcerpt} />
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
