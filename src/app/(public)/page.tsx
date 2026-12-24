import Link from "next/link";
import Container from "@/components/layout/Container";
import HeroSection from "@/components/home/HeroSection";
import PlovdivThisWeek from "@/components/home/PlovdivThisWeek";
import ArticleGrid from "@/components/home/ArticleGrid";
import OriginalsSection from "@/components/home/OriginalsSection";
import NewsletterBlock from "@/components/home/NewsletterBlock";
import SectionRule from "@/components/home/SectionRule";
import MarketInNumbers from "@/components/home/MarketInNumbers";
import UpcomingEvents from "@/components/home/UpcomingEvents";
import Rotator from "@/components/home/Rotator";
import PlovdivRentBox from "@/components/home/PlovdivRentBox";
import PlovdivNeighbourhoods from "@/components/home/PlovdivNeighbourhoods";
import { getRealistimo } from "@/lib/realistimo-data";
import { getLatestPublished, getLeads, getPublishedByCategorySlug } from "@/lib/queries";
import { estimateReadMinutes, formatArticleDate } from "@/lib/article-helpers";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { parseImageStats } from "@/lib/image-stats";
import { SEARCH_PHRASES, SITE_DESCRIPTION } from "@/lib/seo";
import { siteUrl } from "@/lib/newsletter/resend-client";

// What Google and AI read about the site (25.12.2026); nothing here shows on the page.
const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "NewsMediaOrganization",
      "@id": siteUrl("/#organization"),
      name: "imoti.news",
      alternateName: ["Имоти нюз", "Новини за имоти", "Имотни новини"],
      url: siteUrl("/"),
      description: SITE_DESCRIPTION,
      keywords: SEARCH_PHRASES.join(", "),
      knowsAbout: ["имотен пазар", "недвижими имоти", "цени на жилищата", "жилищни кредити", "строителство", "наеми"],
      areaServed: [
        { "@type": "City", name: "Пловдив" },
        { "@type": "Country", name: "България" },
      ],
      publishingPrinciples: siteUrl("/kak-smyatame"),
    },
    {
      "@type": "WebSite",
      "@id": siteUrl("/#website"),
      name: "imoti.news",
      alternateName: "Имотни новини",
      url: siteUrl("/"),
      inLanguage: "bg",
      description: SITE_DESCRIPTION,
      publisher: { "@id": siteUrl("/#organization") },
      potentialAction: {
        "@type": "SearchAction",
        target: `${siteUrl("/tarsene")}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export const dynamic = "force-dynamic";

// One address for the home page, so Google does not count /?… variants as duplicates.
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [latest, leadItems, worldArticles, investmentArticles, designArticles, regulationArticles, financeArticles, realistimo] =
    await Promise.all([
      getLatestPublished(30),
      getLeads(),
      getPublishedByCategorySlug("mezhdunarodni-pazari"),
      getPublishedByCategorySlug("investitsii"),
      getPublishedByCategorySlug("saveti-dizain"),
      getPublishedByCategorySlug("regulatsii-zakoni"),
      getPublishedByCategorySlug("ipoteki-finansirane"),
      getRealistimo(),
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

  // The lead carousel: up to three stories (see lib/leads.ts); if none has a
  // picture, simply the newest story.
  const leads: Row[] = leadItems.length > 0 ? leadItems.map((item) => item.article) : [latest[0]];
  leads.forEach((lead) => used.add(lead.slug));
  const latestList = take(latest, 2);
  const heroRow = take(latest, 4, (row) => Boolean(row.imageUrl));
  const textList = take(latest, 8);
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }} />
      <HeroSection
        leads={leads.map((lead) => ({ ...toCard(lead), imageStats: parseImageStats(lead.imageStats) }))}
        leadExtra={
          // Realistimo's rent by neighbourhood first, then alo.bg's week (decided 22.12.2026);
          // they change only with the buttons since the lead turned into a carousel (23.12.2026).
          realistimo ? (
            <div className="border-t border-foreground/60 pt-3">
              <Rotator
                variant="tabs"
                autoplay={false}
                labels={["Квартали", "Градове"]}
                slides={[<PlovdivRentBox key="rent" data={realistimo} />, <PlovdivThisWeek key="week" framed={false} />]}
              />
            </div>
          ) : (
            <PlovdivThisWeek />
          )
        }
        latest={latestList.map(toCard)}
        row={heroRow.map(toCard)}
        textList={textList.map(toCard)}
      />

      <MarketInNumbers />

      <PlovdivNeighbourhoods data={realistimo} />

      <UpcomingEvents />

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
