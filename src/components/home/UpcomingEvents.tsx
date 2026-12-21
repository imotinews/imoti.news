import Link from "next/link";
import Container from "@/components/layout/Container";
import SectionRule from "@/components/home/SectionRule";
import { prisma } from "@/lib/prisma";
import { formatEventDates, upcomingEvents } from "@/lib/events";

// The next industry events on the home page (decided 22.12.2026), so the
// calendar is seen without the menu. A paid ("promoted") event comes first and
// always carries "реклама". The full list is on /sabitiya.
export default async function UpcomingEvents() {
  const events = await prisma.event.findMany({
    where: upcomingEvents(),
    orderBy: [{ promoted: "desc" }, { startsOn: "asc" }, { title: "asc" }],
    take: 4,
  });
  if (events.length === 0) return null;

  return (
    <section className="pb-10">
      <Container>
        <SectionRule title="Предстоящи събития" href="/sabitiya" />
        <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
          {events.map((event) => {
            const place = [event.venue, event.city].filter(Boolean).join(", ");
            return (
              <Link
                key={event.id}
                href="/sabitiya"
                className={`group block border-b border-border py-3.5 ${
                  event.promoted ? "border-l-[3px] border-l-primary bg-muted/60 pl-3" : ""
                }`}
              >
                {event.promoted && (
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.08em] text-primary">
                    Препоръчано · реклама
                  </span>
                )}
                <span className="text-[15px] font-bold text-primary">{formatEventDates(event.startsOn, event.endsOn)}</span>
                <h3 className="mt-1.5 font-serif text-xl font-semibold leading-snug group-hover:text-primary">
                  {event.title}
                </h3>
                {(place || event.organizer) && (
                  <span className="mt-1 block text-sm text-muted-foreground">{place || event.organizer}</span>
                )}
              </Link>
            );
          })}
        </div>
        <div className="mt-3 text-right">
          <Link href="/sabitiya" className="text-sm font-bold text-primary hover:underline">
            Целият календар →
          </Link>
        </div>
      </Container>
    </section>
  );
}
