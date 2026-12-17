import Link from "next/link";
import Container from "@/components/layout/Container";
import HeroSection from "@/components/home/HeroSection";
import PlovdivThisWeek from "@/components/home/PlovdivThisWeek";
import ArticleGrid from "@/components/home/ArticleGrid";
import OriginalsSection from "@/components/home/OriginalsSection";
import NewsletterBlock from "@/components/home/NewsletterBlock";
import SectionRule from "@/components/home/SectionRule";
import PriceChangeChart from "@/components/home/PriceChangeChart";
import { getLatestPublished, getHeroArticle, getPublishedByCategorySlug } from "@/lib/queries";
import { estimateReadMinutes, formatArticleDate } from "@/lib/article-helpers";
import { MARKET_DATA, formatEuro, isMarketDataFresh } from "@/lib/market-data";
import type { ArticleCardData } from "@/components/articles/ArticleCard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [latest, heroArticle, marketArticles, worldArticles, investmentArticles, designArticles, regulationArticles, financeArticles] =
    await Promise.all([
      getLatestPublished(30),
      getHeroArticle(),
      getPublishedByCategorySlug("pazar-na-imoti"),
      getPublishedByCategorySlug("mezhdunarodni-pazari"),
      getPublishedByCategorySlug("investitsii"),
      getPublishedByCategorySlug("saveti-dizain"),
      getPublishedByCategorySlug("regulatsii-zakoni"),
      getPublishedByCategorySlug("ipoteki-finansirane"),
    ]);

  if (latest.length === 0) {
    return (
      <Container>
        <div className="py-16 text-center">
          <p className="text-muted-foreground">Все още няма публикувани новини.</p>
        </div>
      </Container>
    );
  }

  type Row = (typeof latest)[number];
  const toCard = (article: Row): ArticleCardData => ({
    ...article,
    readMinutes: estimateReadMinutes(article.rewrittenContent),
  });

  // Each story appears once on the page, in the first place it fits.
  const used = new Set<string>();
  const take = (rows: Row[], count: number, filter: (row: Row) => boolean = () => true) => {
    const picked = rows.filter((row) => !used.has(row.slug) && filter(row)).slice(0, count);
    picked.forEach((row) => used.add(row.slug));
    return picked;
  };

  // The lead: the story chosen in the admin panel; otherwise the newest
  // market story, if it is at most three days older than the newest story;
  // otherwise simply the newest one.
  const newestTime = latest[0].publishedAt?.getTime() ?? 0;
  const freshMarket = marketArticles.find(
    (row) => (row.publishedAt?.getTime() ?? 0) >= newestTime - 3 * 24 * 60 * 60 * 1000
  );
  const lead = heroArticle ?? freshMarket ?? latest[0];
  used.add(lead.slug);
  const [pictured] = take(latest, 1, (row) => Boolean(row.imageUrl));

  const latestList = take(latest, 6);
  const picturedMore = pictured ? take(latest, 3) : [];
  const newsRow = take(latest, 4, (row) => Boolean(row.imageUrl));
  const investmentCards = take(investmentArticles, 4);
  const worldCards = take(worldArticles, 4);
  const designCards = take(designArticles, 4);
  const rulesAndMoney = take(
    [...regulationArticles, ...financeArticles].sort(
      (a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
    ),
    6
  );

  return (
    <>
      <HeroSection
        lead={toCard(lead)}
        leadExtra={<PlovdivThisWeek />}
        pictured={pictured ? toCard(pictured) : null}
        picturedMore={picturedMore.map(toCard)}
        latest={latestList.map(toCard)}
      />

      <ArticleGrid title="Новини" viewAllHref="/kategoriya/pazar-na-imoti" articles={newsRow.map(toCard)} showExcerpt />

      {isMarketDataFresh() && (
      <section className="pb-10">
        <Container>
          <SectionRule title="Пазарът в числа" />
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-10">
            <div>
              <span className="text-[15px] font-bold text-accent">Цени на жилищата</span>
              <h2 className="mt-2 font-serif text-[26px] font-bold leading-tight sm:text-[32px]">
                {MARKET_DATA.headline}
              </h2>
              <p className="mt-2 text-muted-foreground">{MARKET_DATA.intro}</p>
              <div className="mt-5 flex flex-wrap gap-8">
                <div>
                  <b className="block font-serif text-[40px] font-bold leading-none sm:text-[46px]">
                    {formatEuro(MARKET_DATA.averagePerSqm)}
                  </b>
                  <span className="text-sm text-muted-foreground">средно за кв. м</span>
                </div>
                <div>
                  <b className="block font-serif text-[40px] font-bold leading-none sm:text-[46px]">
                    {MARKET_DATA.secondFigure}
                  </b>
                  <span className="block max-w-[200px] text-sm text-muted-foreground">{MARKET_DATA.secondFigureLabel}</span>
                </div>
              </div>
              <Link
                href={`/statia/${MARKET_DATA.articleSlug}`}
                className="mt-5 inline-block font-bold text-primary hover:underline"
              >
                Прочети новината →
              </Link>
            </div>
            <PriceChangeChart />
          </div>
        </Container>
      </section>
      )}

      <OriginalsSection />

      <ArticleGrid title="Инвестиции" viewAllHref="/kategoriya/investitsii" articles={investmentCards.map(toCard)} />
      <ArticleGrid title="По света" viewAllHref="/kategoriya/mezhdunarodni-pazari" articles={worldCards.map(toCard)} />

      {rulesAndMoney.length > 0 && (
        <section className="pb-10">
          <Container>
            <SectionRule title="Регулации и финанси" href="/kategoriya/regulatsii-zakoni" />
            <div className="grid gap-x-10 sm:grid-cols-2">
              {rulesAndMoney.map((article) => (
                <Link key={article.slug} href={`/statia/${article.slug}`} className="group block border-b border-border py-3.5">
                  <span className="text-[15px] font-bold text-primary">{article.category?.name}</span>
                  <h3 className="mt-1.5 font-serif text-xl font-semibold leading-snug group-hover:text-primary">
                    {article.title}
                  </h3>
                  <span className="mt-1 block text-sm text-muted-foreground">{formatArticleDate(article.publishedAt)}</span>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      <ArticleGrid title="Дизайн и съвети" viewAllHref="/kategoriya/saveti-dizain" articles={designCards.map(toCard)} />

      <NewsletterBlock />
    </>
  );
}
