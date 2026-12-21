import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/layout/Container";
import { prisma } from "@/lib/prisma";
import { live } from "@/lib/live";
import { formatEventDates, monthHeading, sofiaToday, upcomingEvents } from "@/lib/events";
import { siteUrl } from "@/lib/newsletter/resend-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Събития",
  description: "Предстоящи изложения, конференции, форуми и награди в имотния и строителния бранш.",
  alternates: { canonical: "/sabitiya" },
};

type EventRow = Awaited<ReturnType<typeof loadEvents>>["upcoming"][number];

async function loadEvents() {
  const today = sofiaToday();
  const [upcoming, past] = await Promise.all([
    prisma.event.findMany({
      where: upcomingEvents(),
      orderBy: [{ startsOn: "asc" }, { title: "asc" }],
    }),
    // Recent past events whose story we have: "Как мина".
    prisma.event.findMany({
      where: {
        published: true,
        // Only stories that are on the site.
        coverageArticle: { is: live() },
        OR: [{ endsOn: { lt: today } }, { endsOn: null, startsOn: { lt: today } }],
      },
      include: { coverageArticle: { select: { slug: true, title: true } } },
      orderBy: { startsOn: "desc" },
      take: 10,
    }),
  ]);
  return { upcoming, past };
}

function EventCard({ event }: { event: EventRow }) {
  const place = [event.venue, event.city].filter(Boolean).join(", ");
  return (
    <article
      className={`py-6 ${event.promoted ? "border-l-[3px] border-primary bg-muted/60 px-5" : ""}`}
    >
      {event.promoted && (
        <span className="mb-2 block text-xs font-bold uppercase tracking-[0.08em] text-primary">
          Препоръчано · реклама
        </span>
      )}
      <p className="text-[15px] font-bold text-primary">
        {formatEventDates(event.startsOn, event.endsOn)}
        {event.time && <span className="font-normal text-muted-foreground"> · {event.time}</span>}
      </p>
      <h3 className="mt-1.5 font-serif text-[22px] font-semibold leading-snug text-foreground">{event.title}</h3>
      {(place || event.organizer) && (
        <p className="mt-1 text-[15px] text-muted-foreground">
          {place}
          {place && event.organizer && " · "}
          {event.organizer && <>Организатор: {event.organizer}</>}
        </p>
      )}
      {event.description && (
        <p className="mt-2 max-w-[680px] text-[16px] leading-relaxed text-foreground">{event.description}</p>
      )}
      {(event.url || event.registrationUrl) && (
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px] font-semibold">
          {event.registrationUrl && (
            <a
              href={event.registrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-[3px] bg-foreground px-4 py-2 text-background hover:opacity-90"
            >
              Регистрация
            </a>
          )}
          {event.url && (
            <a href={event.url} target="_blank" rel="noopener noreferrer" className="py-2 text-primary hover:underline">
              Официален сайт
            </a>
          )}
        </p>
      )}
    </article>
  );
}

// Structured data so search engines can show the events (schema.org Event).
function eventJsonLd(events: EventRow[]) {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return events.map((event) => ({
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    startDate: iso(event.startsOn),
    endDate: iso(event.endsOn ?? event.startsOn),
    eventStatus: "https://schema.org/EventScheduled",
    ...(event.description ? { description: event.description } : {}),
    ...(event.url ? { url: event.url } : { url: siteUrl("/sabitiya") }),
    location: {
      "@type": "Place",
      name: event.venue ?? event.city ?? "България",
      address: { "@type": "PostalAddress", addressLocality: event.city ?? undefined, addressCountry: "BG" },
    },
    ...(event.organizer ? { organizer: { "@type": "Organization", name: event.organizer } } : {}),
  }));
}

// Upcoming events of the property and building trade (decided 22.12.2026).
export default async function EventsPage() {
  const { upcoming, past } = await loadEvents();
  const promoted = upcoming.filter((e) => e.promoted);
  const rest = upcoming.filter((e) => !e.promoted);

  const months = new Map<string, EventRow[]>();
  for (const event of rest) {
    const key = monthHeading(event.startsOn);
    months.set(key, [...(months.get(key) ?? []), event]);
  }

  return (
    <Container>
      {upcoming.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd(upcoming)).replace(/</g, "\\u003c") }}
        />
      )}
      <div className="border-b-[3px] border-foreground pb-5 pt-8">
        <h1 className="font-serif text-[34px] font-bold leading-tight text-foreground sm:text-[44px]">Събития</h1>
        <p className="mt-1 max-w-[640px] text-base text-muted-foreground">
          Предстоящи изложения, конференции, форуми и награди в имотния и строителния бранш. Как са минали, четете в
          раздел{" "}
          <Link href="/kategoriya/bransh" className="text-primary hover:underline">
            „Бранш“
          </Link>
          .
        </p>
      </div>

      {upcoming.length === 0 ? (
        <p className="py-10 text-base text-muted-foreground">Първите събития идват скоро.</p>
      ) : (
        <div className="max-w-[820px] pb-6">
          {promoted.length > 0 && <div className="divide-y divide-border pt-4">{promoted.map((e) => <EventCard key={e.id} event={e} />)}</div>}
          {[...months.entries()].map(([month, events]) => (
            <section key={month} className="pt-8">
              <h2 className="border-b border-foreground pb-2 text-[14px] font-bold uppercase tracking-[0.08em] text-foreground">
                {month}
              </h2>
              <div className="divide-y divide-border">
                {events.map((e) => (
                  <EventCard key={e.id} event={e} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {past.length > 0 && (
        <section className="max-w-[820px] border-t border-border py-8">
          <h2 className="text-[14px] font-bold uppercase tracking-[0.08em] text-foreground">Как минаха</h2>
          <ul className="mt-3 space-y-3">
            {past.map((event) => (
              <li key={event.id} className="text-[16px]">
                <span className="text-muted-foreground">{formatEventDates(event.startsOn, event.endsOn)} · </span>
                <Link href={`/statia/${event.coverageArticle!.slug}`} className="font-semibold text-foreground hover:text-primary">
                  {event.coverageArticle!.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  );
}
