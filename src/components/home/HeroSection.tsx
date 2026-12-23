import Link from "next/link";
import Container from "@/components/layout/Container";
import ArticleImage from "@/components/articles/ArticleImage";
import type { ArticleCardData } from "@/components/articles/ArticleCard";
import { formatArticleDate } from "@/lib/article-helpers";
import ImageStats from "@/components/articles/ImageStat";
import type { ImageStat } from "@/lib/image-stats";
import { isAiIllustration } from "@/lib/images/ai-illustration";
import { isInfographic } from "@/lib/images/infographic";
import Rotator from "@/components/home/Rotator";
import { LEAD_INTERVAL_MS } from "@/lib/leads";

type Lead = ArticleCardData & { imageStats?: ImageStat[] };

// One lead story. Only the first is the page's h1.
function LeadSlide({ lead, first }: { lead: Lead; first: boolean }) {
  const leadDate = formatArticleDate(lead.publishedAt);
  const stats = lead.imageStats ?? [];
  const aiImage = lead.imageUrl ? isAiIllustration(lead.imageUrl) : false;
  const Heading = first ? "h1" : "h2";

  // An infographic carries its own figures: the whole picture, the headline
  // under it, nothing drawn over it (24.12.2026).
  if (lead.imageUrl && isInfographic(lead.imageUrl)) {
    return (
      <Link href={`/statia/${lead.slug}`} className="group block h-full">
        <div className="relative aspect-[16/9] overflow-hidden">
          <ArticleImage src={lead.imageUrl} alt={lead.title} sizes="(min-width: 1024px) 620px, 100vw" eager />
        </div>
        <Heading className="mt-3 font-serif text-[27px] font-bold leading-[1.15] tracking-[-0.01em] group-hover:text-primary sm:text-[28px] lg:text-[23px] lg:leading-[1.16]">
          {lead.title}
        </Heading>
        <p className="mt-2 text-sm text-muted-foreground">
          {lead.category && <b className="font-bold text-primary">{lead.category.name} · </b>}
          {leadDate}
        </p>
      </Link>
    );
  }

  if (lead.imageUrl) {
    return (
      // Variant A (chosen 18.12): on a computer the headline sits in the
      // picture and up to three figures run along its bottom; the
      // picture is exactly as tall as the two columns beside it. On a
      // phone: picture, the figures on a dark band, then the headline.
      <Link href={`/statia/${lead.slug}`} className="group relative block h-full lg:min-h-[250px]">
        <div className="relative aspect-[16/9] overflow-hidden lg:absolute lg:inset-0 lg:aspect-auto">
          <ArticleImage src={lead.imageUrl} alt={lead.title} sizes="(min-width: 1024px) 620px, 100vw" eager />
          <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(14,18,24,0.82)_0%,rgba(14,18,24,0.25)_38%,rgba(14,18,24,0.25)_52%,rgba(14,18,24,0.9)_100%)] lg:block" />
          <div className="absolute inset-x-[18px] bottom-4 hidden lg:block">
            <ImageStats stats={stats} />
          </div>
          {aiImage && <span className="absolute bottom-1 right-2 text-[9px] text-white/60">илюстрация: ИИ</span>}
        </div>
        <div className="lg:hidden">
          <ImageStats stats={stats} layout="band" />
        </div>
        <div className="mt-4 lg:absolute lg:inset-x-0 lg:top-0 lg:mt-0 lg:px-[18px] lg:pt-4 lg:text-white">
          <Heading className="font-serif text-[27px] font-bold leading-[1.15] tracking-[-0.01em] group-hover:text-primary sm:text-[28px] lg:max-w-[92%] lg:text-[23px] lg:leading-[1.16] lg:group-hover:text-white lg:group-hover:underline">
            {lead.title}
          </Heading>
          {lead.excerpt && (
            <p className="mt-3 line-clamp-4 text-[17px] leading-relaxed text-[#3d3833] lg:hidden">{lead.excerpt}</p>
          )}
          <p className="mt-3 text-sm text-muted-foreground lg:mt-1.5 lg:text-xs lg:text-white/85">
            {lead.category && (
              <b className="font-bold text-primary lg:font-normal lg:text-white/85">{lead.category.name} · </b>
            )}
            {leadDate}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link href={`/statia/${lead.slug}`} className="group block h-full lg:pr-6">
      {lead.category && <span className="text-[15px] font-bold leading-none text-primary">{lead.category.name}</span>}
      <Heading className="mt-2.5 font-serif text-[27px] font-bold leading-[1.15] tracking-[-0.01em] group-hover:text-primary sm:text-[28px]">
        {lead.title}
      </Heading>
      {lead.excerpt && <p className="mt-3 line-clamp-4 text-[17px] leading-relaxed text-[#3d3833]">{lead.excerpt}</p>}
      {leadDate && <p className="mt-3 text-sm text-muted-foreground">{leadDate}</p>}
    </Link>
  );
}

// Top of the home page: one even row with the lead carousel (up to three
// stories, each its picture with the headline and up to three figures in it;
// see lib/leads.ts), the two latest headlines and "Plovdiv this week". The
// picture takes the height of the other two, so nothing leaves a gap. Under
// it four small pictured stories and eight headlines in text.
export default function HeroSection({
  leads,
  leadExtra,
  latest,
  row = [],
  textList = [],
}: {
  leads: Lead[];
  leadExtra?: React.ReactNode;
  latest: ArticleCardData[];
  row?: ArticleCardData[];
  textList?: ArticleCardData[];
}) {
  const leadHasImage = Boolean(leads[0]?.imageUrl);
  const place = "md:col-span-2 lg:col-span-1 lg:mr-6";

  return (
    <section className="pb-8 pt-6 sm:pt-7">
      <Container>
        <div
          className={`grid gap-6 border-b-2 border-foreground pb-6 md:grid-cols-2 lg:gap-0 ${
            leadHasImage
              ? "lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_270px]"
              : "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_270px]"
          }`}
        >
          {leads.length > 1 ? (
            <Rotator
              variant="carousel"
              interval={LEAD_INTERVAL_MS}
              className={place}
              labels={leads.map((lead) => lead.title)}
              slides={leads.map((lead, i) => <LeadSlide key={lead.slug} lead={lead} first={i === 0} />)}
            />
          ) : (
            leads[0] && (
              <div className={place}>
                <LeadSlide lead={leads[0]} first />
              </div>
            )
          )}

          <div className="lg:border-l lg:border-r lg:border-border lg:px-5">
            <p className="mb-1 text-base font-bold text-accent">Последни новини</p>
            <div className="divide-y divide-border">
              {latest.map((article) => (
                <Link key={article.slug} href={`/statia/${article.slug}`} className="group block py-2.5">
                  <span className="block text-[13px] font-bold text-muted-foreground">
                    {article.category?.name}
                    {article.category && " · "}
                    <span className="font-normal">{formatArticleDate(article.publishedAt)}</span>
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
