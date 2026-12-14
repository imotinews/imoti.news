import Link from "next/link";
import Container from "./Container";
import MobileMenu from "./MobileMenu";
import { prisma } from "@/lib/prisma";
import { MARKET_DATA, formatChange, formatEuro, isMarketDataFresh } from "@/lib/market-data";

const CATEGORY_NAV_ORDER = [
  "pazar-na-imoti",
  "stroitelstvo",
  "ipoteki-finansirane",
  "regulatsii-zakoni",
  "investitsii",
  "mezhdunarodni-pazari",
  "saveti-dizain",
  "galerii",
];

function MarketStrip() {
  return (
    <div className="bg-ink-bar text-sm text-white">
      <Container>
        <div className="no-scrollbar flex items-center gap-8 overflow-x-auto whitespace-nowrap py-2">
          <span>
            Средна цена, {MARKET_DATA.averageLabel} <b className="font-semibold">{formatEuro(MARKET_DATA.averagePerSqm)}/кв. м</b>
          </span>
          {MARKET_DATA.changes.map((item) => (
            <span key={item.city}>
              {item.city}
              <span
                className={`ml-1.5 inline-block rounded-[3px] px-1.5 text-[13px] font-bold ${
                  item.change < 0 ? "bg-down" : "bg-up"
                }`}
              >
                {formatChange(item.change)}
              </span>
            </span>
          ))}
          <span className="hidden text-white/60 xl:inline">
            {MARKET_DATA.source}, {MARKET_DATA.asOfShort}
          </span>
          <Link href={`/statia/${MARKET_DATA.articleSlug}`} className="ml-auto shrink-0 pr-1 font-bold hover:underline">
            Повече →
          </Link>
        </div>
      </Container>
    </div>
  );
}

export function Masthead({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`whitespace-nowrap font-serif font-bold tracking-[0.07em] text-foreground ${
        small ? "text-[26px]" : "text-[28px] sm:text-[36px] lg:text-[50px]"
      } leading-none`}
    >
      IMOTI
      <span
        aria-hidden="true"
        className="mx-[0.06em] inline-block h-[0.2em] w-[0.2em] bg-primary align-baseline"
      />
      <span className="sr-only">.</span>
      NEWS
    </span>
  );
}

export default async function Header() {
  // Only sections that already have published news; an empty one (e.g.
  // Галерии, Събития) appears by itself once its first story is out.
  const categories = (
    await prisma.category.findMany({
      where: { articles: { some: { status: "published" } } },
      orderBy: { name: "asc" },
    })
  ).sort((a, b) => {
    const ai = CATEGORY_NAV_ORDER.indexOf(a.slug);
    const bi = CATEGORY_NAV_ORDER.indexOf(b.slug);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return (
    <header>
      {isMarketDataFresh() && <MarketStrip />}
      <Container>
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-4 sm:grid-cols-[1fr_auto_1fr] sm:py-5">
          <div className="flex items-center gap-4 text-[15px] font-semibold">
            <MobileMenu categories={categories} />
            <Link href="/tarsene" className="hidden items-center gap-2 hover:text-primary sm:flex">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              Търсене
            </Link>
          </div>

          <Link href="/" className="text-center" aria-label="imoti.news, начало">
            <Masthead />
            <span className="mt-2 hidden text-[13px] uppercase tracking-[0.16em] text-muted-foreground lg:block">
              Новините за имотите · Пловдив и цялата страна
            </span>
          </Link>

          <div className="flex items-center justify-end gap-5 text-[15px] font-semibold">
            <Link href="/za-nas" className="hidden whitespace-nowrap hover:text-primary lg:block">
              За нас
            </Link>
            <Link
              href="/#newsletter"
              className="rounded-[3px] bg-foreground px-3 py-2 text-sm font-bold text-background hover:opacity-90 sm:px-4 sm:py-2.5"
            >
              Бюлетин
            </Link>
          </div>
        </div>

        <nav
          aria-label="Раздели"
          className="no-scrollbar flex gap-6 overflow-x-auto whitespace-nowrap border-y border-border pt-3 text-[14px] font-bold uppercase tracking-[0.06em]"
        >
          <Link href="/" className="border-b-[3px] border-transparent pb-2.5 hover:border-primary">
            Начало
          </Link>
          {categories.map((category) => (
            <Link
              key={category.slug}
              href={`/kategoriya/${category.slug}`}
              className="border-b-[3px] border-transparent pb-2.5 hover:border-primary"
            >
              {category.name}
            </Link>
          ))}
        </nav>
      </Container>
    </header>
  );
}
