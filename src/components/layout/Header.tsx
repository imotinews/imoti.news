import Link from "next/link";
import Container from "./Container";
import MobileMenu from "./MobileMenu";
import { prisma } from "@/lib/prisma";
import MarketTicker from "./MarketTicker";
import { live } from "@/lib/live";
import { upcomingEvents } from "@/lib/events";

const CATEGORY_NAV_ORDER = [
  "pazar-na-imoti",
  "stroitelstvo",
  "ipoteki-finansirane",
  "regulatsii-zakoni",
  "investitsii",
  "mezhdunarodni-pazari",
  "saveti-dizain",
  "bransh",
  "galerii",
];

export function Masthead({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`whitespace-nowrap font-serif font-bold tracking-[0.07em] text-foreground ${
        small ? "text-[26px]" : "text-[25px] min-[400px]:text-[28px] sm:text-[36px] lg:text-[50px]"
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
      where: { articles: { some: live() } },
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

  const hasVideo = (await prisma.article.count({ where: { ...live(), youtubeId: { not: null } } })) > 0;
  // Събития (the calendar) shows once there is an upcoming event on the site.
  const hasEvents = (await prisma.event.count({ where: upcomingEvents() })) > 0;
  const extraLinks = [
    ...(hasEvents ? [{ href: "/sabitiya", label: "Събития" }] : []),
    ...(hasVideo ? [{ href: "/video", label: "Видео" }] : []),
  ];

  return (
    <header>
      <MarketTicker />
      <Container>
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2 py-4 sm:gap-3 sm:grid-cols-[1fr_auto_1fr] sm:py-5">
          <div className="flex items-center gap-3 text-[15px] font-semibold sm:gap-4">
            <MobileMenu categories={categories} extraLinks={extraLinks} />
            {/* On a phone only the magnifier, one tap to the search (23.12.2026). */}
            <Link href="/tarsene" aria-label="Търсене" className="-m-2 flex items-center gap-2 p-2 hover:text-primary sm:m-0 sm:p-0">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <span className="hidden sm:inline">Търсене</span>
            </Link>
          </div>

          <Link href="/" className="text-center" aria-label="imoti.news, начало">
            <Masthead />
            {/* The masthead's Bulgarian mirror: IMOTI.NEWS = НОВИНИ ЗА ИМОТИ. */}
            <span className="mt-1.5 block pl-[0.34em] text-[11px] font-semibold uppercase tracking-[0.34em] text-muted-foreground sm:pl-[0.4em] sm:text-[13px] sm:tracking-[0.4em] lg:mt-2 lg:pl-[0.5em] lg:text-[17px] lg:tracking-[0.5em]">
              Новини за имоти
            </span>
          </Link>

          <div className="flex items-center justify-end gap-5 text-[15px] font-semibold">
            <Link
              href="/#newsletter"
              className="rounded-[3px] bg-foreground px-2.5 py-2 text-sm font-bold text-background hover:opacity-90 sm:px-4 sm:py-2.5"
            >
              Бюлетин
            </Link>
          </div>
        </div>

        <nav
          aria-label="Раздели"
          className="no-scrollbar flex gap-6 overflow-x-auto whitespace-nowrap border-y border-border pt-3 text-[14px] font-bold uppercase tracking-[0.06em] lg:justify-center-safe lg:gap-4 lg:text-[13px] lg:tracking-[0.02em] xl:gap-6 xl:text-[14px] xl:tracking-[0.06em]"
        >
          {/* On mid-size screens the masthead is the way home: the row must fit (22.12.2026). */}
          <Link href="/" className="border-b-[3px] border-transparent pb-2.5 hover:border-primary lg:hidden xl:block">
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
          {extraLinks.map((link) => (
            <Link key={link.href} href={link.href} className="border-b-[3px] border-transparent pb-2.5 hover:border-primary">
              {link.label}
            </Link>
          ))}
        </nav>
      </Container>
    </header>
  );
}
